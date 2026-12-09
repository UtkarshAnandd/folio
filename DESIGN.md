# DESIGN.md — Folio

This document defines how Folio's interface is designed: who it is for, the design process, how the library is organized, how the 3D space and motion behave, and how the result is tested. Architecture for the same features is in ARCHITECTURE.md (Sections 13–15). Build tasks are in ROADMAP.md (Milestone 1.5).

## 1. Design goal

**Folio should feel like walking through your own library hall, and it should never be harder to use than a normal file list.**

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

1. **Simple by default, deeper on demand.** The first screen shows the hall, a Continue reading card and one "Add books" button. Metadata editing, bulk actions and shortcuts appear when the user goes looking for them (menus, `/`, `?`).
2. **There is always a plain path.** Everything in the hall is also in the catalogue drawer, which works by keyboard and screen reader. The hall adds delight and memory; it is never the only way.
3. **The camera moves on tracks, never freely.** Scrolling walks along a floor, keeping on past the end climbs to the next floor, and zoom steps between three fixed distances (Floor, Bookcase, Shelf). No orbiting or free flying, so nobody gets lost.
4. **Plain words.** "Add books", not "Import". "Floor", "Subject", "Shelf", "Book". Labels a 13-year-old understands and a researcher doesn't find childish.
5. **Motion explains, never blocks.** Animations show where something went. Every step is short, can be interrupted by the next input, can be skipped with `Esc` or a second click, and becomes a quick fade when reduced motion is on.
6. **Undo instead of "Are you sure?"** Moving, renaming and removing show an Undo toast. A confirmation dialog appears only for permanent deletion.
7. **Big targets, clear focus.** Minimum 44 × 44 px hit areas, visible keyboard focus everywhere, interface text at least 14 px.
8. **Speed for experts.** `/` opens the catalogue with search from anywhere, arrow keys move between bookcases and floors, `Enter` opens, `Esc` goes back.

## 4. Information architecture

```
The hall
├── Floor   (a level of galleries)   e.g. Sciences, Semester 5, Thesis
│   └── Subject (a bookcase with a brass plaque)   e.g. Operating Systems
│       └── Shelf (a row in the case)   numbered from the top
│           └── Book (a PDF)
└── Reading desk (ground floor)   new books wait here until placed
```

- **Floor** = one level of the hall. Users name floors themselves; starter templates propose them (School: subject groups; College: one floor per semester; Research: Papers, Thesis, Reading list; or Start empty with one floor called General).
- **Subject** = one bookcase with a plaque. A floor holds up to four subjects on its main wall in the MVP; more subjects add bookcases along the side galleries.
- **Shelf** = one row inside a bookcase, numbered from the top. A subject starts with one shelf.
- **Reading desk** = a desk on the ground floor with a stack of newly added books, so adding books never forces organizing first.
- A book lives on exactly one shelf or on the desk. Tags and smart collections are left out of the MVP; search covers that need.

### Navigation levels

| Level | What you see | How you get there |
|---|---|---|
| Floor | The whole level from the open middle of the hall, with floors above and below | Zoom out (pinch, `−`, or "Floor") |
| Bookcase | One subject's bookcase and its neighbours | Default zoom; scroll stops in front of each bookcase |
| Shelf | Standing on the gallery in front of one case, spines large | Zoom in (pinch, `+`, or "Shelf") |
| Book | The book taken down, cover toward you | Click a book, or Open in its caption |
| Reader | The Desk-surface reader | The book opens into it |

A breadcrumb always shows where you are: `Level 2: Computer Science › Operating Systems › Shelf 3`.

## 5. Screens and layout

The design canvas (https://claude.ai/artifact/WP39SeMCpiYSzcdBbEuPtz) shows each screen; the working prototype (https://claude.ai/artifact/C1CEvpHsvMCM96wtWq7RbH) shows how it moves.

```
┌──────────────────────────────────────────────────────────────────────┐
│ Folio  [Level 2: Computer Science › Operating Systems]   [Catalogue /]│
│ ┌──────────────┐                                                  ③  │
│ │Continue      │              the hall (3D)                      ●② │
│ │reading card  │                                                  ①  │
│ └──────────────┘          ┌──────────────────────────────┐           │
│ ┌────────┐                │ Book in focus: title · Open  │           │
│ │Floor   │                └──────────────────────────────┘           │
│ │Bookcase│                ┌──────────────────────────────┐           │
│ │Shelf   │                │ ● ○ ○ ○ ⌐ floor map + climb bar│          │
│ └────────┘                └──────────────────────────────┘           │
└──────────────────────────────────────────────────────────────────────┘
```

- **Floor rail (right edge):** floor numbers; the current floor shows its name. Never wider than it needs to be, never covering a bookcase's middle.
- **Zoom switch (bottom left):** Floor, Bookcase, Shelf.
- **Floor map (bottom centre):** one dot per bookcase, stairs at the ends, and the climb bar that fills while you keep scrolling. The scroll hint inside it shows for the first few visits only.
- **Caption (above the floor map):** the book you point at, with Open and Move to. Spines are atmosphere; captions are how you read titles.
- **Continue reading (top left, ground floor):** the last book, its page and progress; one click flies to it and opens it.
- **Catalogue drawer (left, Desk surface):** search, the floor → subject → shelf tree, the reading desk, New floor and New subject.
- **Phones:** no 3D. The Desk surface shows floors as sections with covers in rows.
- **States designed for every screen:** first run, empty floor, empty subject, empty shelf, loading, import in progress, import errors, search with no results, storage warning, WebGL unavailable.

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

GSAP drives every animation in the hall and its overlays, so timing and easing are consistent and every timeline can be interrupted or skipped.

### Tokens

| Token | Value | Use |
|---|---|---|
| `dur.quick` | 0.25 s | Pointing at a book, small moves |
| `dur.base` | 0.5–0.7 s | Settling in front of a bookcase, zoom steps |
| `dur.travel` | 1.2–1.4 s | Changing floor, flying to a search result |
| `ease.out` | `power2.out` / `power3.out` | Responding to the user |
| `ease.move` | `power3.inOut` | Camera travel |

### Interactions

| Interaction | What happens | Timing |
|---|---|---|
| Scroll or swipe | The camera walks along the floor; when scrolling stops it settles in front of the bookcase you were heading toward. One wheel notch moves one bookcase | 0.5–0.7 s |
| Keep scrolling at the end of a floor | The climb bar fills; then the camera rises to the next floor, easing back a little so it reads as travel. Floors are walked in alternate directions, like stairs, so you keep scrolling the same way. The rest of a fast flick is ignored while arriving | 1.2 s |
| Pinch, Ctrl + scroll, `+` / `−` | Zoom steps between Floor, Bookcase and Shelf | 0.7 s |
| Point at a book | It slides 6 cm out, brightens as if lamplight caught it, and its caption appears | Instant |
| Open a book | It slides out, travels to the camera and turns its cover toward you; the reader fades in | ≈ 1.1 s; `Esc` reverses it and puts the book back |
| Search result, Continue reading | The camera flies to the floor, bookcase and shelf in one move, then highlights or opens the book | 1.4 s |
| Reduced motion | All of the above become instant changes or a short fade | — |

The hall never animates on its own and draws nothing while still.

## 8. Visual design

The working rules are in `.claude/skills/folio-design/SKILL.md`.

- **Two surfaces.** The **Hall** is night: walnut, oak, lamplight and leather, with small dark controls floating over it. The **Desk** is day: stone paper and ink, for the reader, the catalogue, dialogs and settings. Each screen belongs to one of them.
- **Hall palette:** walnut `#2A180D`, oak `#6A4226`, lamplight `#FFB466`, brass `#D9B46A` (focus, current floor, primary buttons in the hall), panels in 78% walnut with a faint brass edge.
- **Desk palette:** stone `#E4E2D9`, page `#F6F5F0`, ink `#1A221E`, reading-room green `#24392F` for primary actions.
- **Books:** aged leathers (oxblood, snuff, tan, bottle green, olive, faded navy, mustard, near black, some vellum), curved spines, raised bands that catch the light, fine gilt rules, title labels on thicker books, worn head and tail, aged page tops. Thickness follows page count. Spine lettering is atmosphere; real titles appear in captions.
- **Type:** Literata for titles and reading; Atkinson Hyperlegible Next for the interface. Both bundled with the app.
- **Signature:** the hall itself. Nothing else competes with it.
- **Light:** warm wall lamps, a soft key light, no real-time shadows, so integrated graphics stay fast.

## 9. Accessibility

- The catalogue drawer is a full tree (floors → subjects → shelves → books) with search, usable by keyboard and screen reader. Nothing is 3D-only.
- Keyboard: `Tab` reaches the breadcrumb, catalogue, floor rail, zoom switch and caption; left and right arrows move between bookcases, up and down change floor, `+` and `−` zoom, `Enter` opens, `Esc` goes back.
- `prefers-reduced-motion` and an in-app "Reduce motion" setting both switch all camera and book motion to crossfades.
- Without WebGL, or on low-power devices, the Grid view is the default with the same structure.
- Contrast meets WCAG AA in the 2D interface and on subject plaques.

## 10. Usability test script

Run with at least 2 school students, 3 college students and 1 researcher. Observe only; don't help unless they are stuck for over a minute.

| # | Task | Success |
|---|---|---|
| 1 | Add these three PDFs. | Done in under 1 minute without help |
| 2 | Make a floor called "Sciences" with a subject "Physics", and put one book on its shelf. | Done in under 2 minutes; 8th grader included |
| 3 | Open the book you just moved and go to page 10. | Done in under 30 seconds |
| 4 | Go back to where you were before. | Returns to the same shelf |
| 5 | Find the book by "Kurose". | Researcher: under 10 seconds using the keyboard |
| 6 | Move 5 books from To sort to a shelf. | Researcher finds bulk move without being told |
| 7 | Go up one floor and back down by scrolling only. | Done without help; nobody overshoots two floors |
| 8 | "What does the glowing book mean?" (after a search) | They can explain what happened |

After each session ask: "What was confusing?" and "What would you remove?"

## 11. What this design deliberately does not do

- Free camera controls, walking with WASD, or game-like navigation.
- Decorative idle animation.
- Tags and smart collections in the MVP.
- Drag and drop as the only way to move books ("Move to…" always exists).
- Real titles printed on every spine at every zoom.
