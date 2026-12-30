import "@fontsource-variable/figtree";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { DeskProvider } from "./state";
import "./styles.css";

createRoot(document.getElementById("root")!).render(<DeskProvider><App /></DeskProvider>);
