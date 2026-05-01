import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export const generateProductDescription = async (title: string, category: string) => {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Gere uma descrição profissional e persuasiva para um produto digital com o título "${title}" na categoria "${category}". Foque em benefícios e conversão.`,
  });
  return response.text;
};

export const improveDescription = async (currentDescription: string) => {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Melhore a seguinte descrição de produto para torná-la mais persuasiva e profissional, mantendo as informações principais: \n\n${currentDescription}`,
  });
  return response.text;
};

export const suggestProductDetails = async (title: string) => {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Analise o título do produto "${title}" e sugira:
    1. A categoria mais adequada (Software, Curso, Ebook, Templates, Outros).
    2. Até 3 nichos relevantes (Marketing, Programação, Finanças, Educação, Design, Saúde, Negócios).
    3. Um preço sugerido em Meticais (MT) baseado no valor de mercado para este tipo de conteúdo.
    4. Uma estimativa de vendas mensais (baixa, média, alta) e por quê.
    
    Responda em formato JSON.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING },
          niches: { type: Type.ARRAY, items: { type: Type.STRING } },
          suggestedPrice: { type: Type.NUMBER },
          performancePrediction: { type: Type.STRING },
          estimatedSales: { type: Type.STRING }
        },
        required: ["category", "niches", "suggestedPrice", "performancePrediction", "estimatedSales"]
      }
    }
  });
  
  return JSON.parse(response.text || "{}");
};

export const analyzeContentSafety = async (title: string, description: string) => {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Analise se o seguinte produto contém conteúdo proibido, spam ou baixa qualidade:
    Título: ${title}
    Descrição: ${description}
    
    Responda se é seguro ou não, e dê dicas de melhoria.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isSafe: { type: Type.BOOLEAN },
          reason: { type: Type.STRING },
          suggestions: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["isSafe", "reason", "suggestions"]
      }
    }
  });
  
  return JSON.parse(response.text || "{}");
};

export const generateProductCover = async (title: string, category: string) => {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-image",
    contents: {
      parts: [
        { text: `Uma capa profissional e moderna para um produto digital chamado "${title}" da categoria "${category}". Estilo clean, tech, alta resolução.` }
      ]
    },
    config: {
      imageConfig: {
        aspectRatio: "16:9",
        imageSize: "1K"
      }
    }
  });
  
  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  return null;
};

export const chatWithAI = async (message: string, context?: string) => {
  const chat = ai.chats.create({
    model: "gemini-3-flash-preview",
    config: {
      systemInstruction: "Você é um assistente especializado em auxiliar vendedores de uma marketplace digital. Ajude-os a criar produtos melhores, otimizar descrições, sugerir preços e nichos. Seja profissional e encorajador."
    }
  });
  
  const prompt = context ? `Contexto: ${context}\n\nUsuário: ${message}` : message;
  const response = await chat.sendMessage({ message: prompt });
  return response.text;
};
