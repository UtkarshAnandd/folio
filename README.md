# Folio

A local-first study shelf for university students. Import your PDFs onto an interactive 3D bookshelf and read them in a clean reader. Your files never leave your device.

See `PRODUCT.md`, `ARCHITECTURE.md` and `ROADMAP.md` for the plan, and `docs/decisions/` for recorded decisions.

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

## Status

Milestone 0 and the core of Milestone 1 are done: import with duplicate detection, library grid and list with shelves, search and sorting, the PDF reader with saved progress, and the 3D shelf with the open animation.
