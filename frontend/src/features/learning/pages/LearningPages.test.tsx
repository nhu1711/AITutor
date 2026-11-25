import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { setupServer } from "msw/node";
import { GradesPage, LessonDetailPage, TopicsPage } from "./LearningPages";
import { handlers } from "../../../mocks/handlers";
import {
  openPracticeExercise,
  resetLearningStore,
} from "../../../mocks/learningStore";

const server = setupServer(...handlers);

beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  resetLearningStore();
});
afterAll(() => server.close());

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

it("shows named target and supporting skills on the lesson detail", async () => {
  renderPage(
    <LessonDetailPage />,
    "/student/lessons/lesson-num-count",
    "/student/lessons/:lessonId",
  );
  expect(
    await screen.findByRole("heading", {
      level: 3,
      name: "Đếm đối tượng trong phạm vi 10",
    }),
  ).toBeInTheDocument();
  expect(screen.getAllByText("Kỹ năng hỗ trợ")).toHaveLength(2);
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
  expect(outlinePanel).toHaveTextContent("Em đếm các đồ vật");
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
