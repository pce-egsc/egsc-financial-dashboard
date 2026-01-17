import Dashboard from "@/components/Dashboard"
import { VibeKanbanWebCompanion } from "vibe-kanban-web-companion"

export default function App() {
  return (
    <div className="min-h-screen">
      <VibeKanbanWebCompanion />
      <Dashboard />
    </div>
  )
}
