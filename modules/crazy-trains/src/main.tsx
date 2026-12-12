import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "@jforge/look/base.css";
import "./crazy-trains.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
