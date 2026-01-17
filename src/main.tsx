import React from "react"
import ReactDOM from "react-dom/client"
import App from "./App"
import "./index.css"
import "leaflet/dist/leaflet.css"
import { VibeKanbanWebCompanion } from "vibe-kanban-web-companion"

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {import.meta.env.DEV ? <VibeKanbanWebCompanion /> : null}
    <App />
  </React.StrictMode>
)
