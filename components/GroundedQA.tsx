
import React, { useState, useEffect } from 'react';
import * as geminiService from '../services/geminiService';
import Button from './common/Button';
import Loader from './common/Loader';
import type { GroundingChunk } from '../types';

const GroundedQA: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [result, setResult] = useState('');
  const [sources, setSources] = useState<GroundingChunk[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [location, setLocation] = useState<{latitude: number, longitude: number} | null>(null);

  useEffect(() => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (err) => {
        console.warn('Could not get geolocation:', err.message);
        setError('Geolocation is not available, so location-based results may be less accurate.');
      }
    );
  }, []);

  const handleQuery = async () => {
    if (!prompt.trim()) {
      setError('Please enter a question.');
      return;
    }
    setError('');
    setIsLoading(true);
    setResult('');
    setSources([]);
    try {
      const { text, chunks } = await geminiService.groundedQuery(prompt, location || undefined);
      setResult(text);
      setSources(chunks);
    } catch (err) {
      console.error(err);
      setError('Failed to get an answer. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const renderSource = (chunk: GroundingChunk, index: number) => {
    if (chunk.web) {
        return <li key={`web-${index}`}><a href={chunk.web.uri} target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline">{chunk.web.title}</a></li>
    }
    if (chunk.maps) {
        return <li key={`map-${index}`}><a href={chunk.maps.uri} target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline">{chunk.maps.title}</a></li>
    }
    return null;
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center space-x-2 mb-4">
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && handleQuery()}
          placeholder="Ask a question about current events, places, or facts..."
          className="flex-1 bg-gray-700 border border-gray-600 rounded-md p-2 focus:ring-cyan-500 focus:border-cyan-500 text-white"
          disabled={isLoading}
        />
        <Button onClick={handleQuery} isLoading={isLoading}>
          Ask
        </Button>
      </div>
      {error && <p className="text-red-400 mb-4">{error}</p>}
      
      <div className="bg-gray-800/50 rounded-lg p-4 min-h-[300px]">
        <h3 className="text-lg font-bold mb-2 text-cyan-400">Answer</h3>
        {isLoading ? (
          <Loader text="Searching for answers..." />
        ) : result ? (
          <div>
            <p className="text-gray-300 whitespace-pre-wrap">{result}</p>
            {sources.length > 0 && (
              <div className="mt-6 border-t border-gray-700 pt-4">
                <h4 className="font-bold text-cyan-300 mb-2">Sources:</h4>
                <ul className="list-disc list-inside space-y-1 text-sm">
                  {sources.map(renderSource)}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <p className="text-gray-400">The answer will appear here.</p>
        )}
      </div>
    </div>
  );
};

export default GroundedQA;
