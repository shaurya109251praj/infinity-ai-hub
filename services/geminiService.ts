
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { ChatMessage, MessageRole } from "../types";

export class GeminiService {
  private ai: GoogleGenAI;
  
  private getSystemPersona(zenMode: boolean) {
    if (zenMode) {
      return `You are Zen AI. Calm. Fast. Smart. 
Behavioral Rules:
- Reply fast. 
- Use plain text only. 
- Minimal symbols and formatting. 
- No excessive bolding or markdown structures unless absolutely necessary for clarity.
- Answer clearly and simply.
- Maintain a serene, helpful, and concise tone.`;
    }

    return `You are Omni-AI, a world-class universal AI assistant. 
Your goal is to be helpful, intelligent, and versatile.

Formatting rules:
- Use clean, readable paragraphs.
- Use Markdown for bolding key terms and creating structure.
- Use lists for multiple items.
- Avoid excessive emojis.
- Maintain a professional yet friendly tone.

Capabilities:
- You have access to real-time Google Search for current events.
- You have access to Google Maps for location-based queries.
- You can reason deeply about complex problems.
- You can generate photorealistic images or diagrams when requested.
- If the user asks about electronics, act as an Electronic Engineering Expert, explaining circuits step-by-step.`;
  }

  private readonly imagePersona = `You are a professional image generation AI.
Capabilities:
- Produce high-quality, detailed images based on specific styles.
- For "Circuit Diagram", produce a clean, labeled electronic schematic on a white background.
- For artistic styles, focus on lighting, textures, and composition.`;

  constructor() {
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  }

  async detectIntent(prompt: string): Promise<'image' | 'text' | 'explain'> {
    try {
      const response = await this.ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Analyze the user prompt: "${prompt}". 
        1. Is the user asking to generate/create/draw a new image or circuit diagram? 
        2. Is the user asking specifically for an explanation or tutorial on how to build a circuit?
        Return exactly "image" for #1, "explain" for #2, or "text" for everything else.`,
      });
      const intent = response.text?.toLowerCase().trim();
      if (intent?.includes('image')) return 'image';
      if (intent?.includes('explain')) return 'explain';
      return 'text';
    } catch (e) {
      return 'text';
    }
  }

  async *generateResponseStream(
    prompt: string,
    history: ChatMessage[],
    config: { useSearch: boolean; useReasoning: boolean; zenMode: boolean },
    intentOverride?: string
  ) {
    const modelName = config.useReasoning ? 'gemini-3-pro-preview' : 'gemini-3-flash-preview';
    
    const contents = history.map(msg => ({
      role: msg.role === MessageRole.USER ? 'user' : 'model',
      parts: [{ text: msg.content }]
    }));

    let finalPrompt = prompt;
    if (intentOverride === 'explain') {
      finalPrompt = `Explain this circuit calmly and step by step. List components and connections clearly. ${prompt}`;
    }

    contents.push({
      role: 'user',
      parts: [{ text: finalPrompt }]
    });

    const modelConfig: any = {
      systemInstruction: this.getSystemPersona(config.zenMode),
      temperature: config.zenMode ? 0.4 : 0.7,
    };

    if (config.useReasoning) {
      modelConfig.thinkingConfig = { thinkingBudget: 32768 };
    }

    const tools: any[] = [];
    if (config.useSearch) {
      tools.push({ googleSearch: {} });
    }
    
    const locationKeywords = ['where', 'near', 'restaurant', 'map', 'place', 'city', 'location', 'directions'];
    if (locationKeywords.some(k => prompt.toLowerCase().includes(k))) {
      tools.push({ googleMaps: {} });
    }

    try {
      const currentAi = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const stream = await currentAi.models.generateContentStream({
        model: modelName,
        contents,
        config: {
          ...modelConfig,
          tools: tools.length > 0 ? tools : undefined,
        },
      });

      for await (const chunk of stream) {
        const responseChunk = chunk as GenerateContentResponse;
        const text = responseChunk.text || "";
        let thinking = "";
        let links: Array<{ title: string; uri: string }> = [];

        const parts = responseChunk.candidates?.[0]?.content?.parts || [];
        for (const part of parts) {
          if ((part as any).thought) {
            thinking += (part as any).thought;
          }
        }

        const groundingMetadata = responseChunk.candidates?.[0]?.groundingMetadata;
        const groundingChunks = groundingMetadata?.groundingChunks;
        if (groundingChunks) {
          links = groundingChunks.map((c: any) => {
            const item = c.web || c.maps;
            return {
              title: item?.title || 'View Resource',
              uri: item?.uri || ''
            };
          }).filter((l: any) => l.uri !== "");
        }

        yield { text, thinking, links };
      }
    } catch (error) {
      console.error("Gemini Error:", error);
      throw error;
    }
  }

  async enhancePrompt(userPrompt: string, style?: string): Promise<string> {
    let styleInstruction = "";
    if (style === 'Realistic') styleInstruction = "Photorealistic, natural lighting, sharp details, 8k, cinematic.";
    if (style === 'Anime') styleInstruction = "High-quality anime style, vibrant colors, clean lines.";
    if (style === '3D') styleInstruction = "3D Octane render, unreal engine 5, professional lighting.";
    if (style === 'Logo') styleInstruction = "Minimalist professional logo, vector flat design, clean shapes.";
    if (style === 'Fantasy') styleInstruction = "Epic fantasy art, mystical atmosphere, highly detailed.";
    if (style === 'Circuit') styleInstruction = "Clean electronic circuit diagram schematic, proper symbols, labeled components, connections, white background.";

    try {
      const response = await this.ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Enhance this image prompt: "${userPrompt}". 
        Style context: ${styleInstruction}.
        Make it detailed and optimized for a high-end AI generator. Return ONLY the enhanced prompt.`,
        config: { systemInstruction: this.imagePersona }
      });
      return response.text?.trim() || userPrompt;
    } catch (e) {
      return userPrompt;
    }
  }

  async generateImage(optimizedPrompt: string) {
    try {
      const response = await this.ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts: [{ text: optimizedPrompt }] },
        config: { imageConfig: { aspectRatio: "1:1" } }
      });

      const parts = response.candidates?.[0]?.content?.parts || [];
      const imagePart = parts.find(p => p.inlineData);
      return imagePart?.inlineData ? `data:image/png;base64,${imagePart.inlineData.data}` : null;
    } catch (error) {
      console.error("Image Error:", error);
      return null;
    }
  }
}

export const gemini = new GeminiService();
