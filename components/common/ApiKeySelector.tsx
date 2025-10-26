
import React, { useState, useEffect, useCallback } from 'react';
import Button from './Button';

interface ApiKeySelectorProps {
  onKeySelected: () => void;
}

const ApiKeySelector: React.FC<ApiKeySelectorProps> = ({ onKeySelected }) => {
  const [hasKey, setHasKey] = useState(false);
  const [isChecking, setIsChecking] = useState(true);

  const checkApiKey = useCallback(async () => {
    setIsChecking(true);
    if (window.aistudio && typeof window.aistudio.hasSelectedApiKey === 'function') {
      const result = await window.aistudio.hasSelectedApiKey();
      setHasKey(result);
      if (result) {
        onKeySelected();
      }
    } else {
        // In environments where aistudio is not available, assume key is present.
        setHasKey(true);
        onKeySelected();
    }
    setIsChecking(false);
  }, [onKeySelected]);

  useEffect(() => {
    checkApiKey();
  }, [checkApiKey]);

  const handleSelectKey = async () => {
    if (window.aistudio && typeof window.aistudio.openSelectKey === 'function') {
      await window.aistudio.openSelectKey();
      // Assume key selection is successful and proceed.
      // This helps mitigate race conditions where hasSelectedApiKey isn't immediately true.
      setHasKey(true);
      onKeySelected();
    } else {
        alert("API key selection is not available in this environment.");
    }
  };

  if (isChecking) {
    return <div className="text-center p-4">Checking for API key...</div>;
  }

  if (hasKey) {
    return null; // Key is selected, render nothing.
  }

  return (
    <div className="bg-gray-800 border border-yellow-500/50 rounded-lg p-6 text-center shadow-lg max-w-lg mx-auto">
      <h3 className="text-xl font-bold text-yellow-300 mb-2">Veo API Key Required</h3>
      <p className="text-gray-300 mb-4">
        Video generation with Veo requires a user-selected API key. Please select a key to enable this feature.
      </p>
      <p className="text-sm text-gray-400 mb-6">
        Standard API charges may apply. For more information, please see the{' '}
        <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline">
          billing documentation
        </a>.
      </p>
      <Button onClick={handleSelectKey}>
        Select API Key
      </Button>
    </div>
  );
};

export default ApiKeySelector;
