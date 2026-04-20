export interface ModelPricing {
  inputPerMTok: number;
  outputPerMTok: number;
}

// Static pricing reference. Update when providers change rates.
// Values in USD per 1M tokens.
export const PRICING: Record<string, ModelPricing> = {
  // Gemini 2.5
  "gemini-2.5-flash": { inputPerMTok: 0.3, outputPerMTok: 2.5 },
  "gemini-2.5-pro": { inputPerMTok: 1.25, outputPerMTok: 10.0 },
  // OpenAI — verify current rates before trusting cost reports
  "gpt-4o": { inputPerMTok: 2.5, outputPerMTok: 10.0 },
  "gpt-5": { inputPerMTok: 1.25, outputPerMTok: 10.0 },
  "gpt-5.4": { inputPerMTok: 1.25, outputPerMTok: 10.0 },
};

export function estimateCostUsd(
  model: string,
  inputTokens: number,
  outputTokens: number,
): number | undefined {
  const p = PRICING[model];
  if (!p) return undefined;
  return (inputTokens / 1_000_000) * p.inputPerMTok + (outputTokens / 1_000_000) * p.outputPerMTok;
}
