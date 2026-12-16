import { createRoot } from "react-dom/client";
import App from "APP";
(globalThis as any).__THEME = new URLSearchParams(location.search).get("theme") || "light";
createRoot(document.getElementById("root")!).render(<App />);
