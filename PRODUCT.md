# PRODUCT.md — Folio

## 1. Problem

University students accumulate dozens of PDFs each semester: textbooks, lecture notes and papers. These files are scattered across download folders, they are read in generic viewers, and what students highlight is effectively lost. When exams arrive, students re-read entire chapters because they have no single place where their highlights live and no way to revise from them.

Existing tools solve parts of this. PDF viewers read files. Zotero manages papers. Readwise collects highlights from paid platforms. Anki reviews flashcards that the student must write by hand. No tool connects reading, highlighting, revising and searching for a student's own files in one place, and none makes that library pleasant to return to.

## 2. Target user

Primary: computer science and engineering undergraduates who study from PDFs.

Boundary users: school students (around Class 8) and PhD researchers. Folio must stay easy enough for the first and fast enough for the second; DESIGN.md Sections 2–3 describe how.

## 3. Product promise

Your semester's PDFs on a real shelf. Every highlight collected, reviewed and searchable. Nothing leaves your device unless you ask it to.

## 4. Core loop

1. Import a folder of PDFs.
2. Pick a book off the shelf and read.
3. Highlight important passages.
4. Review highlights as flashcards in short daily sessions.
5. Ask questions across the library before exams.
6. Share a shelf card, which brings new users in.

The 3D shelf creates the first impression. Review and Ask Your Shelf create the reason to return.

## 5. Features and acceptance criteria

### F1. Library and smart import

- Users can import individual PDFs by file picker or drag and drop.
- In Chromium browsers, users can import an entire folder; other browsers fall back to multi-file selection.
- Files are deduplicated by SHA-256 content hash; a duplicate import is reported, not stored twice.
- Title, author and page count are extracted automatically; a DOI found in the first pages is detected, and lookup of its metadata happens only with consent.
- Users can edit metadata, create shelves, move books between shelves, search, sort and delete.
- After the indexing task (F7) is available, each imported book receives a suggested shelf that the user can accept or change.
- Importing 50 PDFs does not freeze the interface.

### F2. 3D shelf

- Books appear as 3D objects with spines and covers; spine thickness reflects page count.
- Books with reading progress show a visible progress marker on the spine.
- Selecting a book animates it out of the shelf and into the reader.
- The shelf meets the 60 fps budget with 200 books on integrated graphics.
- A conventional grid and list view is available and becomes the default when WebGL is unavailable or reduced motion is set.

### F3. PDF reader

- Pages render in their original layout with selectable text.
- Only visible and adjacent pages are rendered.
- Supports zoom, fit-to-width, keyboard navigation and jump-to-page.
- Page-turn animation is available and can be disabled.
- Light, Sepia and Dark themes.
- Reading position is saved automatically and restored on reopen.

### F4. Highlights, notes and bookmarks

- Users can highlight selected text in at least four colours.
- Users can attach a note to any highlight and bookmark any page.
- Highlights survive closing and reopening the document and remain correctly positioned at different zoom levels.
- Annotations are stored separately from the document file.

### F5. My Knowledge

- A single view lists every highlight, note and bookmark across the library.
- Users can search, filter by book, shelf and colour, and sort by date.
- Selecting an item opens the document at the exact location.
- Annotations can be exported as Markdown.

### F6. Review (spaced repetition)

- Users can turn any highlight into a flashcard; a setting allows automatic card creation from a chosen highlight colour.
- Cards support a front and back; by default the front is a cloze deletion or a prompt the user writes, and the back is the highlight with a link to its source.
- Scheduling uses FSRS; users grade each card (Again, Hard, Good, Easy).
- A daily review screen shows the cards due and a streak counter.
- Review works fully offline.

### F7. Ask Your Shelf

- Text from every document is extracted and indexed locally in a background worker.
- Semantic search works with no API key and no network connection after the embedding model is cached.
- Results show the book, page and matching passage; selecting a result opens that page.
- With an API key provided by the user, the user can request an AI answer. The answer cites specific pages, and each citation opens the source page.
- Before the first AI request, the user is shown exactly what is sent (the question and the retrieved passages) and must confirm.
- If retrieval finds nothing relevant, the product says so instead of letting the model answer from general knowledge.

### F8. Shelf cards

- Users can generate an image of a shelf showing covers, titles and reading statistics.
- The image contains no document contents.
- The image can be downloaded or shared through the system share sheet where supported.

### F9. Ownership and safety

- The application requests persistent storage after the first import and explains why.
- Users can export a full backup (documents, metadata, annotations, cards) as a single archive and restore it on another device.
- The application reminds users to back up when they have unsaved work older than a set period.
- The application works offline after the first load and can be installed as a PWA.

## 6. Non-goals

PDF editing tools, citation management, cloud sync, accounts, ambient sound, EPUB before launch, social feeds.

## 7. Success metrics

Launch goal: 100 students using Folio with real course material.

| Metric | Target |
|---|---|
| Activation: imported 5+ PDFs and made 1+ highlight in the first session | 40% of new users |
| Week 2 retention | 30% |
| Week 4 retention | 20% |
| Users completing 3+ review sessions in a week | 15% of active users |
| Shelf cards shared | Tracked; no target before launch |

These numbers, measured honestly, are the main portfolio claim. Report them as they are.

## 8. Key risks

| Risk | Mitigation |
|---|---|
| The 3D novelty fades and users leave | Review and Ask Your Shelf provide daily value; fallback view keeps the product usable |
| The browser clears local storage | Persistent storage request, PWA install prompt, backup reminders |
| Most reading happens on phones | Mobile uses the conventional view and the reader; 3D is optional |
| Annotation positions drift | Store position and text quote together; re-anchor using the quote |
| AI answers without grounding | Answer only from retrieved passages; require citations; refuse when retrieval is empty |
| Scope creep | Out-of-scope list in CLAUDE.md; changes require a ROADMAP.md update |
