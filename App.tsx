
import React, { useState, useRef, useEffect } from 'react';
import { Plus, Sparkles, MessageSquare, History, Menu, Trash2, Bot, Wind } from 'lucide-react';
import { ChatMessage, MessageRole, SessionConfig } from './types';
import { gemini } from './services/geminiService';
import MessageItem from './components/ChatMessage';
import ChatInput from './components/ChatInput';
import VoiceMode from './components/VoiceMode';

const App: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showVoiceMode, setShowVoiceMode] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [config, setConfig] = useState<SessionConfig>({
    useSearch: false,
    useReasoning: true,
    zenMode: false,
    model: 'gemini-3-pro-preview',
    imageStyle: undefined
  });

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const handleSend = async (text: string) => {
    if (!text.trim()) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: MessageRole.USER,
      content: text,
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);

    const assistantId = (Date.now() + 1).toString();
    
    try {
      // 1. AI checks intent
      const intent = await gemini.detectIntent(text);

      if (intent === 'image' || config.imageStyle === 'Circuit') {
        // 2. Route to Image Generation
        const style = config.imageStyle || 'Realistic';
        const optimizedPrompt = await gemini.enhancePrompt(text, style);
        
        const pendingImageMessage: ChatMessage = {
          id: assistantId,
          role: MessageRole.ASSISTANT,
          content: style === 'Circuit' ? "Designing your electronic schematic..." : `Generating your ${style} image...`,
          thinking: `Optimized: ${optimizedPrompt}`,
          timestamp: Date.now()
        };
        setMessages(prev => [...prev, pendingImageMessage]);

        const imageUrl = await gemini.generateImage(optimizedPrompt);
        
        setMessages(prev => prev.map(msg => 
          msg.id === assistantId 
            ? { 
                ...msg, 
                content: imageUrl 
                  ? (style === 'Circuit' ? "Here is your technical circuit diagram." : `Generated ${style} image complete.`) 
                  : "I encountered an error generating the image.",
                images: imageUrl ? [imageUrl] : undefined 
              }
            : msg
        ));
      } else {
        // 3. Route to Text Answer (Chat, Search, Reasoning, or Explain)
        const initialAssistantMessage: ChatMessage = {
          id: assistantId,
          role: MessageRole.ASSISTANT,
          content: '',
          timestamp: Date.now(),
          thinking: '',
          groundingLinks: []
        };
        setMessages(prev => [...prev, initialAssistantMessage]);

        let fullContent = '';
        let fullThinking = '';
        let accumulatedLinks: Array<{ title: string; uri: string }> = [];

        const stream = gemini.generateResponseStream(text, messages, config, intent === 'explain' ? 'explain' : undefined);
        
        for await (const chunk of stream) {
          if (isLoading) setIsLoading(false);

          fullContent += chunk.text;
          fullThinking += chunk.thinking;
          if (chunk.links.length > 0) {
            accumulatedLinks = chunk.links;
          }

          setMessages(prev => prev.map(msg => 
            msg.id === assistantId 
              ? { ...msg, content: fullContent, thinking: fullThinking, groundingLinks: accumulatedLinks }
              : msg
          ));
        }
      }
    } catch (error) {
      console.error("Error handling request:", error);
      const errorMessage: ChatMessage = {
        id: (Date.now() + 2).toString(),
        role: MessageRole.ASSISTANT,
        content: "I encountered an unexpected error. Please try again.",
        timestamp: Date.now()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const startNewChat = () => {
    setMessages([]);
    setIsSidebarOpen(false);
  };

  return (
    <div className={`flex h-screen overflow-hidden selection:bg-indigo-500/30 transition-colors duration-700 ${config.zenMode ? 'bg-[#0a0a0a]' : 'bg-[#0b0b0b]'}`}>
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <aside className={`fixed inset-y-0 left-0 z-50 w-72 bg-[#111111] border-r border-white/5 transform transition-transform duration-300 lg:relative lg:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex flex-col h-full p-4">
          <div className="flex items-center gap-3 px-2 mb-8">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shadow-lg transition-all duration-500 ${config.zenMode ? 'bg-emerald-500 shadow-emerald-500/20' : 'bg-gradient-to-br from-indigo-500 to-purple-600 shadow-indigo-500/20'}`}>
              {config.zenMode ? <Wind size={18} className="text-white" /> : <Sparkles size={18} className="text-white" />}
            </div>
            <h1 className="text-xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-zinc-500">
              {config.zenMode ? 'Zen AI' : 'Omni-AI'}
            </h1>
          </div>

          <button 
            onClick={startNewChat}
            className="flex items-center gap-3 w-full px-4 py-3 bg-zinc-800/50 hover:bg-zinc-800 border border-white/5 rounded-xl text-sm font-medium transition-colors mb-6 shadow-sm"
          >
            <Plus size={18} />
            New Chat
          </button>

          <div className="flex-1 overflow-y-auto custom-scrollbar">
            <div className="mb-4 text-[10px] font-bold text-zinc-500 px-2 uppercase tracking-widest">Recent Activity</div>
            <div className="space-y-1">
              {messages.length > 0 ? (
                 <button className="flex items-center gap-3 w-full px-4 py-3 bg-zinc-800/30 rounded-lg text-sm text-zinc-400 group hover:text-white transition-colors border border-transparent hover:border-white/5">
                  <MessageSquare size={16} />
                  <span className="truncate flex-1 text-left">{messages[0].content}</span>
                </button>
              ) : (
                <div className="px-4 py-8 text-center">
                  <p className="text-xs text-zinc-600">No recent chats.</p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-auto pt-4 border-t border-white/5 space-y-1">
            <button className="flex items-center gap-3 w-full px-4 py-3 text-zinc-400 hover:text-white hover:bg-zinc-800/50 rounded-lg transition-all text-sm">
              <History size={16} />
              History
            </button>
            <button 
              onClick={() => setMessages([])}
              className="flex items-center gap-3 w-full px-4 py-3 text-red-400/70 hover:text-red-400 hover:bg-red-400/5 rounded-lg transition-all text-sm"
            >
              <Trash2 size={16} />
              Clear Session
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col relative min-w-0">
        <header className="h-16 flex items-center justify-between px-6 border-b border-white/5 bg-[#0b0b0b]/80 backdrop-blur-md sticky top-0 z-30">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="p-2 -ml-2 text-zinc-400 hover:text-white lg:hidden"
            >
              <Menu size={20} />
            </button>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-zinc-200">
                {config.zenMode ? 'Zen Mode active' : 'Universal Assistant'}
              </span>
              <div className={`h-1.5 w-1.5 rounded-full animate-pulse ${config.zenMode ? 'bg-emerald-400' : 'bg-emerald-500'}`} />
            </div>
          </div>
          <div className="flex items-center gap-3">
             <div className={`text-[10px] px-2 py-0.5 rounded border ${config.zenMode ? 'border-emerald-500/30 text-emerald-400' : 'border-white/10 text-zinc-500'}`}>
                {config.useReasoning ? 'REASONING ON' : 'LITE'}
             </div>
          </div>
        </header>

        <div 
          ref={scrollRef}
          className="flex-1 overflow-y-auto custom-scrollbar px-4 pt-8 pb-48"
        >
          <div className="max-w-4xl mx-auto w-full">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center py-20 animate-in fade-in slide-in-from-bottom-4 duration-1000">
                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-6 shadow-2xl transition-all duration-700 ${config.zenMode ? 'bg-emerald-600 shadow-emerald-500/40' : 'bg-indigo-600 shadow-indigo-500/40'}`}>
                  {config.zenMode ? <Wind size={32} className="text-white" /> : <Sparkles size={32} className="text-white" />}
                </div>
                <h2 className="text-4xl font-bold mb-4 text-center tracking-tight">
                  {config.zenMode ? 'Zen AI' : 'Omni-AI'}
                </h2>
                <p className="text-zinc-500 text-center max-w-lg mb-12">
                  {config.zenMode 
                    ? 'Calm. Fast. Smart. Ask anything in Zen Mode for cleaner, faster, plain-text answers.'
                    : 'Universal intelligence at your fingertips. Ask questions, analyze data, or generate specialized diagrams.'}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full max-w-2xl">
                  {[
                    "How do I build a simple 555 timer circuit?",
                    "Explain the basics of an LED circuit",
                    config.zenMode ? "Tell me a calming fact" : "Draw a realistic cyberpunk city at night",
                    "What are the best places to visit in Tokyo?"
                  ].map((suggestion, idx) => (
                    <button 
                      key={idx}
                      onClick={() => handleSend(suggestion)}
                      className="text-left px-5 py-4 bg-zinc-900/50 border border-white/5 rounded-2xl hover:bg-zinc-800 hover:border-white/10 transition-all text-sm text-zinc-400 hover:text-white group border-l-2 hover:border-l-indigo-500"
                    >
                      <span className="block truncate">{suggestion}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <MessageItem key={msg.id} message={msg} />
              ))
            )}
            {isLoading && (
              <div className="flex justify-start mb-8 animate-in fade-in duration-300">
                <div className="flex flex-row">
                  <div className="flex-shrink-0 flex items-center justify-center w-10 h-10 rounded-full border border-white/10 bg-zinc-800 mr-4">
                    <Bot size={20} className={`${config.zenMode ? 'text-emerald-400' : 'text-emerald-500'} animate-pulse`} />
                  </div>
                  <div className="bg-zinc-900/30 border border-white/5 p-4 rounded-2xl rounded-tl-none flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-zinc-600 rounded-full animate-bounce [animation-delay:-0.3s]" />
                    <div className="w-1.5 h-1.5 bg-zinc-600 rounded-full animate-bounce [animation-delay:-0.15s]" />
                    <div className="w-1.5 h-1.5 bg-zinc-600 rounded-full animate-bounce" />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <ChatInput 
          onSend={handleSend} 
          isLoading={isLoading} 
          onVoiceToggle={() => setShowVoiceMode(true)}
          config={config}
          setConfig={setConfig}
        />

        {showVoiceMode && <VoiceMode onClose={() => setShowVoiceMode(false)} />}
      </main>
    </div>
  );
};

export default App;
