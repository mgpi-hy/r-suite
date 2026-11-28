import { completeText, getModelConfig, modelConfigKey } from '../../../shared/model-client.ts';
import type { AnalysisRequest, AnalysisResult } from './types.ts';
import { buildSystemPrompt, buildUserMessage } from './prompt.ts';

const cache = new Map<string, AnalysisResult>();

function cacheKey(req: AnalysisRequest): string {
  return JSON.stringify({ text: req.text, sensitivity: req.sensitivity });
}

function extractJSON(raw: string): AnalysisResult {
  // Try direct parse
  try {
    return JSON.parse(raw);
  } catch { /* continue */ }

  // Try extracting from markdown code block
  const codeBlockMatch = raw.match(/```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/);
  if (codeBlockMatch) {
    try {
      return JSON.parse(codeBlockMatch[1]);
    } catch { /* continue */ }
  }

  // Try brace-match fallback
  const firstBrace = raw.indexOf('{');
  const lastBrace = raw.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      return JSON.parse(raw.substring(firstBrace, lastBrace + 1));
    } catch { /* continue */ }
  }

  throw new Error('Failed to parse analysis response as JSON');
}

export async function analyzeText(
  req: AnalysisRequest,
): Promise<AnalysisResult> {
  const config = getModelConfig('rhetor', import.meta.env?.VITE_ANTHROPIC_API_KEY ?? '');
  const key = modelConfigKey(config) + cacheKey(req);
  const cached = cache.get(key);
  if (cached) return cached;

  const raw = await completeText(config, buildSystemPrompt(req.sensitivity), buildUserMessage(req.text), 8192);
  const result = extractJSON(raw);
  if (!Array.isArray(result.annotations) || !result.summary) throw new Error('Model response is missing annotations or summary. Try a model with stronger JSON support.');
  result.raw_text = req.text;
  cache.set(key, result);
  return result;
}
