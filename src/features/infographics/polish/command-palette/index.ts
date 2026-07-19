/**
 * Command palette (Cmd/Ctrl + K) — searches templates, actions,
 * insertable components, Raman commands, exports, themes, and
 * collections. Consumers register commands; the UI renders them.
 */

export type CommandGroup =
  | "templates" | "actions" | "insert" | "raman"
  | "export" | "theme" | "collections" | "navigation";

export interface Command {
  id: string;
  group: CommandGroup;
  label: string;
  keywords?: string[];
  shortcut?: string;
  run: () => void | Promise<void>;
}

class CommandRegistry {
  private commands = new Map<string, Command>();

  register(cmd: Command): () => void {
    this.commands.set(cmd.id, cmd);
    return () => this.commands.delete(cmd.id);
  }

  all(): Command[] {
    return Array.from(this.commands.values());
  }

  search(query: string, limit = 20): Command[] {
    const q = query.trim().toLowerCase();
    if (!q) return this.all().slice(0, limit);
    return this.all()
      .map((c) => ({ c, score: score(c, q) }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((r) => r.c);
  }
}

function score(c: Command, q: string): number {
  const hay = `${c.label} ${(c.keywords ?? []).join(" ")} ${c.group}`.toLowerCase();
  if (hay === q) return 1000;
  if (hay.startsWith(q)) return 500;
  if (hay.includes(q)) return 200;
  // simple subsequence
  let i = 0;
  for (const ch of hay) if (ch === q[i]) i++;
  return i === q.length ? 50 : 0;
}

export const commandRegistry = new CommandRegistry();

export const OPEN_PALETTE_SHORTCUT = "mod+k";
