import { describe, it, expect, beforeEach } from "vitest";
import {
  buildShopAIKeyPayload,
  createFakeShopAIKeyTransport,
  isReasoningModelWithoutTemperature,
  parseOpenAiSseStreamText,
  resetShopAIKeyCircuitBreaker,
  resolveShopAIKeyRuntimeConfig,
} from "@/lib/shopaikey-expert-gateway";
import { createFakeLocalTier1Transport } from "@/lib/local-tier1-ai-gateway";
import {
  buildPeriodicExpertGovernanceReport,
  callIndependentExpertModel,
  createEmptyModelsUsed,
  INDEPENDENT_6_EXPERT_PANEL,
  recordExpertModelUsage,
} from "@/lib/independent-expert-panel";

describe("ShopAIKey Expert Gateway & 4-Family Independent Panel Routing", () => {
  beforeEach(() => {
    resetShopAIKeyCircuitBreaker();
  });

  it("lược bỏ temperature cho reasoning model (o3-mini) và giữ nguyên cho model chuẩn", () => {
    expect(isReasoningModelWithoutTemperature("o3-mini")).toBe(true);
    expect(isReasoningModelWithoutTemperature("claude-sonnet-4-6")).toBe(false);

    const o3Payload = buildShopAIKeyPayload({
      model: "o3-mini",
      systemPrompt: "sys",
      userPrompt: "usr",
      maxTokens: 1600,
      temperature: 0.45,
      timeoutMs: 20000,
      stream: true,
    });
    expect(o3Payload.temperature).toBeUndefined();
    expect(o3Payload.max_completion_tokens).toBe(4096);
    expect(o3Payload.stream).toBe(true);

    const geminiThinkingPayload = buildShopAIKeyPayload({
      model: "gemini-3.5-flash",
      systemPrompt: "sys",
      userPrompt: "usr",
      maxTokens: 1600,
      temperature: 0.2,
      timeoutMs: 20000,
      stream: true,
    });
    expect(geminiThinkingPayload.temperature).toBe(0.2);
    expect(geminiThinkingPayload.max_tokens).toBe(4096);

    const claudePayload = buildShopAIKeyPayload({
      model: "claude-sonnet-4-6",
      systemPrompt: "sys",
      userPrompt: "usr",
      maxTokens: 1600,
      temperature: 0.15,
      timeoutMs: 20000,
      stream: true,
    });
    expect(claudePayload.temperature).toBe(0.15);
    expect(claudePayload.max_tokens).toBe(1600);
  });

  it("parse chính xác SSE stream OpenAI nhiều chunk", () => {
    const sse = [
      'data: {"model":"claude-sonnet-4-6","choices":[{"delta":{"content":"{\\"score\\": 4, "}}]}',
      "",
      'data: {"model":"claude-sonnet-4-6","choices":[{"delta":{"content":"\\"evidence\\": \\"Đạt chuẩn\\"}"}}]}',
      "",
      "data: [DONE]",
    ].join("\n");

    const parsed = parseOpenAiSseStreamText(sse);
    expect(parsed.model).toBe("claude-sonnet-4-6");
    expect(parsed.text).toBe('{"score": 4, "evidence": "Đạt chuẩn"}');
  });

  it("Zero-PII Cloud Gate: khóa cứng 100% Local cho orientation_consult, weekly_report_review hoặc khi blindingVerified=false", async () => {
    const legalExpert = INDEPENDENT_6_EXPERT_PANEL.find(
      (e) => e.expertId === "healthcare_legal_auditor",
    )!;
    let cloudCalled = 0;
    let localCalled = 0;

    const shopTransport = createFakeShopAIKeyTransport(() => {
      cloudCalled += 1;
      return {
        text: '{"score":4}',
        modelUsed: "claude-sonnet-4-6",
        provider: "shopaikey_router",
      };
    });
    const localTransport = createFakeLocalTier1Transport(() => {
      localCalled += 1;
      return '{"score":3}';
    });

    const resOrient = await callIndependentExpertModel({
      expert: legalExpert,
      stage: "orientation_consult",
      systemPrompt: "sys",
      userPrompt: "usr",
      blindingVerified: true,
      localTransport,
      shopaikeyTransport: shopTransport,
    });
    const resWeekly = await callIndependentExpertModel({
      expert: legalExpert,
      stage: "weekly_report_review",
      systemPrompt: "sys",
      userPrompt: "usr",
      blindingVerified: true,
      localTransport,
      shopaikeyTransport: shopTransport,
    });
    const resUnblinded = await callIndependentExpertModel({
      expert: legalExpert,
      stage: "individual_eval",
      systemPrompt: "sys",
      userPrompt: "usr",
      blindingVerified: false,
      localTransport,
      shopaikeyTransport: shopTransport,
    });

    expect(cloudCalled).toBe(0);
    expect(localCalled).toBe(3);
    expect(resOrient?.provider).toBe("local_tier1");
    expect(resWeekly?.provider).toBe("local_tier1");
    expect(resUnblinded?.provider).toBe("local_tier1");
  });

  it("thực thi đúng chuỗi Pin Model -> Fallback Tầng 1 ShopAIKey -> Fallback Tầng 2 Local cho chuyên gia #2", async () => {
    const legalExpert = INDEPENDENT_6_EXPERT_PANEL.find(
      (e) => e.expertId === "healthcare_legal_auditor",
    )!;
    const attemptedModels: string[] = [];

    // Trường hợp 1: Model chủ lực lỗi -> Fallback Tầng 1 sang gpt-4.1-mini (Gói Pareto)
    const shopFallback1 = createFakeShopAIKeyTransport((req) => {
      attemptedModels.push(req.model);
      if (req.model === "claude-haiku-5-5") return null;
      return {
        text: '{"score":4,"evidence":"OK"}',
        modelUsed: req.model,
        provider: "shopaikey_router",
      };
    });
    const localTransport = createFakeLocalTier1Transport(() => '{"score":3,"evidence":"Local"}');

    const res1 = await callIndependentExpertModel({
      expert: legalExpert,
      stage: "question_audit",
      systemPrompt: "sys",
      userPrompt: "usr",
      blindingVerified: true,
      localTransport,
      shopaikeyTransport: shopFallback1,
    });

    expect(attemptedModels).toEqual(["claude-haiku-5-5", "gpt-4.1-mini"]);
    expect(res1?.modelUsed).toBe("gpt-4.1-mini");
    expect(res1?.provider).toBe("shopaikey_router");

    // Trường hợp 2: Cả 2 ShopAIKey lỗi -> Fallback Tầng 2 sang Local
    const shopAllFail = createFakeShopAIKeyTransport(() => null);
    const res2 = await callIndependentExpertModel({
      expert: legalExpert,
      stage: "question_audit",
      systemPrompt: "sys",
      userPrompt: "usr",
      blindingVerified: true,
      localTransport,
      shopaikeyTransport: shopAllFail,
    });

    expect(res2?.provider).toBe("local_tier1");
    expect(res2?.modelUsed).toBe("gemma4");
  });

  it("chuyên gia #4 (mỏ neo nội viện) ưu tiên Local qwen3 trước, chỉ sang ShopAIKey khi Local lỗi", async () => {
    const qaExpert = INDEPENDENT_6_EXPERT_PANEL.find(
      (e) => e.expertId === "patient_safety_qa_auditor",
    )!;
    let cloudCalls = 0;

    const shopTransport = createFakeShopAIKeyTransport((req) => {
      cloudCalls += 1;
      return {
        text: '{"score":4}',
        modelUsed: req.model,
        provider: "shopaikey_router",
      };
    });
    const healthyLocal = createFakeLocalTier1Transport(() => '{"score":4}');

    const resLocal = await callIndependentExpertModel({
      expert: qaExpert,
      stage: "question_audit",
      systemPrompt: "sys",
      userPrompt: "usr",
      blindingVerified: true,
      localTransport: healthyLocal,
      shopaikeyTransport: shopTransport,
    });
    expect(resLocal?.provider).toBe("local_tier1");
    expect(resLocal?.modelUsed).toBe("qwen3");
    expect(cloudCalls).toBe(0);

    const failingLocal = createFakeLocalTier1Transport(() => null);
    const resCloudFallback = await callIndependentExpertModel({
      expert: qaExpert,
      stage: "question_audit",
      systemPrompt: "sys",
      userPrompt: "usr",
      blindingVerified: true,
      localTransport: failingLocal,
      shopaikeyTransport: shopTransport,
    });
    expect(resCloudFallback?.provider).toBe("shopaikey_router");
    expect(resCloudFallback?.modelUsed).toBe("gemini-3.1-flash-lite");
    expect(cloudCalls).toBe(1);
  });

  it("đảm bảo đủ 4 họ model độc lập trong cấu hình 6 chuyên gia và tổng hợp telemetry tương thích ngược", () => {
    const auditModels = INDEPENDENT_6_EXPERT_PANEL.map(
      (e) => e.shopaikeyModelByStage.question_audit,
    );
    expect(auditModels).toContain("gemini-3.1-flash-lite"); // Google
    expect(auditModels).toContain("claude-haiku-5-5"); // Anthropic
    expect(auditModels).toContain("gpt-4.1-mini"); // OpenAI
    expect(auditModels).toContain("gpt-5-nano"); // OpenAI Economy
    expect(auditModels).toContain("local_qwen3"); // Local Qwen

    const evalModels = INDEPENDENT_6_EXPERT_PANEL.map(
      (e) => e.shopaikeyModelByStage.individual_eval,
    );
    expect(evalModels).toContain("gpt-4.1-mini"); // Red-Team #6 dùng economy nhanh, chi phí thấp
    expect(evalModels).not.toContain("claude-sonnet-4-6");
    expect(INDEPENDENT_6_EXPERT_PANEL.map((e) => e.shopaikeyFallbackModel)).not.toContain("o3-mini");

    // Local (!VERCEL) mặc định bật X-Force-Free-Upstream (0đ qua router 8787 -> 8788), Vercel thì tắt
    const prevVercel = process.env.VERCEL;
    const prevKey = process.env.SHOPAIKEY_API_KEY;
    const prevForceFree = process.env.SHOPAIKEY_LOCAL_FORCE_FREE;
    try {
      delete process.env.VERCEL;
      delete process.env.SHOPAIKEY_LOCAL_FORCE_FREE;
      const localCfg = resolveShopAIKeyRuntimeConfig();
      expect(localCfg.provider).toBe("shopaikey_router");
      expect(localCfg.forceFreeUpstream).toBe(true);

      process.env.VERCEL = "1";
      process.env.SHOPAIKEY_API_KEY = "sk-test-vercel";
      const vercelCfg = resolveShopAIKeyRuntimeConfig();
      expect(vercelCfg.provider).toBe("shopaikey_direct");
      expect(vercelCfg.forceFreeUpstream).toBe(false);
      expect(vercelCfg.strictFreeOnly).toBe(false);

      delete process.env.VERCEL;
      delete process.env.SHOPAIKEY_LOCAL_FORCE_FREE;
      delete process.env.SHOPAIKEY_LOCAL_STRICT_FREE;
      const localStrictCfg = resolveShopAIKeyRuntimeConfig();
      expect(localStrictCfg.provider).toBe("shopaikey_router");
      expect(localStrictCfg.forceFreeUpstream).toBe(true);
      expect(localStrictCfg.strictFreeOnly).toBe(true);

      process.env.SHOPAIKEY_LOCAL_STRICT_FREE = "0";
      const localNonStrictCfg = resolveShopAIKeyRuntimeConfig();
      expect(localNonStrictCfg.forceFreeUpstream).toBe(true);
      expect(localNonStrictCfg.strictFreeOnly).toBe(false);
    } finally {
      delete process.env.SHOPAIKEY_LOCAL_STRICT_FREE;
      if (prevVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = prevVercel;
      if (prevKey === undefined) delete process.env.SHOPAIKEY_API_KEY;
      else process.env.SHOPAIKEY_API_KEY = prevKey;
      if (prevForceFree === undefined) delete process.env.SHOPAIKEY_LOCAL_FORCE_FREE;
      else process.env.SHOPAIKEY_LOCAL_FORCE_FREE = prevForceFree;
    }

    const usage = createEmptyModelsUsed();
    recordExpertModelUsage(usage, "gemini-3.5-flash");
    recordExpertModelUsage(usage, "claude-sonnet-4-6");
    recordExpertModelUsage(usage, "qwen3");
    expect(usage.shopaikey).toBe(2);
    expect(usage.qwen3).toBe(1);
    expect(usage.byModel).toEqual({
      "gemini-3.5-flash": 1,
      "claude-sonnet-4-6": 1,
      qwen3: 1,
    });

    const report = buildPeriodicExpertGovernanceReport([
      {
        id: "log-1",
        weekKey: "2026-12-07",
        stage: "question_audit",
        timestamp: "2026-12-12T03:00:00.000Z",
        timestampVn: "12/12/2026, 10:00:00",
        subjectCode: "Q-CVI-HS-01",
        status: "approved",
        respondedExperts: 6,
        totalExperts: 6,
        phase1Responded: 5,
        phase2Responded: 1,
        modelsUsed: usage,
        blindingVerified: true,
      },
    ]);
    expect(report.summary.modelDistribution.shopaikey).toBe(2);
    expect(report.summary.modelDistribution.qwen3).toBe(1);
    expect(report.summary.modelDistribution.byModel?.["claude-sonnet-4-6"]).toBe(1);
  });
});
