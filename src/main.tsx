import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/tokens.css";
import "./styles/app.css";
import "./styles/tailwind.css";
import App from "./App";
import { applyAppearance, readAppearance } from "./state/appearance";
import { applyBrandLook, readSavedLook } from "./state/brandLook";

// apply the company's brand look, then the saved theme and font, before the first paint
applyBrandLook(readSavedLook());
applyAppearance(readAppearance());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
