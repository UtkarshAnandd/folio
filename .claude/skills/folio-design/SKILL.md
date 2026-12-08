---
name: folio-design
description: Folio's design sense and design process. Use for any Folio task that adds or changes a screen, component, 3D scene, animation, empty state or interface copy.
---

# Folio design

Folio is a library hall for a student's PDFs: three or more levels of wooden galleries lined with leather-bound books, lit by wall lamps. You walk a floor by scrolling, climb to the next by scrolling past its end, and take a book down to read it. It must be easy for a 13-year-old and fast for a PhD student. Read `DESIGN.md` for the full rationale; this skill is the working checklist.

## Two surfaces

Every screen belongs to one surface. Never mix them on one panel.

| Hall (night) | Value | Desk (day) | Value |
|---|---|---|---|
| Walnut | `#2A180D` | Stone | `#E4E2D9` |
| Oak | `#6A4226` | Page | `#F6F5F0` |
| Lamplight | `#FFB466` | Ink | `#1A221E` |
| Brass (focus, current, primary) | `#D9B46A` | Reading-room green (primary) | `#24392F` |
| Panel | 78% walnut, brass edge at 28% | Muted text | `#3C4A43` |
| Text on panels | `#F6F5F0`, muted `#D8CDBB` | Lines | `#C9C6BA` |

- Hall controls are small floating panels that never cover a bookcase's middle.
- The Desk is for reading, the catalogue, dialogs and settings.

Type: **Literata** for book titles and anything read at length; **Atkinson Hyperlegible Next** for all interface text. Both are bundled (OFL); the CSP blocks external fonts.

The one bold element is **the hall itself**. Do not add another signature element.

Books: aged leathers (oxblood, snuff, tan, bottle green, olive, faded navy, mustard, near black, some vellum), curved spines, raised bands, fine gilt, labels on thicker books, worn head and tail, aged page tops, a slight lean. If a change makes books look flat, saturated or toy-like, it is wrong.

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
- Does every change of view move continuously from where the user was, along the hall's tracks?
- Does only one thing move at a time?
- Does every motion answer a user action? Nothing animates on its own.
- Durations and easings come from the motion tokens in `DESIGN.md` Section 7 (`power2.out`/`power3.out` for responses, `power3.inOut` for camera travel).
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

## Hall rules

- Scroll walks along a floor; scrolling past the end climbs a floor; zoom steps between Floor, Bookcase and Shelf. No orbit, pan or free flying.
- When scrolling stops, the camera settles in front of the bookcase it was heading toward.
- After a floor change, the rest of a fast flick is ignored.
- Every pointed-at book gets a caption with its real title. Spine lettering is atmosphere.
- All motion goes through the hall engine's navigation and opening modules with GSAP; React components never start scene animations.
- Render on demand. Nothing in the scene moves or redraws while idle.
- Everything in the hall is reachable from the catalogue drawer by keyboard.

## Reference

Design canvas (direction, hall screens, catalogue, first run, phone): https://claude.ai/artifact/WP39SeMCpiYSzcdBbEuPtz

Working hall prototype: https://claude.ai/artifact/C1CEvpHsvMCM96wtWq7RbH
