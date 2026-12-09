# ROADMAP.md — Folio

Each milestone ends with a working, demonstrable product. Each task below is sized for one Claude Code session and one pull request. Do not start a milestone until the previous one meets its exit criteria.

## Milestone 0 — Foundation (2–3 days)

1. Scaffold Vite + React + TypeScript (strict), Tailwind, shadcn/ui, Vitest, Playwright, ESLint.
2. Record the Phase 0 decisions listed in ARCHITECTURE.md Section 12 as short decision documents in `docs/decisions/`.
3. Implement the storage service interface with an in-memory version for tests and the IndexedDB/OPFS version.
4. Set up CI that runs lint, typecheck and tests on every pull request.
5. Deploy an empty shell to Cloudflare Pages.

Exit criteria: the app deploys; CI is green; the storage service passes its tests.

## Milestone 1 — Shelf and reader (weeks 1–2)

1. Import PDFs by picker and drag and drop, with hashing, deduplication and metadata extraction in a worker.
2. Library grid/list view with shelves, search, sorting and deletion.
3. PDF reader with page virtualization, zoom, keyboard navigation, themes and saved progress.
4. 3D shelf with instanced books, spine textures and page-count thickness.
5. Pick-up and open animation handing off to the reader; reduced-motion and no-WebGL fallback.
6. Persistent storage request after first import.

Exit criteria: 200 books at 60 fps on integrated graphics; a 300-page PDF opens to the first page in under 1 second. Record and post the first demo video.

## Milestone 1.5 — Subjects, the room and motion (about 1.5 weeks)

Design work (DESIGN.md Section 6, phases 1–5) runs first and is time-boxed to one week in total. Build tasks:

1. Apply the new visual direction: tokens, self-hosted Literata and Atkinson Hyperlegible Next, side panel in reading-room green (see `.claude/skills/folio-design`).
2. Schema version 2: subjects, shelves inside subjects, the To sort desk, with a tested migration.
3. Side panel tree (subjects → shelves), breadcrumb, starter templates on first run, "Move to…" with Undo.
4. `viewState` state machine and URL sync, with unit tests.
5. Motion tokens and the GSAP Director; replace the existing hand-written animations.
6. Room layout: bookcases per subject, plaques, the desk, camera anchors, lazy spine atlases.
7. Camera travel between room, subject and shelf; book open and close sequences.
8. Search highlighting in the room; `/` search and `Ctrl/Cmd + K` command palette.
9. Reduced-motion and no-WebGL paths; usability test (DESIGN.md Section 10).

Exit criteria: all tasks in the usability script pass with at least one school student and one researcher; 8 subjects × 200 books at 60 fps on a MacBook Air; every animation can be skipped.

## Milestone 2 — Highlights and My Knowledge (weeks 3–4)

1. Text highlights in four colours with page-relative rectangles and quote anchors.
2. Notes on highlights and page bookmarks.
3. Re-anchoring tests for zoom changes and reopened documents.
4. My Knowledge view with search, filters, sorting and jump-to-source.
5. Markdown export of annotations.

Exit criteria: highlights stay correctly positioned across zoom levels and sessions; every annotation is reachable from My Knowledge.

## Milestone 3 — Review (week 5)

1. Card model and creation from highlights, including automatic creation for a chosen colour.
2. FSRS scheduling with ts-fsrs and review logs.
3. Daily review screen with grading, due count and streak.

Exit criteria: a full review session works offline; scheduling matches ts-fsrs reference behaviour in tests.

## Milestone 4 — Ask Your Shelf and smart import (weeks 6–7)

1. Background text extraction and chunking for every book.
2. In-browser embeddings with a cached model; vector storage.
3. Semantic search with results linked to exact pages.
4. AI connectors (ARCHITECTURE.md Section 16): OpenAI-compatible and Anthropic adapters, Test connection, consent screen showing what is sent, token usage after each answer.
5. Cited AI answers grounded only in retrieved passages, with a "not found" path.
6. Folder import in Chromium and suggested shelf placement.

Exit criteria: search returns relevant passages offline; every AI answer contains working page citations; no request is sent without consent.

## Milestone 5 — Share, safety and launch (week 8)

1. Shelf card generation and sharing.
2. Full backup and restore with validation; backup reminders.
3. PWA install and offline app shell.
4. Privacy-safe analytics for the success metrics in PRODUCT.md, or none if Phase 0 decided against it.
5. Landing page explaining the product and its privacy promise.
6. Accessibility pass on the 2D interface and the reader.
7. Launch to the first 100 students.

Exit criteria: a backup restores correctly on a second browser; the landing page is live; metrics are being collected.

## After launch

Prioritize based on what users actually do, measured against the metrics in PRODUCT.md. Candidate items, in no fixed order:

- EPUB support with reflowable text.
- Mobile reading improvements.
- Opt-in AI-generated review questions.
- Export to Anki.
- Optional sync (would require revisiting the no-backend architecture).

Every item added here must state the user evidence behind it.
