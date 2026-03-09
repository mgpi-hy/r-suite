import Anthropic from '@anthropic-ai/sdk';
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
  apiKey: string,
): Promise<AnalysisResult> {
  const key = cacheKey(req);
  const cached = cache.get(key);
  if (cached) return cached;

  if (!apiKey) {
    throw new Error('API key is required. Set VITE_ANTHROPIC_API_KEY in your .env file or enter it in settings.');
  }

  const client = new Anthropic({
    apiKey,
    dangerouslyAllowBrowser: true,
  });

  try {
    const message = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 8192,
      system: buildSystemPrompt(req.sensitivity),
      messages: [{ role: 'user', content: buildUserMessage(req.text) }],
    });

    const textBlock = message.content.find(b => b.type === 'text');
    if (!textBlock || textBlock.type !== 'text') {
      throw new Error('No text content in API response');
    }

    const result = extractJSON(textBlock.text);

    // Ensure raw_text is set
    if (!result.raw_text) {
      result.raw_text = req.text;
    }

    cache.set(key, result);
    return result;
  } catch (err: unknown) {
    if (err instanceof Anthropic.APIError) {
      if (err.status === 401) {
        throw new Error('Invalid API key. Check your settings.');
      }
      if (err.status === 429) {
        throw new Error('Rate limited. Wait a moment and try again.');
      }
      if (err.status === 529) {
        throw new Error('API is overloaded. Try again shortly.');
      }
      throw new Error(`API error: ${err.message}`);
    }
    throw err;
  }
}
