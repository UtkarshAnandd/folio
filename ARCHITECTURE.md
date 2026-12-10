# ARCHITECTURE.md — Folio

## 1. Overview

Folio is a static single-page application with no backend. All documents, metadata, annotations, flashcards and search indexes live in the browser. The only network calls are: loading the application, downloading the embedding model once, optional DOI metadata lookups with consent, optional AI requests to the provider the user chooses, and optional privacy-safe analytics.

```
src/
  app/                 Routing, layout, providers
  features/
    library/           Import, shelves, metadata editing, grid/list views
    shelf3d/           React Three Fiber scene, book meshes, camera, interactions
    reader/            PDF viewer, page virtualization, themes, page turn
    annotations/       Highlight creation, rendering, anchoring
    knowledge/         My Knowledge view, filters, Markdown export
    review/            Flashcards, FSRS scheduling, review sessions
    ask/               Semantic search UI, AI answers, citations
    share/             Shelf card generation
    settings/          Preferences, API key, backup and restore
  services/
    storage/           Storage interface and IndexedDB/OPFS implementation
    pdf/               PDF.js loading, rendering, text extraction
    search/            Chunking, embedding, vector search
    ai/                Provider adapters for user-supplied API keys
    import/            Hashing, metadata extraction, folder access
    backup/            Archive export and restore
  workers/             Web Worker entry points
  lib/                 Shared utilities and types
```

Features depend on services. Services never depend on features. Components never access storage directly.

## 2. Data model

Stored in IndexedDB unless noted.

```ts
type BookId = string; // SHA-256 of file contents

interface Book {
  id: BookId;
  title: string;
  authors: string[];
  pageCount: number;
  doi?: string;
  shelfId: string;
  coverBlobKey?: string;      // OPFS key for generated or custom cover
  fileKey: string;            // OPFS key for the original PDF
  sizeBytes: number;
  addedAt: number;
  lastOpenedAt?: number;
  progress: { page: number; fraction: number };
  indexStatus: 'pending' | 'indexing' | 'ready' | 'failed';
}

interface Shelf {
  id: string;
  name: string;
  order: number;
}

interface Annotation {
  id: string;
  bookId: BookId;
  kind: 'highlight' | 'bookmark';     // a note is a field on a highlight
  page: number;                       // 1-based
  color?: 'yellow' | 'green' | 'blue' | 'pink';
  note?: string;                      // up to 10,000 characters
  anchor?: PdfAnchor;                 // highlights only
  createdAt: number;
  updatedAt: number;
  schemaVersion: 1;
}

interface PdfAnchor {
  page: number;
  rects: Array<{ x: number; y: number; w: number; h: number }>; // page-relative, 0..1, one per line
  quote: { exact: string; prefix: string; suffix: string };      // 32 characters of context each side
  start: number;                      // offsets into the page text (services/pdf/text.ts)
  end: number;
}

interface Card {
  id: string;
  annotationId: string;
  front: string;
  back: string;
  fsrs: FsrsState;             // from ts-fsrs
  due: number;
}

interface ReviewLog {
  id: string;
  cardId: string;
  grade: 1 | 2 | 3 | 4;
  reviewedAt: number;
}

interface Chunk {
  id: string;
  bookId: BookId;
  page: number;
  text: string;
  vector: Float32Array;
}
```

Document binaries and cover images are stored in OPFS. Everything else is stored in IndexedDB. Each record carries a schema version so that migrations can run on load.

## 3. Storage service

```ts
interface StorageService {
  books: Repository<Book>;
  shelves: Repository<Shelf>;
  annotations: Repository<Annotation>;
  cards: Repository<Card>;
  reviewLogs: Repository<ReviewLog>;
  chunks: VectorRepository<Chunk>;
  files: BlobStore;            // OPFS, with an IndexedDB blob fallback
  requestPersistence(): Promise<boolean>;
  estimate(): Promise<{ usage: number; quota: number }>;
}
```

The interface lets tests use an in-memory implementation and keeps the option of a future sync layer open without changing features.

## 4. Import pipeline

1. Input: file picker, drag and drop, or a directory handle from the File System Access API (Chromium only).
2. In a worker: compute SHA-256, reject duplicates, read the PDF info dictionary, read the first pages' text, detect a DOI with a regular expression.
3. Generate a cover from the first page at low resolution; the user can replace it.
4. Write the binary to OPFS and the record to IndexedDB.
5. Queue the book for indexing (Section 7).
6. Once indexed, suggest a shelf by comparing the book's average embedding with each shelf's average embedding.

## 5. 3D shelf

- One shared box geometry for all books, drawn with `InstancedMesh`; per-instance width (page count), height and colour.
- Spine titles and covers come from a texture atlas generated on a canvas, rebuilt only when the library changes.
- Covers are shown only at close range; distant books show the spine only.
- Rendering stops when nothing is changing (`frameloop="demand"`).
- Pick-up and open animations move a single detached mesh along a camera path, then hand off to the 2D reader. The reader itself is a normal DOM view, not WebGL, so that text selection, accessibility and performance are preserved.
- Fallback: the grid/list view from the library feature, used automatically without WebGL or with reduced motion.

Decision to confirm in Phase 0: shelf layout (single wall versus scrolling room) and maximum visible books before pagination.

## 6. Reader and annotation anchoring

- PDF.js renders each page as a canvas plus a text layer. Only visible pages and one page on either side are rendered; others are released.
- Highlights are drawn as an overlay using page-relative rectangles, so they stay correct at every zoom level.
- Each highlight stores both rectangles and a text quote with prefix and suffix. If a rendering change shifts text, the quote is used to find and re-anchor the highlight.
- Page text is always built by `pageTextFromItems` (PDF.js text items joined, with a newline at each line end), so stored offsets mean the same thing everywhere.
- Re-anchoring (`locateQuote` in `services/annotations/anchor.ts`) tries, in order: the stored offsets; every exact occurrence of the quote, choosing the one whose surrounding text matches the stored prefix and suffix best and then the one nearest the old position; the same ignoring whitespace changes. If none matches it returns nothing, and the reader shows the highlight as detached in My Knowledge rather than drawing it in the wrong place.
- `services/annotations` holds the rules (validation, bookmarks toggle per page, delete with Undo, reading order); `services/knowledge` holds the My Knowledge query and the Markdown export. Both are pure and unit-tested, and the reader and My Knowledge views only call them.
- Deleting a book deletes its annotations. Dexie schema version 3 adds the `annotations` table, indexed by book and page, and leaves existing data untouched.
- The page-turn animation is a CSS/DOM effect on the rendered pages, with an off switch.

## 7. Ask Your Shelf

### Indexing (in a worker)

1. Extract text per page with PDF.js.
2. Split into chunks of about 300–500 tokens with overlap, tagged with book and page.
3. Embed with a small model through transformers.js (candidate: a MiniLM- or BGE-small-class model, quantized). The model is downloaded once and cached.
4. Store vectors in IndexedDB.

### Search

- Brute-force cosine similarity over all vectors in a worker. This is fast enough for tens of thousands of chunks; add an approximate index only if measurement shows it is needed.
- Optionally combine with keyword matching for exact terms such as function names.

### AI answers (optional)

1. Retrieve the top passages.
2. Show the user what will be sent; require confirmation the first time and whenever the provider changes.
3. Send the question and passages directly from the browser to the user's chosen provider with the user's key. Each passage is labelled with its book and page.
4. The prompt instructs the model to answer only from the passages and to cite labels; the interface turns citations into links that open the page.
5. If no passage passes the relevance threshold, show "Not found in your library" and do not call the model.

Provider adapters live in `services/ai`; Section 16 describes them.

## 8. Review

- ts-fsrs handles scheduling. Card state and review logs are stored locally.
- Card creation: manual from a highlight, or automatic for a chosen highlight colour.
- Default card format: a cloze deletion of a key phrase chosen by the user, or a prompt the user writes. AI-generated questions may be added later as an opt-in feature using the same provider adapter.

## 9. Shelf cards

- Rendered to a 2D canvas from metadata only: shelf name, covers, titles, counts, streak.
- Exported as PNG; shared with the Web Share API where available.

## 10. Backup and persistence

- `navigator.storage.persist()` is requested after the first import, with an explanation shown to the user.
- Backup: a single ZIP archive containing a manifest, JSON exports of all records, and the original files. Vectors are excluded and rebuilt on restore.
- Restore validates the manifest and schema version before writing anything.
- The application is a PWA with an offline cache of the app shell.

## 11. Security

- Imported PDFs are rendered with PDF.js with scripting disabled. Embedded JavaScript in documents is never executed.
- A strict Content Security Policy limits network access to the application origin, the model host, and the AI provider hosts the user has configured.
- File types and sizes are validated before processing.
- API keys are stored locally, masked in the interface and excluded from backups unless the user opts in.

## 12. Decisions to record in Phase 0

1. Vite + React over Next.js (no server features needed).
2. Dexie versus a thinner IndexedDB wrapper.
3. Embedding model choice and size.
4. Shelf layout and the 3D-to-reader transition.
5. Analytics provider, or none.
6. EPUB library for the post-launch phase (epub.js versus foliate-js).

## 13. Floors, subjects and shelves (Milestone 1.5)

### Data model (Dexie schema version 2)

```ts
interface Floor {
  id: string;
  name: string;          // e.g. "Computer Science", "Semester 5"
  order: number;         // 0 = ground floor
  createdAt: number;
}

interface Subject {
  id: string;
  floorId: string;
  name: string;          // shown on the bookcase plaque
  order: number;         // position along the floor's walk
  createdAt: number;
}

interface Shelf {
  id: string;
  subjectId: string;     // new in v2
  name: string;
  order: number;         // 0 = top shelf
  createdAt: number;
}

// Book.shelfId: a shelf id, or DESK_ID for books waiting on the reading desk.
```

Migration from version 1: create a floor "General" and a subject "General" on it; every existing shelf except Unsorted becomes a shelf of that subject; books on Unsorted move to `DESK_ID`; the Unsorted shelf is removed. The migration is a pure function (`migrateV1toV2`) called from Dexie's `upgrade()`, with unit tests on fixture data.

## 14. The hall engine

The hall is a plain three.js engine (`src/features/hall/engine/`), not React Three Fiber: it draws thousands of instanced books and runs GSAP timelines directly on three.js objects, and React reconciliation adds nothing there. React renders only the 2D interface around it. Decision record: `docs/decisions/0006-hall-engine.md`.

```
src/features/hall/
  engine/
    layout.ts       pure: floors/subjects/shelves/books → bookcases, book transforms, walking stops (unit-tested)
    textures.ts     procedural wood, lamp glow, plaques
    books.ts        spine atlas, spine normal map, leather grain, page edges
    scene.ts        builds the hall from a layout: bookcases, galleries, railings, doorways, desk, lamps, books
    navigation.ts   scroll/pinch/keys → camera along fixed tracks (GSAP Observer + tweens), floor climbing, fly-to
    picking.ts      pointing and clicking books on the instanced mesh
    opening.ts      take-down-and-turn timeline, and its reverse
    engine.ts       owns renderer, scene, camera, render-on-demand loop; exposes a small API and events
  HallView.tsx      mounts the engine, renders the floor rail, zoom switch, floor map, caption, continue card
  Catalogue.tsx     the drawer (Desk surface)
```

### Engine API (what React sees)

```ts
interface HallEngine {
  setLibrary(data: HallData): void;               // rebuilds only what changed
  flyTo(target: { bookId?: string; subjectId?: string; zoom?: Zoom }): Promise<void>;
  open(bookId: string): Promise<void>;            // resolves when the book faces the camera
  closeBook(): Promise<void>;                     // plays the reverse, puts the book back
  setZoom(zoom: Zoom): void;
  goFloor(index: number): void;
  setInputEnabled(on: boolean): void;             // off while a drawer or dialog is open
  on(event: 'view' | 'hover' | 'pick', handler): () => void;
  dispose(): void;
}
```

### Rules

- Layout is pure and tested; the scene only draws what layout returns.
- The camera moves only between positions computed from layout (walking stops, zoom distances, floor heights). No free camera.
- One render-on-demand loop: the scene redraws only while a tween runs, the pointer changes what is hovered, or the window resizes.
- Books are one `InstancedMesh` per floor; hover and opening change one instance's matrix and colour.
- Spine textures are generated once at startup; the normal map gives curved spines and raised bands.
- Opening a book ends in the Desk-surface reader route; closing the reader plays the reverse and restores the exact camera position.
- Without WebGL, or on screens narrower than 760 px, the app opens the list view instead of the hall.

### What goes on the shelves

- A subject's bookcase holds the user's books on the rows nearest eye level first (row 4, then 3, 5, 2, 6, 1). Each Folio shelf starts on a new row, and each row's books stand as a centred group between two brass bookends.
- Rows a subject doesn't need hold the hall's own decorative volumes, except the two eye-level rows, which stay free so an empty subject still reads as the user's space. Side walls and front bays without a subject are decorative too.
- Decorative volumes are a separate instanced mesh that can't be pointed at or opened; only the user's books get a pointer cursor, a caption and the opening animation.
- In this version each floor shows its first four subjects on the front wall. Further subjects and books that don't fit in their bookcase stay reachable from the list view and the catalogue; `layoutHall` reports them as `unplaced` and `overflow`.
- The reading desk shows the eight newest unplaced books as a stack.

## 15. GSAP integration

- Dependencies: `gsap` (including the Observer plugin). GSAP is free for commercial use under its own standard licence (not an open-source licence); keep that in mind if Folio's code is published under MIT.
- Wheel, trackpad, touch and pointer input all go through `Observer`, so they behave the same.
- Scene animations live in `navigation.ts` and `opening.ts`, never in React components, so a re-render never restarts an animation.
- Reduced motion: durations collapse to near zero and travel becomes an instant cut or a short fade.

## 16. AI providers: bring your own key

Folio never pays for AI and never sees a user's key. Each user connects a model in Settings, and requests go straight from their browser to that provider, billed to their own account. Every AI feature is optional; search works without any provider.

### Connector interface

```ts
interface Passage {
  label: string;      // e.g. "[3] Operating Systems: Three Easy Pieces, p. 287"
  bookId: string;
  page: number;
  text: string;
}

interface Usage {
  inputTokens?: number;
  outputTokens?: number;
}

interface ModelProvider {
  id: string;                     // 'openai-compatible' | 'anthropic' | 'gemini'
  label: string;
  testConnection(signal?: AbortSignal): Promise<{ ok: true } | { ok: false; reason: string }>;
  answer(
    question: string,
    passages: Passage[],
    options: { signal?: AbortSignal; onUsage?: (usage: Usage) => void },
  ): AsyncIterable<string>;        // streamed text
}
```

Features depend only on this interface. Adding a provider means adding one adapter file and one entry in the provider list.

### Connectors

| Connector | Settings | Covers |
|---|---|---|
| OpenAI-compatible | Base URL (from a fixed list), API key, model name | OpenAI, OpenRouter, Groq, Together, DeepSeek; local models through Ollama or LM Studio |
| Anthropic | API key, model name | Claude models |
| Gemini (optional) | API key, model name | Google models |

- Requests use plain `fetch` with streaming; no provider SDKs.
- Before building each adapter, confirm the provider accepts direct browser requests (CORS) and which headers it needs. Anthropic, for example, requires an explicit header for direct browser access.
- Local models: Ollama must be started with `OLLAMA_ORIGINS` allowing Folio's origin. Settings links to a short setup guide and shows a specific error when this is missing.

### Settings flow

1. Choose a provider, paste a key, choose a model.
2. **Test connection** sends a minimal request and reports success or the provider's error in plain words.
3. Before the first question (and whenever the provider changes), Folio shows exactly what will be sent: the question and the retrieved passages.
4. After each answer, Folio shows the tokens used, as reported by the provider.

### Security

- Keys are stored locally, masked in the interface, never logged, excluded from backups unless the user opts in, and removable with one button.
- The Content Security Policy's `connect-src` lists only known provider hosts plus `http://localhost:*` and `http://127.0.0.1:*` for local models. Arbitrary custom URLs are not supported: loosening `connect-src` would let a script-injection bug send a user's key or documents anywhere.
- A key is only ever sent to the host of the provider it was entered for.

### Cost and grounding

- Only the top passages (default 6, at most about 3,000 tokens) are sent, never whole documents.
- The prompt restricts the model to the passages and requires citation labels; answers without valid citations are shown with a warning.
- Requests can be cancelled mid-stream.

### Later: Folio as a tool for AI apps

An MCP server could let Claude, ChatGPT or other assistants search a user's Folio library. A web page cannot run an MCP server, so this needs a small desktop companion app. It stays in the "Maybe" column until users ask for it.
