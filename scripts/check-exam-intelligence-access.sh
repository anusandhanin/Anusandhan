#!/usr/bin/env bash
# Exam Intelligence access guardrail — ripgrep-based backup for CI/pre-commit.
# Fails when the canonical access rules are violated, even if ESLint is skipped.
#
# Rules (mirrors eslint.config.js):
#   1. Only exam-architect.* and exam-context-provider.functions.ts may query
#      the "exam_intelligence" table.
#   2. AI consumer modules may not directly query exam_subjects /
#      exam_chapters / exam_topics — they must use getExamContext().
set -euo pipefail

FAIL=0
RG="${RG:-rg}"

# --- Rule 1: exam_intelligence -----------------------------------------------
ALLOW_INTEL_RE='src/lib/exam-architect\.(functions|server)\.ts|src/lib/exam-context-provider\.functions\.ts'
INTEL_HITS=$("$RG" -n --no-heading -g 'src/**/*.{ts,tsx}' \
  "\.from\(['\"]exam_intelligence['\"]" src \
  | grep -Ev "^($ALLOW_INTEL_RE):" || true)

if [ -n "$INTEL_HITS" ]; then
  echo "❌ Direct access to 'exam_intelligence' is only allowed in the Architect and Provider:"
  echo "$INTEL_HITS"
  echo "   → Use getExamContext(examId) from '@/lib/exam-context-provider.functions'."
  FAIL=1
fi

# --- Rule 2: exam hierarchy inside AI consumers ------------------------------
CONSUMER_GLOBS=(
  'src/lib/raman*'
  'src/lib/mock*'
  'src/lib/quiz*'
  'src/lib/planner*'
  'src/lib/study-plan*'
  'src/lib/daily-challenge*'
  'src/lib/revision*'
  'src/lib/flashcard*'
  'src/lib/mind-map*'
  'src/lib/analytics*'
  'src/lib/recommendation*'
  'src/lib/document-reader*'
  'src/lib/knowledge-provider.functions.ts'
  'src/routes/_authenticated/raman*.tsx'
  'src/routes/_authenticated/ai.*.tsx'
  'src/routes/_authenticated/planner.tsx'
  'src/routes/_authenticated/analytics.tsx'
  'src/routes/_authenticated/challenges.tsx'
  'src/routes/_authenticated/flashcards.tsx'
)

GLOB_ARGS=()
for g in "${CONSUMER_GLOBS[@]}"; do GLOB_ARGS+=(-g "$g"); done

HIER_HITS=$("$RG" -n --no-heading "${GLOB_ARGS[@]}" \
  "\.from\(['\"](exam_subjects|exam_chapters|exam_topics|exam_intelligence)['\"]" src || true)

if [ -n "$HIER_HITS" ]; then
  echo "❌ AI consumer modules must not query exam hierarchy tables directly:"
  echo "$HIER_HITS"
  echo "   → Use getExamContext(examId) / loadExamContext() from '@/lib/exam-context-provider.functions'."
  FAIL=1
fi

if [ "$FAIL" -eq 0 ]; then
  echo "✅ Exam Intelligence access guardrails passed."
fi
exit "$FAIL"
