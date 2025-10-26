
import React, { useState, useRef } from 'react';
import * as geminiService from '../services/geminiService';
import Button from './common/Button';
import Loader from './common/Loader';
import { UploadIcon } from './icons';

const ImageAnalysis: React.FC = () => {
  const [image, setImage] = useState<{ file: File; preview: string } | null>(null);
  const [prompt, setPrompt] = useState('');
  const [result, setResult] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if(file.size > 4 * 1024 * 1024) {
        setError('Image size should be less than 4MB.');
        return;
      }
      setError('');
      setImage({ file, preview: URL.createObjectURL(file) });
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

  const handleAnalyze = async () => {
    if (!image || !prompt.trim()) {
      setError('Please upload an image and enter a prompt.');
      return;
    }
    setError('');
    setIsLoading(true);
    setResult('');
    try {
        const base64Image = await fileToBase64(image.file);
        const analysis = await geminiService.analyzeImage(prompt, base64Image, image.file.type);
        setResult(analysis);
    } catch (err) {
      console.error(err);
      setError('Failed to analyze image. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };
  
  return (
    <div className="max-w-4xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
                <div 
                    className="relative border-2 border-dashed border-gray-600 rounded-lg p-6 text-center cursor-pointer hover:border-cyan-500 transition-colors"
                    onClick={() => fileInputRef.current?.click()}
                >
                    <input type="file" accept="image/*" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
                    {image ? (
                        <img src={image.preview} alt="Preview" className="mx-auto max-h-64 rounded-md" />
                    ) : (
                        <div className="flex flex-col items-center text-gray-400">
                           <UploadIcon />
                            <span>Click to upload an image</span>
                            <span className="text-xs">(Max 4MB)</span>
                        </div>
                    )}
                </div>

                <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="What do you want to know about the image? e.g., 'Describe this image in detail.'"
                    className="w-full h-24 bg-gray-700 border border-gray-600 rounded-md p-2 focus:ring-cyan-500 focus:border-cyan-500 text-white resize-none"
                    disabled={isLoading}
                />
                
                <Button onClick={handleAnalyze} isLoading={isLoading} disabled={!image || !prompt.trim()}>
                    Analyze Image
                </Button>
                {error && <p className="text-red-400 mt-2">{error}</p>}
            </div>

            <div className="bg-gray-800/50 rounded-lg p-4 min-h-[200px]">
                <h3 className="text-lg font-bold mb-2 text-cyan-400">Analysis Result</h3>
                {isLoading ? (
                    <Loader text="Analyzing..." />
                ) : (
                    <p className="text-gray-300 whitespace-pre-wrap">{result || "Analysis will appear here."}</p>
                )}
            </div>
        </div>
    </div>
  );
};

export default ImageAnalysis;
