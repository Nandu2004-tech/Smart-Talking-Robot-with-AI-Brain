
import { GoogleGenAI, Type, Modality, GenerateContentResponse, Chat, LiveSession, Operation, LiveServerMessage } from "@google/genai";
import type { GroundingChunk } from '../types';

// IMPORTANT: Do not call this function directly from the component.
// The component should call a wrapper function that creates a new instance on demand.
const getAiClient = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

// --- Text & Chat ---

export const createChatSession = (): Chat => {
  const ai = getAiClient();
  return ai.chats.create({
    model: 'gemini-2.5-flash',
    config: { systemInstruction: 'You are a helpful and friendly AI assistant.' },
  });
};

export const solveComplexProblem = async (prompt: string): Promise<string> => {
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-pro',
    contents: prompt,
    config: {
      thinkingConfig: { thinkingBudget: 32768 },
    },
  });
  return response.text;
};

export const groundedQuery = async (prompt: string, location?: {latitude: number, longitude: number}): Promise<{text: string; chunks: GroundingChunk[]}> => {
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }, { googleMaps: {} }],
      toolConfig: location ? {
        retrievalConfig: { latLng: location }
      } : undefined,
    }
  });

  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks as GroundingChunk[] || [];
  return { text: response.text, chunks };
};

// --- Image ---

export const analyzeImage = async (prompt: string, imageBase64: string, mimeType: string): Promise<string> => {
  const ai = getAiClient();
  const imagePart = {
    inlineData: {
      mimeType: mimeType,
      data: imageBase64,
    },
  };
  const textPart = { text: prompt };
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: { parts: [imagePart, textPart] },
  });
  return response.text;
};

export const generateImage = async (prompt: string, aspectRatio: '1:1' | '16:9' | '9:16' | '4:3' | '3:4'): Promise<string> => {
    const ai = getAiClient();
    const response = await ai.models.generateImages({
        model: 'imagen-4.0-generate-001',
        prompt: prompt,
        config: {
            numberOfImages: 1,
            outputMimeType: 'image/jpeg',
            aspectRatio: aspectRatio,
        },
    });
    return response.generatedImages[0].image.imageBytes;
};

export const editImage = async (prompt: string, imageBase64: string, mimeType: string): Promise<string> => {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
            parts: [
                { inlineData: { data: imageBase64, mimeType: mimeType } },
                { text: prompt },
            ],
        },
        config: {
            responseModalities: [Modality.IMAGE],
        },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
            return part.inlineData.data;
        }
    }
    throw new Error('No image was generated');
};

// --- Video ---

export const generateVideo = async (prompt: string, aspectRatio: '16:9' | '9:16', image?: { base64: string, mimeType: string }): Promise<Operation> => {
  const ai = getAiClient(); // Create new instance for up-to-date key
  const imagePayload = image ? {
    imageBytes: image.base64,
    mimeType: image.mimeType,
  } : undefined;

  return ai.models.generateVideos({
    model: 'veo-3.1-fast-generate-preview',
    prompt,
    image: imagePayload,
    config: {
      numberOfVideos: 1,
      resolution: '720p',
      aspectRatio,
    },
  });
};

export const checkVideoStatus = async (operation: Operation): Promise<Operation> => {
  const ai = getAiClient(); // Create new instance for up-to-date key
  return ai.operations.getVideosOperation({ operation });
};

export const fetchVideo = async (uri: string): Promise<Blob> => {
  // Must append API key to the download link
  const response = await fetch(`${uri}&key=${process.env.API_KEY}`);
  if (!response.ok) {
    throw new Error('Failed to download video');
  }
  return response.blob();
};


// --- Audio ---

export const connectLive = (callbacks: {
    onopen: () => void,
    onmessage: (message: LiveServerMessage) => Promise<void>,
    onerror: (e: ErrorEvent) => void,
    onclose: (e: CloseEvent) => void,
  }): Promise<LiveSession> => {
  const ai = getAiClient();
  return ai.live.connect({
    model: 'gemini-2.5-flash-native-audio-preview-09-2025',
    callbacks,
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      systemInstruction: 'You are a friendly and helpful robotics AI assistant.',
    },
  });
}

export const generateSpeech = async (text: string, voice: string): Promise<string> => {
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text: text }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: voice },
        },
      },
    },
  });
  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error("No audio data returned from TTS API.");
  }
  return base64Audio;
};
