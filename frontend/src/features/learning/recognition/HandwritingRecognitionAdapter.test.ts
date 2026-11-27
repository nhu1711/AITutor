import { expect, it, vi } from "vitest";
import { loadLayersModel } from "@tensorflow/tfjs";
import { HandwritingRecognitionAdapter } from "./HandwritingRecognitionAdapter";

vi.mock("@tensorflow/tfjs", () => ({
  loadLayersModel: vi.fn().mockRejectedValue(new Error("unavailable")),
  tidy: (callback: () => unknown) => callback(),
  browser: { fromPixels: () => ({ slice: () => ({ toFloat: () => ({ div: () => ({ reshape: () => ({}) }) }) }) }) },
}));

it("treats an empty canvas as uncertain rather than a wrong answer", async () => {
  const canvas = document.createElement("canvas");
  canvas.width = 28;
  canvas.height = 28;
  Object.defineProperty(canvas, "getContext", {
    value: vi.fn(() => ({
      getImageData: () => ({ data: new Uint8ClampedArray(28 * 28 * 4) }),
    })),
  });
  expect(
    await new HandwritingRecognitionAdapter().recognize(canvas),
  ).toMatchObject({
    status: "UNCERTAIN",
    errorCode: "empty-canvas",
  });
});

it.each([[0.95, "RECOGNIZED"], [0.4, "UNCERTAIN"]] as const)(
  "returns %s confidence as %s and disposes the model",
  async (confidence, status) => {
    const canvas = document.createElement("canvas");
    canvas.width = 28;
    canvas.height = 28;
    const pixels = new Uint8ClampedArray(28 * 28 * 4);
    for (let index = 0; index < 20; index += 1) pixels[index * 4 + 3] = 255;
    Object.defineProperty(canvas, "getContext", { value: () => ({ getImageData: () => ({ data: pixels }) }) });
    const createElement = document.createElement.bind(document);
    const spy = vi.spyOn(document, "createElement").mockImplementation((name) => {
      const element = createElement(name);
      if (name === "canvas") Object.defineProperty(element, "getContext", { value: () => ({ drawImage: vi.fn() }) });
      return element;
    });
    const dispose = vi.fn();
    vi.mocked(loadLayersModel).mockResolvedValueOnce({
      predict: () => ({ dataSync: () => [0.01, confidence] }),
      dispose,
    } as unknown as Awaited<ReturnType<typeof loadLayersModel>>);
    try {
      expect(await new HandwritingRecognitionAdapter().recognize(canvas)).toMatchObject({ status, recognizedValue: "1" });
      expect(loadLayersModel).toHaveBeenCalledWith(`${import.meta.env.BASE_URL}models/mnist-cnn/model.json`);
      expect(dispose).toHaveBeenCalledOnce();
    } finally { spy.mockRestore(); }
  },
);

it("reports a canvas read failure without marking an answer wrong", async () => {
  const canvas = document.createElement("canvas");
  canvas.width = 28;
  canvas.height = 28;
  Object.defineProperty(canvas, "getContext", {
    value: () => ({ getImageData: () => { throw new Error("read failed"); } }),
  });
  expect(await new HandwritingRecognitionAdapter().recognize(canvas)).toMatchObject({
    status: "ERROR",
    errorCode: "canvas-read-failed",
  });
});

it("reports model loading failure without producing a prediction", async () => {
  const canvas = document.createElement("canvas");
  canvas.width = 28;
  canvas.height = 28;
  const pixels = new Uint8ClampedArray(28 * 28 * 4);
  for (let index = 0; index < 20; index += 1) pixels[index * 4 + 3] = 255;
  Object.defineProperty(canvas, "getContext", {
    value: vi.fn(() => ({ getImageData: () => ({ data: pixels }) })),
  });
  const context = { drawImage: vi.fn() };
  const createElement = document.createElement.bind(document);
  const spy = vi.spyOn(document, "createElement").mockImplementation((name) => {
    const element = createElement(name);
    if (name === "canvas") Object.defineProperty(element, "getContext", { value: () => context });
    return element;
  });
  try {
    expect(await new HandwritingRecognitionAdapter().recognize(canvas)).toMatchObject({ status: "ERROR", errorCode: "model-load-or-inference-failed" });
    expect(context.drawImage).toHaveBeenCalledWith(canvas, 0, 0, 20, 1, 4, 13.5, 20, 1);
  } finally {
    spy.mockRestore();
  }
});
