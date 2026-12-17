/** Mounts the 3D valley behind the login scene. Returns a cleanup that stops and disposes it. */
export function mountValley(
  three: typeof import("three"),
  canvas: HTMLCanvasElement,
  pause: HTMLInputElement,
  root: HTMLElement,
): () => void;
