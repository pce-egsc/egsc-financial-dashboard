import React from "react"
import ReactDOM from "react-dom/client"
import { VibeKanbanWebCompanion } from "vibe-kanban-web-companion"
import App from "./App"
import "./index.css"
import "leaflet/dist/leaflet.css"

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <VibeKanbanWebCompanion />
    <App />
  </React.StrictMode>
)
