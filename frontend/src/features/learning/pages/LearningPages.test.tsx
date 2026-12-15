import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";
import {
  AssessmentPage,
  GradesPage,
  LearnPage,
  LessonDetailPage,
  PracticePage,
  TopicsPage,
} from "./LearningPages";
import { handlers } from "../../../mocks/handlers";
import { learningApi } from "../api/learningApi";
import { rememberSource } from "../api/learningSource";
import {
  openPracticeExercise,
  resetLearningStore,
  submitPracticeRun,
} from "../../../mocks/learningStore";

const server = setupServer(...handlers);

beforeAll(() => { vi.stubEnv("VITE_API_MODE", "mock"); server.listen(); });
afterEach(() => {
  cleanup();
  server.resetHandlers();
  resetLearningStore();
});
afterAll(() => { server.close(); vi.unstubAllEnvs(); });

function renderPage(
  page: React.ReactNode,
  route = "/student/grades",
  routePath = route,
) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path={routePath} element={page} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

it("loads the grade from the mock curriculum API", async () => {
  renderPage(<GradesPage />);
  expect(
    await screen.findByRole("heading", { name: "Lớp 1" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Khám phá" })).toHaveAttribute(
    "href",
    "/student/grades/grade-1/subjects",
  );
});

it("returns separate initial mastery for the new recognition skills", async () => {
  for (const skillId of ["skill-num-02", "skill-num-03"]) {
    await expect(learningApi.getMastery(skillId)).resolves.toMatchObject({
      skillId,
      level: "NOT_STARTED",
    });
  }
});

it("shows reading lesson material from the mock API", async () => {
  renderPage(
    <LearnPage />,
    "/student/lessons/lesson-num-read/learn",
    "/student/lessons/:lessonId/learn",
  );
  expect(await screen.findByText(/Nhấn micro và đọc rõ/)).toBeInTheDocument();
});

it("shows the current lesson title in its practice session", async () => {
  const view = renderPage(<PracticePage />, "/student/lessons/lesson-num-10/practice", "/student/lessons/:lessonId/practice");
  expect(await screen.findByText("Xác định chục và đơn vị")).toBeInTheDocument();
  expect(screen.queryByText("Đếm đối tượng trong phạm vi 10")).not.toBeInTheDocument();
  view.unmount();
});

it("shows a visual digit example in the writing lesson", async () => {
  renderPage(<LearnPage />, "/student/lessons/lesson-num-write/learn", "/student/lessons/:lessonId/learn");
  expect(await screen.findByLabelText("Ví dụ chữ số")).toHaveTextContent("0123");
});

it("shows NUM-04 material and a number line through the learning API", async () => {
  renderPage(<LearnPage />, "/student/lessons/lesson-num-order/learn", "/student/lessons/:lessonId/learn");
  expect(await screen.findByRole("heading", { name: "Sắp thứ tự số trong phạm vi 10" })).toBeInTheDocument();
  expect(screen.getByLabelText("Tia số từ 0 đến 10")).toHaveTextContent("012345678910");
  await expect(learningApi.getMastery("skill-num-04")).resolves.toMatchObject({ level: "NOT_STARTED" });
});

it("shows the lesson title and three main activity links on the lesson detail", async () => {
  renderPage(
    <LessonDetailPage />,
    "/student/lessons/lesson-num-count",
    "/student/lessons/:lessonId",
  );
  expect(
    await screen.findByRole("heading", {
      level: 1,
      name: "Đếm đối tượng trong phạm vi 10",
    }),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Học bài" })).toHaveAttribute(
    "href",
    "/student/lessons/lesson-num-count/learn",
  );
  expect(screen.getByRole("link", { name: "Luyện tập" })).toHaveAttribute(
    "href",
    "/student/lessons/lesson-num-count/practice",
  );
  expect(screen.getByRole("link", { name: "Kiểm tra" })).toHaveAttribute(
    "href",
    "/student/lessons/lesson-num-count/assessment",
  );
});

it("opens subject topic blocks by default and lets a learner collapse them", async () => {
  renderPage(
    <TopicsPage />,
    "/student/subjects/subject-math-1/topics",
    "/student/subjects/:subjectId/topics",
  );

  const topicToggle = await screen.findByRole("button", {
    name: /các số từ 0 đến 10/i,
  });
  expect(topicToggle).toHaveAttribute("aria-expanded", "true");
  const outlinePanel = document.getElementById("topic-panel-topic-num10");
  expect(outlinePanel).not.toBeNull();
  expect(outlinePanel).not.toHaveTextContent("Kỹ năng em sẽ luyện");
  expect(outlinePanel).toHaveTextContent("Đếm đối tượng trong phạm vi 10");

  fireEvent.click(topicToggle);
  expect(topicToggle).toHaveAttribute("aria-expanded", "false");
  expect(document.getElementById("topic-panel-topic-num10")).toBeNull();
});

it("does not submit a practice answer until the learner presses check", async () => {
  const { ExerciseRenderer } = await import("../components/ExerciseRenderer");
  const { practiceExercises } = await import("../data/mockLearningData");
  const graded = vi.fn();
  const state = openPracticeExercise(
    "mock-student",
    "exercise-n01-01",
    "lesson-num-count",
  );
  if (!state.run) throw new Error("Expected an active practice run.");
  rememberSource("practice-run", state.run.id, "mock");
  renderPage(
    <ExerciseRenderer
      exercise={practiceExercises[0]}
      current={1}
      total={7}
      attemptId={state.run.id}
      onGraded={graded}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "3" }));
  expect(graded).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Kiểm tra" }));
  expect(await screen.findByText("Con làm tốt lắm!")).toBeInTheDocument();
  expect(graded).toHaveBeenCalledTimes(1);
});

it("shows previously completed practice after reopening the lesson", async () => {
  const opened = openPracticeExercise("mock-student", "exercise-n01-01", "lesson-num-count");
  if (!opened.run) throw new Error("Expected a practice run");
  submitPracticeRun("mock-student", opened.run.id, { type: "MULTIPLE_CHOICE", optionId: "count-3" });
  const view = renderPage(<PracticePage />, "/student/lessons/lesson-num-count/practice", "/student/lessons/:lessonId/practice");
  expect(await screen.findByRole("button", { name: "Câu 1, đã làm" })).toBeInTheDocument();
  expect(screen.getByText("Đã làm 1/7 câu")).toBeInTheDocument();
  view.unmount();
  renderPage(<PracticePage />, "/student/lessons/lesson-num-count/practice", "/student/lessons/:lessonId/practice");
  expect(await screen.findByRole("button", { name: "Câu 1, đã làm" })).toBeInTheDocument();
});

it.each([
  { lesson: "lesson-num-read", exercise: "exercise-n02-speak-8", answer: { type: "SPEAK_NUMBER" as const, transcript: "tám" } },
  { lesson: "lesson-num-write", exercise: "exercise-n03-write-5", answer: { type: "WRITE_NUMBER" as const, recognizedValue: "5" } },
])("shows completed $lesson practice after reopening", async ({ lesson, exercise, answer }) => {
  const opened = openPracticeExercise("mock-student", exercise, lesson);
  if (!opened.run) throw new Error("Expected a practice run");
  submitPracticeRun("mock-student", opened.run.id, answer);
  const path = `/student/lessons/${lesson}/practice`;
  const view = renderPage(<PracticePage />, path, "/student/lessons/:lessonId/practice");
  expect(await screen.findByRole("button", { name: /Câu \d+, đã làm/ })).toBeInTheDocument();
  view.unmount();
  renderPage(<PracticePage />, path, "/student/lessons/:lessonId/practice");
  expect(await screen.findByRole("button", { name: /Câu \d+, đã làm/ })).toBeInTheDocument();
});

it("marks a practice question as done immediately after submission", async () => {
  renderPage(<PracticePage />, "/student/lessons/lesson-num-count/practice", "/student/lessons/:lessonId/practice");
  fireEvent.click(await screen.findByRole("button", { name: "3" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Kiểm tra" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Kiểm tra" }));
  expect(await screen.findByRole("button", { name: "Câu 1, đã làm" })).toBeInTheDocument();
  expect(screen.getByText("Đã làm 1/7 câu")).toBeInTheDocument();
});

it("allows a learner to retry and submit a completed NUM-01 question", async () => {
  const opened = openPracticeExercise("mock-student", "exercise-n01-01", "lesson-num-count");
  if (!opened.run) throw new Error("Expected a practice run");
  submitPracticeRun("mock-student", opened.run.id, { type: "MULTIPLE_CHOICE", optionId: "count-3" });
  renderPage(<PracticePage />, "/student/lessons/lesson-num-count/practice", "/student/lessons/:lessonId/practice");
  await screen.findByText(/Lần gần nhất em đã làm đúng câu này|Đây là kết quả lần luyện gần nhất/);
  fireEvent.click(await screen.findByRole("button", { name: "Làm lại" }));
  fireEvent.click(await screen.findByRole("button", { name: "3" }));
  const check = screen.getByRole("button", { name: "Kiểm tra" });
  await waitFor(() => expect(check).toBeEnabled());
  fireEvent.click(check);
  expect(await screen.findByText("Con làm tốt lắm!")).toBeInTheDocument();
});

it("shows an error when reopening a completed question fails", async () => {
  const opened = openPracticeExercise("mock-student", "exercise-n01-01", "lesson-num-count");
  if (!opened.run) throw new Error("Expected a practice run");
  submitPracticeRun("mock-student", opened.run.id, { type: "MULTIPLE_CHOICE", optionId: "count-3" });
  server.use(http.post("*/api/v1/learning/practice/exercises/:exerciseId/runs/restart", () => HttpResponse.json({ message: "Không mở được lượt mới." }, { status: 500 })));
  renderPage(<PracticePage />, "/student/lessons/lesson-num-count/practice", "/student/lessons/:lessonId/practice");
  await screen.findByText(/Lần gần nhất em đã làm đúng câu này|Đây là kết quả lần luyện gần nhất/);
  fireEvent.click(screen.getByRole("button", { name: "Làm lại" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Không mở được lượt mới.");
});

it("completes an assessment flow with draft indicators and Vietnamese mastery labels", async () => {
  renderPage(
    <AssessmentPage />,
    "/student/lessons/lesson-num-count/assessment",
    "/student/lessons/:lessonId/assessment",
  );
  // Wait for first question to load
  expect(await screen.findByText("Đã lưu 0/5 câu")).toBeInTheDocument();
  const options = ["3", "4", "2", "5", "6"];
  for (let i = 0; i < 5; i++) {
    // Some questions are TAP_TO_COUNT or DRAG_DROP or MULTIPLE_CHOICE
    const dragButtons = screen.queryAllByRole("button", { name: /^Kéo / });
    const countButtons = screen.queryAllByRole("button", { name: /^Chọn / });
    if (dragButtons.length > 0) {
      fireEvent.click(dragButtons[0]);
      fireEvent.click(dragButtons[1]);
    } else {
      if (countButtons.length > 0) {
        for (const button of countButtons) fireEvent.click(button);
      }
      const choiceButtons = screen
        .getAllByRole("button")
        .filter((b) => b.classList.contains("choice-button"));
      const matching =
        choiceButtons.find((b) => b.textContent?.trim() === options[i]) ??
        choiceButtons[0];
      fireEvent.click(matching);
    }
    const saveButton = screen.getByRole("button", { name: "Lưu câu trả lời" });
    await waitFor(() => expect(saveButton).toBeEnabled());
    fireEvent.click(saveButton);
    expect(await screen.findByText(`Đã lưu ${i + 1}/5 câu`)).toBeInTheDocument();
    if (i < 4) {
      const next = screen.getByRole("button", { name: "Câu tiếp theo" });
      await waitFor(() => expect(next).toBeEnabled());
      fireEvent.click(next);
    }
  }
  const submit = screen.getByRole("button", { name: "Nộp bài" });
  await waitFor(() => expect(submit).toBeEnabled());
  fireEvent.click(submit);
  expect(
    await screen.findByText(/Em trả lời đúng \d+\/5 câu\./),
  ).toBeInTheDocument();
  expect(
    screen.getByText(
      /Mức kỹ năng: (Đã thành thạo|Gần thành thạo|Đang phát triển)/,
    ),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Xem kết quả bài làm" }),
  ).toHaveAttribute("href", "/student/profile/results");
}, 15000);

it("shows an actionable retry button when starting an assessment session fails", async () => {
  let calls = 0;
  server.use(
    http.post("*/api/v1/learning/assessments/:assessmentId/sessions", () => {
      calls += 1;
      if (calls === 1) {
        return HttpResponse.json(
          { message: "Tạm thời không mở được bài kiểm tra." },
          { status: 500 },
        );
      }
      return undefined;
    }),
  );
  renderPage(
    <AssessmentPage />,
    "/student/lessons/lesson-num-count/assessment",
    "/student/lessons/:lessonId/assessment",
  );
  expect(
    await screen.findByText("Tạm thời không mở được bài kiểm tra."),
  ).toBeInTheDocument();
  expect(screen.queryByText(/Đang tải/i)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
  expect(await screen.findByText("Đã lưu 0/5 câu")).toBeInTheDocument();
});
