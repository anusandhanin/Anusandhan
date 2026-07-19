/**
 * Notes Studio V3 — Learning Notebook (feature-module entry point).
 *
 * Notes are not documents. They are the student's second brain. This
 * module organizes the studio as a set of tree-shakable subsystems so
 * every note becomes a living learning object connected to Reader,
 * Flashcards, Quiz, Mind Maps, Infographics, Planner, Learning Memory,
 * Exam Hub, and Mock Tests.
 *
 * Route surface: `/notes` (legacy `/ai/notes` redirects here).
 *
 * Subsystems:
 *   types/               – shared TypeScript contracts
 *   landing/             – hero, recent, pinned, continue writing, streak
 *   note-types/          – Lecture, Cornell, Cheat Sheet, Formula, etc.
 *   editor/              – rich editor (headings, KaTeX, Mermaid, embeds…)
 *   ai/                  – Raman writing actions (explain, quiz, expand…)
 *   knowledge/           – concept/definition/formula detection
 *   integration/         – adapters to Reader, Flashcards, Quiz, etc.
 *   modes/               – Writing, Reading, Focus, Revision, Presentation
 *   revision/            – mastery overlay, weak/strong, spaced revision
 *   interactive/         – click-to-open Raman/related-notes/PYQs
 *   collections/         – subject, chapter, semester, exam, smart
 *   search/              – semantic search over notes
 *   history/             – versioning, restore, compare, branch, merge
 *   offline/             – autosave, drafts, conflict resolution
 *   export/              – PDF, Markdown, DOCX, HTML, print, Notion
 *   analytics/           – writing/revision time, mastery, streaks
 *   raman-sidebar/       – persistent grounded assistant
 *   hardening/           – Phase-7 style audit runners & checklist
 */

export * as types from "./types";
export * as landing from "./landing";
export * as noteTypes from "./note-types";
export * as editor from "./editor";
export * as ai from "./ai";
export * as knowledge from "./knowledge";
export * as integration from "./integration";
export * as modes from "./modes";
export * as revision from "./revision";
export * as interactive from "./interactive";
export * as collections from "./collections";
export * as search from "./search";
export * as history from "./history";
export * as offline from "./offline";
export * as exportEngine from "./export";
export * as analytics from "./analytics";
export * as ramanSidebar from "./raman-sidebar";
export * as hardening from "./hardening";
