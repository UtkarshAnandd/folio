# Folio

A local-first library hall for students' PDFs. Your books stand on wooden galleries, grouped into floors and subjects. Scroll to walk along a floor, keep scrolling to climb to the next one, and take a book down to read it. Your files never leave your device: there is no account and no server.

![The ground floor of the hall, with a Continue reading card](docs/screenshots/hall.jpg)

| Shelf zoom: point at a book to see its title | Floor zoom on Level 2 |
|---|---|
| ![A shelf of the user's books between brass bookends, with a caption](docs/screenshots/shelf.jpg) | ![The second floor of the hall seen from the open middle](docs/screenshots/floor.jpg) |
| **Catalogue: search and fly to anything** | **First run: pick a starting layout** |
| ![The catalogue drawer listing floors and subjects](docs/screenshots/catalogue.jpg) | ![The first-run picker with School, College, Research and Start empty](docs/screenshots/first-run.jpg) |

## What works today

- **Import:** add PDFs by button or drag and drop. Duplicates are detected by content hash; files that are not PDFs are rejected with a reason. New books wait on the reading desk.
- **The hall:** a plain three.js scene with one bookcase per subject. Scroll or swipe to walk, scroll past the end of a floor to change floor, and switch between Floor, Bookcase and Shelf zoom. It only draws when something moves.
- **Opening a book:** the book slides out, turns its cover to you and opens in the reader. Back puts it on its shelf again.
- **Reader:** PDF.js with selectable text, zoom and fit width, light, sepia and dark themes, and reading progress that survives reloads.
- **Organizing:** first-run templates (School, College, Research), new subjects and floors, Move to with Undo, and a catalogue with search.
- **List view:** a grid and list of every book, used on phones and without WebGL.

## Getting started

```bash
pnpm install
pnpm exec playwright install chromium
pnpm dev
```

## Checks

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
```

## How it is built

React 19, TypeScript, Vite and Tailwind for the interface; Dexie (IndexedDB) for metadata and the Origin Private File System for the PDFs; PDF.js for reading; three.js and GSAP for the hall. The hall's layout is a pure function with unit tests, and the main flows have Playwright tests.

Read `PRODUCT.md`, `DESIGN.md`, `ARCHITECTURE.md` and `ROADMAP.md` for the plan, and `docs/decisions/` for recorded decisions.

## Known limits

- Each floor shows its first four subjects on the front wall; further subjects are in the list view until the side galleries get bookcases.
- The hall has been tested in Chrome with a software renderer, not yet measured on real laptops and tablets.
- Notes, highlights, flashcards and the AI connectors are designed (see `ROADMAP.md`) but not built yet.
