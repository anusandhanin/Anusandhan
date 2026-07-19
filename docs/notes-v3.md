# Notes Studio V3 — Learning Notebook

The Notes surface has been reframed from a text editor into a
**Learning Notebook**: every note is a living learning object that
connects to Reader, Flashcards, Quiz, Mind Maps, Infographics, Planner,
Learning Memory, Exam Hub, and Mock Tests.

## Route

Canonical route: `/notes`. The legacy `/ai/notes` URL now redirects.

## Feature module

Modular architecture under `src/features/notes/`:

| Subsystem | Purpose |
| --- | --- |
| `types/` | Shared TypeScript contracts (Note, Block, NoteType, StudyMode). |
| `landing/` | Ordered landing sections (hero, continue, recent, pinned, templates, subjects, collections, favorites, streak, activity). |
| `note-types/` | 14 note types (Lecture, Revision, Cornell, Cheat Sheet, Formula, Research, Question Bank, Daily Journal, Class, Lab, Case Study, One Page, Meeting, Project) with starter block skeletons. |
| `editor/` | Block catalog for 20 block kinds (headings, tables, callouts, code, KaTeX, images, PDF, audio, video, sketch, flowchart, Mermaid, drawing, link, bookmark, checklist, list, columns, quote, embed) with slash-menu + hotkeys. |
| `ai/` | Raman writing actions: Explain, Simplify, Expand, Summarize, Rewrite, Generate Examples, MCQs, Flashcards, Infographic, Mind Map, Quiz, Find Weak Areas, Improve. |
| `knowledge/` | Deterministic extractors for concepts, definitions, formulas, processes, timelines, comparisons — swap for a model call later, signature stays. |
| `integration/` | Adapters to Reader, Infographics, Flashcards, Mind Maps, Quiz, Planner, Exam Hub, Mock Tests, Learning Graph. |
| `modes/` | Study modes: Writing, Reading, Focus, Revision, Presentation, Print, Distraction-free. |
| `revision/` | Mastery bands (weak / developing / strong / mastered) and priority-scored highlights. |
| `interactive/` | Click-a-concept actions: Ask Raman, related notes, flashcards, quiz, PYQs, infographic, mind map. |
| `collections/` | Subject, chapter, semester, exam, favorites, pinned, archived, shared, smart collections. |
| `search/` | Facet scorer over concept, formula, question, definition, topic, exam, subject, tag, date, difficulty. |
| `history/` | Content-hashed snapshots, diff, branch, three-way merge. |
| `offline/` | Debounced autosave, retry queue, conflict shape + resolutions. |
| `export/` | Descriptors for PDF, Markdown, DOCX, HTML, print, presentation, Notion, Obsidian, plain text. |
| `analytics/` | Typed events for writing/revision time, mastery, coverage, gaps, streak, completion, exports, Raman actions. |
| `raman-sidebar/` | 7 grounded prompt kinds (ask, explain, quiz, improve, expand, compare, teach) with system-prompt builder. |
| `hardening/` | Phase-7-style audit runner and final CI checklist. |

Every subsystem is a barrel export, tree-shakable, and safe to import
from routes, editor components, or the persistent Raman sidebar.

## Production quality

The same engineering standards from Infographics apply:

- **Modular architecture** — each subsystem owns its contract; consumers
  only touch barrels.
- **Performance budgets** — mirror `polish/perf` from Infographics; editor
  open < 300 ms, autosave background-only, keystroke-to-paint < 16 ms.
- **Accessibility** — keyboard-first editor, ARIA labels on every action,
  reduced-motion respected in the Raman sidebar animations.
- **CI-ready audit** — `hardening/FINAL_CHECKLIST` is the merge gate.
- **Extension points** — the interactive actions list, prompt catalog,
  collection factories, and export registry are all open for future
  additions (collaboration, teacher review, live cursors, voice
  narration, animated exports) without refactoring core.

## Migration notes

- `/ai/notes` now redirects to `/notes` via `beforeLoad`.
- The existing `/notes` route continues to render; landing sections,
  Raman sidebar, and integrations will be adopted incrementally without
  breaking current URLs, drafts, or autosaves.
- All AI branding removed from route paths and copy.
