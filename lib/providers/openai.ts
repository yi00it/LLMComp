import OpenAI from "openai";
import type { ProviderResult, ProviderSettings } from "../types";
import type { ResponseInputItem } from "openai/resources/responses/responses";

// Default model - can be changed here
const DEFAULT_MODEL = "gpt-5.2";

let client: OpenAI | null = null;

function getClient(): OpenAI {
  if (!client) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error("OPENAI_API_KEY environment variable is not set");
    }
    client = new OpenAI({ apiKey });
  }
  return client;
}

export async function runOpenAI(
  prompt: string,
  settings: ProviderSettings
): Promise<ProviderResult> {
  const openai = getClient();
  const model = DEFAULT_MODEL;

  // Build input with optional system prompt
  let input: string | ResponseInputItem[];

  if (settings.systemPrompt) {
    // Use conversation format when system prompt is provided
    input = [
      {
        type: "message" as const,
        role: "system" as const,
        content: settings.systemPrompt,
      },
      {
        type: "message" as const,
        role: "user" as const,
        content: prompt,
      },
    ];
  } else {
    input = prompt;
  }

  // Use the Responses API
  const response = await openai.responses.create({
    model,
    input,
    ...(settings.temperature !== undefined && { temperature: settings.temperature }),
    ...(settings.maxOutputTokens !== undefined && { max_output_tokens: settings.maxOutputTokens }),
  });

  // Extract text from the response
  // The Responses API returns output as an array of content items
  let text = "";
  if (response.output) {
    for (const item of response.output) {
      if (item.type === "message" && item.content) {
        for (const content of item.content) {
          if (content.type === "output_text") {
            text += content.text;
          }
        }
      }
    }
  }

  // Extract usage from response
  const usage = {
    input: response.usage?.input_tokens ?? 0,
    output: response.usage?.output_tokens ?? 0,
    total: (response.usage?.input_tokens ?? 0) + (response.usage?.output_tokens ?? 0),
  };

  return {
    text: text.trim(),
    usage,
    model: response.model ?? model,
  };
}

// Export model name for configuration
export const OPENAI_MODEL = DEFAULT_MODEL;
