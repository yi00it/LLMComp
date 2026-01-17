"use client";

import { useState } from "react";
import type { Provider, Result, CompareResponse } from "@/lib/types";
import { JOURNALING_SYSTEM_PROMPT, EXAMPLE_PROMPTS, ALTERNATIVE_SYSTEM_PROMPTS } from "@/lib/journaling-prompts";
import ResultColumn from "@/components/ResultColumn";

const PROVIDERS: Provider[] = ["openai", "gemini"];

type SystemPromptPreset = "detailed" | "concise" | "minimal" | "custom";

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [systemPrompt, setSystemPrompt] = useState(JOURNALING_SYSTEM_PROMPT);
  const [systemPromptPreset, setSystemPromptPreset] = useState<SystemPromptPreset>("detailed");
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<Record<Provider, Result | undefined>>({
    openai: undefined,
    gemini: undefined,
  });
  const [error, setError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [showSystemPrompt, setShowSystemPrompt] = useState(false);

  const handlePresetChange = (preset: SystemPromptPreset) => {
    setSystemPromptPreset(preset);
    if (preset === "detailed") {
      setSystemPrompt(ALTERNATIVE_SYSTEM_PROMPTS.detailed);
    } else if (preset === "concise") {
      setSystemPrompt(ALTERNATIVE_SYSTEM_PROMPTS.concise);
    } else if (preset === "minimal") {
      setSystemPrompt(ALTERNATIVE_SYSTEM_PROMPTS.minimal);
    }
    // "custom" keeps the current text
  };

  const handleExampleClick = (exampleText: string) => {
    setPrompt(exampleText);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt) {
      setError("Please enter a prompt");
      return;
    }

    setIsLoading(true);
    setError(null);
    setSessionId(null);
    setResults({
      openai: undefined,
      gemini: undefined,
    });

    try {
      const response = await fetch("/api/compare", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: trimmedPrompt,
          systemPrompt: systemPrompt.trim() || undefined,
          saveResults: true,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Request failed with status ${response.status}`);
      }

      const data: CompareResponse = await response.json();

      const newResults: Record<Provider, Result | undefined> = {
        openai: undefined,
        gemini: undefined,
      };

      for (const result of data.results) {
        newResults[result.provider] = result;
      }

      setResults(newResults);
      setSessionId(data.sessionId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-white mb-2">LLM Compare - Journal Parser Evaluation</h1>
          <p className="text-zinc-400 text-sm">
            Test how different LLMs parse casual journal entries into structured data
          </p>
        </div>

        {/* System Prompt Section */}
        <div className="mb-6 bg-zinc-900 rounded-lg border border-zinc-800 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowSystemPrompt(!showSystemPrompt)}
            className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-zinc-800/50 transition-colors"
          >
            <span className="text-sm font-medium text-zinc-300">
              System Prompt (Journaling Parser Instructions)
            </span>
            <span className="text-zinc-500">{showSystemPrompt ? "▼" : "▶"}</span>
          </button>

          {showSystemPrompt && (
            <div className="px-4 pb-4 border-t border-zinc-800">
              {/* Preset buttons */}
              <div className="flex gap-2 mt-3 mb-3">
                {(["detailed", "concise", "minimal", "custom"] as const).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handlePresetChange(preset)}
                    className={`px-3 py-1.5 text-xs rounded-md transition-colors ${
                      systemPromptPreset === preset
                        ? "bg-blue-600 text-white"
                        : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
                    }`}
                  >
                    {preset.charAt(0).toUpperCase() + preset.slice(1)}
                  </button>
                ))}
              </div>

              <textarea
                value={systemPrompt}
                onChange={(e) => {
                  setSystemPrompt(e.target.value);
                  setSystemPromptPreset("custom");
                }}
                rows={10}
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-300 text-sm font-mono placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-y"
                placeholder="Enter system prompt..."
              />
              <p className="mt-2 text-xs text-zinc-500">
                This prompt instructs the LLM how to parse journal entries. The default is optimized for structured JSON output.
              </p>
            </div>
          )}
        </div>

        {/* Example Prompts */}
        <div className="mb-6">
          <div className="text-sm font-medium text-zinc-400 mb-2">Example journal entries (click to use):</div>
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_PROMPTS.map((example, index) => (
              <button
                key={index}
                type="button"
                onClick={() => handleExampleClick(example.text)}
                disabled={isLoading}
                className="px-3 py-1.5 text-xs bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-zinc-300 rounded-md transition-colors border border-zinc-700"
              >
                {example.label}
              </button>
            ))}
          </div>
        </div>

        {/* Input Form */}
        <form onSubmit={handleSubmit} className="mb-8">
          <div className="space-y-4">
            {/* Prompt textarea */}
            <div>
              <label htmlFor="prompt" className="block text-sm font-medium text-zinc-300 mb-2">
                User Journal Entry
              </label>
              <textarea
                id="prompt"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Enter a casual journal entry like: ran 15 miles today, had 3 coffees, skipped lunch..."
                rows={3}
                className="w-full px-4 py-3 bg-zinc-900 border border-zinc-700 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-y"
                disabled={isLoading}
              />
            </div>

            {/* Submit button */}
            <button
              type="submit"
              disabled={isLoading || !prompt.trim()}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-700 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-zinc-900"
            >
              {isLoading ? "Running..." : "Run Comparison"}
            </button>
          </div>

          {/* Error message */}
          {error && (
            <div className="mt-4 p-3 bg-red-900/50 border border-red-700 rounded-lg text-red-300 text-sm">
              {error}
            </div>
          )}

          {/* Session ID / Saved location */}
          {sessionId && (
            <div className="mt-4 p-3 bg-green-900/30 border border-green-800 rounded-lg text-green-300 text-sm">
              <span className="font-medium">Results saved!</span>
              <span className="ml-2 font-mono text-xs text-green-400">outputs/{sessionId}/</span>
              <p className="mt-1 text-xs text-green-400/70">
                Each provider&apos;s response saved to separate .json and .txt files
              </p>
            </div>
          )}
        </form>

        {/* Results Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PROVIDERS.map((provider) => (
            <ResultColumn
              key={provider}
              provider={provider}
              result={results[provider]}
              isLoading={isLoading}
            />
          ))}
        </div>

        {/* Footer */}
        <footer className="mt-8 text-center text-zinc-600 text-xs space-y-1">
          <p>Token counts shown as: input / output / total</p>
          <p>Results automatically saved to <code className="text-zinc-500">outputs/</code> directory</p>
        </footer>
      </div>
    </main>
  );
}
