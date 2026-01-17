import type { Provider } from "./types";

// Prices are per 1M tokens (USD)
type PricingEntry = {
  input: number;  // $ per 1M input tokens
  output: number; // $ per 1M output tokens
};

// Model pricing table - update as pricing changes
const PRICING: Record<Provider, Record<string, PricingEntry>> = {
  openai: {
    // GPT-5.2 (latest)
    "gpt-5.2": { input: 1.75, output: 14.00 },
    // GPT-4o models
    "gpt-4o": { input: 2.50, output: 10.00 },
    "gpt-4o-2024-11-20": { input: 2.50, output: 10.00 },
    "gpt-4o-2024-08-06": { input: 2.50, output: 10.00 },
    "gpt-4o-2024-05-13": { input: 5.00, output: 15.00 },
    "gpt-4o-mini": { input: 0.15, output: 0.60 },
    "gpt-4o-mini-2024-07-18": { input: 0.15, output: 0.60 },
    // GPT-4 Turbo
    "gpt-4-turbo": { input: 10.00, output: 30.00 },
    "gpt-4-turbo-2024-04-09": { input: 10.00, output: 30.00 },
    // GPT-4
    "gpt-4": { input: 30.00, output: 60.00 },
    // o1 models
    "o1": { input: 15.00, output: 60.00 },
    "o1-2024-12-17": { input: 15.00, output: 60.00 },
    "o1-preview": { input: 15.00, output: 60.00 },
    "o1-mini": { input: 3.00, output: 12.00 },
    // Default fallback for OpenAI
    "_default": { input: 1.75, output: 14.00 },
  },
  gemini: {
    // Gemini 3 (latest)
    "gemini-3-pro-preview": { input: 1.25, output: 10.00 },
    // Gemini 2.5
    "gemini-2.5-pro-preview-05-06": { input: 1.25, output: 10.00 },
    "gemini-2.5-pro": { input: 1.25, output: 10.00 },
    // Gemini 2.0
    "gemini-2.0-flash-exp": { input: 0.00, output: 0.00 }, // Free during preview
    "gemini-2.0-flash": { input: 0.10, output: 0.40 },
    // Gemini 1.5 models
    "gemini-1.5-pro": { input: 1.25, output: 5.00 },
    "gemini-1.5-pro-latest": { input: 1.25, output: 5.00 },
    "gemini-1.5-flash": { input: 0.075, output: 0.30 },
    "gemini-1.5-flash-latest": { input: 0.075, output: 0.30 },
    "gemini-1.5-flash-8b": { input: 0.0375, output: 0.15 },
    // Gemini 1.0
    "gemini-1.0-pro": { input: 0.50, output: 1.50 },
    "gemini-pro": { input: 0.50, output: 1.50 },
    // Default fallback for Gemini
    "_default": { input: 1.25, output: 10.00 },
  },
};

/**
 * Calculate the cost in USD for a given model and token usage.
 * Falls back to default pricing for the provider if exact model not found.
 */
export function calcCost(
  model: string,
  provider: Provider,
  inputTokens: number,
  outputTokens: number
): number {
  const providerPricing = PRICING[provider];
  if (!providerPricing) {
    return 0;
  }

  // Try exact model match first, then fallback to default
  const pricing = providerPricing[model] ?? providerPricing["_default"];
  if (!pricing) {
    return 0;
  }

  // Convert from per-1M-tokens to actual cost
  const inputCost = (inputTokens / 1_000_000) * pricing.input;
  const outputCost = (outputTokens / 1_000_000) * pricing.output;

  // Round to 6 decimal places to avoid floating point issues
  return Math.round((inputCost + outputCost) * 1_000_000) / 1_000_000;
}

/**
 * Get pricing info for a model (for display purposes)
 */
export function getPricing(model: string, provider: Provider): PricingEntry | null {
  const providerPricing = PRICING[provider];
  if (!providerPricing) return null;
  return providerPricing[model] ?? providerPricing["_default"] ?? null;
}

/**
 * Format cost as USD string
 */
export function formatCost(cost: number): string {
  if (cost === 0) return "$0.00";
  if (cost < 0.01) return `$${cost.toFixed(6)}`;
  if (cost < 1) return `$${cost.toFixed(4)}`;
  return `$${cost.toFixed(2)}`;
}
