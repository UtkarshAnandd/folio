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

## Milestone 1.5 — The hall (about 2 weeks)

Design and prototype are done (DESIGN.md, the design canvas and the hall prototype). Status: tasks 1–5 are built; the usability sessions and the performance check on real hardware are still to do. Build tasks, one pull request each:

1. New look: Desk palette, bundled Literata and Atkinson Hyperlegible Next, existing 2D screens restyled.
2. Schema version 2: floors, subjects, shelves inside subjects, the reading desk, with a tested migration.
3. The hall engine ported from the prototype, fed by real library data; opening a book goes into the real reader and back.
4. Catalogue drawer with search and fly-to; Continue reading; first-run floor templates; Move to with Undo.
5. Tests: layout and migration unit tests; end-to-end flows; screenshots checked against the design skill.

Follow-ups found while building: subjects beyond four per floor get bookcases on the side galleries; a second bookcase when a subject outgrows six rows; touch devices need a pass on tablets.

Exit criteria: the usability script in DESIGN.md Section 10 passes with at least one school student and one researcher; 3 floors × 300 books stay smooth on a MacBook Air; every animation can be skipped; everything is reachable from the catalogue by keyboard.

## Milestone 2 — Highlights and My Knowledge (weeks 3–4)

Status: the data layer is built and tested (storage, anchoring and re-anchoring, the My Knowledge query, Markdown export). The reader's highlight interface and the My Knowledge screen are next.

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
