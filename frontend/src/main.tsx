import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import "./styles/index.css";

function renderApp() {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

async function removeStalePwaWorkerInDevelopment() {
  if (!("serviceWorker" in navigator)) return;
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(
    registrations
      .filter((registration) =>
        registration.active?.scriptURL.endsWith("/service-worker.js"),
      )
      .map((registration) => registration.unregister()),
  );
}

async function enableMocks() {
  // Learning remains mock-first in development while authentication can use the real API.
  // MSW only handles learning URLs and bypasses all real auth requests.
  if (import.meta.env.DEV) {
    await removeStalePwaWorkerInDevelopment();
    const { worker } = await import("./mocks/browser");
    return worker.start({ onUnhandledRequest: "bypass" });
  }
}

enableMocks()
  .catch((error: unknown) => {
    // Mock learning must not prevent real authentication or the app shell from rendering.
    console.warn(
      "Mock learning could not start; continuing without MSW.",
      error,
    );
  })
  .finally(renderApp);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/service-worker.js").catch(() => {
      // The application remains usable online when service-worker registration fails.
    });
  });
}
