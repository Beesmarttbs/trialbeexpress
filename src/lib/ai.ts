// Server-side AI utility — wraps z-ai-web-dev-sdk for chat completions
// with graceful error handling. MUST be imported only from server code
// (API routes / server actions) — never from client components.

import ZAI from "z-ai-web-dev-sdk";

export interface AIResult<T> {
  data: T | null;
  raw: string;
  ok: boolean;
  error?: string;
}

/**
 * Calls the LLM with the given prompt and parses the response as JSON.
 * If the AI service is unavailable or returns invalid JSON, returns
 * `ok: false` with the raw text (or error). Callers should fall back
 * to a rule-based prediction.
 */
export async function callAIJson<T = any>(
  prompt: string,
  opts: { maxTokens?: number; temperature?: number } = {},
): Promise<AIResult<T>> {
  try {
    const zai = await ZAI.create();
    const response = await zai.chat.completions.create({
      messages: [{ role: "user", content: prompt }],
      temperature: opts.temperature ?? 0.5,
      max_tokens: opts.maxTokens ?? 800,
    });
    const raw: string = response?.choices?.[0]?.message?.content || "";
    if (!raw) {
      return { data: null, raw: "", ok: false, error: "Empty AI response" };
    }
    // Try to extract JSON object/array from the response
    const parsed = extractJson<T>(raw);
    if (parsed === undefined) {
      return { data: null, raw, ok: false, error: "Could not parse JSON" };
    }
    return { data: parsed, raw, ok: true };
  } catch (err: any) {
    return {
      data: null,
      raw: "",
      ok: false,
      error: err?.message || "AI call failed",
    };
  }
}

/**
 * Plain-text AI call (no JSON parsing). Returns the raw text response.
 */
export async function callAIText(
  prompt: string,
  opts: { maxTokens?: number; temperature?: number } = {},
): Promise<AIResult<string>> {
  try {
    const zai = await ZAI.create();
    const response = await zai.chat.completions.create({
      messages: [{ role: "user", content: prompt }],
      temperature: opts.temperature ?? 0.7,
      max_tokens: opts.maxTokens ?? 600,
    });
    const raw: string = response?.choices?.[0]?.message?.content || "";
    if (!raw) {
      return { data: null, raw: "", ok: false, error: "Empty AI response" };
    }
    return { data: raw, raw, ok: true };
  } catch (err: any) {
    return {
      data: null,
      raw: "",
      ok: false,
      error: err?.message || "AI call failed",
    };
  }
}

// Robust JSON extractor: tries direct parse, then fenced ```json blocks,
// then first/last curly or square bracket pair.
function extractJson<T>(text: string): T | undefined {
  const trimmed = text.trim();
  // 1) Direct parse
  try {
    return JSON.parse(trimmed) as T;
  } catch {}
  // 2) Fenced ```json ... ```
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fence) {
    try {
      return JSON.parse(fence[1]) as T;
    } catch {}
  }
  // 3) First { ... } or [ ... ]
  const objMatch = trimmed.match(/\{[\s\S]*\}/);
  if (objMatch) {
    try {
      return JSON.parse(objMatch[0]) as T;
    } catch {}
  }
  const arrMatch = trimmed.match(/\[[\s\S]*\]/);
  if (arrMatch) {
    try {
      return JSON.parse(arrMatch[0]) as T;
    } catch {}
  }
  return undefined;
}
