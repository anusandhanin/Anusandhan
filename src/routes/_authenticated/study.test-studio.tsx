/**
 * Test Studio — additive builder that composes a Learning Session from
 * filters. Does NOT replace Mock Studio. Session runs inside SessionShell.
 */
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { SessionShell } from "@/components/session/session-shell";
import type { SessionGoal } from "@/lib/session/types";

export const Route = createFileRoute("/_authenticated/study/test-studio")({
  head: () => ({
    meta: [
      { title: "Test Studio · Anusandhan" },
      { name: "description", content: "Build a custom adaptive test — filter by concept, PYQ, exam, difficulty, and timing." },
    ],
  }),
  component: TestStudioPage,
});

interface Config {
  count: number;
  difficulty: "easy" | "medium" | "hard" | "mixed";
  adaptive: boolean;
  types: { mcq: boolean; multi: boolean; short: boolean; numeric: boolean };
  concept: string;
  topic: string;
  pyqOnly: boolean;
  examOnly: boolean;
  timerMin: number;
  negativeMarking: boolean;
  reviewMode: boolean;
  goal: SessionGoal;
}

const DEFAULT: Config = {
  count: 20, difficulty: "mixed", adaptive: true,
  types: { mcq: true, multi: false, short: false, numeric: false },
  concept: "", topic: "", pyqOnly: false, examOnly: false,
  timerMin: 30, negativeMarking: false, reviewMode: true, goal: "practice",
};

function TestStudioPage() {
  const [cfg, setCfg] = useState<Config>(DEFAULT);
  const [running, setRunning] = useState(false);

  if (running) {
    return (
      <div className="container max-w-4xl py-6">
        <SessionShell
          scope={{ kind: cfg.pyqOnly ? "topic" : "chapter", label: cfg.topic || cfg.concept || "Custom test" }}
          defaultGoal={cfg.goal}
          totalQuestions={cfg.count}
          renderLearn={(ctrl) => (
            <div className="rounded-xl border bg-muted/40 p-4 text-sm text-muted-foreground">
              {ctrl.state?.answers.length ?? 0} / {cfg.count} — hook your existing question runner here.
            </div>
          )}
        />
        <Button variant="ghost" className="mt-3" onClick={() => setRunning(false)}>Back to builder</Button>
      </div>
    );
  }

  return (
    <div className="container max-w-3xl py-8 space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Test Studio</h1>
        <p className="text-sm text-muted-foreground mt-1">Design a session. Raman adapts as you go.</p>
      </header>

      <section className="rounded-2xl border bg-card p-5 space-y-5">
        <Row label="Question count">
          <Input type="number" min={5} max={100} value={cfg.count} onChange={(e) => setCfg({ ...cfg, count: +e.target.value })} className="w-24" />
        </Row>
        <Row label="Difficulty">
          <select value={cfg.difficulty} onChange={(e) => setCfg({ ...cfg, difficulty: e.target.value as Config["difficulty"] })}
            className="h-9 rounded-md border bg-background px-2 text-sm">
            <option value="easy">Easy</option><option value="medium">Medium</option>
            <option value="hard">Hard</option><option value="mixed">Mixed</option>
          </select>
        </Row>
        <Row label="Adaptive">
          <Switch checked={cfg.adaptive} onCheckedChange={(v) => setCfg({ ...cfg, adaptive: v })} />
        </Row>
        <Row label="Question types">
          <div className="flex flex-wrap gap-3 text-sm">
            {(Object.keys(cfg.types) as Array<keyof Config["types"]>).map((k) => (
              <label key={k} className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={cfg.types[k]} onChange={(e) => setCfg({ ...cfg, types: { ...cfg.types, [k]: e.target.checked } })} />
                {k.toUpperCase()}
              </label>
            ))}
          </div>
        </Row>
        <Row label="Concept filter">
          <Input value={cfg.concept} onChange={(e) => setCfg({ ...cfg, concept: e.target.value })} placeholder="e.g. Electrochemistry" />
        </Row>
        <Row label="Topic filter">
          <Input value={cfg.topic} onChange={(e) => setCfg({ ...cfg, topic: e.target.value })} placeholder="e.g. Nernst equation" />
        </Row>
        <Row label="PYQ only">
          <Switch checked={cfg.pyqOnly} onCheckedChange={(v) => setCfg({ ...cfg, pyqOnly: v })} />
        </Row>
        <Row label="Exam-level only">
          <Switch checked={cfg.examOnly} onCheckedChange={(v) => setCfg({ ...cfg, examOnly: v })} />
        </Row>
        <Row label="Timer (minutes)">
          <Input type="number" min={0} max={180} value={cfg.timerMin} onChange={(e) => setCfg({ ...cfg, timerMin: +e.target.value })} className="w-24" />
        </Row>
        <Row label="Negative marking">
          <Switch checked={cfg.negativeMarking} onCheckedChange={(v) => setCfg({ ...cfg, negativeMarking: v })} />
        </Row>
        <Row label="Review mode">
          <Switch checked={cfg.reviewMode} onCheckedChange={(v) => setCfg({ ...cfg, reviewMode: v })} />
        </Row>
        <Row label="Session goal">
          <select value={cfg.goal} onChange={(e) => setCfg({ ...cfg, goal: e.target.value as SessionGoal })}
            className="h-9 rounded-md border bg-background px-2 text-sm">
            <option value="practice">Practice</option>
            <option value="exam-prep">Exam prep</option>
            <option value="fix-weak">Fix weak areas</option>
            <option value="quick-revise">Quick revise</option>
            <option value="last-minute">Last minute</option>
            <option value="confidence">Build confidence</option>
          </select>
        </Row>
      </section>

      <div className="flex items-center justify-between gap-3">
        <Button variant="outline" onClick={() => setCfg(DEFAULT)}>Reset</Button>
        <Button onClick={() => setRunning(true)}>Create session</Button>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <Label className="text-sm">{label}</Label>
      <div>{children}</div>
    </div>
  );
}
