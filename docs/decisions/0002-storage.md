# 0002. Dexie for metadata, OPFS for binaries

Status: Accepted

## Context

Folio stores metadata and annotations (small, queried often) and original PDFs (large, read whole).

## Decision

- Metadata lives in IndexedDB through Dexie, which provides versioned schemas, indexes and transactions with a small footprint.
- Binaries live in the Origin Private File System when the browser supports writable OPFS handles; otherwise they fall back to an IndexedDB table.
- Everything goes through the `StorageService` interface in `src/services/storage`.

## Consequences

- Large files do not bloat the metadata database.
- Tests run against an in-memory implementation and against IndexedDB through `fake-indexeddb`.
- Browsers can evict this data. Folio requests persistent storage after the first import, and backup and restore (Milestone 5) is the real safety net.
