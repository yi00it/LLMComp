"use client";

import { useState, useMemo } from "react";
import type { Result, Provider } from "@/lib/types";

type ResultColumnProps = {
  provider: Provider;
  result?: Result;
  isLoading: boolean;
};

const providerNames: Record<Provider, string> = {
  openai: "OpenAI",
  gemini: "Gemini",
};

function formatCost(cost: number): string {
  if (cost === 0) return "$0.00";
  if (cost < 0.0001) return `$${cost.toFixed(6)}`;
  if (cost < 0.01) return `$${cost.toFixed(4)}`;
  return `$${cost.toFixed(4)}`;
}

function formatLatency(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

function tryParseJSON(text: string): { isJson: boolean; formatted: string; parsed?: unknown } {
  try {
    // Try to find JSON in the response (might have markdown code blocks)
    let jsonStr = text;

    // Remove markdown code blocks if present
    const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      jsonStr = jsonMatch[1].trim();
    }

    const parsed = JSON.parse(jsonStr);
    return {
      isJson: true,
      formatted: JSON.stringify(parsed, null, 2),
      parsed,
    };
  } catch {
    return { isJson: false, formatted: text };
  }
}

export default function ResultColumn({ provider, result, isLoading }: ResultColumnProps) {
  const [copied, setCopied] = useState(false);
  const [showRaw, setShowRaw] = useState(false);

  const parsedResult = useMemo(() => {
    if (!result?.text) return null;
    return tryParseJSON(result.text);
  }, [result?.text]);

  const handleCopy = async () => {
    if (!result?.text) return;

    try {
      // Copy formatted JSON if available, otherwise raw text
      const textToCopy = parsedResult?.isJson ? parsedResult.formatted : result.text;
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  // Extract entry count from parsed JSON
  const entryCount = useMemo(() => {
    if (!parsedResult?.isJson || !parsedResult.parsed) return null;
    const p = parsedResult.parsed as { entries?: unknown[] };
    if (Array.isArray(p.entries)) {
      return p.entries.length;
    }
    return null;
  }, [parsedResult]);

  return (
    <div
      className={`flex flex-col bg-zinc-900 rounded-lg border-t-2 overflow-hidden provider-${provider}`}
    >
      {/* Header */}
      <div className="p-4 border-b border-zinc-800">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className={`provider-badge px-2 py-1 rounded text-sm font-medium`}>
              {providerNames[provider]}
            </span>
            {parsedResult?.isJson && (
              <span className="px-1.5 py-0.5 rounded text-[10px] bg-green-900/50 text-green-400 border border-green-800">
                JSON
              </span>
            )}
            {entryCount !== null && (
              <span className="text-[10px] text-zinc-500">
                {entryCount} entries
              </span>
            )}
          </div>
          {result && !result.error && (
            <div className="flex gap-1">
              {parsedResult?.isJson && (
                <button
                  onClick={() => setShowRaw(!showRaw)}
                  className="text-xs px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 transition-colors text-zinc-400 hover:text-zinc-200"
                  title={showRaw ? "Show formatted" : "Show raw"}
                >
                  {showRaw ? "Fmt" : "Raw"}
                </button>
              )}
              <button
                onClick={handleCopy}
                className="text-xs px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 transition-colors text-zinc-400 hover:text-zinc-200"
                title="Copy response"
              >
                {copied ? "Copied!" : "Copy"}
              </button>
            </div>
          )}
        </div>

        {/* Stats */}
        {isLoading ? (
          <div className="space-y-2">
            <div className="h-4 bg-zinc-800 rounded loading-pulse w-3/4"></div>
            <div className="h-4 bg-zinc-800 rounded loading-pulse w-1/2"></div>
          </div>
        ) : result ? (
          result.error ? (
            <div className="text-red-400 text-sm">Error</div>
          ) : (
            <div className="space-y-1 text-xs text-zinc-400">
              <div className="flex justify-between">
                <span>Model:</span>
                <span className="text-zinc-300 font-mono truncate max-w-[150px]" title={result.model}>
                  {result.model}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Tokens:</span>
                <span className="text-zinc-300 font-mono">
                  {result.usage.input}/{result.usage.output}/{result.usage.total}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Cost:</span>
                <span className="text-green-400 font-mono">{formatCost(result.costUsd)}</span>
              </div>
              <div className="flex justify-between">
                <span>Latency:</span>
                <span className="text-zinc-300 font-mono">{formatLatency(result.latencyMs)}</span>
              </div>
            </div>
          )
        ) : (
          <div className="text-xs text-zinc-500">Waiting for input...</div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 p-4 overflow-auto result-content min-h-[200px] max-h-[500px]">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-zinc-500 loading-pulse">Loading...</div>
          </div>
        ) : result ? (
          result.error ? (
            <div className="text-red-400 text-sm whitespace-pre-wrap">
              {result.error}
            </div>
          ) : parsedResult?.isJson && !showRaw ? (
            <pre className="text-zinc-200 text-xs font-mono whitespace-pre-wrap leading-relaxed">
              <code>{parsedResult.formatted}</code>
            </pre>
          ) : (
            <div className="text-zinc-200 text-sm whitespace-pre-wrap leading-relaxed">
              {result.text || <span className="text-zinc-500 italic">No response</span>}
            </div>
          )
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="text-zinc-600 text-sm">Enter a prompt and click Run</div>
          </div>
        )}
      </div>
    </div>
  );
}
