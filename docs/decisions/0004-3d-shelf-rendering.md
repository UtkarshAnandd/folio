# 0004. 3D shelf rendering approach

Status: Accepted

## Decision

- All books share one box geometry drawn with a single `InstancedMesh`. Per-book thickness (page count), height and colour are per-instance data.
- Spine titles are painted into one canvas texture atlas; each instance reads its own atlas cell through a per-instance UV attribute.
- Rendering runs on demand (`frameloop="demand"`); frames are only drawn while something moves.
- The bookcase shows up to 160 books per case, with buttons to move between cases.
- Opening a book animates a single detached mesh toward the camera, then hands off to the DOM-based reader. The reader is never WebGL, so text selection and accessibility keep working.
- Without WebGL, or with reduced motion set, the grid view is the default.

## Open questions

- Room-style layout with camera movement, revisited after user feedback on the single wall.
