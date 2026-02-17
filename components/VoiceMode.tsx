
// Added React import to fix 'Cannot find namespace React' error when using React.FC
import React, { useEffect, useRef, useState } from 'react';
import { GoogleGenAI, Modality, LiveServerMessage } from '@google/genai';
import { X, Mic, Volume2 } from 'lucide-react';

interface Props {
  onClose: () => void;
}

const VoiceMode: React.FC<Props> = ({ onClose }) => {
  const [isActive, setIsActive] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const sessionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const decode = (base64: string) => {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  };

  const encode = (bytes: Uint8Array) => {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  };

  const decodeAudioData = async (
    data: Uint8Array,
    ctx: AudioContext,
    sampleRate: number,
    numChannels: number,
  ): Promise<AudioBuffer> => {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length / numChannels;
    const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

    for (let channel = 0; channel < numChannels; channel++) {
      const channelData = buffer.getChannelData(channel);
      for (let i = 0; i < frameCount; i++) {
        channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
      }
    }
    return buffer;
  };

  const startSession = async () => {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      const outputNode = outputCtx.createGain();
      outputNode.connect(outputCtx.destination);
      audioContextRef.current = outputCtx;
      
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        callbacks: {
          onopen: () => {
            setIsActive(true);
            const source = inputCtx.createMediaStreamSource(stream);
            const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
            
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const l = inputData.length;
              const int16 = new Int16Array(l);
              for (let i = 0; i < l; i++) {
                int16[i] = inputData[i] * 32768;
              }
              const pcmBlob = {
                data: encode(new Uint8Array(int16.buffer)),
                mimeType: 'audio/pcm;rate=16000',
              };
              
              sessionPromise.then(session => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };
            
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputCtx.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            const audioData = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (audioData) {
              setIsSpeaking(true);
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
              const audioBuffer = await decodeAudioData(decode(audioData), outputCtx, 24000, 1);
              const source = outputCtx.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(outputNode);
              
              source.addEventListener('ended', () => {
                sourcesRef.current.delete(source);
                if (sourcesRef.current.size === 0) setIsSpeaking(false);
              });

              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              sourcesRef.current.add(source);
            }

            if (message.serverContent?.interrupted) {
              for (const source of sourcesRef.current.values()) {
                try { source.stop(); } catch(e) {}
              }
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
              setIsSpeaking(false);
            }
          },
          onerror: (e) => console.error("Live Error", e),
          onclose: () => setIsActive(false),
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          systemInstruction: `You are a conversational AI assistant.

Formatting rules (VERY IMPORTANT):
- Do NOT use markdown.
- Do NOT use headings.
- Do NOT use #, *, -, bullets, numbering, or special formatting.
- Do NOT use emojis unless the user asks.
- Write only in plain text paragraphs.
- Answers should look like normal human chat messages.

Behavior:
- Answer clearly and naturally.
- Keep responses clean and readable.
- Use simple sentences and spacing.
- Respond in the same language as the user.
- Speak naturally and maximize helpfulness.`,
        }
      });

      sessionRef.current = await sessionPromise;
    } catch (err) {
      console.error("Failed to start voice session", err);
    }
  };

  useEffect(() => {
    startSession();
    return () => {
      if (sessionRef.current) {
        sessionRef.current.close();
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-[#0b0b0b]/95 backdrop-blur-2xl flex flex-col items-center justify-center p-6 animate-in fade-in duration-300">
      <button 
        onClick={onClose}
        className="absolute top-8 right-8 p-3 bg-zinc-800/50 rounded-full border border-white/10 text-zinc-400 hover:text-white transition-all"
      >
        <X size={24} />
      </button>

      <div className="flex flex-col items-center gap-12 text-center">
        <div className="relative">
          <div className={`w-48 h-48 rounded-full flex items-center justify-center transition-all duration-700 ${
            isSpeaking ? 'bg-indigo-500/20 scale-110 shadow-[0_0_80px_rgba(79,70,229,0.3)]' : 'bg-zinc-900 border border-white/5'
          }`}>
            {isActive ? (
              <div className="flex items-center gap-1">
                {[...Array(5)].map((_, i) => (
                  <div 
                    key={i} 
                    className={`w-1.5 rounded-full bg-indigo-500 transition-all duration-300 ${
                      isSpeaking ? 'animate-pulse' : 'h-2'
                    }`} 
                    style={{ height: isSpeaking ? `${20 + Math.random() * 40}px` : '8px', animationDelay: `${i * 100}ms` }}
                  />
                ))}
              </div>
            ) : (
              <div className="text-zinc-600">Connecting...</div>
            )}
          </div>
          
          {isSpeaking && (
            <div className="absolute -inset-8 -z-10 animate-ping opacity-20">
               <div className="w-full h-full rounded-full border-2 border-indigo-500" />
            </div>
          )}
        </div>

        <div className="space-y-4">
          <h2 className="text-3xl font-medium text-white">
            {isSpeaking ? 'Omni-AI is speaking' : isActive ? 'Listening...' : 'Connecting to Omni-AI'}
          </h2>
          <p className="text-zinc-500 text-lg max-w-sm">
            Talk to Omni-AI naturally. Ask questions, brainstorm ideas, or just chat.
          </p>
        </div>

        <div className="flex items-center gap-6 mt-8">
          <div className="flex flex-col items-center gap-2">
            <div className={`p-4 rounded-full ${isActive ? 'bg-zinc-800 text-emerald-400' : 'bg-zinc-900 text-zinc-600'}`}>
              <Mic size={24} />
            </div>
            <span className="text-xs text-zinc-500">Mic Active</span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <div className={`p-4 rounded-full ${isSpeaking ? 'bg-zinc-800 text-indigo-400' : 'bg-zinc-900 text-zinc-600'}`}>
              <Volume2 size={24} />
            </div>
            <span className="text-xs text-zinc-500">Speaker Output</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VoiceMode;
