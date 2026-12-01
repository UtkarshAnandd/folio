---
name: folio-design
description: Folio's design sense and design process. Use for any Folio task that adds or changes a screen, component, 3D scene, animation, empty state or interface copy.
---

# Folio design

Folio is a quiet reading room for a student's PDFs: an evening-lit library with oak bookcases, brass plaques and a card-catalogue interface beside it. It must be easy for a 13-year-old and fast for a PhD student. Read `DESIGN.md` for the full rationale; this skill is the working checklist.

## The look

| Token | Value | Use |
|---|---|---|
| Reading-room green | `#24392F` | Walls, side panel, primary buttons |
| Ink | `#1A221E` | Text |
| Stone paper | `#E4E2D9` | 2D background |
| Page | `#F6F5F0` | Cards, inputs, reader pages |
| Oak | `#8B5E3C` | Bookcases, shelf boards |
| Brass | `#B08433` (light `#D9B46A`) | Focus rings, plaques, highlights. Never body text |
| Muted text | `#3C4A43` on stone, `#A9B5AE` on green | Secondary text |

Subject colours: Indigo `#3E4C7A`, Rust `#A2492F`, Moss `#5E7444`, Teal `#2F6B6A`, Plum `#6B3F64`, Ochre `#C39A45`, Slate `#4E5A63`, Rose `#C98585`. Always paired with the subject's name.

Type: **Literata** for book titles and anything read at length; **Atkinson Hyperlegible Next** for all interface text. Self-host both (OFL licensed); the CSP blocks external fonts.

The one bold element is the **marbled endpaper**: a per-subject marbling pattern used on plaques, empty shelves and the half-second endpaper moment when a book opens. Do not add a second signature element.

## The process for every UI task

1. **Brief.** One sentence each: who uses this screen (Aarav 13, Priya 20, Meera 27), what they are trying to do, and what they should feel.
2. **Sketch in ASCII** before code: layout, what is primary, where the plain 2D path is.
3. **Check against generic defaults** (list below). Change anything that would look the same in any other app.
4. **Build** with existing tokens and components. New colours or sizes need a reason written in the pull request.
5. **Look at it.** Run the app and take Playwright screenshots at 1440×900 and 390×844, plus reduced motion and keyboard focus. Read the screenshots before calling the task done.
6. **Remove one thing.** Find the element that adds the least and cut it.
7. **Run the critique checklist.** Fix failures or list them in the completion report.

## Critique checklist

**Aarav test (13 years old)**
- Can he tell what to click first without reading more than one sentence?
- Are all labels plain words? ("Add books", not "Import"; "Subject", not "Collection".)
- Is every target at least 44 × 44 px?
- Can he get back with one obvious control (breadcrumb, Esc, back arrow)?

**Meera test (PhD)**
- Can she do it without the mouse?
- Can she skip every animation?
- Does it work with 300 books (density, search, bulk actions)?
- Is anything slower than the plain list view would be?

**Flow**
- Does every change of view move continuously from where the user was?
- Does only one thing move at a time?
- Does every motion answer a user action? Nothing animates on its own.
- Durations and easings come from `motion.ts` tokens only (`quick` 0.25 s, `base` 0.45 s, `travel` 0.8 s; `power2.out`, `power3.inOut`, `back.out(1.4)`).
- With reduced motion on, transitions become 0.15 s crossfades.

**Craft**
- Text contrast at least 4.5:1, including small grey text. Brass is never used for text on stone.
- Colours that must be told apart also differ in lightness.
- Every state is designed: empty, loading, error, success, first run.
- Real `<button>`, `<a>`, `<label>` elements; visible focus everywhere.
- Copy: sentence case, active verbs, the same verb through a flow ("Move to…" → "Moved to Notes. Undo").

## Generic defaults to avoid

These make Folio look like every AI-generated app. Do not use them unless DESIGN.md asks for one:
- Cream background with a serif display font and a terracotta or clay accent.
- Every section chopped into identical rounded cards with the same soft shadow.
- Gradient washes as decoration; glassmorphism.
- ALL-CAPS tracked labels above headings.
- Metadata joined with middle dots ("A · B · C"), or "Word — fragment" labels.
- Numbered markers (01 / 02) on content that is not a sequence.
- Fade-and-slide-up on every section, hover lift on every card.
- Emoji as icons. Use inline stroke SVG.
- Arrows appended to button text ("Continue →").

## 3D scene rules

- The camera moves only between fixed viewpoints (room, subject, shelf, book). No orbit, pan or wheel zoom.
- All animation goes through the Director (`src/features/room/director.ts`); components never start their own GSAP timelines in the scene.
- Render on demand. Nothing in the scene moves while idle.
- Everything in the 3D room must be reachable from the 2D side panel.

## Reference

Design canvas with the direction, room view, subject view, opening storyboard, first run and phone screens: https://claude.ai/artifact/WP39SeMCpiYSzcdBbEuPtz
