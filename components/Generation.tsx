import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { Operation } from "@google/genai";
import * as geminiService from '../services/geminiService';
import Button from './common/Button';
import Loader from './common/Loader';
import ApiKeySelector from './common/ApiKeySelector';
import { UploadIcon } from './icons';

type GenerationMode = 'image' | 'video' | 'edit';
type AspectRatioImage = '1:1' | '16:9' | '9:16' | '4:3' | '3:4';
type AspectRatioVideo = '16:9' | '9:16';

const Generation: React.FC = () => {
    const [mode, setMode] = useState<GenerationMode>('image');
    const [prompt, setPrompt] = useState('');
    const [aspectRatioImg, setAspectRatioImg] = useState<AspectRatioImage>('1:1');
    const [aspectRatioVid, setAspectRatioVid] = useState<AspectRatioVideo>('16:9');
    const [imageFile, setImageFile] = useState<{ file: File; preview: string } | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [result, setResult] = useState<{ type: 'image' | 'video'; url: string } | null>(null);
    const [error, setError] = useState('');
    const [videoStatus, setVideoStatus] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isKeySelected, setIsKeySelected] = useState(false);
    const operationRef = useRef<Operation | null>(null);

    const resetState = () => {
        setPrompt('');
        setImageFile(null);
        setIsLoading(false);
        setResult(null);
        setError('');
        setVideoStatus('');
        operationRef.current = null;
    };

    const handleModeChange = (newMode: GenerationMode) => {
        setMode(newMode);
        resetState();
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 4 * 1024 * 1024) {
                setError('Image size should be less than 4MB.');
                return;
            }
            setError('');
            setImageFile({ file, preview: URL.createObjectURL(file) });
            setResult(null);
        }
    };
    
    const fileToBase64 = (file: File): Promise<string> => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => resolve((reader.result as string).split(',')[1]);
            reader.onerror = error => reject(error);
        });
    }

    const checkVideoPoll = useCallback(async () => {
        if (!operationRef.current) return;
        try {
            const newOperation = await geminiService.checkVideoStatus(operationRef.current);
            operationRef.current = newOperation;
            if (newOperation.done) {
                const uri = newOperation.response?.generatedVideos?.[0]?.video?.uri;
                if(uri){
                    setVideoStatus('Downloading video...');
                    const videoBlob = await geminiService.fetchVideo(uri);
                    const videoUrl = URL.createObjectURL(videoBlob);
                    setResult({ type: 'video', url: videoUrl });
                    setIsLoading(false);
                    setVideoStatus('');
                } else {
                    throw new Error("Video generation finished but no URI was found.");
                }
            } else {
                 setTimeout(checkVideoPoll, 10000); // Poll every 10 seconds
            }
        } catch(e: any) {
            console.error(e);
            let errorMessage = "An unknown error occurred during video processing."
            if (e.message?.includes("Requested entity was not found")) {
                errorMessage = "API Key not found or invalid. Please select a valid key and try again.";
                setIsKeySelected(false); // Force re-selection of key
            }
            setError(errorMessage);
            setIsLoading(false);
            setVideoStatus('');
        }
    }, []);

    const handleSubmit = async () => {
        if (mode === 'image' && !prompt.trim()) {
            setError('Please enter a prompt for image generation.');
            return;
        }
        if (mode === 'edit') {
            if (!imageFile) {
                setError('Please upload an image to edit.');
                return;
            }
            if (!prompt.trim()) {
                setError('Please enter instructions for editing the image.');
                return;
            }
        }
        if (mode === 'video') {
             if (!isKeySelected) {
                setError('Please select an API Key to generate videos.');
                return;
            }
            if (!prompt.trim() && !imageFile) {
                setError('Please enter a prompt or upload an image for video generation.');
                return;
            }
        }

        setError('');
        setIsLoading(true);
        setResult(null);

        try {
            if (mode === 'image') {
                const base64Image = await geminiService.generateImage(prompt, aspectRatioImg);
                setResult({ type: 'image', url: `data:image/jpeg;base64,${base64Image}` });
            } else if (mode === 'edit' && imageFile) {
                const base64Image = await fileToBase64(imageFile.file);
                const editedImage = await geminiService.editImage(prompt, base64Image, imageFile.file.type);
                setResult({ type: 'image', url: `data:image/png;base64,${editedImage}` });
            } else if (mode === 'video') {
                setVideoStatus('Starting video generation... This may take a few minutes.');
                const imagePayload = imageFile ? { base64: await fileToBase64(imageFile.file), mimeType: imageFile.file.type } : undefined;
                operationRef.current = await geminiService.generateVideo(prompt, aspectRatioVid, imagePayload);
                setVideoStatus('Video generation in progress. Polling for status...');
                setTimeout(checkVideoPoll, 10000);
            }
        } catch (e: any) {
            console.error(e);
            let errorMessage = `Failed to generate ${mode}. Please try again.`;
             if (e.message?.includes("Requested entity was not found")) {
                errorMessage = "API Key not found or invalid. Please select a valid key and try again.";
                setIsKeySelected(false); // Force re-selection of key
            }
            setError(errorMessage);
            setIsLoading(false);
        } finally {
            if(mode !== 'video') setIsLoading(false);
        }
    };
    
    const renderInputs = () => {
        const showImageUpload = mode === 'edit' || mode === 'video';
        const showAspectRatio = mode === 'image' || mode === 'video';
        const isVidFromImage = mode === 'video' && imageFile;

        const isInputInvalid =
            (mode === 'image' && !prompt.trim()) ||
            (mode === 'edit' && (!imageFile || !prompt.trim())) ||
            (mode === 'video' && (!isKeySelected || (!prompt.trim() && !imageFile)));

        return (
            <div className="space-y-4">
                {showImageUpload && (
                    <div className="relative border-2 border-dashed border-gray-600 rounded-lg p-6 text-center cursor-pointer hover:border-cyan-500 transition-colors"
                        onClick={() => fileInputRef.current?.click()}>
                        <input type="file" accept="image/*" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
                        {imageFile ? (
                            <img src={imageFile.preview} alt="Upload Preview" className="mx-auto max-h-48 rounded-md" />
                        ) : (
                            <div className="flex flex-col items-center text-gray-400">
                                <UploadIcon />
                                <span>{mode === 'edit' ? 'Upload Image to Edit' : 'Upload Start Image'}</span>
                            </div>
                        )}
                    </div>
                )}
                
                <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder={
                        mode === 'image' ? 'e.g., A futuristic robot exploring Mars.' :
                        mode === 'edit' ? 'e.g., Add a retro filter.' :
                        isVidFromImage ? "e.g., Make the character wave." : 'e.g., A spaceship flying through a nebula.'
                    }
                    className="w-full h-24 bg-gray-700 border border-gray-600 rounded-md p-2 focus:ring-cyan-500 focus:border-cyan-500 text-white resize-none"
                    disabled={isLoading}
                />

                {showAspectRatio && (
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-1">Aspect Ratio</label>
                        {mode === 'image' ? (
                            <select value={aspectRatioImg} onChange={e => setAspectRatioImg(e.target.value as AspectRatioImage)} className="w-full bg-gray-700 border border-gray-600 rounded-md p-2">
                                <option value="1:1">1:1 (Square)</option>
                                <option value="16:9">16:9 (Widescreen)</option>
                                <option value="9:16">9:16 (Portrait)</option>
                                <option value="4:3">4:3 (Standard)</option>
                                <option value="3:4">3:4 (Tall)</option>
                            </select>
                        ) : ( // video
                             <select value={aspectRatioVid} onChange={e => setAspectRatioVid(e.target.value as AspectRatioVideo)} className="w-full bg-gray-700 border border-gray-600 rounded-md p-2">
                                <option value="16:9">16:9 (Landscape)</option>
                                <option value="9:16">9:16 (Portrait)</option>
                            </select>
                        )}
                    </div>
                )}
                
                <Button onClick={handleSubmit} isLoading={isLoading} disabled={isInputInvalid}>
                    Generate {mode.charAt(0).toUpperCase() + mode.slice(1)}
                </Button>
            </div>
        )
    };
    
    const renderVideoUI = () => (
      <>
        {!isKeySelected ? (
          <ApiKeySelector onKeySelected={() => setIsKeySelected(true)} />
        ) : (
          renderInputs()
        )}
      </>
    );

    return (
        <div className="max-w-4xl mx-auto">
            <div className="mb-6 flex justify-center border-b border-gray-700">
                {(['image', 'video', 'edit'] as GenerationMode[]).map(m => (
                    <button key={m} onClick={() => handleModeChange(m)}
                        className={`px-4 py-2 text-sm font-medium transition-colors ${mode === m ? 'border-b-2 border-cyan-400 text-cyan-400' : 'text-gray-400 hover:text-white'}`}>
                        {m.charAt(0).toUpperCase() + m.slice(1)} Generation
                    </button>
                ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                    {mode === 'video' ? renderVideoUI() : renderInputs()}
                    {error && <p className="text-red-400 mt-2">{error}</p>}
                </div>
                
                <div className="bg-gray-800/50 rounded-lg p-4 flex items-center justify-center min-h-[300px]">
                    {isLoading ? (
                        <Loader text={videoStatus || `Generating ${mode}...`} />
                    ) : result ? (
                        result.type === 'image' ? (
                            <img src={result.url} alt="Generated result" className="max-w-full max-h-96 object-contain rounded-md" />
                        ) : (
                            <video src={result.url} controls autoPlay className="max-w-full max-h-96 rounded-md" />
                        )
                    ) : (
                        <p className="text-gray-400">Your generation will appear here.</p>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Generation;