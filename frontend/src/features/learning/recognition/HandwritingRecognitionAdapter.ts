import type { RecognitionResult } from "./speechRecognition";
import { recognitionConfig } from "./recognitionConfig";

/**
 * Validates and preprocesses handwriting without persisting the canvas.
 * Its confidence threshold is experimental and is not a mastery measure.
 */
export class HandwritingRecognitionAdapter {
  async recognize(canvas: HTMLCanvasElement): Promise<RecognitionResult> {
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context || canvas.width < 28 || canvas.height < 28) {
      return {
        status: "ERROR",
        provider: "local",
        errorCode: "invalid-canvas",
      };
    }
    let pixels: Uint8ClampedArray;
    try {
      pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    } catch {
      return { status: "ERROR", provider: "local", errorCode: "canvas-read-failed" };
    }
    let visiblePixels = 0;
    let minX = canvas.width,
      minY = canvas.height,
      maxX = 0,
      maxY = 0;
    for (let index = 3; index < pixels.length; index += 4) {
      if (pixels[index] > 0) {
        visiblePixels += 1;
        const position = (index - 3) / 4;
        const x = position % canvas.width,
          y = Math.floor(position / canvas.width);
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
    if (visiblePixels < 10) {
      return {
        status: "NO_RESULT",
        provider: "local",
        errorCode: "empty-canvas",
      };
    }
    try {
      const tf = await import("@tensorflow/tfjs");
      const normalized = document.createElement("canvas");
      normalized.width = 28;
      normalized.height = 28;
      const normalizedContext = normalized.getContext("2d");
      if (!normalizedContext) throw new Error("Canvas unavailable");
      const width = maxX - minX + 1,
        height = maxY - minY + 1;
      const scale = 20 / Math.max(width, height);
      normalizedContext.drawImage(
        canvas,
        minX,
        minY,
        width,
        height,
        (28 - width * scale) / 2,
        (28 - height * scale) / 2,
        width * scale,
        height * scale,
      );
      const model = await tf.loadLayersModel(
        `${import.meta.env.BASE_URL}models/mnist-cnn/model.json`,
      );
      try {
        const prediction = tf.tidy(() => {
          const input = tf.browser
            .fromPixels(normalized, 4)
            .slice([0, 0, 3], [-1, -1, 1]);
          const resized = input.toFloat().div(255).reshape([1, 28, 28, 1]);
          const scores = model.predict(resized);
          if (Array.isArray(scores)) throw new Error("Unexpected model output");
          return scores.dataSync().slice();
        });
        const confidence = Math.max(...prediction);
        return {
          status: confidence >= recognitionConfig.handwritingMinimumConfidence ? "RECOGNIZED" : "UNCERTAIN",
          recognizedValue: String(prediction.indexOf(confidence)),
          confidence,
          provider: "TensorFlow.js",
          modelVersion: "itzdineshx-mnist-cnn",
        };
      } finally {
        model.dispose();
      }
    } catch {
      return {
        status: "ERROR",
        provider: "TensorFlow.js",
        errorCode: "model-load-or-inference-failed",
      };
    }
  }
}
