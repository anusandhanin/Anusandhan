// Simple TokenRouter integration test endpoint.
// GET /api/ai/tokenrouter-test  -> sends "Hello" to z-ai/glm-5.2-free and returns the reply.

import { createFileRoute } from "@tanstack/react-router";
import {
  createTokenRouterProvider,
  tokenRouterHealth,
  TOKENROUTER_DEFAULT_MODEL,
} from "@/server/ai/tokenrouter.server";
import { AIError } from "@/server/ai/errors.server";

export const Route = createFileRoute("/api/ai/tokenrouter-test")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        if (url.searchParams.get("health") === "1") {
          const h = await tokenRouterHealth();
          console.log("[tokenrouter-test] health:", h);
          return Response.json(h);
        }

        const model = url.searchParams.get("model") || TOKENROUTER_DEFAULT_MODEL;
        const prompt = url.searchParams.get("prompt") || "Hello";
        const started = Date.now();
        try {
          const provider = createTokenRouterProvider(model);
          const reply = await provider.generate({
            messages: [{ role: "user", content: prompt }],
            maxOutputTokens: 128,
            temperature: 0.2,
          });
          const result = {
            ok: true,
            provider: "tokenrouter",
            model,
            prompt,
            reply,
            latencyMs: Date.now() - started,
          };
          console.log("[tokenrouter-test] success:", result);
          return Response.json(result);
        } catch (err) {
          const payload = {
            ok: false,
            provider: "tokenrouter",
            model,
            prompt,
            latencyMs: Date.now() - started,
            error: err instanceof AIError ? { code: err.code, message: err.message, status: err.status } : String(err),
          };
          console.error("[tokenrouter-test] failure:", payload);
          return Response.json(payload, { status: 200 });
        }
      },
    },
  },
});
