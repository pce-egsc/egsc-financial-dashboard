import * as React from "react"
import { Quote, Shuffle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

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
  title = "Advocacy receipts",
  description,
  emptyText = "No quotes found in the comments columns.",
  maxHeight = 360,
  className
}: {
  quotes: string[]
  title?: string
  description?: string
  emptyText?: string
  maxHeight?: number
  className?: string
}) {
  const [seed, setSeed] = React.useState(0)

  const deck = React.useMemo(() => {
    const uniq = [...new Set(quotes)]
      .map((q) => q.replace(/\s+/g, " ").trim())
      .filter((q) => q.length >= 24 && q.length <= 360)
    return seededShuffle(uniq, seed + uniq.length).slice(0, 12)
  }, [quotes, seed])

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
          <div className="space-y-2 overflow-auto pr-2" style={{ maxHeight }}>
            {deck.map((q, i) => (
              <div
                key={`${i}-${q.slice(0, 16)}`}
                className="rounded-xl border border-border/60 bg-muted/30 p-3 text-sm leading-relaxed"
              >
                <div className="text-foreground/90">“{q}”</div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
