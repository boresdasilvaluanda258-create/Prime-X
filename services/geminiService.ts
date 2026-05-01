import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.API_KEY || ''; 
const ai = new GoogleGenAI({ apiKey });

export const generateProductDescription = async (title: string, category: string, keywords: string): Promise<string> => {
  if (!apiKey) return "Chave da API ausente. Configure seu ambiente.";
  
  try {
    const prompt = `
      Crie uma descrição de produto atraente, profissional e otimizada para SEO para um marketplace digital chamado "Prime X".
      
      Título do Produto: ${title}
      Categoria: ${category}
      Palavras-chave/Recursos: ${keywords}
      
      A descrição deve ter cerca de 100-150 palavras, destacando os benefícios e convencendo o usuário a comprar.
      Responda em PORTUGUÊS.
      Formate como texto simples.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });

    return response.text || "Não foi possível gerar a descrição.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Erro ao gerar conteúdo via IA. Tente novamente manualmente.";
  }
};

export const searchProductsWithAi = async (query: string, products: any[]): Promise<{ justification: string; suggestedProductIds: string[] }> => {
    if (!apiKey) return { justification: "Chave da API ausente.", suggestedProductIds: [] };

    try {
        const productContext = products.map(p => ({
            id: p.id,
            title: p.title,
            category: p.category,
            description: p.description,
            price: p.price,
            rating: p.rating
        }));

        const prompt = `
        Você é o motor de busca inteligente do Prime X. 
        Analise a consulta do usuário e o catálogo de produtos abaixo para encontrar as melhores correspondências.
        
        Catálogo:
        ${JSON.stringify(productContext)}

        Consulta: "${query}"

        Retorne um objeto JSON com:
        1. "justification": Uma breve explicação (em Português) de porque esses produtos foram escolhidos ou uma resposta amigável se nada for encontrado.
        2. "suggestedProductIds": Um array de strings com os IDs dos produtos mais relevantes (máximo 4).

        Se nenhum produto for relevante, retorne um array vazio em "suggestedProductIds" e explique o porquê na "justification".
        `;

        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: "OBJECT",
                    properties: {
                        justification: { type: "STRING" },
                        suggestedProductIds: { 
                            type: "ARRAY",
                            items: { type: "STRING" }
                        }
                    },
                    required: ["justification", "suggestedProductIds"]
                }
            }
        });

        const result = JSON.parse(response.text || '{}');
        return {
            justification: result.justification || "Aqui estão alguns produtos que podem interessar você.",
            suggestedProductIds: result.suggestedProductIds || []
        };
    } catch (error) {
        console.error("Gemini Search Error:", error);
        return { justification: "Erro ao processar pesquisa inteligente.", suggestedProductIds: [] };
    }
}

export const askAiAssistant = async (query: string, contextProducts: string): Promise<string> => {
    if (!apiKey) return "Chave da API ausente.";

    try {
        const prompt = `
        Você é o "Prime Bot", um assistente de compras útil para o Prime X, um marketplace digital.
        
        Contexto dos Produtos Disponíveis:
        ${contextProducts}

        Pergunta do Usuário: "${query}"

        Recomende produtos do contexto se eles corresponderem. Se não, dê conselhos gerais relacionados a software digital e cursos. 
        Mantenha a resposta curta, útil e amigável.
        Responda sempre em PORTUGUÊS.
        `;

        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: prompt,
        });

        return response.text || "Não tenho certeza de como ajudar com isso.";
    } catch (error) {
        console.error("Gemini Chat Error:", error);
        return "Estou com problemas para conectar ao meu cérebro agora.";
    }
}
