# Context7 docs cache — Supabase Python (`/supabase/supabase-py`)

Reference snippets used for the Supabase migration (ingestion/backfill scripts).

## Client initialization

- `create_client(url, key)` creates a Supabase client.

## Insert / upsert rows

- Insert single: `supabase.table("...").insert({...}).execute()`
- Insert many: `supabase.table("...").insert([{...}, {...}]).execute()`
- Upsert supports single/many; use `on_conflict` when targeting a UNIQUE constraint.

Snippet (Context7):

```py
from supabase import create_client, Client

supabase: Client = create_client(url, key)
response = supabase.table("countries").insert([
  {"name": "France", "capital": "Paris"},
  {"name": "Spain", "capital": "Madrid"},
]).execute()
```

Snippet (Context7):

```py
response = supabase.table("countries").upsert(
  [{"id": 2, "name": "Japan"}, {"id": 3, "name": "Canada"}]
).execute()
```

PostgREST `on_conflict` parameter reference (Context7):

- Upsert can specify `on_conflict` with a comma-separated list of UNIQUE columns.

