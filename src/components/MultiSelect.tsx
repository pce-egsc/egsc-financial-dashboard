import * as React from "react"
import { ChevronDown, X } from "lucide-react"

import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

export function MultiSelect({
  label,
  options,
  value,
  onChange,
  className,
  placeholder,
  compact
}: {
  label: string
  options: string[]
  value: string[]
  onChange: (next: string[]) => void
  className?: string
  placeholder?: string
  compact?: boolean
}) {
  const selected = React.useMemo(() => new Set(value), [value])

  const toggle = (opt: string) => {
    const next = new Set(selected)
    if (next.has(opt)) next.delete(opt)
    else next.add(opt)
    onChange([...next].sort((a, b) => a.localeCompare(b)))
  }

  const clear = () => onChange([])

  if (compact) {
    return (
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" className={cn("justify-between", className)}>
            <span className="truncate">
              {value.length ? `${value.length} selected` : (placeholder || "All departments")}
            </span>
            <ChevronDown className="ml-2 h-4 w-4 opacity-60" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[min(340px,calc(100vw-2rem))] p-2">
          <div className="mb-2 flex items-center justify-between px-2">
            <div className="text-xs font-medium text-muted-foreground">{label || "Select"}</div>
            {!!value.length && (
              <button
                type="button"
                onClick={clear}
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
                Clear
              </button>
            )}
          </div>
          <div className="pretty-scrollbar max-h-72 overflow-auto p-1">
            <div className="flex flex-col gap-1">
              {options.map((opt) => (
                <label
                  key={opt}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-accent"
                >
                  <Checkbox checked={selected.has(opt)} onCheckedChange={() => toggle(opt)} />
                  <span className="text-sm">{opt}</span>
                </label>
              ))}
            </div>
          </div>
        </PopoverContent>
      </Popover>
    )
  }

  return (
    <div className={cn("flex w-full flex-col gap-2", className)}>
      <div className="flex items-center justify-between">
        <div className="text-xs font-medium text-muted-foreground">{label}</div>
        {!!value.length && (
          <button
            type="button"
            onClick={clear}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
            Clear
          </button>
        )}
      </div>

      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" className="w-full justify-between">
            <span className="truncate">
              {value.length ? `${value.length} selected` : (placeholder || "All departments")}
            </span>
            <ChevronDown className="h-4 w-4 opacity-60" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[min(340px,calc(100vw-2rem))] p-2">
          <div className="pretty-scrollbar max-h-72 overflow-auto p-1">
            <div className="flex flex-col gap-1">
              {options.map((opt) => (
                <label
                  key={opt}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-accent"
                >
                  <Checkbox checked={selected.has(opt)} onCheckedChange={() => toggle(opt)} />
                  <span className="text-sm">{opt}</span>
                </label>
              ))}
            </div>
          </div>
        </PopoverContent>
      </Popover>

      {!compact && !!value.length && (
        <div className="flex flex-wrap gap-1.5">
          {value.slice(0, 6).map((v) => (
            <Badge key={v} className="rounded-full">
              {v}
            </Badge>
          ))}
          {value.length > 6 && <Badge className="rounded-full">+{value.length - 6}</Badge>}
        </div>
      )}
    </div>
  )
}
