// Register Engine API Client v2
// Routes through local FastAPI backend (CLI or SDK)

import type { AdaptationRequest, AdaptationResponse } from "./types";
import { buildSystemPrompt, buildUserMessage } from "./prompt";
import { validateRequest } from "./validation";

const API_BASE = "";

// Session cache
const cache = new Map<string, AdaptationResponse>();

function cacheKey(request: AdaptationRequest): string {
  return JSON.stringify({
    content: request.content,
    contentType: request.contentType,
    gradeLevel: request.gradeLevel,
    audienceAge: request.audienceAge,
    skills: [...request.skills].sort(),
    teacherNotes: request.teacherNotes ?? "",
    ellMode: request.ellMode ?? false,
    widaLevel: request.widaLevel ?? 0,
  });
}

function parseResponseJSON(text: string): AdaptationResponse {
  try {
    return JSON.parse(text) as AdaptationResponse;
  } catch {
    const codeBlockMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/);
    if (codeBlockMatch) {
      return JSON.parse(codeBlockMatch[1]) as AdaptationResponse;
    }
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

/** Get API key from localStorage */
export function getStoredApiKey(): string | null {
  return localStorage.getItem("register_api_key");
}

/** Store API key in localStorage */
export function setStoredApiKey(key: string): void {
  localStorage.setItem("register_api_key", key);
}

/** Remove stored API key */
export function clearStoredApiKey(): void {
  localStorage.removeItem("register_api_key");
}

/** Check backend status */
export async function checkBackendStatus(): Promise<{ cli_available: boolean; status: string }> {
  try {
    const res = await fetch(`${API_BASE}/api/status`);
    if (!res.ok) throw new Error("Backend unavailable");
    return await res.json();
  } catch {
    return { cli_available: false, status: "offline" };
  }
}

export async function adaptContent(
  request: AdaptationRequest
): Promise<AdaptationResponse> {
  // Check cache
  const key = cacheKey(request);
  const cached = cache.get(key);
  if (cached) return cached;

  // Validate
  const validation = validateRequest(request);
  if (!validation.valid) {
    return makeErrorResponse(`Validation failed: ${validation.errors.join("; ")}`);
  }

  // Build prompts
  const systemPrompt = buildSystemPrompt(request);
  const userMessage = buildUserMessage(request);
  const apiKey = getStoredApiKey();

  try {
    const res = await fetch(`${API_BASE}/api/adapt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_prompt: systemPrompt,
        user_message: userMessage,
        api_key: apiKey || undefined,
        max_tokens: 4096,
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Backend error" }));
      return makeErrorResponse(err.detail || `Server error: ${res.status}`);
    }

    const data = await res.json();
    const parsed = parseResponseJSON(data.raw_response);

    // Attach validation warnings
    if (validation.warnings.length > 0) {
      parsed.warnings = [...validation.warnings, ...parsed.warnings];
    }

    cache.set(key, parsed);
    return parsed;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    if (message.includes("Failed to fetch") || message.includes("NetworkError")) {
      return makeErrorResponse("Cannot connect to Register backend. Is the server running? (python server/server.py)");
    }
    return makeErrorResponse(`Error: ${message}`);
  }
}

export function clearCache(): void {
  cache.clear();
}
