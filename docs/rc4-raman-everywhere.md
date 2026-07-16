# RC4 — Raman Everywhere

Cross-app intelligence layer. Additive on top of RC1–RC3.

## Modules

- `src/lib/raman-everywhere/context-bus.ts` — `publishContext`, `useUniversalContext`, `usePublishContext`.
- `src/lib/raman-everywhere/conversation-memory.ts` — one continuous, localStorage-persisted timeline.
- `src/lib/raman-everywhere/actions.ts` — canonical `AI_ACTIONS` catalog + `runAiAction`.
- `src/lib/raman-everywhere/privacy.ts` — user-controlled flags (cross-workspace memory, ambient nudges).
- `src/components/raman-everywhere/ai-action-bar.tsx` — universal action bar.
- `src/components/raman-everywhere/floating-assistant.tsx` — always-available companion mounted in `AppShell`.

## Adopting in a workspace

```tsx
import { usePublishContext } from "@/lib/raman-everywhere";
import { AIActionBar } from "@/components/raman-everywhere";

usePublishContext({ surface: "reader", document: { id, title }, selection });

<AIActionBar context={{ chapter: { id, title } }} />
```

The floating assistant reads whatever the current surface has
published and records every user prompt into a single conversation
timeline. Students can clear memory, disable cross-workspace context,
or open the full Raman workspace from the same panel.
