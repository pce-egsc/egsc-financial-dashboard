import React from "react"
import ReactDOM from "react-dom/client"
import App from "./App"
import "./index.css"
import "leaflet/dist/leaflet.css"
import { VibeKanbanWebCompanion } from "vibe-kanban-web-companion"

ReactDOM.createRoot(document.getElementById("root")!).render(
  <>
    {import.meta.env.DEV ? <VibeKanbanWebCompanion /> : null}
    <React.StrictMode>
      <App />
    </React.StrictMode>
  </>
)
