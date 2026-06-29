## Goal
Replace placeholder AI logic everywhere with a single, secure backend AI service that calls Gemini today and can switch to OpenAI/Lovable Gateway by config later. Frontend never touches the model.

## Architecture

```text
React component
   ↓ useServerFn / fetch('/api/ai/chat')
TanStack server fn / server route (auth + Zod validation + rate limit)
   ↓ aiProvider.generate() | .stream() | .json()
AI Provider interface (src/server/ai/provider.ts)
   ↓
GeminiProvider (default)  |  OpenAIProvider (future)  |  GatewayProvider (future)
   ↓
Google Generative Language API (gemini-2.5-flash / -pro)
```

Modules:
- `src/server/ai/provider.ts` — `AIProvider` interface: `generate(opts)`, `stream(opts)`, `json(opts, schema)`; common `AIMessage`, `AIAttachment` types.
- `src/server/ai/gemini.ts` — concrete provider; reads `GEMINI_API_KEY`; handles retries (5xx/429 backoff), 30 s timeout per request, SSE→AI-SDK stream conversion, native PDF/image inline parts.
- `src/server/ai/openai.ts` — stub matching the interface for future swap.
- `src/server/ai/index.ts` — `getAIProvider()` reads `AI_PROVIDER` env (`gemini` default) and returns the active provider.
- `src/server/ai/prompts/` — one file per feature: tutor, notes, quiz, mock, flashcards, planner, mindmap, infographic, doubt, mentor, recovery, weakness, recommend, revision, explain, mockAnalysis, search. Pure functions: `(input) => { system, user }`.
- `src/server/ai/rate-limit.ts` — in-memory token bucket per `userId`, 20 req/min, 200/day (dev safeguard).
- `src/server/ai/files.ts` — fetch signed URL from Lovable Cloud storage, stream bytes, return `{ mimeType, data }` inline parts for Gemini.
- `src/server/ai/errors.ts` — typed `AIError` (rate_limited, timeout, upstream, invalid_input, no_key); never surfaces stack/key.

## Backend surfaces

Streaming (server routes under `src/routes/api/ai/`):
- `chat.ts` — Raman Tutor / Nova / Doubt Solver / Homework Solver / Mentor chat. Accepts thread messages + attachments, uses AI SDK `useChat` transport.

One-shot (createServerFn in `src/lib/ai.functions.ts`):
- `generateNotes`, `generateQuiz`, `generateMockTest`, `generateFlashcards`, `generateStudyPlan`, `generateMindMap`, `generateInfographic`, `solveDoubt` (non-stream variant), `analyzeMockAttempt`, `detectWeakTopics`, `recommendStudy`, `generateRevisionPack`, `explainQuestion`, `universalSearchSummarize`, `recoveryPlan`.

Each handler: `requireSupabaseAuth` middleware → Zod validate → rate-limit check → prompt builder → `provider.json(...)` with structured output schema → return DTO. Save results to existing tables via the user-scoped Supabase client (no schema changes).

## Frontend changes (UI preserved)
Replace placeholder calls in each route with `useServerFn(...)` / `useChat({ api: '/api/ai/chat' })`. Add a shared `<AIStatus>` component for typing dots, streaming cursor, retry button, and friendly error mapping from `AIError.code`. No layout, styling, or navigation changes.

Files touched (logic only, no UI rewrites):
`ai.tutor.tsx`, `ai.nova.tsx`, `ai.doubt-solver.tsx`, `ai.notes.tsx`, `ai.quiz-studio.tsx`, `ai.quiz-generator.tsx`, `ai.mock-tests.tsx`, `ai.flashcards-studio.tsx`, `ai.smart-flashcards.tsx`, `ai.study-planner.tsx`, `ai.mind-maps.tsx`, `ai.infographics.tsx`, `mentor.tsx`, `analytics.tsx`, `compete.tsx`, `universal-search.tsx`, plus the `src/lib/mentor.ts`, `mock-intelligence.ts`, `mock-analytics.ts`, `competitive.ts`, `doubt-solver.ts` stub layers (kept as thin client helpers calling the new server fns).

## Security

- `GEMINI_API_KEY` stored as Lovable Cloud secret; read only via `process.env` inside handlers (never module scope).
- No `VITE_*` exposure, no echoing in logs, errors, or network responses.
- All AI server fns gated by `requireSupabaseAuth`; `userId` used for rate-limit keys and persistence ownership.
- Zod validation on every input (prompt length cap, attachment count cap, mime allowlist: pdf/png/jpg/webp/text).
- 30 s per-request timeout, 1 retry on 5xx/429 with jitter.
- Errors classified and returned as `{ code, message }` — model/provider/key details never leak.
- File uploads stay in existing `tutor-uploads` bucket; backend fetches via short-lived signed URL.

## Provider swap path
To move to OpenAI/Gateway later: implement `OpenAIProvider`/`GatewayProvider` against the same interface, set `AI_PROVIDER=openai` (and rotate the key). No frontend, prompt, or route changes.

## Out of scope
Auth, DB schema, existing tables, navigation, styling, routing, upload bucket config, user profiles, progress tracking. Existing OpenAI tutor route is replaced by the new `/api/ai/chat` surface using the provider abstraction.

## Required secret
After plan approval I'll request `GEMINI_API_KEY` via the secure secret form (get it free at aistudio.google.com → "Get API key"). Nothing in this plan ships to the browser.
