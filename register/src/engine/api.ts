// Register Engine API Client
// Handles Anthropic API calls for content adaptation

import Anthropic from "@anthropic-ai/sdk";
import type { AdaptationRequest, AdaptationResponse } from "./types";
import { buildSystemPrompt, buildUserMessage } from "./prompt";
import { validateRequest } from "./validation";

// Simple session cache keyed on serialized request
const cache = new Map<string, AdaptationResponse>();

function cacheKey(request: AdaptationRequest): string {
  return JSON.stringify({
    content: request.content,
    contentType: request.contentType,
    gradeLevel: request.gradeLevel,
    audienceAge: request.audienceAge,
    skills: [...request.skills].sort(),
    teacherNotes: request.teacherNotes ?? "",
  });
}

function parseResponseJSON(text: string): AdaptationResponse {
  // Try direct parse first
  try {
    return JSON.parse(text) as AdaptationResponse;
  } catch {
    // Try extracting JSON from markdown code block
    const codeBlockMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/);
    if (codeBlockMatch) {
      return JSON.parse(codeBlockMatch[1]) as AdaptationResponse;
    }
    // Try finding the first { ... } block
    const braceMatch = text.match(/\{[\s\S]*\}/);
    if (braceMatch) {
      return JSON.parse(braceMatch[0]) as AdaptationResponse;
    }
    throw new Error("Could not extract valid JSON from the model response.");
  }
}

function makeErrorResponse(errorMessage: string): AdaptationResponse {
  return {
    adapted_content: "",
    adaptation_notes: [],
    readability_metrics: {
      estimated_original_grade_level: 0,
      estimated_adapted_grade_level: 0,
    },
    warnings: [errorMessage],
  };
}

export async function adaptContent(
  request: AdaptationRequest
): Promise<AdaptationResponse> {
  // Check cache
  const key = cacheKey(request);
  const cached = cache.get(key);
  if (cached) {
    return cached;
  }

  // Validate
  const validation = validateRequest(request);
  if (!validation.valid) {
    return makeErrorResponse(
      `Validation failed: ${validation.errors.join("; ")}`
    );
  }

  // Build prompts
  const systemPrompt = buildSystemPrompt(request);
  const userMessage = buildUserMessage(request);

  try {
    const apiKey = import.meta.env.VITE_ANTHROPIC_API_KEY as string | undefined;
    if (!apiKey) {
      return makeErrorResponse(
        "Missing API key. Set VITE_ANTHROPIC_API_KEY in your .env file."
      );
    }

    const client = new Anthropic({
      apiKey,
      dangerouslyAllowBrowser: true,
    });

    const message = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 4096,
      system: systemPrompt,
      messages: [
        {
          role: "user",
          content: userMessage,
        },
      ],
    });

    // Extract text from response
    const textBlock = message.content.find((block) => block.type === "text");
    if (!textBlock || textBlock.type !== "text") {
      return makeErrorResponse("No text content in API response.");
    }

    const parsed = parseResponseJSON(textBlock.text);

    // Attach validation warnings
    if (validation.warnings.length > 0) {
      parsed.warnings = [...validation.warnings, ...parsed.warnings];
    }

    // Cache the result
    cache.set(key, parsed);

    return parsed;
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Unknown error occurred";

    if (message.includes("401") || message.includes("authentication")) {
      return makeErrorResponse(
        "Invalid API key. Check your VITE_ANTHROPIC_API_KEY."
      );
    }
    if (message.includes("429") || message.includes("rate")) {
      return makeErrorResponse(
        "Rate limited by the API. Please wait a moment and try again."
      );
    }
    if (message.includes("overloaded") || message.includes("529")) {
      return makeErrorResponse(
        "The API is temporarily overloaded. Please try again in a few minutes."
      );
    }

    return makeErrorResponse(`API error: ${message}`);
  }
}

/** Clear the session cache. Useful for testing or when the user wants fresh results. */
export function clearCache(): void {
  cache.clear();
}
