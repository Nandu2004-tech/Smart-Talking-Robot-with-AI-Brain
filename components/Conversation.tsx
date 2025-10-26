
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, LiveSession, Blob } from '@google/genai';
import { encode, decode, decodeAudioData } from '../utils/audio';
import * as geminiService from '../services/geminiService';
import Button from './common/Button';

type Status = 'idle' | 'connecting' | 'connected' | 'error' | 'disconnected';
interface TranscriptionTurn {
  id: number;
  userInput: string;
  modelOutput: string;
}

const Conversation: React.FC = () => {
  const [status, setStatus] = useState<Status>('idle');
  const [transcriptions, setTranscriptions] = useState<TranscriptionTurn[]>([]);
  
  const currentInputTranscription = useRef('');
  const currentOutputTranscription = useRef('');
  const turnIdCounter = useRef(0);
  
  const sessionPromiseRef = useRef<Promise<LiveSession> | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const mediaStreamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const outputNodeRef = useRef<GainNode | null>(null);
  const nextStartTimeRef = useRef(0);
  const audioSourcesRef = useRef(new Set<AudioBufferSourceNode>());

  const cleanup = useCallback(() => {
    mediaStreamRef.current?.getTracks().forEach(track => track.stop());
    if (scriptProcessorRef.current && audioContextRef.current) {
        scriptProcessorRef.current.disconnect();
    }
    if (mediaStreamSourceRef.current && audioContextRef.current) {
        mediaStreamSourceRef.current.disconnect();
    }
    audioContextRef.current?.close().catch(console.error);
    outputAudioContextRef.current?.close().catch(console.error);

    for (const source of audioSourcesRef.current.values()) {
        source.stop();
    }
    audioSourcesRef.current.clear();

    mediaStreamRef.current = null;
    audioContextRef.current = null;
    scriptProcessorRef.current = null;
    mediaStreamSourceRef.current = null;
    outputAudioContextRef.current = null;
    outputNodeRef.current = null;
    nextStartTimeRef.current = 0;
  }, []);

  const stopConversation = useCallback(async () => {
    if (sessionPromiseRef.current) {
      try {
        const session = await sessionPromiseRef.current;
        session.close();
      } catch (e) {
        console.error("Error closing session:", e);
      }
    }
    sessionPromiseRef.current = null;
    cleanup();
    setStatus('disconnected');
  }, [cleanup]);

  const startConversation = useCallback(async () => {
    if (status === 'connected' || status === 'connecting') {
      await stopConversation();
      return;
    }

    setStatus('connecting');
    setTranscriptions([]);
    currentInputTranscription.current = '';
    currentOutputTranscription.current = '';
    turnIdCounter.current = 0;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      outputNodeRef.current = outputAudioContextRef.current.createGain();
      outputNodeRef.current.connect(outputAudioContextRef.current.destination);

      sessionPromiseRef.current = geminiService.connectLive({
        onopen: () => {
          setStatus('connected');
          const source = audioContextRef.current!.createMediaStreamSource(stream);
          mediaStreamSourceRef.current = source;
          
          const scriptProcessor = audioContextRef.current!.createScriptProcessor(4096, 1, 1);
          scriptProcessorRef.current = scriptProcessor;

          scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
            const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
            const pcmBlob: Blob = {
              data: encode(new Uint8Array(new Int16Array(inputData.map(v => v * 32768)).buffer)),
              mimeType: 'audio/pcm;rate=16000',
            };
            if(sessionPromiseRef.current) {
                sessionPromiseRef.current.then((session) => {
                  session.sendRealtimeInput({ media: pcmBlob });
                });
            }
          };
          source.connect(scriptProcessor);
          scriptProcessor.connect(audioContextRef.current!.destination);
        },
        onmessage: async (message: LiveServerMessage) => {
          if (message.serverContent?.outputTranscription) {
            currentOutputTranscription.current += message.serverContent.outputTranscription.text;
          }
          if (message.serverContent?.inputTranscription) {
            currentInputTranscription.current += message.serverContent.inputTranscription.text;
          }

          if (message.serverContent?.turnComplete) {
            const fullInput = currentInputTranscription.current;
            const fullOutput = currentOutputTranscription.current;
            if (fullInput.trim() || fullOutput.trim()) {
                setTranscriptions(prev => [...prev, { id: turnIdCounter.current++, userInput: fullInput, modelOutput: fullOutput }]);
            }
            currentInputTranscription.current = '';
            currentOutputTranscription.current = '';
          }

          const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
          if (base64Audio && outputAudioContextRef.current && outputNodeRef.current) {
            const outputCtx = outputAudioContextRef.current;
            nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
            const audioBuffer = await decodeAudioData(decode(base64Audio), outputCtx, 24000, 1);
            const source = outputCtx.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(outputNodeRef.current);
            source.addEventListener('ended', () => { audioSourcesRef.current.delete(source); });
            source.start(nextStartTimeRef.current);
            nextStartTimeRef.current += audioBuffer.duration;
            audioSourcesRef.current.add(source);
          }

          if (message.serverContent?.interrupted) {
            for (const source of audioSourcesRef.current.values()) {
              source.stop();
              audioSourcesRef.current.delete(source);
            }
            nextStartTimeRef.current = 0;
          }
        },
        onerror: (e: ErrorEvent) => {
          console.error('Live session error:', e);
          setStatus('error');
          cleanup();
        },
        onclose: (e: CloseEvent) => {
          setStatus('disconnected');
          cleanup();
        },
      });
      await sessionPromiseRef.current;

    } catch (err) {
      console.error("Failed to start conversation:", err);
      setStatus('error');
      cleanup();
    }
  }, [status, stopConversation, cleanup]);
  
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => { stopConversation(); }, []);

  const getStatusIndicator = () => {
    switch(status) {
        case 'idle': return <span className="text-gray-400">Idle</span>;
        case 'connecting': return <span className="text-yellow-400 animate-pulse">Connecting...</span>;
        case 'connected': return <span className="text-green-400">Connected</span>;
        case 'error': return <span className="text-red-400">Error</span>;
        case 'disconnected': return <span className="text-gray-400">Disconnected</span>;
    }
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex-shrink-0 mb-4 p-4 bg-gray-800/50 rounded-lg flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className={`w-3 h-3 rounded-full ${
            status === 'connected' ? 'bg-green-500' :
            status === 'connecting' ? 'bg-yellow-500 animate-pulse' :
            status === 'error' ? 'bg-red-500' : 'bg-gray-500'
          }`}></div>
          <span className="font-medium">{getStatusIndicator()}</span>
        </div>
        <Button
            onClick={startConversation}
            isLoading={status === 'connecting'}
            className={status === 'connected' ? 'bg-red-600 hover:bg-red-700 focus:ring-red-500' : ''}
        >
          {status === 'connected' ? 'Stop Conversation' : 'Start Conversation'}
        </Button>
      </div>
      
      <div className="flex-1 bg-gray-800/50 rounded-lg p-4 overflow-y-auto">
        <h2 className="text-lg font-bold mb-4 text-cyan-400">Live Transcription</h2>
        {transcriptions.length === 0 && status !== 'connected' && (
          <div className="text-center text-gray-400 pt-8">
            <p>Click "Start Conversation" and speak into your microphone.</p>
          </div>
        )}
        <div className="space-y-4">
          {transcriptions.map(turn => (
            <div key={turn.id}>
              <p><strong className="text-cyan-300">You:</strong> {turn.userInput}</p>
              <p><strong className="text-purple-300">Assistant:</strong> {turn.modelOutput}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Conversation;
