import { NextRequest, NextResponse } from "next/server";
import type { Provider, Result, CompareResponse, CompareRequest, ProviderSettings } from "@/lib/types";
import { calcCost } from "@/lib/pricing";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { runOpenAI } from "@/lib/providers/openai";
import { runGemini } from "@/lib/providers/gemini";
import { generateSessionId, saveSessionResults } from "@/lib/file-saver";

// Per-provider timeout in milliseconds
const PROVIDER_TIMEOUT = 25000;

// Maximum prompt length (characters)
const MAX_PROMPT_LENGTH = 32000;

// Maximum system prompt length (characters)
const MAX_SYSTEM_PROMPT_LENGTH = 16000;

// Validation constants
const MIN_TEMPERATURE = 0;
const MAX_TEMPERATURE = 2;
const MIN_MAX_TOKENS = 1;
const MAX_MAX_TOKENS = 16384;

type ProviderFunction = (prompt: string, settings: ProviderSettings) => Promise<{
  text: string;
  usage: { input: number; output: number; total: number };
  model: string;
}>;

const providers: Record<Provider, ProviderFunction> = {
  openai: runOpenAI,
  gemini: runGemini,
};

function validateRequest(body: unknown): { valid: true; data: CompareRequest } | { valid: false; error: string } {
  if (!body || typeof body !== "object") {
    return { valid: false, error: "Invalid request body" };
  }

  const req = body as Record<string, unknown>;

  // Validate prompt
  if (typeof req.prompt !== "string") {
    return { valid: false, error: "Prompt is required and must be a string" };
  }

  const prompt = req.prompt.trim();
  if (prompt.length === 0) {
    return { valid: false, error: "Prompt cannot be empty" };
  }

  if (prompt.length > MAX_PROMPT_LENGTH) {
    return { valid: false, error: `Prompt exceeds maximum length of ${MAX_PROMPT_LENGTH} characters` };
  }

  // Validate system prompt if provided
  let systemPrompt: string | undefined;
  if (req.systemPrompt !== undefined) {
    if (typeof req.systemPrompt !== "string") {
      return { valid: false, error: "System prompt must be a string" };
    }
    systemPrompt = req.systemPrompt.trim();
    if (systemPrompt.length > MAX_SYSTEM_PROMPT_LENGTH) {
      return { valid: false, error: `System prompt exceeds maximum length of ${MAX_SYSTEM_PROMPT_LENGTH} characters` };
    }
    if (systemPrompt.length === 0) {
      systemPrompt = undefined;
    }
  }

  // Validate settings if provided
  let settings: CompareRequest["settings"] = undefined;
  if (req.settings !== undefined) {
    if (typeof req.settings !== "object" || req.settings === null) {
      return { valid: false, error: "Settings must be an object" };
    }

    const s = req.settings as Record<string, unknown>;
    settings = {};

    if (s.temperature !== undefined) {
      if (typeof s.temperature !== "number" || isNaN(s.temperature)) {
        return { valid: false, error: "Temperature must be a number" };
      }
      if (s.temperature < MIN_TEMPERATURE || s.temperature > MAX_TEMPERATURE) {
        return { valid: false, error: `Temperature must be between ${MIN_TEMPERATURE} and ${MAX_TEMPERATURE}` };
      }
      settings.temperature = s.temperature;
    }

    if (s.maxOutputTokens !== undefined) {
      if (typeof s.maxOutputTokens !== "number" || !Number.isInteger(s.maxOutputTokens)) {
        return { valid: false, error: "maxOutputTokens must be an integer" };
      }
      if (s.maxOutputTokens < MIN_MAX_TOKENS || s.maxOutputTokens > MAX_MAX_TOKENS) {
        return { valid: false, error: `maxOutputTokens must be between ${MIN_MAX_TOKENS} and ${MAX_MAX_TOKENS}` };
      }
      settings.maxOutputTokens = s.maxOutputTokens;
    }
  }

  // Validate saveResults flag
  let saveResults = true; // Default to true
  if (req.saveResults !== undefined) {
    if (typeof req.saveResults !== "boolean") {
      return { valid: false, error: "saveResults must be a boolean" };
    }
    saveResults = req.saveResults;
  }

  return {
    valid: true,
    data: { prompt, systemPrompt, settings, saveResults },
  };
}

async function runProviderWithTimeout(
  provider: Provider,
  prompt: string,
  settings: ProviderSettings
): Promise<Result> {
  const startTime = Date.now();

  try {
    // Create a promise that rejects after timeout
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error("Request timed out")), PROVIDER_TIMEOUT);
    });

    // Race between the provider call and timeout
    const result = await Promise.race([
      providers[provider](prompt, settings),
      timeoutPromise,
    ]);

    const latencyMs = Date.now() - startTime;
    const costUsd = calcCost(result.model, provider, result.usage.input, result.usage.output);

    return {
      provider,
      model: result.model,
      text: result.text,
      usage: result.usage,
      costUsd,
      latencyMs,
    };
  } catch (error) {
    const latencyMs = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : "Unknown error";

    return {
      provider,
      model: "unknown",
      text: "",
      usage: { input: 0, output: 0, total: 0 },
      costUsd: 0,
      latencyMs,
      error: errorMessage,
    };
  }
}

export async function POST(request: NextRequest) {
  // Rate limiting
  const clientId = getClientIdentifier(request.headers);
  const rateLimit = checkRateLimit(clientId);

  if (!rateLimit.success) {
    return NextResponse.json(
      {
        error: "Rate limit exceeded",
        retryAfterMs: rateLimit.retryAfterMs,
      },
      {
        status: 429,
        headers: {
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": rateLimit.resetAt.toString(),
          "Retry-After": Math.ceil((rateLimit.retryAfterMs ?? 0) / 1000).toString(),
        },
      }
    );
  }

  // Parse and validate request body
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const validation = validateRequest(body);
  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const { prompt, systemPrompt, settings, saveResults } = validation.data;
  const providerSettings: ProviderSettings = {
    ...settings,
    systemPrompt,
  };

  // Generate session ID for this comparison
  const sessionId = generateSessionId();

  // Run all providers in parallel with Promise.allSettled
  const providerNames: Provider[] = ["openai", "gemini"];
  const promises = providerNames.map((provider) =>
    runProviderWithTimeout(provider, prompt, providerSettings)
  );

  const results = await Promise.allSettled(promises);

  // Extract results, handling any unexpected rejections
  const finalResults: Result[] = results.map((result, index) => {
    if (result.status === "fulfilled") {
      return result.value;
    }

    // This shouldn't happen since runProviderWithTimeout catches errors,
    // but handle it just in case
    return {
      provider: providerNames[index],
      model: "unknown",
      text: "",
      usage: { input: 0, output: 0, total: 0 },
      costUsd: 0,
      latencyMs: 0,
      error: result.reason instanceof Error ? result.reason.message : "Unknown error",
    };
  });

  // Save results to files if enabled
  if (saveResults) {
    try {
      await saveSessionResults(sessionId, prompt, systemPrompt, finalResults);
    } catch (saveError) {
      // Log error but don't fail the request
      console.error("Failed to save session results:", saveError);
    }
  }

  const response: CompareResponse = {
    prompt,
    ...(systemPrompt && { systemPrompt }),
    results: finalResults,
    sessionId,
  };

  return NextResponse.json(response, {
    headers: {
      "X-RateLimit-Remaining": rateLimit.remaining.toString(),
      "X-RateLimit-Reset": rateLimit.resetAt.toString(),
    },
  });
}
