export type Provider = "openai" | "gemini";

export type Usage = {
  input: number;
  output: number;
  total: number;
};

export type Result = {
  provider: Provider;
  model: string;
  text: string;
  usage: Usage;
  costUsd: number;
  latencyMs: number;
  error?: string;
};

export type CompareResponse = {
  prompt: string;
  systemPrompt?: string;
  results: Result[];
  sessionId: string; // For file saving reference
};

export type CompareRequest = {
  prompt: string;
  systemPrompt?: string;
  settings?: {
    temperature?: number;
    maxOutputTokens?: number;
  };
  saveResults?: boolean;
};

export type ProviderSettings = {
  temperature?: number;
  maxOutputTokens?: number;
  systemPrompt?: string;
};

export type ProviderResult = {
  text: string;
  usage: Usage;
  model: string;
};

// Journaling app specific types
export type JournalCategory =
  | "exercise"
  | "nutrition"
  | "hydration"
  | "sleep"
  | "mood"
  | "work"
  | "social"
  | "health"
  | "finance"
  | "habit"
  | "other";

export type JournalEntry = {
  category: JournalCategory;
  activity: string;
  value?: number;
  unit?: string;
  sentiment?: "positive" | "neutral" | "negative";
  notes?: string;
};

export type ParsedJournalResponse = {
  entries: JournalEntry[];
  summary?: string;
  rawInput: string;
};
