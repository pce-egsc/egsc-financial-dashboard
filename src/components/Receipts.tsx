import * as React from "react"
import { Quote, Shuffle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export type ReceiptItem = {
  text: string
  meta?: {
    department?: string
    residency?: string
    roommates?: string
  }
}

function seededShuffle<T>(arr: T[], seed: number): T[] {
  const a = [...arr]
  let x = seed || 1
  for (let i = a.length - 1; i > 0; i--) {
    x ^= x << 13
    x ^= x >> 17
    x ^= x << 5
    const r = (x >>> 0) / 2 ** 32
    const j = Math.floor(r * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function Receipts({
  quotes,
  items,
  title = "Advocacy receipts",
  description,
  emptyText = "No quotes found in the comments columns.",
  maxHeight = 360,
  className
}: {
  quotes?: string[]
  items?: ReceiptItem[]
  title?: string
  description?: string
  emptyText?: string
  maxHeight?: number
  className?: string
}) {
  const [seed, setSeed] = React.useState(0)

  const deck = React.useMemo(() => {
    const rawItems: ReceiptItem[] =
      items && items.length
        ? items
        : (quotes ?? []).map((q) => ({
            text: q
          }))

    const byText = new Map<string, ReceiptItem>()
    for (const item of rawItems) {
      const text = (item.text ?? "").replace(/\s+/g, " ").trim()
      if (!text || text.length < 24 || text.length > 360) continue
      if (!byText.has(text)) byText.set(text, { ...item, text })
    }
    const uniq = [...byText.values()]

    return seededShuffle(uniq, seed + uniq.length).slice(0, 12)
  }, [quotes, items, seed])

  return (
    <Card className={className}>
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2">
            <Quote className="h-4 w-4 opacity-80" />
            {title}
          </CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
        <Button variant="outline" size="sm" onClick={() => setSeed((s) => s + 1)}>
          <Shuffle className="h-4 w-4" />
          Shuffle
        </Button>
      </CardHeader>
      <CardContent className="pt-0">
        {!deck.length ? (
          <div className="text-sm text-muted-foreground">{emptyText}</div>
        ) : (
          <div className="pretty-scrollbar space-y-2 overflow-auto pr-2" style={{ maxHeight }}>
            {deck.map((item, i) => (
              <div
                key={`${i}-${item.text.slice(0, 16)}`}
                className="rounded-xl border border-border/60 bg-muted/30 p-3 text-sm leading-relaxed"
              >
                <div className="text-foreground/90">“{item.text}”</div>
                {!!item.meta && (
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
                    {item.meta.department && (
                      <span className="rounded-full border border-border/60 bg-background/40 px-2 py-0.5">
                        {item.meta.department}
                      </span>
                    )}
                    {item.meta.residency && (
                      <span className="rounded-full border border-border/60 bg-background/40 px-2 py-0.5">
                        {item.meta.residency}
                      </span>
                    )}
                    {item.meta.roommates && (
                      <span className="rounded-full border border-border/60 bg-background/40 px-2 py-0.5">
                        {item.meta.roommates}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
