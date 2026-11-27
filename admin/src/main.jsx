import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

import "i18n/config";

import "styles/index.css";

import "simplebar-react/dist/simplebar.min.css";
import { reloadOnce } from "utils/reloadOnce";

// Vite fires this when a lazy chunk or its CSS fails to load (e.g. after a deploy): reload once, before
// the router ever renders the error page.
window.addEventListener("vite:preloadError", (event) => {
  if (reloadOnce()) event.preventDefault();
});

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
