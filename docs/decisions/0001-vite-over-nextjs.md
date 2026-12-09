# 0001. Vite + React instead of Next.js

Status: Accepted

## Context

Folio has no backend. Every document, record and index lives in the browser, and the app is served as static files.

## Decision

Use Vite + React + TypeScript.

## Consequences

- No server rendering, routing conventions or server runtime to work around.
- Faster development server and simpler worker and WASM handling.
- If a server is ever needed (for example, sync), it will be a separate service, not part of the frontend build.
