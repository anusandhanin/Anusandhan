import { Search, Sparkles } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export function SearchEmptyState({ query }: { query: string }) {
  const has = query.trim().length > 0;
  return (
    <div className="rounded-3xl border border-dashed border-border/60 bg-card/40 p-10 text-center">
      <div className="mx-auto h-12 w-12 rounded-full bg-muted/60 flex items-center justify-center text-muted-foreground">
        {has ? <Search className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
      </div>
      <div className="mt-4 font-semibold">
        {has ? `Nothing matches "${query}" yet` : "Your learning vault is empty"}
      </div>
      <p className="mt-1 text-sm text-muted-foreground max-w-md mx-auto">
        {has
          ? "Try a different keyword, or open a workspace to create your first note or flashcard."
          : "Create a note, deck or mock and it will show up here — searchable forever."}
      </p>
      <div className="mt-5 flex items-center justify-center gap-2">
        <Button asChild variant="outline" size="sm">
          <Link to="/notes/workspace">Create notes</Link>
        </Button>
        <Button asChild size="sm">
          <Link to="/ai/smart-flashcards">Make flashcards</Link>
        </Button>
      </div>
    </div>
  );
}
