# Context7 docs cache — Supabase JS (`/supabase/supabase-js`)

Reference snippets used for the Supabase migration (frontend).

## Client initialization

- `createClient(projectUrl, anonKey)` creates a Supabase client for DB/auth/storage usage.
- Vite usage: read URL/key from env vars, then call `createClient(...)`.

Snippet (Context7):

```js
import { createClient } from '@supabase/supabase-js'
const supabase = createClient('https://xyzcompany.supabase.co', 'public-anon-key')
```

## Querying a table/view

- Standard pattern: `supabase.from('<table_or_view>').select(...)` then check `error`.
- Filtering + ordering + limiting is supported with `.eq(...)`, `.gte(...)`, `.order(...)`, `.limit(...)`.

Snippet (Context7):

```js
const { data, error } = await postgrest
  .from('users')
  .select('id, email, created_at')
  .eq('status', 'active')
  .order('created_at', { ascending: false })
  .limit(10)
```

