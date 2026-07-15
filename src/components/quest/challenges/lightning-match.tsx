/**
 * Raman Quest — Lightning Match challenge.
 *
 * Click a left tile, then click its right partner. Correct pairs stay lit;
 * mismatches gently pulse and clear. Fully keyboard-accessible (Tab +
 * Enter/Space). No drag lib required, so it works everywhere.
 */
import { useMemo, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import type { ChallengeProps, LightningMatchPayload } from "@/lib/quest/types";
import { toRoomResult } from "@/lib/quest/scoring";
import { MOTION } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type Side = "L" | "R";
type Selected = { side: Side; id: string } | null;

function shuffle<T>(xs: T[]): T[] {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function LightningMatch({ payload, onSubmit, onHint }: ChallengeProps<LightningMatchPayload>) {
  const startedAt = useRef(Date.now());
  const leftIds = useMemo(() => shuffle(payload.pairs.map((p) => p.id)), [payload]);
  const rightIds = useMemo(() => shuffle(payload.pairs.map((p) => p.id)), [payload]);
  const [selected, setSelected] = useState<Selected>(null);
  const [matched, setMatched] = useState<Set<string>>(() => new Set());
  const [wrong, setWrong] = useState<{ l: string; r: string } | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [tries, setTries] = useState(0);

  const pickTile = (side: Side, id: string) => {
    if (matched.has(id) && selected?.id === id) return;
    if (!selected) return setSelected({ side, id });
    if (selected.side === side) return setSelected({ side, id });
    // opposite side — attempt a match
    const l = selected.side === "L" ? selected.id : id;
    const r = selected.side === "R" ? selected.id : id;
    setTries((n) => n + 1);
    if (l === r) {
      const next = new Set(matched); next.add(l); setMatched(next);
      setSelected(null);
      if (next.size === payload.pairs.length) {
        onSubmit(toRoomResult({
          startedAt: startedAt.current,
          correctItemCount: payload.pairs.length,
          totalItemCount: payload.pairs.length,
          hintsUsed,
          conceptKeys: payload.pairs.map((p) => p.conceptKey).filter(Boolean) as string[],
        }));
      }
    } else {
      setWrong({ l, r });
      setTimeout(() => { setWrong(null); setSelected(null); }, 500);
    }
  };

  const handleHint = () => {
    // Reveal a random still-unmatched pair briefly.
    const remaining = payload.pairs.filter((p) => !matched.has(p.id));
    if (!remaining.length) return;
    const pick = remaining[Math.floor(Math.random() * remaining.length)];
    setHintsUsed((n) => n + 1);
    onHint();
    setSelected({ side: "L", id: pick.id });
    setTimeout(() => { setSelected(null); }, 900);
  };

  const skip = () => {
    onSubmit(toRoomResult({
      startedAt: startedAt.current,
      correctItemCount: matched.size,
      totalItemCount: payload.pairs.length,
      hintsUsed,
      conceptKeys: payload.pairs.map((p) => p.conceptKey).filter(Boolean) as string[],
    }));
  };

  const pairById = new Map(payload.pairs.map((p) => [p.id, p]));
  const totalDone = matched.size;
  const totalPairs = payload.pairs.length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{payload.instruction}</p>
        <p className="text-xs tabular-nums text-muted-foreground">
          {totalDone} / {totalPairs} matched · {tries} tries
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <TileColumn
          side="L"
          ids={leftIds}
          selected={selected}
          matched={matched}
          wrong={wrong}
          getLabel={(id) => pairById.get(id)?.left ?? id}
          onPick={pickTile}
          label="Concepts"
        />
        <TileColumn
          side="R"
          ids={rightIds}
          selected={selected}
          matched={matched}
          wrong={wrong}
          getLabel={(id) => pairById.get(id)?.right ?? id}
          onPick={pickTile}
          label="Definitions"
        />
      </div>
      <div className="flex flex-wrap gap-2 justify-end">
        <Button variant="ghost" size="sm" onClick={handleHint} aria-label="Reveal a hint">
          <Sparkles className="size-4 mr-1" aria-hidden /> Hint
        </Button>
        <Button variant="outline" size="sm" onClick={skip} aria-label="Finish and score this room">
          Finish room
        </Button>
      </div>
    </div>
  );
}

function TileColumn(props: {
  side: Side;
  ids: string[];
  selected: Selected;
  matched: Set<string>;
  wrong: { l: string; r: string } | null;
  getLabel: (id: string) => string;
  onPick: (side: Side, id: string) => void;
  label: string;
}) {
  const { side, ids, selected, matched, wrong, getLabel, onPick, label } = props;
  return (
    <ul aria-label={label} className="space-y-2">
      {ids.map((id) => {
        const isMatched = matched.has(id);
        const isSelected = selected?.side === side && selected.id === id;
        const isWrong = wrong && ((side === "L" && wrong.l === id) || (side === "R" && wrong.r === id));
        return (
          <li key={id}>
            <button
              type="button"
              onClick={() => onPick(side, id)}
              disabled={isMatched}
              aria-pressed={isSelected}
              aria-label={`${label} option: ${getLabel(id)}`}
              className={cn(
                "w-full text-left rounded-2xl border px-4 py-3 text-sm transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                MOTION.fast,
                isMatched && "border-emerald-500/40 bg-emerald-500/10 text-foreground",
                !isMatched && !isSelected && "border-border bg-card hover:bg-accent/40",
                isSelected && "border-primary bg-primary/10 text-foreground",
                isWrong && "border-red-500/50 bg-red-500/10 motion-safe:animate-pulse",
              )}
            >
              {getLabel(id)}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
