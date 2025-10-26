
import React, { useState, useRef, useEffect } from 'react';
import * as geminiService from '../services/geminiService';
import { decode, decodeAudioData } from '../utils/audio';
import Button from './common/Button';
import Loader from './common/Loader';

const voices = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];

const TextToSpeech: React.FC = () => {
  const [text, setText] = useState('');
  const [selectedVoice, setSelectedVoice] = useState('Kore');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);

  useEffect(() => {
    audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    return () => {
      audioContextRef.current?.close();
    };
  }, []);
  
  const handleGenerateAndPlay = async () => {
    if (!text.trim()) {
      setError('Please enter some text to generate audio.');
      return;
    }
    setError('');
    setIsLoading(true);

    try {
      const base64Audio = await geminiService.generateSpeech(text, selectedVoice);
      const audioData = decode(base64Audio);
      
      if (!audioContextRef.current) return;

      const audioBuffer = await decodeAudioData(audioData, audioContextRef.current, 24000, 1);
      
      if (audioSourceRef.current) {
        audioSourceRef.current.stop();
      }

      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContextRef.current.destination);
      source.start();
      audioSourceRef.current = source;

    } catch (err) {
      console.error(err);
      setError('Failed to generate speech. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-cyan-400">Text-to-Speech</h2>
        
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Enter text to convert to speech..."
          className="w-full h-32 bg-gray-700 border border-gray-600 rounded-md p-2 focus:ring-cyan-500 focus:border-cyan-500 text-white resize-y"
          disabled={isLoading}
        />
        
        <div>
          <label htmlFor="voice-select" className="block text-sm font-medium text-gray-300 mb-1">Select a Voice:</label>
          <select 
            id="voice-select"
            value={selectedVoice} 
            onChange={e => setSelectedVoice(e.target.value)}
            className="w-full bg-gray-700 border border-gray-600 rounded-md p-2 focus:ring-cyan-500 focus:border-cyan-500 text-white"
            disabled={isLoading}
          >
            {voices.map(voice => <option key={voice} value={voice}>{voice}</option>)}
          </select>
        </div>
        
        <Button onClick={handleGenerateAndPlay} isLoading={isLoading}>
          Generate and Play Audio
        </Button>
        {error && <p className="text-red-400 mt-2">{error}</p>}
        {isLoading && <Loader text="Generating audio..." />}
      </div>
    </div>
  );
};

export default TextToSpeech;
