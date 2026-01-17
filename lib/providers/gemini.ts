import { GoogleGenerativeAI } from "@google/generative-ai";
import type { ProviderResult, ProviderSettings } from "../types";

// Default model - can be changed here
const DEFAULT_MODEL = "gemini-3-pro-preview";

let client: GoogleGenerativeAI | null = null;

function getClient(): GoogleGenerativeAI {
  if (!client) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is not set");
    }
    client = new GoogleGenerativeAI(apiKey);
  }
  return client;
}

export async function runGemini(
  prompt: string,
  settings: ProviderSettings
): Promise<ProviderResult> {
  const genAI = getClient();
  const model = DEFAULT_MODEL;

  // Get the generative model with optional system instruction
  const generativeModel = genAI.getGenerativeModel({
    model,
    generationConfig: {
      ...(settings.temperature !== undefined && { temperature: settings.temperature }),
      ...(settings.maxOutputTokens !== undefined && { maxOutputTokens: settings.maxOutputTokens }),
    },
    ...(settings.systemPrompt && { systemInstruction: settings.systemPrompt }),
  });

  // Generate content
  const result = await generativeModel.generateContent(prompt);
  const response = result.response;

  // Extract text
  const text = response.text();

  // Extract usage metadata if available
  // Gemini may not always provide token counts
  const usageMetadata = response.usageMetadata;
  const usage = {
    input: usageMetadata?.promptTokenCount ?? 0,
    output: usageMetadata?.candidatesTokenCount ?? 0,
    total: usageMetadata?.totalTokenCount ?? 0,
  };

  return {
    text: text.trim(),
    usage,
    model,
  };
}

// Export model name for configuration
export const GEMINI_MODEL = DEFAULT_MODEL;
