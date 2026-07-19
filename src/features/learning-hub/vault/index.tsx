import { Archive } from "lucide-react";
import { useLearningVault } from "./use-vault";
import { VaultSection } from "./vault-section";

export function LearningVault() {
  const v = useLearningVault();

  return (
    <section aria-label="Learning vault" className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
          <Archive className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
            Learning Vault
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Everything you've built and touched — your second brain.
          </p>
        </div>
      </div>

      <VaultSection
        title="Recent"
        hint="Latest activity across every workspace."
        items={v.recent}
        emptyLabel="Your recent work will appear here."
      />
      <VaultSection
        title="Pinned"
        hint="Items you keep coming back to."
        items={v.pinned}
        emptyLabel="Pin a card from search results to see it here."
      />
      <VaultSection
        title="Favorites"
        items={v.favorites}
        emptyLabel="Bookmark items to build your favorites shelf."
      />
      <VaultSection
        title="Recently Edited"
        items={v.edited}
        emptyLabel="Edits from your notes, decks and mocks will land here."
      />
      <VaultSection
        title="Most Used"
        items={v.most_used}
        emptyLabel="Keep learning — patterns emerge after a few sessions."
      />
    </section>
  );
}

export { useLearningVault } from "./use-vault";
