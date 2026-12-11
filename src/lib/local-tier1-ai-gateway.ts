/**
 * [QWEN3] LocalTier1AiGateway — Deep module thống nhất giao tiếp cụm AI Tầng 1 Nội viện (0đ, 100% nội bộ).
 *
 * Tập trung tại 1 chỗ duy nhất:
 * - Cấu hình endpoint & model ID nội viện (PNT_QWEN4_URL / PNT_QWEN_URL)
 * - AbortController timeout + chuỗi fallback model + telemetry modelUsed
 * - Bắt buộc dọn thẻ <think>...</think> trước khi parse JSON (vá triệt để lỗi parse)
 * - Seam LocalTier1AiTransport: HTTP nội viện (production) ↔ Fake adapter (test deterministic)
 */

export type LocalTier1Model = "qwen3" | "qwen25" | "gemma4";

export interface LocalTier1CompletionRequest {
  model: LocalTier1Model;
  systemPrompt: string;
  userPrompt: string;
  maxTokens: number;
  temperature: number;
  timeoutMs: number;
}

export interface LocalTier1AiTransport {
  readonly kind: "http" | "fake";
  complete(request: LocalTier1CompletionRequest): Promise<string | null>;
}

export interface LocalTier1GatewayResult<TModel extends LocalTier1Model = LocalTier1Model> {
  text: string;
  modelUsed: TModel;
}

export function resolveLocalTier1Endpoint(model: LocalTier1Model): string {
  if (model === "qwen25") {
    return process.env.PNT_QWEN_URL || "https://pnt.badt.vn/qwen/v1/chat/completions";
  }
  if (model === "gemma4") {
    return (
      process.env.PNT_GEMMA4_URL ||
      process.env.PNT_QWEN_URL ||
      "https://pnt.badt.vn/qwen/v1/chat/completions"
    );
  }
  return process.env.PNT_QWEN4_URL || "https://pnt.badt.vn/qwen4/v1/chat/completions";
}

export function resolveLocalTier1ModelId(model: LocalTier1Model): string {
  if (model === "qwen25") {
    return process.env.PNT_QWEN_MODEL || "qwen2.5-7b";
  }
  if (model === "gemma4") {
    return process.env.PNT_GEMMA4_MODEL || process.env.PNT_QWEN_MODEL || "qwen2.5-7b";
  }
  return process.env.PNT_QWEN4_MODEL || "qwen4-35b-a3b";
}

export function stripThinkTags(raw: string): string {
  return raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

export function extractJsonObjectSafe(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  const cleaned = stripThinkTags(raw);
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function extractJsonArraySafe(raw: string | null): unknown[] | null {
  if (!raw) return null;
  const cleaned = stripThinkTags(raw);
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function createHttpLocalTier1Transport(): LocalTier1AiTransport {
  return {
    kind: "http",
    async complete(req: LocalTier1CompletionRequest): Promise<string | null> {
      const token = (process.env.AI_API_TOKEN || "").trim();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), req.timeoutMs);

      try {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (token) headers.Authorization = `Bearer ${token}`;

        const isQwenThinkingModel = req.model === "qwen3";
        const systemContent =
          isQwenThinkingModel && !req.systemPrompt.includes("/no_think")
            ? `${req.systemPrompt}\n/no_think`
            : req.systemPrompt;

        const payload: Record<string, unknown> = {
          model: resolveLocalTier1ModelId(req.model),
          messages: [
            { role: "system", content: systemContent },
            { role: "user", content: req.userPrompt },
          ],
          max_tokens: req.maxTokens,
          temperature: req.temperature,
        };
        if (isQwenThinkingModel) {
          payload.chat_template_kwargs = { enable_thinking: false };
        }

        const res = await fetch(resolveLocalTier1Endpoint(req.model), {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        if (!res.ok) return null;
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: unknown } }>;
          response?: unknown;
          output?: unknown;
          text?: unknown;
        };

        const rawContent =
          data.choices?.[0]?.message?.content ||
          data.response ||
          data.output ||
          data.text ||
          null;
        return typeof rawContent === "string" ? rawContent : null;
      } catch {
        return null;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

export function createFakeLocalTier1Transport(
  handler: (req: LocalTier1CompletionRequest) => Promise<string | null> | string | null,
): LocalTier1AiTransport {
  return {
    kind: "fake",
    async complete(req: LocalTier1CompletionRequest): Promise<string | null> {
      return handler(req);
    },
  };
}

const defaultHttpTransport = createHttpLocalTier1Transport();

export async function callLocalTier1Gateway<TModel extends LocalTier1Model = LocalTier1Model>(options: {
  systemPrompt: string;
  userPrompt: string;
  preferredModel: TModel;
  fallbackModels?: readonly TModel[];
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  fallbackTimeoutMs?: number;
  transport?: LocalTier1AiTransport;
}): Promise<LocalTier1GatewayResult<TModel> | null> {
  const transport = options.transport ?? defaultHttpTransport;
  const sequence: TModel[] = [options.preferredModel];
  for (const fb of options.fallbackModels || []) {
    if (!sequence.includes(fb)) sequence.push(fb);
  }

  const primaryTimeout = options.timeoutMs ?? 25_000;
  const fallbackTimeout = options.fallbackTimeoutMs ?? Math.min(primaryTimeout, 18_000);
  const temperature = options.temperature ?? 0.6;
  const maxTokens = options.maxTokens ?? 4096;

  for (let i = 0; i < sequence.length; i += 1) {
    const model = sequence[i];
    const raw = await transport.complete({
      model,
      systemPrompt: options.systemPrompt,
      userPrompt: options.userPrompt,
      maxTokens,
      temperature,
      timeoutMs: i === 0 ? primaryTimeout : fallbackTimeout,
    });
    if (!raw) continue;
    const cleaned = stripThinkTags(raw);
    if (cleaned.length > 0) {
      return { text: cleaned, modelUsed: model };
    }
  }

  return null;
}
