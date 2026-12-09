# DESIGN.md — Folio

This document defines how Folio's interface is designed: who it is for, the design process, how the library is organized, how the 3D space and motion behave, and how the result is tested. Architecture for the same features is in ARCHITECTURE.md (Sections 13–15). Build tasks are in ROADMAP.md (Milestone 1.5).

## 1. Design goal

**Folio should feel like walking up to your own bookcase, and it should never be harder to use than a normal file list.**

The same interface has to work for a 13-year-old with school PDFs and for a PhD student with 300 papers. Folio does this with one rule: **simple by default, deeper on demand.** Nothing advanced is hidden from the expert, and nothing advanced is in the beginner's way.

## 2. Who we design for

| | Aarav, 13 | Priya, 20 (primary) | Meera, 27 |
|---|---|---|---|
| Who | Class 8 student | B.Tech CSE, 3rd year | PhD candidate |
| Library | 20–40 school PDFs and notes | 60–150 textbooks, slides, papers | 300+ papers, a few books |
| Organizes by | Subject (Maths, Science) | Semester and subject | Topic, project, chapter of thesis |
| Wants | Find the right book fast; nothing confusing | Everything for a subject in one place; pick up where she left off | Find a paper in seconds; keyboard; bulk actions; accurate metadata |
| Frustrated by | Jargon, small buttons, hidden menus | Scattered downloads | Slow navigation, animations she can't skip |
| Success looks like | Adds a book and opens it without help | Opens Folio daily during exams | Uses it without the mouse |

Priya remains the primary user (PRODUCT.md). Aarav and Meera set the boundaries: if Aarav gets lost, the design is too complex; if Meera is slowed down, it is too decorative.

## 3. Middle-ground principles

1. **Simple by default, deeper on demand.** The first screen shows subjects, books and one "Add books" button. Metadata editing, bulk actions and shortcuts appear when the user goes looking for them (menu, `?` overlay, `Ctrl/Cmd + K`).
2. **There is always a plain path.** Every action in the 3D room can also be done from the 2D side panel and search. The 3D room adds delight and memory; it is never the only way.
3. **The camera is guided, never free.** No orbiting, panning or zooming with the mouse. The camera moves only between fixed viewpoints (room, subject, shelf, book). Nobody gets lost in 3D.
4. **Plain words.** "Add books", not "Import". "Subject", "Shelf", "Book". Labels a 13-year-old understands and a researcher doesn't find childish.
5. **Motion explains, never blocks.** Animations show where something went. Every one is short (≤ 0.8 s per step), can be interrupted by the next click, can be skipped with `Esc` or a second click, and is replaced by a quick fade when reduced motion is on.
6. **Undo instead of "Are you sure?"** Moving, renaming and removing show an Undo toast. A confirmation dialog appears only for permanent deletion.
7. **Big targets, clear focus.** Minimum 44 × 44 px hit areas, visible keyboard focus everywhere, text at least 14 px in the 2D interface.
8. **Speed for experts.** Search finds any book, shelf or subject from anywhere (`/`). `Ctrl/Cmd + K` opens a command palette. Arrow keys move through books; `Enter` opens; `Esc` goes back one level.

## 4. Information architecture

```
Library (the room)
├── Subject  (a bookcase)          e.g. Mathematics, Operating Systems, Thesis
│   └── Shelf  (a row in the case) e.g. Textbooks, Notes, Chapter 2 papers
│       └── Book (a PDF)
└── To sort  (a desk with a stack)  new books land here until placed
```

- **Subject** = one bookcase. Has a name, a colour (used for its plaque and in 2D), and an optional icon.
- **Shelf** = one row inside a bookcase. A subject starts with one shelf called "General".
- **To sort** = a reading desk in front of the bookcases. Newly added books appear as a stack on it, so adding books never forces the user to organize first. The desk shows a count; the user moves books when ready.
- **Starter templates** at first run (skippable): "School" (Maths, Science, English, Social Science), "College" (one subject per course, asks for names), "Research" (Papers, Thesis, Reading list), or "Start empty".
- A book lives on exactly one shelf. Cross-cutting groups (tags, collections) are deliberately left out of the MVP; search covers that need for now.

### Navigation levels

| Level | What you see | Camera | 2D panel shows |
|---|---|---|---|
| Room | All bookcases side by side, the desk in front | Wide, slightly above eye level | List of subjects with book counts |
| Subject | One bookcase filling the view, others dimmed at the sides | In front of that bookcase | That subject's shelves |
| Shelf | One row, spines large and readable | Close, level with the shelf | That shelf's books |
| Book | The chosen book pulled out, cover facing you | Close to the book | Book details, Open button |
| Reader | The 2D reader | — | — |

A breadcrumb at the top always shows where you are: `Library › Operating Systems › Textbooks`. `Esc` and the breadcrumb both go up one level.

## 5. Screens and layout

```
┌──────────────────────────────────────────────────────────────────────┐
│ Folio   Library › Operating Systems           [ Search  / ]  [+ Add] │
├───────────────┬──────────────────────────────────────────────────────┤
│ SUBJECTS      │                                                      │
│ ● Maths    12 │                 3D room / bookcase                   │
│ ● OS       18 │                                                      │
│   Textbooks   │                                                      │
│   Notes       │                                                      │
│ ● Thesis   41 │                                                      │
│               │                                                      │
│ To sort     3 │                                                      │
│ + New subject │ ─────────────────────────────────────────────────── │
│               │ Operating Systems: Three Easy Pieces · 42% · Open ▸  │
└───────────────┴──────────────────────────────────────────────────────┘
```

- **Side panel (2D):** the plain path. Collapsible. On phones it becomes a bottom sheet and the 3D room is replaced by the grid view by default.
- **Caption bar:** the focused book's title, author, progress and an Open button, so a user never has to read a tiny spine.
- **View switch:** Room (3D) · Grid · List. Grid and list follow the same subject/shelf structure.
- **States designed for every screen:** first run, empty subject, empty shelf, loading, import in progress, import errors, search with no results, storage warning, WebGL unavailable.

## 6. The design process

Each phase has a concrete output and a check before moving on. Phases are short on purpose: the goal is to learn fast, not to produce documents.

| # | Phase | Time | Output | Done when |
|---|---|---|---|---|
| 1 | Understand users | 2 days | Notes from 3 school students, 5 college students, 2 researchers | You can answer: how do they organize files today, what do they search for, what annoys them |
| 2 | Structure and flows | 1 day | Section 4 confirmed; flows for add, organize, find, open, return | Each flow fits on one page with no dead ends |
| 3 | 2D wireframes | 2 days | Low-fidelity screens for every level and state in Section 5 | An 8th grader can point to where to click for each task on paper |
| 4 | 3D blockout | 2–3 days | Grey boxes in code: room, bookcases, desk, camera viewpoints | Spines readable at Shelf level; nothing important hidden behind the side panel at any window size |
| 5 | Motion storyboard | 1–2 days | Section 7 table prototyped in code with GSAP | Every transition answers "where did it go?" and can be skipped |
| 6 | Visual design | 2–3 days | Materials, lighting, colours, type, design tokens (Section 8) | Screenshots look like one product in light and dark |
| 7 | Usability test | 2 days | Results of the task script in Section 10 | Success criteria met, or fixes listed in ROADMAP.md |
| 8 | Hand-off | ongoing | Specs turned into ROADMAP.md tasks with acceptance criteria | Claude Code can build each task without guessing |

Phases 3–5 overlap in practice: wireframes inform the blockout, and the blockout shows which transitions are needed.

### Phase 1 interview questions

1. Show me where your study PDFs are right now. How did they get there?
2. Find the PDF you used most recently. (Watch how.)
3. How do you group them: by subject, semester, project, something else?
4. When do you read on your phone and when on a laptop?
5. What would make you open a study app every day?

## 7. Motion design

GSAP drives every animation in the 3D room and the 2D overlays, so timing and easing are consistent and every timeline can be interrupted or skipped.

### Tokens

| Token | Value | Use |
|---|---|---|
| `dur.instant` | 0.12 s | Highlights, colour changes |
| `dur.quick` | 0.25 s | Hover, focus, small moves |
| `dur.base` | 0.45 s | Opening panels, shelf-level camera |
| `dur.travel` | 0.8 s | Camera moving between subjects |
| `ease.out` | `power2.out` | Things responding to the user |
| `ease.move` | `power3.inOut` | Camera travel |
| `ease.settle` | `back.out(1.4)` | A book landing in place |
| `stagger.books` | 0.02 s | Neighbouring books shuffling |

### Interactions

| Interaction | What happens | Timing |
|---|---|---|
| Hover or arrow-key focus on a book | Book slides 12 cm out and lifts 3 cm; caption bar updates | `quick`, `ease.out` |
| Open a book | Book slides out → turns to show its cover → camera moves to it → cover swings open → fade to the reader | ≈ 1.3 s total; second click or `Esc` jumps straight to the reader |
| Close a book | Reader fades → book swings shut and returns to its slot; camera returns to the shelf you came from | ≈ 0.7 s |
| Room → subject | Camera travels to the bookcase; other bookcases dim to 40% | `travel`, `ease.move` |
| Subject → shelf | Camera lowers and moves closer to the row | `base`, `ease.move` |
| Add books | Each new book drops onto the To sort desk stack | 0.5 s, `ease.settle`, staggered |
| Move a book to a shelf | Book travels in an arc to its slot; neighbours shift to make room | 0.6 s; neighbours `quick` with `stagger.books` |
| Search | Matching books glow and pull out slightly; others dim | `quick` |
| Reduced motion | All of the above become a 0.15 s crossfade or an instant change | — |

The room never animates on its own (no idle swaying, no ambient camera drift), so it stays calm to read and cheap to render.

## 8. Visual design

The full direction, with screens, is on the design canvas (https://claude.ai/artifact/WP39SeMCpiYSzcdBbEuPtz). The working rules are in `.claude/skills/folio-design/SKILL.md`.

- **Feel:** an evening reading room. Green walls, oak bookcases, brass plaques, cloth-bound spines. Not a game, not a museum.
- **Palette:** reading-room green `#24392F`, ink `#1A221E`, stone paper `#E4E2D9`, page `#F6F5F0`, oak `#8B5E3C`, brass `#B08433` (focus and plaques only, never text). This replaces the cream and oxblood of the first build, which is the most common look of AI-generated interfaces.
- **Type:** Literata for book titles and reading; Atkinson Hyperlegible Next for the interface. Both self-hosted.
- **Signature:** marbled endpapers, one pattern per subject, drawn from its colour. Used on plaques, empty shelves and the half-second endpaper moment when a book opens. Nothing else competes with it.
- **Subject colours:** Indigo, Rust, Moss, Teal, Plum, Ochre, Slate, Rose; different in lightness as well as hue, always paired with a name.
- **Light:** one warm key light from the upper left, a soft fill, no real-time shadows. Keeps integrated graphics fast.
- **Dark mode:** the room at night; the 2D panel is already green, so only the stone areas darken.

## 9. Accessibility

- The side panel is a full tree (subjects → shelves → books) usable by keyboard and screen reader. The 3D canvas has the same content, so nothing is 3D-only.
- Keyboard: `Tab` reaches the panel, search, room and caption bar; arrows move inside the room; `Enter` opens; `Esc` goes up.
- `prefers-reduced-motion` and an in-app "Reduce motion" setting both switch all camera and book motion to crossfades.
- Without WebGL, or on low-power devices, the Grid view is the default with the same structure.
- Contrast meets WCAG AA in the 2D interface and on subject plaques.

## 10. Usability test script

Run with at least 2 school students, 3 college students and 1 researcher. Observe only; don't help unless they are stuck for over a minute.

| # | Task | Success |
|---|---|---|
| 1 | Add these three PDFs. | Done in under 1 minute without help |
| 2 | Make a subject called "Science" and put one book in it. | Done in under 2 minutes; 8th grader included |
| 3 | Open the book you just moved and go to page 10. | Done in under 30 seconds |
| 4 | Go back to where you were before. | Returns to the same shelf |
| 5 | Find the book by "Kurose". | Researcher: under 10 seconds using the keyboard |
| 6 | Move 5 books from To sort to a shelf. | Researcher finds bulk move without being told |
| 7 | "What does the glowing book mean?" (after a search) | They can explain what happened |

After each session ask: "What was confusing?" and "What would you remove?"

## 11. What this design deliberately does not do

- Free camera controls, walking around a room, or game-like navigation.
- Decorative idle animation.
- Tags and smart collections in the MVP.
- Drag and drop as the only way to move books (it is offered, but "Move to…" always exists).
