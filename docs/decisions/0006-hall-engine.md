# 0006. The hall is a plain three.js engine

Status: Accepted. Supersedes 0004 (3D shelf rendering approach).

## Context

The design moved from a single bookcase to a multi-floor hall navigated by scrolling, with thousands of instanced books, camera tracks and GSAP timelines. A prototype was built in plain three.js with GSAP and tested with users' feedback on feel.

## Decision

- Port the prototype as a plain three.js engine under `src/features/hall/engine/`, with React only for the 2D interface around it.
- Drop React Three Fiber and Drei.
- Keep layout pure and unit-tested; keep the scene a function of layout.

## Consequences

- Less overhead and fewer abstractions between GSAP and three.js objects.
- The engine needs an explicit API and disposal; React mounts it once and talks to it through that API.
- Testing the scene itself relies on Playwright screenshots; layout and navigation maths are unit-tested.
