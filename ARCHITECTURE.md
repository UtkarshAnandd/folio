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
  kind: 'highlight' | 'note' | 'bookmark';
  color?: string;
  note?: string;
  anchor?: PdfAnchor;          // absent for page bookmarks
  page: number;
  createdAt: number;
  updatedAt: number;
}

interface PdfAnchor {
  page: number;
  rects: Array<[number, number, number, number]>; // page-relative, 0..1
  quote: { exact: string; prefix: string; suffix: string };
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

## 13. Subjects, shelves and the room (Milestone 1.5)

### Data model changes (Dexie schema version 2)

```ts
interface Subject {
  id: string;
  name: string;
  color: string;        // one of 8 subject colours
  icon?: string;
  order: number;
  createdAt: number;
}

interface Shelf {
  id: string;
  subjectId: string;    // new
  name: string;
  order: number;
  createdAt: number;
}

// Book.shelfId: a shelf id, or TO_SORT_ID for books waiting on the desk.
```

Migration: create a "General" subject; attach every existing shelf to it; books on the old "Unsorted" shelf move to `TO_SORT_ID`; the old Unsorted shelf is removed. The migration runs inside Dexie's `upgrade()` and is covered by a unit test with fixture data from schema version 1.

### Scene graph

```
<Canvas frameloop="demand">
  <CameraRig />              camera position comes only from the Director
  <Lights />
  <Room>
    <Bookcase subject=…>      one per subject, placed side by side
      <Plaque />
      <ShelfBoards />
      <InstancedBooks />      one InstancedMesh + one spine atlas per bookcase
    </Bookcase>
    <Desk>
      <ToSortStack />          instanced, capped at 12 visible books plus a count
    </Desk>
  </Room>
  <PulledBook />              the focused or opening book, as a single mesh
</Canvas>
```

- Layout stays a pure function: `layoutRoom(subjects, shelves, books) → { bookcases, desk, anchors }`, unit-tested like `layoutBookcases` today.
- `anchors` holds the camera position and look-at target for the room, each subject, each shelf and the desk.
- Each bookcase builds its spine atlas lazily, the first time it comes near the view. Distant bookcases render spines as plain colours (no atlas) until approached.
- Budget: 8 subjects × 200 books at 60 fps on integrated graphics, verified on a MacBook Air before Milestone 1.5 closes.

## 14. View state and the Director

Navigation is a small state machine, kept outside React components so it can be tested without rendering:

```
room ──GO_SUBJECT──▶ subject ──GO_SHELF──▶ shelf ──FOCUS_BOOK──▶ book ──OPEN──▶ opening ──▶ reader
  ▲                    │  ▲                  │                    │                          │
  └──────BACK──────────┘  └──────BACK────────┘◀──────BACK─────────┘◀────────CLOSE────────────┘
```

- `src/features/room/viewState.ts`: states, events and a pure `transition(state, event)` function, with unit tests.
- `src/features/room/director.ts`: turns each transition into one GSAP timeline. Rules:
  - Only one camera timeline runs at a time; starting a new one kills the old one (`overwrite: 'auto'`), so fast clicking never queues animations.
  - Every timeline's `onUpdate` calls R3F's `invalidate()`, so the scene renders only while something moves.
  - Every timeline can be completed instantly (`timeline.progress(1)`) for skip, reduced motion and tests.
  - Durations and easings come from `src/features/room/motion.ts`, which holds the tokens from DESIGN.md Section 7.
- The URL hash mirrors the view state (`#/s/<subjectId>/<shelfId>`, `#/read/<bookId>`), so the back button and reloads work.

## 15. GSAP integration

- Dependencies: `gsap` and `@gsap/react`. GSAP is free for commercial use under its own standard licence (not an open-source licence); keep that in mind if Folio's code is published under MIT.
- Three.js objects are animated directly: `gsap.to(camera.position, {...})`, `gsap.to(mesh.rotation, {...})`. Instanced books are animated through a plain proxy object whose `onUpdate` writes the instance matrix.
- 2D overlays (side panel, caption bar, toasts) use `useGSAP()` with a scoped container ref, so their animations are cleaned up automatically on unmount.
- Scene animations live in the Director rather than in components, so a component re-render never restarts an animation.
- Reduced motion: `motion.ts` exports a `reduced` flag; the Director then builds 0.15 s crossfades instead of camera travel.
- The current hand-written easing in `Books.tsx` and `PulledBook.tsx` is replaced by Director timelines in Milestone 1.5.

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
