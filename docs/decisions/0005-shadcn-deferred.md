# 0005. shadcn/ui deferred

Status: Accepted

## Context

CLAUDE.md lists shadcn/ui. Milestone 1 needs very few primitives: buttons, a dialog, inputs and a menu.

## Decision

Build these few components directly with Tailwind for now. Adopt shadcn/ui when the component count grows (Milestone 2 annotations UI), using its CLI so components are copied into `src/components/ui`.

## Consequences

Fewer dependencies today. The small hand-written components should be replaced, not kept alongside shadcn equivalents.
