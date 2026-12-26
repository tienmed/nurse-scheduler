/**
 * [QWEN3] ShopAIKeyExpertGateway — Tầng giao tiếp Hybrid ShopAIKey cho Hội đồng 6 Chuyên gia Độc lập.
 *
 * Chỉ được phép gọi cho các khâu ĐÃ ẨN DANH / ZERO-PII (question_audit, individual_eval đã qua assertBlindingClean):
 * - Local / Windows Task Scheduler (!VERCEL): gọi qua ShopAIKey Smart Router (http://127.0.0.1:8787/v1/chat/completions)
 *   với stream=true (SSE) để vượt SLA nonStreamP80Sec=2.8s / stallSec=5s và hạch toán chuẩn VNĐ trên Dashboard.
 * - Vercel Production (VERCEL=1): gọi trực tiếp https://api.shopaikey.com/v1/chat/completions bằng SHOPAIKEY_API_KEY
 *   với timeout cứng < 25s.
 * - Reasoning models (o3-*, o1-*): tự động lược bỏ temperature để tránh lỗi 400 Bad Request.
 * - Circuit Breaker nhẹ: khi gặp 429/402/503 liên tiếp (>= 3 lần trong 60s), tạm mở mạch 120s để rơi thẳng về AI nội viện.
 */

import { stripThinkTags } from "@/lib/local-tier1-ai-gateway";

export type ShopAIKeyProviderKind = "shopaikey_router" | "shopaikey_direct";

export interface ShopAIKeyCompletionRequest {
  model: string;
  systemPrompt: string;
  userPrompt: string;
  maxTokens: number;
  temperature: number;
  timeoutMs: number;
  stream: boolean;
}

export interface ShopAIKeyCompletionResponse {
  text: string;
  modelUsed: string;
  provider: ShopAIKeyProviderKind;
}

export interface ShopAIKeyExpertTransport {
  readonly kind: "http" | "fake";
  complete(request: ShopAIKeyCompletionRequest): Promise<ShopAIKeyCompletionResponse | null>;
}

export interface ShopAIKeyRuntimeConfig {
  enabled: boolean;
  provider: ShopAIKeyProviderKind;
  endpoint: string;
  token: string;
  useStream: boolean;
  forceFreeUpstream: boolean;
  strictFreeOnly: boolean;
}

const DEFAULT_LOCAL_ROUTER_URL = "http://127.0.0.1:8787/v1/chat/completions";
const DEFAULT_LOCAL_ROUTER_TOKEN = "sk-local-router";
const DEFAULT_DIRECT_UPSTREAM_URL = "https://api.shopaikey.com/v1/chat/completions";

const CIRCUIT_WINDOW_MS = 60_000;
const CIRCUIT_FAILURE_THRESHOLD = 3;
const CIRCUIT_OPEN_MS = 120_000;

let circuitFailures: number[] = [];
let circuitOpenUntil = 0;

export function resetShopAIKeyCircuitBreaker(): void {
  circuitFailures = [];
  circuitOpenUntil = 0;
}

export function isShopAIKeyCircuitOpen(nowMs = Date.now()): boolean {
  return nowMs < circuitOpenUntil;
}

function recordCircuitFailure(nowMs = Date.now()): void {
  circuitFailures = circuitFailures.filter((t) => nowMs - t <= CIRCUIT_WINDOW_MS);
  circuitFailures.push(nowMs);
  if (circuitFailures.length >= CIRCUIT_FAILURE_THRESHOLD) {
    circuitOpenUntil = nowMs + CIRCUIT_OPEN_MS;
    circuitFailures = [];
  }
}

function recordCircuitSuccess(): void {
  circuitFailures = [];
  circuitOpenUntil = 0;
}

export function isReasoningModelWithoutTemperature(model: string): boolean {
  const lower = (model || "").trim().toLowerCase();
  return lower.startsWith("o3") || lower.startsWith("o1") || lower.startsWith("o4-mini");
}

/**
 * Các model có thinking/reasoning tokens tính gộp vào ngân sách output (gemini-3.5-*, gemini-2.5-*, o3/o1/o4-mini)
 * cần sàn tối thiểu 4096 tokens để không bị cắt cụt JSON giữa chừng khi đánh giá bài khảo sát 25 câu.
 */
export function resolveEffectiveShopAIKeyMaxTokens(model: string, requestedMaxTokens: number): number {
  const lower = (model || "").trim().toLowerCase();
  const isThinkingBudgetModel =
    isReasoningModelWithoutTemperature(lower) ||
    lower.startsWith("gemini-3.5") ||
    lower.startsWith("gemini-2.5");
  return isThinkingBudgetModel ? Math.max(requestedMaxTokens, 4096) : requestedMaxTokens;
}

export function resolveShopAIKeyRuntimeConfig(): ShopAIKeyRuntimeConfig {
  const flagRaw = (process.env.EXPERT_PANEL_SHOPAIKEY_ENABLED || "").trim().toLowerCase();
  if (flagRaw === "false" || flagRaw === "0" || flagRaw === "off") {
    return {
      enabled: false,
      provider: "shopaikey_router",
      endpoint: DEFAULT_LOCAL_ROUTER_URL,
      token: "",
      useStream: true,
      forceFreeUpstream: false,
      strictFreeOnly: false,
    };
  }

  const isVercel = Boolean(process.env.VERCEL);
  const directApiKey = (process.env.SHOPAIKEY_API_KEY || "").trim();

  if (isVercel) {
    const endpoint =
      (process.env.SHOPAIKEY_API_URL || "").trim() || DEFAULT_DIRECT_UPSTREAM_URL;
    return {
      enabled: directApiKey.length > 0 && directApiKey !== "[SENSITIVE]",
      provider: "shopaikey_direct",
      endpoint,
      token: directApiKey,
      useStream: false,
      forceFreeUpstream: false,
      strictFreeOnly: false,
    };
  }

  const routerUrl =
    (process.env.SHOPAIKEY_ROUTER_URL || "").trim() || DEFAULT_LOCAL_ROUTER_URL;
  const routerToken =
    (process.env.SHOPAIKEY_ROUTER_TOKEN || process.env.ROUTER_TOKEN || "").trim() ||
    DEFAULT_LOCAL_ROUTER_TOKEN;
  const forceFreeRaw = (process.env.SHOPAIKEY_LOCAL_FORCE_FREE || "").trim().toLowerCase();
  const forceFreeUpstream = !["false", "0", "off"].includes(forceFreeRaw);
  const strictFreeRaw = (process.env.SHOPAIKEY_LOCAL_STRICT_FREE || "").trim().toLowerCase();
  const strictFreeOnly = forceFreeUpstream && !["false", "0", "off"].includes(strictFreeRaw);

  return {
    enabled: true,
    provider: "shopaikey_router",
    endpoint: routerUrl,
    token: routerToken,
    useStream: true,
    forceFreeUpstream,
    strictFreeOnly,
  };
}

/**
 * Parse chuỗi SSE chuẩn OpenAI (`data: {...}\n\n`) thành văn bản đầy đủ.
 */
export function parseOpenAiSseStreamText(rawSse: string): { text: string; model?: string } {
  const lines = rawSse.split(/\r?\n/);
  const chunks: string[] = [];
  let model: string | undefined;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) continue;
    const payload = trimmed.slice(5).trim();
    if (!payload || payload === "[DONE]") continue;
    try {
      const parsed = JSON.parse(payload) as {
        model?: string;
        choices?: Array<{
          delta?: { content?: unknown };
          message?: { content?: unknown };
        }>;
      };
      if (parsed.model && typeof parsed.model === "string") {
        model = parsed.model;
      }
      const deltaContent = parsed.choices?.[0]?.delta?.content;
      if (typeof deltaContent === "string") {
        chunks.push(deltaContent);
        continue;
      }
      const msgContent = parsed.choices?.[0]?.message?.content;
      if (typeof msgContent === "string") {
        chunks.push(msgContent);
      }
    } catch {
      // Bỏ qua chunk bị cắt hoặc comment SSE
    }
  }

  return { text: chunks.join(""), model };
}

export function buildShopAIKeyPayload(req: ShopAIKeyCompletionRequest): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    model: req.model,
    messages: [
      { role: "system", content: req.systemPrompt },
      { role: "user", content: req.userPrompt },
    ],
    stream: req.stream,
  };

  const effectiveMaxTokens = resolveEffectiveShopAIKeyMaxTokens(req.model, req.maxTokens);
  if (isReasoningModelWithoutTemperature(req.model)) {
    payload.max_completion_tokens = effectiveMaxTokens;
  } else {
    payload.max_tokens = effectiveMaxTokens;
    payload.temperature = req.temperature;
  }

  return payload;
}

export function createHttpShopAIKeyTransport(): ShopAIKeyExpertTransport {
  return {
    kind: "http",
    async complete(req: ShopAIKeyCompletionRequest): Promise<ShopAIKeyCompletionResponse | null> {
      const config = resolveShopAIKeyRuntimeConfig();
      if (!config.enabled) return null;
      if (isShopAIKeyCircuitOpen()) return null;

      const controller = new AbortController();
      const effectiveTimeoutMs =
        config.provider === "shopaikey_direct"
          ? Math.min(req.timeoutMs, 24_000)
          : req.timeoutMs;
      const timer = setTimeout(() => controller.abort(), effectiveTimeoutMs);

      try {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (config.token) {
          headers.Authorization = `Bearer ${config.token}`;
        }
        if (config.provider === "shopaikey_router" && config.forceFreeUpstream) {
          headers["X-Force-Free-Upstream"] = "1";
          if (config.strictFreeOnly) {
            headers["X-Strict-Free-Only"] = "1";
          }
        }

        const payload = buildShopAIKeyPayload({
          ...req,
          stream: config.useStream,
        });

        const res = await fetch(config.endpoint, {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        if (!res.ok) {
          if (res.status === 402 || res.status === 429 || res.status >= 500) {
            recordCircuitFailure();
          }
          return null;
        }

        const contentType = (res.headers.get("content-type") || "").toLowerCase();
        let rawText = "";
        let responseModel = req.model;

        if (config.useStream || contentType.includes("text/event-stream")) {
          const sseBody = await res.text();
          const parsedSse = parseOpenAiSseStreamText(sseBody);
          rawText = parsedSse.text;
          if (!rawText && sseBody.trim().startsWith("{")) {
            try {
              const fallbackJson = JSON.parse(sseBody) as {
                model?: string;
                choices?: Array<{ message?: { content?: unknown } }>;
              };
              const content = fallbackJson.choices?.[0]?.message?.content;
              if (typeof content === "string") rawText = content;
              if (fallbackJson.model) responseModel = fallbackJson.model;
            } catch {
              // ignore
            }
          } else if (parsedSse.model) {
            responseModel = parsedSse.model;
          }
        } else {
          const data = (await res.json()) as {
            model?: string;
            choices?: Array<{ message?: { content?: unknown } }>;
          };
          const content = data.choices?.[0]?.message?.content;
          rawText = typeof content === "string" ? content : "";
          if (data.model) responseModel = data.model;
        }

        const cleaned = stripThinkTags(rawText);
        if (!cleaned) return null;

        recordCircuitSuccess();
        return {
          text: cleaned,
          modelUsed: req.model || responseModel,
          provider: config.provider,
        };
      } catch {
        recordCircuitFailure();
        return null;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

export function createFakeShopAIKeyTransport(
  handler: (
    req: ShopAIKeyCompletionRequest,
  ) => Promise<ShopAIKeyCompletionResponse | null> | ShopAIKeyCompletionResponse | null,
): ShopAIKeyExpertTransport {
  return {
    kind: "fake",
    async complete(req: ShopAIKeyCompletionRequest): Promise<ShopAIKeyCompletionResponse | null> {
      return handler(req);
    },
  };
}

const defaultHttpShopAIKeyTransport = createHttpShopAIKeyTransport();

export async function callShopAIKeyExpertModels(options: {
  systemPrompt: string;
  userPrompt: string;
  models: readonly string[];
  temperature: number;
  maxTokens?: number;
  timeoutMs?: number;
  transport?: ShopAIKeyExpertTransport;
  validateResponse?: (text: string) => boolean;
}): Promise<ShopAIKeyCompletionResponse | null> {
  const transport = options.transport ?? defaultHttpShopAIKeyTransport;
  const uniqueModels = Array.from(
    new Set(options.models.map((m) => m.trim()).filter(Boolean)),
  );
  if (uniqueModels.length === 0) return null;

  const isVercel = Boolean(process.env.VERCEL);
  const timeoutMs = options.timeoutMs ?? (isVercel ? 22_000 : 45_000);
  const maxTokens = options.maxTokens ?? 1600;
  const config = resolveShopAIKeyRuntimeConfig();
  if (transport.kind !== "fake" && !config.enabled) {
    return null;
  }

  for (const model of uniqueModels) {
    const res = await transport.complete({
      model,
      systemPrompt: options.systemPrompt,
      userPrompt: options.userPrompt,
      maxTokens,
      temperature: options.temperature,
      timeoutMs,
      stream: config.useStream,
    });
    if (res && res.text.trim().length > 0) {
      const cleaned = stripThinkTags(res.text);
      if (options.validateResponse && !options.validateResponse(cleaned)) {
        continue;
      }
      return {
        text: cleaned,
        modelUsed: res.modelUsed || model,
        provider: res.provider,
      };
    }
  }

  return null;
}
