
import React, { useState, useRef, useEffect } from 'react';
import { Send, Search, Brain, Mic, MicOff, Volume2, Image as ImageIcon, Cpu, Wind } from 'lucide-react';

interface Props {
  onSend: (text: string) => void;
  onVoiceToggle: () => void;
  isLoading: boolean;
  config: { useSearch: boolean; useReasoning: boolean; zenMode: boolean; imageStyle?: string };
  setConfig: React.Dispatch<React.SetStateAction<{ useSearch: boolean; useReasoning: boolean; zenMode: boolean; imageStyle?: string }>>;
}

const styles = [
  { id: 'Realistic', label: 'Realistic', icon: <ImageIcon size={12} /> },
  { id: 'Anime', label: 'Anime', icon: <ImageIcon size={12} /> },
  { id: '3D', label: '3D Render', icon: <ImageIcon size={12} /> },
  { id: 'Logo', label: 'Logo', icon: <ImageIcon size={12} /> },
  { id: 'Fantasy', label: 'Fantasy', icon: <ImageIcon size={12} /> },
  { id: 'Circuit', label: 'Circuit', icon: <Cpu size={12} /> },
];

const ChatInput: React.FC<Props> = ({ onSend, onVoiceToggle, isLoading, config, setConfig }) => {
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [input]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (input.trim() && !isLoading) {
      onSend(input);
      setInput('');
      if (isListening) stopDictation();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const startDictation = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Speech recognition is not supported in this browser.");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = navigator.language || 'en-US';
    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event: any) => {
      let finalTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalTranscript += transcript;
      }
      if (finalTranscript) {
        setInput(prev => prev + (prev.length > 0 && !prev.endsWith(' ') ? ' ' : '') + finalTranscript);
      }
    };
    recognition.onerror = () => stopDictation();
    recognition.onend = () => setIsListening(false);
    recognition.start();
    recognitionRef.current = recognition;
  };

  const stopDictation = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }
  };

  const toggleDictation = () => isListening ? stopDictation() : startDictation();

  const toggleStyle = (styleId: string) => {
    setConfig(prev => ({
      ...prev,
      imageStyle: prev.imageStyle === styleId ? undefined : styleId
    }));
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-gradient-to-t from-[#0b0b0b] via-[#0b0b0b] to-transparent pt-10 pb-6 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
             <button 
              onClick={() => setConfig(prev => ({ ...prev, zenMode: !prev.zenMode }))}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                config.zenMode 
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shadow-[0_0_10px_rgba(16,185,129,0.2)]' 
                  : 'bg-zinc-800/50 text-zinc-500 border border-white/5 hover:border-white/10'
              }`}
            >
              <Wind size={14} />
              Zen AI
            </button>
            <button 
              onClick={() => setConfig(prev => ({ ...prev, useSearch: !prev.useSearch }))}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                config.useSearch 
                  ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' 
                  : 'bg-zinc-800/50 text-zinc-500 border border-white/5 hover:border-white/10'
              }`}
            >
              <Search size={14} />
              Search
            </button>
            <button 
              onClick={() => setConfig(prev => ({ ...prev, useReasoning: !prev.useReasoning }))}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                config.useReasoning 
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' 
                  : 'bg-zinc-800/50 text-zinc-500 border border-white/5 hover:border-white/10'
              }`}
            >
              <Brain size={14} />
              Reasoning
            </button>
            <div className="w-[1px] h-6 bg-white/10 mx-1 hidden sm:block" />
            <div className="flex gap-1 overflow-x-auto pb-1 sm:pb-0 no-scrollbar max-w-[200px] sm:max-w-none">
              {styles.map((s) => (
                <button
                  key={s.id}
                  onClick={() => toggleStyle(s.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-tight transition-all whitespace-nowrap ${
                    config.imageStyle === s.id
                      ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30'
                      : 'bg-zinc-800/30 text-zinc-500 border border-white/5 hover:bg-zinc-800'
                  }`}
                >
                  {s.icon}
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          <button 
            onClick={onVoiceToggle}
            className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800/50 rounded-full border border-white/5 text-xs text-zinc-400 hover:text-white hover:bg-zinc-700 transition-all"
          >
            <Volume2 size={14} className="text-indigo-400" />
            <span className="hidden sm:inline">Live Mode</span>
          </button>
        </div>

        <div className={`relative flex items-end gap-2 bg-zinc-900/80 backdrop-blur-xl border rounded-2xl p-2 shadow-2xl transition-all duration-300 ${
          isListening ? 'border-red-500/50 ring-1 ring-red-500/20' : 'border-white/10 focus-within:border-white/20'
        }`}>
          <button 
            onClick={toggleDictation}
            className={`p-3 rounded-xl transition-all self-end mb-1 ${
              isListening 
                ? 'bg-red-500/20 text-red-500 animate-pulse' 
                : 'text-zinc-500 hover:text-white hover:bg-zinc-800'
            }`}
          >
            {isListening ? <MicOff size={20} /> : <Mic size={20} />}
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isListening ? "Listening..." : (config.imageStyle === 'Circuit' ? "Describe a circuit..." : (config.zenMode ? "Ask Zen AI..." : "Ask anything..."))}
            className={`flex-1 bg-transparent border-none focus:ring-0 text-zinc-100 resize-none py-3 pr-12 max-h-[200px] text-base transition-all ${
              isListening ? 'placeholder-red-400/50' : 'placeholder-zinc-500'
            }`}
          />
          
          <div className="absolute right-3 bottom-3 flex gap-2">
            <button
              onClick={handleSubmit}
              disabled={!input.trim() || isLoading}
              className={`p-2 rounded-xl transition-all ${
                input.trim() && !isLoading 
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20 hover:bg-indigo-500' 
                  : 'bg-zinc-800 text-zinc-600'
              }`}
            >
              <Send size={20} />
            </button>
          </div>
        </div>
        <p className="mt-3 text-center text-[10px] text-zinc-600">
          Omni-AI can make mistakes. {config.zenMode && "Zen Mode active: simplified output."}
        </p>
      </div>
    </div>
  );
};

export default ChatInput;
