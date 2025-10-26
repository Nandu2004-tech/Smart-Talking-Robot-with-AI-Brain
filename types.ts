
export type Tab = 'converse' | 'chat' | 'analyze' | 'generate' | 'grounded-qa' | 'solver' | 'tts';

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export interface GroundingChunk {
  web?: {
    uri: string;
    title: string;
  };
  maps?: {
    uri: string;
    title: string;
    placeAnswerSources?: {
        reviewSnippets?: {
            uri: string;
            text: string;
            author: string;
        }[];
    }[]
  };
}
