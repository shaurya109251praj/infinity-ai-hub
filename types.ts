
export enum MessageRole {
  USER = 'user',
  ASSISTANT = 'assistant',
  SYSTEM = 'system'
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: number;
  thinking?: string;
  images?: string[];
  groundingLinks?: Array<{ title: string; uri: string }>;
}

export interface SessionConfig {
  useSearch: boolean;
  useReasoning: boolean;
  zenMode: boolean;
  model: string;
  imageStyle?: string;
}
