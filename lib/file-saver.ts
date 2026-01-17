import { promises as fs } from "fs";
import path from "path";
import type { Result, Provider } from "./types";

// Output directory for saved results
const OUTPUT_DIR = path.join(process.cwd(), "outputs");

export type SavedSession = {
  sessionId: string;
  timestamp: string;
  prompt: string;
  systemPrompt?: string;
  results: Record<Provider, SavedResult>;
};

export type SavedResult = {
  provider: Provider;
  model: string;
  text: string;
  usage: {
    input: number;
    output: number;
    total: number;
  };
  costUsd: number;
  latencyMs: number;
  error?: string;
};

/**
 * Generate a unique session ID
 */
export function generateSessionId(): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const random = Math.random().toString(36).substring(2, 8);
  return `${timestamp}_${random}`;
}

/**
 * Ensure the output directory exists
 */
async function ensureOutputDir(sessionId: string): Promise<string> {
  const sessionDir = path.join(OUTPUT_DIR, sessionId);
  await fs.mkdir(sessionDir, { recursive: true });
  return sessionDir;
}

/**
 * Save results from all providers for a session
 */
export async function saveSessionResults(
  sessionId: string,
  prompt: string,
  systemPrompt: string | undefined,
  results: Result[]
): Promise<string> {
  const sessionDir = await ensureOutputDir(sessionId);
  const timestamp = new Date().toISOString();

  // Save individual provider files
  for (const result of results) {
    const providerFile = path.join(sessionDir, `${result.provider}.json`);
    const providerData: SavedResult = {
      provider: result.provider,
      model: result.model,
      text: result.text,
      usage: result.usage,
      costUsd: result.costUsd,
      latencyMs: result.latencyMs,
      ...(result.error && { error: result.error }),
    };
    await fs.writeFile(providerFile, JSON.stringify(providerData, null, 2));

    // Also save raw text response for easy reading
    const textFile = path.join(sessionDir, `${result.provider}.txt`);
    const textContent = result.error
      ? `ERROR: ${result.error}`
      : result.text || "(empty response)";
    await fs.writeFile(textFile, textContent);
  }

  // Save session summary
  const summaryFile = path.join(sessionDir, "session.json");
  const resultsRecord: Record<Provider, SavedResult> = {} as Record<Provider, SavedResult>;
  for (const result of results) {
    resultsRecord[result.provider] = {
      provider: result.provider,
      model: result.model,
      text: result.text,
      usage: result.usage,
      costUsd: result.costUsd,
      latencyMs: result.latencyMs,
      ...(result.error && { error: result.error }),
    };
  }

  const session: SavedSession = {
    sessionId,
    timestamp,
    prompt,
    ...(systemPrompt && { systemPrompt }),
    results: resultsRecord,
  };
  await fs.writeFile(summaryFile, JSON.stringify(session, null, 2));

  return sessionDir;
}

/**
 * List all saved sessions
 */
export async function listSessions(): Promise<string[]> {
  try {
    await fs.access(OUTPUT_DIR);
    const entries = await fs.readdir(OUTPUT_DIR, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort()
      .reverse(); // Most recent first
  } catch {
    return [];
  }
}

/**
 * Load a saved session
 */
export async function loadSession(sessionId: string): Promise<SavedSession | null> {
  try {
    const sessionFile = path.join(OUTPUT_DIR, sessionId, "session.json");
    const content = await fs.readFile(sessionFile, "utf-8");
    return JSON.parse(content) as SavedSession;
  } catch {
    return null;
  }
}
