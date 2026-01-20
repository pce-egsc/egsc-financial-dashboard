import * as React from "react"

import Dashboard from "@/components/Dashboard"
import { SubmitPage } from "@/components/SubmitPage"

type Route = "dashboard" | "submit"

function getRouteFromHash(hash: string): Route {
  const cleaned = hash.replace(/^#/, "")
  if (cleaned.startsWith("/submit")) return "submit"
  return "dashboard"
}

export default function App() {
  const [route, setRoute] = React.useState<Route>(() => getRouteFromHash(window.location.hash))

  React.useEffect(() => {
    const onHashChange = () => setRoute(getRouteFromHash(window.location.hash))
    window.addEventListener("hashchange", onHashChange)
    return () => window.removeEventListener("hashchange", onHashChange)
  }, [])

  return (
    <div className="min-h-screen">
      {route === "submit" ? <SubmitPage /> : <Dashboard />}
    </div>
  )
}
