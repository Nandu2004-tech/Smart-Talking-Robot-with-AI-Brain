
import React, { useState } from 'react';
import { ConversationIcon, ChatIcon, ImageIcon, GenerateIcon, GroundedQAIcon, SolverIcon, TTSIcon } from './components/icons';
import Conversation from './components/Conversation';
import Chat from './components/Chat';
import ImageAnalysis from './components/ImageAnalysis';
import Generation from './components/Generation';
import GroundedQA from './components/GroundedQA';
import ComplexSolver from './components/ComplexSolver';
import TextToSpeech from './components/TextToSpeech';
import type { Tab } from './types';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>('converse');

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'converse', label: 'Converse', icon: <ConversationIcon /> },
    { id: 'chat', label: 'Chat', icon: <ChatIcon /> },
    { id: 'analyze', label: 'Analyze Image', icon: <ImageIcon /> },
    { id: 'generate', label: 'Generate', icon: <GenerateIcon /> },
    { id: 'grounded-qa', label: 'Grounded Q&A', icon: <GroundedQAIcon /> },
    { id: 'solver', label: 'Complex Solver', icon: <SolverIcon /> },
    { id: 'tts', label: 'TTS', icon: <TTSIcon /> },
  ];

  const renderContent = () => {
    switch (activeTab) {
      case 'converse':
        return <Conversation />;
      case 'chat':
        return <Chat />;
      case 'analyze':
        return <ImageAnalysis />;
      case 'generate':
        return <Generation />;
      case 'grounded-qa':
        return <GroundedQA />;
      case 'solver':
        return <ComplexSolver />;
      case 'tts':
        return <TextToSpeech />;
      default:
        return null;
    }
  };

  return (
    <div className="bg-gray-900 text-white min-h-screen flex flex-col font-sans">
      <header className="bg-gray-800/50 backdrop-blur-sm border-b border-gray-700 sticky top-0 z-10">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-cyan-400 tracking-wider">RoboAI Assistant</h1>
        </div>
      </header>
      
      <div className="flex flex-1 flex-col md:flex-row overflow-hidden">
        <nav className="bg-gray-800/30 border-b md:border-b-0 md:border-r border-gray-700">
          <ul className="flex flex-row md:flex-col p-2 space-x-1 md:space-x-0 md:space-y-1 overflow-x-auto">
            {tabs.map((tab) => (
              <li key={tab.id}>
                <button
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center text-left p-3 rounded-lg transition-colors duration-200 ${
                    activeTab === tab.id
                      ? 'bg-cyan-500/20 text-cyan-400'
                      : 'hover:bg-gray-700/50 text-gray-300'
                  }`}
                >
                  <div className="w-6 h-6 mr-3">{tab.icon}</div>
                  <span className="hidden md:inline">{tab.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <main className="flex-1 p-4 md:p-6 overflow-y-auto">
          {renderContent()}
        </main>
      </div>
    </div>
  );
};

export default App;
