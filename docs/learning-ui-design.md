# Learning UI design and reuse guide

## Scope

This guide records the approved UI decisions for Catemy student learning screens: Practice, Assessment, touch-to-count, drag-to-basket, feedback, and navigation. It is intentionally presentation-focused; it must not change `Attempt`, `HintUsage`, `AssessmentSession`, grading, or mastery rules.

## Visual system

- Use the approved Catemy `Nunito` typography, navy text, teal actions, pale-teal surfaces, warm-yellow accents, soft rounded cards, and the learning background artwork.
- Keep learning content readable: decorative artwork stays behind opaque or near-opaque cards and must reduce in importance on narrow screens.
- Use real text and icon pairs for meaning. Do not communicate status by color alone.
- All child-facing targets should be at least 44px where practical, with visible focus and enough spacing between adjacent controls.

## Shared session layout

`ExerciseSessionFrame` is the shared shell for both Practice and Assessment.

| Area | Purpose | Reuse rule |
| --- | --- | --- |
| Session summary | Activity name, lesson name, and progress bar | Same structure for Practice and Assessment; vary only mode copy/icon. |
| Main card | Question, instruction, interaction, feedback, actions | Render `ExerciseRenderer`; do not create per-page question markup. |
| Sidebar | Current question, numbered jump controls, flags, previous/next controls | The same frame is used by both modes. |
| Mobile | Summary and main card stack, sidebar moves below content | Preserve all controls; do not hide navigation or question context. |

Desktop width is deliberately stable: `ExerciseSessionFrame` uses `width: min(100%, 1240px)` and centers itself. It remains fluid only below that width.

## Question navigation and flags

- The sidebar shows numbered buttons `1..N`, not passive dots.
- Selecting a number jumps to that question. Practice and Assessment use the same interaction.
- The active question is teal; flagged questions have a visible flag icon and warm-yellow state.
- `Đặt cờ câu này` toggles the current question flag.
- Flags are temporary React UI state (`Set<number>` inside the page). They are not submitted, stored in `Attempt`, or used by grading/mastery. Do not represent an unpersisted flag as saved learner data.

## Exercise content rules

### Titles and instructions

- Never put the answer quantity in a learner-facing title. Use names such as `Cùng đếm quả táo`, not `Đếm 3 quả táo`.
- For multiple-choice and tap-to-count, spoken instructions also must not reveal the answer quantity.
- Drag-to-basket is an exception: it may state the target count because the task is to place that many objects in the basket.
- `ExerciseInstruction` provides one short contextual sentence plus three numbered steps. It should remain the single reusable instruction pattern.

### Multiple choice

- Present objects, then answer choices with a selected state.
- Do not add duplicate “selected” text when the high-contrast selected card already makes state clear.

### Tap-to-count

- `TapToCountExercise` and `ObjectBoard` are reusable across Practice and Assessment.
- A selected object uses its teal state and one short pop animation. Do not show `Đã đếm` below every object; it is redundant and crowds the board.
- Easy Practice tasks speak the sequence (`1`, `2`, `3`...) after each new count.
- Medium and hard Practice tasks use a short neutral pop instead; they do not read the count.
- Assessment does not play these interaction sounds.

### Drag-to-basket

- Use `@dnd-kit/core`, not native HTML drag-and-drop, for pointer/touch support and a drag overlay.
- The source must contain more objects than the target count. Otherwise dragging every item tests no counting skill.
- The basket displays only a compact label and `moved/target` count. Avoid explanatory paragraphs inside the basket; instructions already explain the task.
- After a drop, the object leaves the source and appears in the basket with a small plop. This makes the action feel like movement rather than selection.
- Keep a button/touch alternative: tapping a source object moves it to the basket; tapping a basket object returns it. Keep accessible names such as `Kéo quả bóng vào giỏ` and `Lấy quả bóng ra khỏi giỏ` even when visual helper labels are omitted.

## Sound and motion

- `PracticeSoundToggle` persists the learner preference in `localStorage` under `catemy-practice-sound-enabled`.
- Sound is enabled by default but must be switchable off. It is only a client preference, not a profile setting.
- Practice result feedback is spoken when sound is enabled: `Chính xác.` or `Sai rồi, em thử lại nhé.`
- Assessment remains quiet during individual questions: no hint, no per-answer correctness sound, and no per-answer celebration.
- `CelebrationEffect` remains the only confetti system. Use its event key to ensure it fires once per true result, not on a re-render.
- Non-essential CSS animation must respect `prefers-reduced-motion`. In reduced-motion mode, selected/flagged/feedback states must still be visible without relying on animation.

## Components to reuse

| Component / hook | Reuse for |
| --- | --- |
| `ExerciseSessionFrame` | Any multi-question Practice or Assessment flow with progress, question navigation, and flags. |
| `ExerciseRenderer` | A typed exercise with instruction, interaction, feedback, submit, optional Practice hint and sound behavior. |
| `ExerciseInstruction` | Answer-safe, step-by-step child-facing instructions and read-aloud control. |
| `ObjectBoard` / `TapToCountExercise` | Object selection/counting interactions. |
| `DragDropExercise` | Count-to-target basket interaction with drag, touch, and keyboard-friendly alternatives. |
| `PracticeSoundToggle` / `usePracticeSound` | Local Practice audio preference and small interaction sounds. |
| `CelebrationEffect` | Correct-answer, Practice-completion, and Mastered feedback only. |

## Checklist for future learning UI

1. Reuse the session frame and renderer before adding a new page-specific layout.
2. Confirm no visible title, hint, TTS string, or accessibility label leaks a multiple-choice/tap answer.
3. Provide touch and keyboard alternatives for every drag gesture.
4. Test 320px phone, tablet, laptop, and wide desktop; no horizontal overflow.
5. Test keyboard focus, named controls, reduced motion, sound on/off, loading, and error states.
6. Keep Assessment neutral while in progress; reveal evaluation only at the defined result boundary.
