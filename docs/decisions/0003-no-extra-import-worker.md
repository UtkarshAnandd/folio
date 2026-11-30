# 0003. No dedicated import worker in Milestone 1

Status: Accepted

## Context

ARCHITECTURE.md planned hashing and metadata extraction in a Web Worker.

## Decision

Milestone 1 does not add a separate worker for import:

- `crypto.subtle.digest` is asynchronous and runs off the main thread.
- PDF parsing already runs in PDF.js's own worker.
- Only the cover render (first page at about 300 px wide) touches the main thread, and files are processed one at a time so the interface stays responsive.

## Consequences

Less code and no message-passing layer. Text extraction and embedding for Ask Your Shelf (Milestone 4) are heavier and will get a dedicated worker.
