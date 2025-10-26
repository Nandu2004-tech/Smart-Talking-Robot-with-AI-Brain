
import React, { useState } from 'react';
import * as geminiService from '../services/geminiService';
import Button from './common/Button';
import Loader from './common/Loader';

const ComplexSolver: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [result, setResult] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSolve = async () => {
    if (!prompt.trim()) {
      setError('Please enter a problem or query.');
      return;
    }
    setError('');
    setIsLoading(true);
    setResult('');
    try {
      const solution = await geminiService.solveComplexProblem(prompt);
      setResult(solution);
    } catch (err) {
      console.error(err);
      setError('Failed to solve the problem. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-cyan-400">Complex Task Solver (with Thinking Mode)</h2>
        <p className="text-gray-400">Submit a complex problem, a coding challenge, or a difficult reasoning question. Gemini Pro will use its maximum thinking budget to provide a thorough solution.</p>
        
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="e.g., 'Write a Python script to analyze stock market data and predict trends using a machine learning model.'"
          className="w-full h-40 bg-gray-700 border border-gray-600 rounded-md p-2 focus:ring-cyan-500 focus:border-cyan-500 text-white resize-y"
          disabled={isLoading}
        />
        
        <Button onClick={handleSolve} isLoading={isLoading}>
          Generate Solution
        </Button>
        {error && <p className="text-red-400 mt-2">{error}</p>}
      </div>

      <div className="mt-6 bg-gray-800/50 rounded-lg p-4 min-h-[200px]">
        <h3 className="text-lg font-bold mb-2 text-cyan-400">Solution</h3>
        {isLoading ? (
          <Loader text="Thinking..." />
        ) : (
          <p className="text-gray-300 whitespace-pre-wrap">{result || "The solution will appear here."}</p>
        )}
      </div>
    </div>
  );
};

export default ComplexSolver;
