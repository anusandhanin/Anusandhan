import js from "@eslint/js";
import eslintPluginPrettier from "eslint-plugin-prettier/recommended";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

// --- Exam Intelligence access guardrails ---------------------------------
// Only the Architect and the Provider may touch exam_intelligence.
// AI consumer modules may not directly read the exam hierarchy tables —
// they must go through getExamContext() / loadExamContext().
const USE_PROVIDER_MSG =
  "Direct access to exam_intelligence / exam hierarchy tables is forbidden here. Use getExamContext(examId) or loadExamContext() from '@/lib/exam-context-provider.functions'.";

const restrictExamIntelligence = {
  selector:
    "CallExpression[callee.property.name='from'] > Literal[value='exam_intelligence']",
  message: USE_PROVIDER_MSG,
};

const restrictExamHierarchy = [
  "exam_subjects",
  "exam_chapters",
  "exam_topics",
].map((table) => ({
  selector: `CallExpression[callee.property.name='from'] > Literal[value='${table}']`,
  message: USE_PROVIDER_MSG,
}));

export default tseslint.config(
  { ignores: ["dist", ".output", ".vinxi"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "server-only",
              message:
                "TanStack Start does not use the Next.js `server-only` package. Rename the module to `*.server.ts` or mark it with `@tanstack/react-start/server-only`.",
            },
          ],
        },
      ],
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  // Global: nobody may query exam_intelligence directly.
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": ["error", restrictExamIntelligence],
    },
  },
  // Allow-list: Architect + Provider are the only writers/readers.
  {
    files: [
      "src/lib/exam-architect.functions.ts",
      "src/lib/exam-architect.server.ts",
      "src/lib/exam-context-provider.functions.ts",
    ],
    rules: { "no-restricted-syntax": "off" },
  },
  // AI consumer modules: also forbid direct exam hierarchy queries.
  {
    files: [
      "src/lib/raman*.ts",
      "src/lib/raman*.tsx",
      "src/lib/mock*.ts",
      "src/lib/quiz*.ts",
      "src/lib/planner*.ts",
      "src/lib/study-plan*.ts",
      "src/lib/daily-challenge*.ts",
      "src/lib/revision*.ts",
      "src/lib/flashcard*.ts",
      "src/lib/mind-map*.ts",
      "src/lib/analytics*.ts",
      "src/lib/recommendation*.ts",
      "src/lib/document-reader*.ts",
      "src/lib/knowledge-provider.functions.ts",
      "src/routes/_authenticated/raman*.tsx",
      "src/routes/_authenticated/ai.*.tsx",
      "src/routes/_authenticated/planner.tsx",
      "src/routes/_authenticated/analytics.tsx",
      "src/routes/_authenticated/challenges.tsx",
      "src/routes/_authenticated/flashcards.tsx",
    ],
    rules: {
      "no-restricted-syntax": [
        "error",
        restrictExamIntelligence,
        ...restrictExamHierarchy,
      ],
    },
  },

  // --- Visual Language v1.0 governance -----------------------------------
  // Authenticated pages MUST compose from `@/components/canvas`.
  // Deprecated primitive barrels are blocked in `src/routes/_authenticated/**`.
  // A narrow allow-list covers files pending migration; new files must not
  // be added to it — every new authenticated page starts on the canvas.
  {
    files: ["src/routes/_authenticated/**/*.{ts,tsx}"],
    ignores: [
      // Legacy consumers scheduled for migration (RC5 sweep). Do NOT extend.
      "src/routes/_authenticated/admin.referrals.tsx",
      "src/routes/_authenticated/ai.flashcards-studio.tsx",
      "src/routes/_authenticated/ai.notes.tsx",
      "src/routes/_authenticated/ai.quiz-studio.tsx",
      "src/routes/_authenticated/ai.revision-studio.tsx",
      "src/routes/_authenticated/analytics.tsx",
      "src/routes/_authenticated/community.$slug.tsx",
      "src/routes/_authenticated/community.ambassadors.tsx",
      "src/routes/_authenticated/community.leaderboards.tsx",
      "src/routes/_authenticated/community.tsx",
      "src/routes/_authenticated/comparator.tsx",
      "src/routes/_authenticated/concept.$topic.tsx",
      "src/routes/_authenticated/dashboard.tsx",
      "src/routes/_authenticated/exam-studio.$exam.tsx",
      "src/routes/_authenticated/exam-studio.tsx",
      "src/routes/_authenticated/library.tsx",
      "src/routes/_authenticated/mistake-book.tsx",
      "src/routes/_authenticated/planner.tsx",
      "src/routes/_authenticated/read.index.tsx",
      "src/routes/_authenticated/referrals.tsx",
      "src/routes/_authenticated/study-hub.$topic.tsx",
      "src/routes/_authenticated/study-hub.index.tsx",
      "src/routes/_authenticated/study-hub.new.tsx",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "server-only",
              message:
                "TanStack Start does not use the Next.js `server-only` package.",
            },
          ],
          patterns: [
            {
              group: [
                "@/components/app/ui",
                "@/components/app/ui/*",
                "@/components/ui/page-primitives",
              ],
              message:
                "Deprecated. Compose authenticated pages from `@/components/canvas` (PageCanvas, PageHero, Section, Surface, ActionCard, PrimaryButton, GhostButton, Chip, EmptyState, CanvasSkeleton, Display/Heading/Body/Caption). See src/components/canvas/README.md.",
            },
          ],
        },
      ],
    },
  },

  eslintPluginPrettier,
);

