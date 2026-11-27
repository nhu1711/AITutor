# Frontend rules

- Fetch through `api/` plus TanStack Query hooks; never import mock fixtures into pages.
- Use UI primitives and templates before adding page-specific markup.
- Use tokens from `styles/` and Tailwind semantic utility classes; do not add arbitrary per-page color systems.
- Every interactive control needs an accessible name, keyboard operation, visible focus, and loading/empty/error consideration.
- Route guards improve UX only; backend remains the authorization authority.
- Responsive UI is required: verify phone (320px+), tablet, laptop, and wide desktop layouts. Use fluid sizing, avoid horizontal overflow, keep tap targets usable, preserve readable font sizes, and hide or simplify decorative artwork before it competes with primary actions on narrow screens.

## Catemy visual language

- Preserve the established Catemy learning style: calm white space, friendly illustrated cat artwork, soft rounded surfaces, and an approachable child-friendly tone. Reuse assets in `frontend/public/images/` rather than replacing the visual identity per page.
- Use `Nunito` as the shared UI typeface (body, labels, inputs, buttons, and headings). Keep headings strong and compact with weight 800–900; use sentence case or clear Vietnamese title case. Do not introduce a second display font without an explicit design decision.
- Authentication pages use the full-bleed `auth-learning-cats.png` scene with a readable frosted-white form card aligned to the left on desktop and centered on tablet/phone. The form card, not decorative artwork, must remain the focal interaction area.
- Use the established palette and tokens: navy text (`#24436b`), teal primary actions (`#168a9c`), pale-teal fields (`#f2fbff`), and warm-yellow accents (`#fff0ad`). Avoid harsh saturated purple or unrelated page-specific palettes.
- Use large rounded corners, generous vertical rhythm, high-contrast labels, visible focus states, and sufficiently large controls for touch. Inputs and error/success states must remain clear without relying only on color.
- At narrow widths, reduce or reposition decorative background artwork, keep the form within the viewport with consistent side padding, and never let the logo, heading, or buttons overflow.

## Learning-area UI reference

- For child-facing learning pages, use `D:\new tech\skill design ui\promax\ui-ux-pro-max-skill` as the design-intelligence reference. Query the relevant UI/UX guidance before introducing a new learning-page pattern; repository rules and the approved Catemy language take precedence when they conflict.
- Preserve the approved Catemy `Nunito` typography. Do not replace it with a novelty font simply because a design-reference search suggests one; readability for Vietnamese children and visual consistency win.
- Learning pages use `frontend/public/images/bg_in.webp` as restrained decorative background artwork. Keep content surfaces opaque enough for contrast and reduce/remove artwork on small screens whenever it competes with lesson controls.
- Prefer a responsive headbar over a sidebar for student learning routes: brand at the start, compact route links/status in the middle, and account actions at the end. Collapse it into a keyboard-accessible menu or stacked controls on narrow screens; never hide the current lesson context.
- Use a single child-friendly system: bright but accessible semantic tokens, rounded cards, 44px-or-larger touch targets, 8px-or-larger gaps between adjacent controls, clear pressed/loading/disabled states, and SVG iconography from the established icon set rather than emoji for UI controls.
- Keep exercise interactions inclusive: every drag or tap action needs a visible button/keyboard alternative, feedback needs text in addition to color, and non-essential motion must respect `prefers-reduced-motion`.

## Learning interaction patterns

- Reuse `ExerciseSessionFrame` for multi-question Practice and Assessment pages. It owns the stable desktop session width (1240px maximum), responsive stacked layout, progress summary, numbered question navigation, flags, and previous/next arrows.
- Numbered question controls must be buttons, not passive dots. They must support direct navigation, an `aria-current` state for the active question, and a visible flag state. Question flags are temporary UI state unless a product requirement explicitly adds persistence.
- Never leak an answer in a learner-facing exercise title, instruction, or TTS. Use answer-safe titles such as `Cùng đếm quả táo`. A stated target quantity is allowed only where it is the explicit task instruction for drag-to-basket.
- Reuse `ExerciseInstruction` for one concise context sentence plus numbered steps. Avoid repeating explanatory text inside object boards or baskets.
- For tap-to-count, selected color/border and a single pop state already communicate selection; do not add redundant text such as `Đã đếm` under every object. Practice activities may speak the current count (`1`, `2`, `3`…) when Practice sound is enabled. Assessment stays quiet while in progress.
- Use `DragDropExercise` with `@dnd-kit/core` for true drag-to-basket interactions. A source set must contain more objects than its target count, the basket should show only a compact `moved/target` status, and each drag action must retain a touch/button and keyboard-friendly alternative.
- Keep Practice-specific sound behind `PracticeSoundToggle`, persisted only as a local browser preference. Spoken Practice result feedback is `Chính xác.` or `Sai rồi, em thử lại nhé.`; Assessment must not reveal correct/incorrect answers through sound before completion.
- Keep `CelebrationEffect` as the shared post-result feedback mechanism. Use a stable event key so it fires once for a real result, never merely due to a re-render.

### Matching interaction lessons

- When adapting a supplied interactive reference, preserve its core interaction and visual behavior; identify any deliberate differences and do not claim parity before checking it in a running browser.
- Matching anchor dots must be centered on the card edge, and connection lines must meet the visible dots at all viewport sizes. Measure the same anchors used for drawing and refresh their positions when layout changes.
- Make it clear whether the dot, the card, or both can initiate a connection. Provide generous touch targets and a tap/keyboard alternative to dragging.
- Pointer capture can prevent destination hover events from firing. Determine the drop target from the pointer's actual position, including touch input, instead of relying solely on pointer-enter events.
- Verify a complete drag and drop, tap/keyboard connection, replacement of an existing pair, and the rendered line on narrow and wide layouts. Typecheck and lint alone do not establish that an interaction works; report when browser or real-device checks were not performed.

### Child-centered interaction lessons

- A moved object must visibly leave its previous location and appear in its destination. Let the child select or move it again to correct mistakes; do not display a duplicate in the source and destination.
- Keep source objects and their destinations close enough to reach without excessive scrolling. Use clear visual drop targets, a drag overlay and an accessible tap/keyboard alternative; verify actual drop behavior with mouse and touch where available.
- Prefer countable pictures and familiar shapes over repeated text. For example, show a bundle of ten sticks and one loose stick as the draggable sources, while retaining meaningful accessible names for screen readers.
- Give one concise instruction and avoid repeating the same directions in the board. Keep controls, status and imagery readable at phone width, with adequate touch targets and spacing.
- Show the actual current lesson/skill name in Practice and Assessment; do not fall back to another skill's title. Keep each lesson's exercise list isolated and regression-test titles and API results across skills.
- Inspect the full exercise as a child would: understand the task, move or select an item, change an answer, submit explicitly, and read feedback. Report the distinction between automated tests, browser checks and real-device testing.
