import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { WriteNumberExercise } from "./WriteNumberExercise";

const recognize = vi.fn();
vi.mock("../recognition/HandwritingRecognitionAdapter", () => ({
  HandwritingRecognitionAdapter: class {
    recognize = recognize;
  },
}));

afterEach(() => {
  cleanup();
  recognize.mockReset();
});

it("ignores a prediction after leaving the question", async () => {
  let resolvePrediction: (value: { status: string; recognizedValue: string }) => void = () => undefined;
  recognize.mockReturnValue(new Promise((resolve) => { resolvePrediction = resolve; }));
  const onRecognized = vi.fn();
  const { unmount } = render(<WriteNumberExercise number={5} onRecognized={onRecognized} />);
  fireEvent.click(screen.getByRole("button", { name: "Nhận diện" }));
  unmount();
  await act(async () => {
    resolvePrediction({ status: "RECOGNIZED", recognizedValue: "5" });
  });
  expect(onRecognized).not.toHaveBeenCalled();
});

it("combines two confident digit predictions for ten", async () => {
  recognize.mockResolvedValueOnce({
    status: "RECOGNIZED",
    recognizedValue: "1",
  });
  recognize.mockResolvedValueOnce({
    status: "RECOGNIZED",
    recognizedValue: "0",
  });
  const onRecognized = vi.fn();
  render(<WriteNumberExercise number={10} onRecognized={onRecognized} />);
  expect(screen.getAllByLabelText(/Ô viết chữ số/)).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Nhận diện" }));
  await waitFor(() => expect(onRecognized).toHaveBeenCalledWith("10"));
});

it("combines three digit predictions for one hundred in order", async () => {
  for (const digit of ["1", "0", "0"]) recognize.mockResolvedValueOnce({ status: "RECOGNIZED", recognizedValue: digit });
  const onRecognized = vi.fn();
  render(<WriteNumberExercise number={100} onRecognized={onRecognized} />);
  expect(screen.getAllByLabelText(/Ô viết chữ số/)).toHaveLength(3);
  expect(screen.getByText(/ba ô/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Nhận diện" }));
  await waitFor(() => expect(onRecognized).toHaveBeenCalledWith("100"));
});

it("keeps the same drawing canvas when the question re-renders", () => {
  const onRecognized = vi.fn();
  const { rerender } = render(<WriteNumberExercise number={5} onRecognized={onRecognized} />);
  const canvas = screen.getByLabelText("Ô viết chữ số 1");
  rerender(<WriteNumberExercise number={5} onRecognized={onRecognized} />);
  expect(screen.getByLabelText("Ô viết chữ số 1")).toBe(canvas);
});

it.each(["mouse", "touch", "pen"])("draws a stroke through pointer events for %s", (pointerType) => {
  const context = { beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), stroke: vi.fn() };
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as GPUCanvasContext);
  try {
    render(<WriteNumberExercise number={5} onRecognized={vi.fn()} />);
    const canvas = screen.getByLabelText("Ô viết chữ số 1") as HTMLCanvasElement;
    canvas.setPointerCapture = vi.fn();
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, width: 200, height: 200 } as DOMRect);
    for (const eventName of ["pointerdown", "pointermove", "pointerup"]) {
      const event = new MouseEvent(eventName, { bubbles: true, clientX: 30, clientY: 40 });
      Object.defineProperties(event, { pointerId: { value: 1 }, pointerType: { value: pointerType } });
      fireEvent(canvas, event);
    }
    expect(context.beginPath).toHaveBeenCalledOnce();
    expect(context.stroke).toHaveBeenCalledTimes(2);
  } finally {
    getContext.mockRestore();
  }
});

it("does not submit uncertain predictions", async () => {
  recognize.mockResolvedValue({
    status: "UNCERTAIN",
    errorCode: "empty-canvas",
  });
  const onRecognized = vi.fn();
  render(<WriteNumberExercise number={5} onRecognized={onRecognized} />);
  fireEvent.click(screen.getByRole("button", { name: "Nhận diện" }));
  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent("viết vào mỗi ô"),
  );
  expect(onRecognized).toHaveBeenCalledWith(undefined);
});

it("ignores a prediction if the drawing was cleared while recognition ran", async () => {
  let resolvePrediction: (value: { status: string; recognizedValue: string }) => void = () => undefined;
  recognize.mockReturnValue(new Promise((resolve) => { resolvePrediction = resolve; }));
  const onRecognized = vi.fn();
  const canvasContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ clearRect: vi.fn() } as unknown as GPUCanvasContext);
  try {
    render(<WriteNumberExercise number={5} onRecognized={onRecognized} />);
    fireEvent.click(screen.getByRole("button", { name: "Nhận diện" }));
    fireEvent.click(screen.getByRole("button", { name: "Xóa và viết lại" }));
    resolvePrediction({ status: "RECOGNIZED", recognizedValue: "5" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Nhận diện" })).toBeEnabled());
    expect(onRecognized).not.toHaveBeenCalledWith("5");
  } finally {
    canvasContext.mockRestore();
  }
});
