// Adapter bridging the federated provider stack to the existing engine's
// simpler `CandidateProvider` interface. Keeps the orchestrator provider-agnostic.

import type { CandidateProvider } from "../engine";
import type { QuestionCandidate, RetrievalRequest } from "../types";
import { federateCandidates, type FederationOptions } from "./federation";
import type { FederationResult, IQuestionProvider } from "./types";

export interface FederatedProviderAdapterOptions extends FederationOptions {
  onResult?: (result: FederationResult) => void;
}

/**
 * Wraps a set of typed providers into a single `CandidateProvider` the
 * existing `runRetrieval` engine can consume — no orchestrator changes needed.
 * Provenance is attached to `candidate.metadata.provenance` so downstream
 * scoring/selection and the Selection Manifest can surface it.
 */
export function createFederatedProviderAdapter(
  providers: IQuestionProvider[],
  options: FederatedProviderAdapterOptions = {},
): CandidateProvider {
  return {
    name: "federation",
    async fetch(request: RetrievalRequest): Promise<QuestionCandidate[]> {
      const result = await federateCandidates(providers, request, options);
      options.onResult?.(result);
      return result.candidates.map((fc) => {
        const meta = { ...(fc.candidate.metadata ?? {}) };
        meta.provenance = fc.provenance;
        return { ...fc.candidate, metadata: meta };
      });
    },
  };
}
