// OpenAI provider stub. Implement when migrating from Gemini.
// Same interface as gemini.server.ts so the rest of the app doesn't change.

import { AIError } from "./errors.server";
import type {
  AIGenerateOptions,
  AIJsonOptions,
  AIProvider,
} from "./provider.server";

export function createOpenAIProvider(_model = "gpt-5.5"): AIProvider {
  const notImpl = () => {
    throw new AIError("no_key", "OpenAI provider is not yet implemented. Set AI_PROVIDER=gemini.", 500);
  };
  return {
    name: `openai:${_model}`,
    generate: (_o: AIGenerateOptions) => Promise.reject(notImpl()),
    async *stream(_o: AIGenerateOptions) {
      notImpl();
    },
    json: <T,>(_o: AIJsonOptions<T>) => Promise.reject(notImpl()),
  };
}
