import { createClient } from "@supabase/supabase-js"

function requiredEnv(name: string): string {
  const value = import.meta.env[name]
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Missing required env var: ${name}`)
  }
  return value
}

export function hasSupabaseEnv(): boolean {
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY
  return typeof url === "string" && !!url.trim() && typeof key === "string" && !!key.trim()
}

let supabaseClient: ReturnType<typeof createClient> | null = null

export function getSupabaseClient() {
  if (supabaseClient) return supabaseClient
  const url = requiredEnv("VITE_SUPABASE_URL")
  const anonKey = requiredEnv("VITE_SUPABASE_ANON_KEY")
  supabaseClient = createClient(url, anonKey)
  return supabaseClient
}
