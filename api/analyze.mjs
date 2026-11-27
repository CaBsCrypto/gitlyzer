import { GoogleGenAI } from '@google/genai';
import { SYSTEM_INSTRUCTION } from '../server/analysis-contract.mjs';
import { createAnalysisHandler } from '../server/analysis-handler.mjs';

export default createAnalysisHandler({
  generate: async ({ apiKey, model, contents }) => {
    const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 25000 } });
    return ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        maxOutputTokens: 4096,
        temperature: 0.2,
      },
    });
  },
});
