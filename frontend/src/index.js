/**
 * Application entry point for the ResidentOne web frontend.
 *
 * Mounts the root `<App />` component into the `#root` DOM node defined in
 * `public/index.html` and imports global Tailwind / design-system styles from
 * `./index.css`. Wrapped in `<React.StrictMode>` so React surfaces side-effect,
 * lifecycle, and deprecation warnings during development (note: in dev mode
 * effects intentionally run twice on mount, which is harmless for our stores
 * and queries but useful to keep in mind when debugging startup requests).
 */
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

// Attach React 18 concurrent root to the host container element.
const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
