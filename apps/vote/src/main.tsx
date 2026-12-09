import { createRoot } from "react-dom/client";
import "@pfl/shared/theme.css";
import "./vote.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(<App />);
