# CLAUDE.md — Folio

This file is read automatically by Claude Code at the start of every session. It defines what Folio is, what is in scope, and how work must be carried out. Read `PRODUCT.md`, `DESIGN.md`, `ARCHITECTURE.md` and `ROADMAP.md` only when the current task needs them. Any interface or animation work must follow `DESIGN.md`.

## 1. What Folio is

Folio is a local-first study shelf for university students. Students import their PDFs onto an interactive 3D bookshelf, read them in a clean reader, highlight what matters, review those highlights as spaced-repetition flashcards, and ask questions across their whole library with answers that cite the exact page.

One-line pitch: **Your semester's PDFs on a real shelf. Every highlight collected, reviewed and searchable.**

Primary user: computer science and engineering students managing course PDFs, textbooks and papers. Every product decision is made for this user first.

## 2. Scope

### In scope (MVP)

1. Library: import, deduplication, metadata, shelves, search, sorting, reading progress.
2. The hall: floors of galleries, one bookcase per subject, shelves inside each, a reading desk for new books; scroll to walk, scroll past the end to change floor, stepped zoom; take a book down to open it; plus the catalogue drawer and a grid fallback.
3. PDF reader: original layout, page virtualization, zoom, keyboard navigation, page-turn animation (toggleable), three themes (Light, Sepia, Dark).
4. Highlights and notes: multi-colour text highlights, notes on highlights, bookmarks.
5. My Knowledge: one view of every highlight, note and bookmark, with search, filters and jump-to-source.
6. Review: highlights become flashcards scheduled with spaced repetition (FSRS).
7. Ask Your Shelf: local semantic search across all documents; optional AI answers with page citations using the user's own API key.
8. Smart import: folder import, duplicate detection, automatic metadata, suggested shelf placement.
9. Shelf cards: shareable images of a shelf and reading stats (titles and covers only, never file contents).
10. Ownership: persistent storage request, full backup and restore, export of annotations.

### Out of scope (do not build unless ROADMAP.md is updated and approved)

- PDF Studio (merge, split, compress, watermark and similar tools).
- Research archive with citation management.
- Ambient sound system (a single optional rain loop is allowed as a late polish item).
- Cloud sync, accounts, subscriptions.
- Image clippings, two-page spreads, multiple 3D environments.
- Free camera controls (orbit, pan, free flying) in the hall.
- Tags and smart collections.
- EPUB support until the post-launch phase.

If a request falls outside scope, say so and ask before proceeding.

## 3. Technology stack

- Vite + React + TypeScript (strict mode). No server rendering is required because there is no server.
- Tailwind CSS and shadcn/ui for the 2D interface.
- three.js (plain, no React Three Fiber) for the hall engine.
- GSAP (with Observer) for all hall motion; timings follow DESIGN.md Section 7.
- PDF.js for rendering and text extraction.
- IndexedDB (via Dexie) for metadata, annotations, cards and vectors; OPFS for document binaries.
- transformers.js for in-browser embeddings.
- ts-fsrs for spaced-repetition scheduling.
- JSZip for backup archives.
- Vitest for unit tests; Playwright for end-to-end tests.
- Static hosting on Cloudflare Pages; installable as a PWA.

Do not add a dependency without stating why in the pull request description. Prefer the platform over a library when the difference is small.

## 4. Expected commands

```bash
pnpm install
pnpm dev
pnpm build
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
```

Update this section if the scaffold uses different commands.

## 5. Non-negotiable rules

### Privacy

- Documents never leave the device. No document bytes or extracted text are uploaded anywhere, except text chunks sent to the user's chosen AI provider when the user explicitly asks a question with AI answers enabled.
- The user's API key is stored locally, never logged and never sent to any host other than the selected provider.
- Product analytics, if enabled, record page views and feature usage counts only. They never include titles, file names, text or annotations.
- Metadata lookups against external services (for example Crossref for DOIs) require explicit user consent.

### Storage

- All storage access goes through the storage service in `src/services/storage`. Components never call IndexedDB or OPFS directly.
- Metadata and annotations are stored separately from document binaries.
- Original documents are never modified.
- Call `navigator.storage.persist()` after the first import, and surface backup reminders. Browser storage can be cleared by the browser; the product must protect users against that.

### Performance budgets

- 3D shelf: 60 fps with 200 books on a MacBook Air-class machine with integrated graphics.
- Time to first rendered page after opening a book: under 1 second for a 300-page PDF.
- Heavy work (text extraction, hashing, embedding, indexing) runs in Web Workers.
- Respect `prefers-reduced-motion`; every animation has an off switch.

### Engineering

- Strict TypeScript. No `any` without a justifying comment.
- Small modules with clear responsibilities. No component over roughly 250 lines.
- No placeholder features, fake data in production paths, or success messages that are not backed by a real result.
- Every feature has acceptance criteria in `PRODUCT.md` and tests that cover them.

## 6. How each session works

1. Work on exactly one task from `ROADMAP.md`. Restate its objective, scope and acceptance criteria before writing code.
2. Run `git status` first. Never work on `main`; create a branch named `feat/<task>` or `fix/<task>`. Never force-push, never merge pull requests automatically, and never discard uncommitted user changes.
3. Use plan mode for any task touching the 3D scene architecture, the storage schema, or annotation anchoring.
4. Keep pull requests small and independently reviewable.
5. If blocked, stop and report the blocker. Do not invent extra work.

### Definition of done

A task is done only when:

- Acceptance criteria are met and verified by running the app or tests.
- `pnpm lint`, `pnpm typecheck` and `pnpm test` pass; relevant Playwright tests pass.
- Documentation affected by the change is updated.

### Completion report

End every task with:

1. Objective.
2. What was implemented.
3. Files changed.
4. Dependencies added and why.
5. Tests run and results.
6. Performance and privacy notes.
7. Known limitations and remaining work.
8. Branch and pull request reference.

Never claim a feature works without having verified it.
