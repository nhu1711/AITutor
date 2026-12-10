# Phase 3B: voice and handwriting recognition

## Current status

NUM-02 (reading numbers) and NUM-03 (writing numbers) are integrated into the existing mock learning flow. Practice and assessment use the existing exercise renderer and mock grading service. Learning data remains in the browser's mock store and is reset by a full reload. No learning database, authentication, or migration changes were made for this phase.

Phase 3B is a mock-first implementation. Recognition assessments can award `MASTERED` under the experimental rules below. Recognition accuracy and confidence thresholds have not been validated as educational standards. The user reported successful recognition with a computer microphone and mouse for the cases they tried; the browser and samples were not specified. Automated tests and this limited manual check do not establish performance on children's speech or handwriting. Touch and stylus support is implemented and tested with simulated pointer events, but not verified on a physical device.

## Where to look

- `frontend/src/features/learning/components/SpeakNumberExercise.tsx` and `WriteNumberExercise.tsx`: learner interfaces.
- `frontend/src/features/learning/components/ExerciseRenderer.tsx`: practice and assessment integration, instructions, and feedback.
- `frontend/src/features/learning/recognition/`: Web Speech, TensorFlow.js adapter, Vietnamese TTS, and configurable thresholds.
- `frontend/src/features/learning/domain/vietnameseNumbers.ts`: strict normalization of supported number names.
- `frontend/src/features/learning/data/mockLearningData.ts`: lessons, exercises, and mock assessment content.
- `frontend/src/mocks/learningStore.ts` and `handlers.ts`: mock grading and session handling; `domain/mastery.ts` contains mastery rules.
- `frontend/src/types/learning.ts`: exercise and answer contracts.

## Voice

The browser Web Speech API (`SpeechRecognition` or `webkitSpeechRecognition`) uses `vi-VN`. The learner enables the feature through a consent checkbox before starting the microphone. Consent is remembered per student for the browser tab's session, so it is not requested again on each question; it can be revoked and is cleared when that tab's session ends. Browser vendors may process audio through an external service; the application does not store raw audio. A checkbox alone does not independently verify parental consent. Revoking it stops an active session.

The recognized transcript is matched against defined Vietnamese number names or digits from 0 through 10. Technical errors, unsupported browsers, missing permission, and uncertain transcripts are not submitted as wrong answers. Recognition does not assess pronunciation quality. Browser and language support vary.

## Handwriting

Pointer events draw locally on a canvas. The adapter crops and centers the ink into a 28×28 image and runs the locally bundled TensorFlow.js model from [`itzdineshx/Handwritten-Digit-Recognition-system`](https://github.com/itzdineshx/Handwritten-Digit-Recognition-system), distributed under MIT license in `frontend/public/models/mnist-cnn/LICENSE`. The model recognizes individual digits 0–9; writing 10 uses two separate canvases and combines their predictions. Images are not stored or uploaded. Clearing a drawing or leaving a question invalidates pending recognition results.

A preliminary direct inference check scored 100/100 on the first 100 MNIST test images. This small sample does not validate the canvas preprocessing pipeline or children’s handwriting. A previously evaluated workshop model scored 9/100 on that same small direct test and is not the model configured in the adapter. Do not use either result as a production accuracy claim.

## TTS, assessment, and mastery

Instructions, hints, and practice feedback can use browser speech synthesis. The reading exercise uses general instructions rather than speaking its target number before the learner answers. Assessment hides hints and correctness during the session. Uncertain recognition does not supply a valid answer; a completed assessment must have the required answers.

Each NUM-02 and NUM-03 assessment has 11 questions covering each number from 0 through 10 once. Each new session selects a mixed order with no adjacent consecutive numbers; resuming the same session keeps its original order. The microphone plays distinct start and end cues when sound is enabled, regardless of correctness. For a completed, independent assessment, 10–11 correct yields `MASTERED`, 8–9 yields `NEARLY_MASTERED`, and 0–7 yields `DEVELOPING`. Practice alone does not award mastery. These thresholds and the recognizers are experimental; `MASTERED` is a mock result, not a validated educational judgment.

Mock mastery is stored per student and skill with `studentId`, `skillId`, `level`, `attemptCount`, and `lastAssessedAt`. The existing PostgreSQL `mastery` table uses `(student_id, skill_id)` as its primary key, so it can represent different skills for the same student; this phase does not connect the mock learning flow to that table. A future backend integration must evaluate recognition evidence separately and preserve the assessment history.

## Try it locally

1. Start the frontend as described in the main README and sign in as a student.
2. Open Grade 1 mathematics and choose **Đọc số từ 0 đến 10** or **Viết/chọn ký hiệu số từ 0 đến 10**, then **Luyện tập** or the assessment.
3. For reading, enable consent, allow microphone access, and speak a number. Browser support and network access may be needed.
4. For writing, draw in each box, select **Nhận diện**, then **Kiểm tra** if the result is clear. Use **Xóa và viết lại** to retry.

For a phone or tablet test, `localhost` on the device points to the device itself, not the development computer. A LAN deployment needs the correct reachable API origin and CORS configuration. Microphone access and the mock service worker generally require a secure context: plain HTTP to a LAN IP is not equivalent to `localhost`. Use a properly configured HTTPS development environment before interpreting connection or permission failures as recognition defects; do not expose local development services publicly.

## Verification and remaining work

The latest automated frontend run passed 74 tests, typecheck, lint, and production build. The build warns that the lazily loaded TensorFlow.js chunk exceeds 500 kB. The model test loads the bundled weights and checks one labelled MNIST image; adapter tests also exercise preprocessing and error handling with mocks. Pointer-event tests simulate mouse, touch, and pen but do not replace physical device testing.

Before production use, test microphone permissions and recognition in supported browsers, and drawing/recognition with mouse, touch, and stylus on desktop and tablet. Evaluate the full canvas-to-model pipeline on representative writing, including children's writing with appropriate consent, and document error rates and confidence calibration before relying on recognition-based mastery. The model URL uses Vite's configured base path; verify the deployment serves both the model and its weights under that path.

### Acceptance evidence

| Area | Evidence | Remaining limit |
| --- | --- | --- |
| Voice 0–10 | Number normalization and Web Speech event tests; user confirmed microphone recognition worked | Browser, sample coverage and noise conditions in the manual test were not recorded |
| Handwriting 0–10 | Real model inference test, adapter tests, two-box test for 10; user confirmed mouse recognition worked | Canvas preprocessing accuracy and real touch/pen behavior remain unverified |
| Practice and assessment | Mock store tests cover recognition grading, assessment completion and mastery guard; API test checks that correctness is not returned on submission or reopening | Mock API executes in the browser and cannot provide production answer-key secrecy |
| TTS and privacy | Tests cover speech synthesis and reading instructions; consent and error handling are implemented | Browser speech services may process audio remotely; the checkbox does not independently verify parental consent |
| Existing behavior | Frontend tests, lint, typecheck, and build passed; NUM-01 remains covered | This phase did not integrate learning with PostgreSQL |
