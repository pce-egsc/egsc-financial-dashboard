# Context7 docs cache — Recharts (PCE Financial Dashboard)

Library: `/recharts/recharts`

## Color individual bars with `<Cell>`

`Cell` can be used as a child of `<Bar>` to customize each bar (fill color, handlers) per datum:

```jsx
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell, ResponsiveContainer } from "recharts"

<ResponsiveContainer width="100%" height={400}>
  <BarChart data={data}>
    <CartesianGrid strokeDasharray="3 3" />
    <XAxis dataKey="name" />
    <YAxis />
    <Tooltip />
    <Bar dataKey="value">
      {data.map((entry, index) => (
        <Cell key={`cell-${index}`} fill={getColor(entry)} />
      ))}
    </Bar>
  </BarChart>
</ResponsiveContainer>
```

Source: https://context7.com/recharts/recharts/llms.txt

## Axis tick formatting with `tickFormatter`

Recharts axes can format tick labels via `tickFormatter`:

```jsx
<YAxis tickFormatter={value => `${(value / 1e24).toFixed(2)}`} />
```

Source: https://github.com/recharts/recharts/wiki/Axis-domains-and-ticks

## Legends with `ScatterChart`

Scatter charts can include a `<Legend />` alongside `<Tooltip />` to label multiple series (e.g., multiple `<Scatter>` groups).

Source: https://context7.com/recharts/recharts/llms.txt

## Force axis tick positions with `ticks` + `domain`

Use `ticks={[...]}` to explicitly set tick marks/labels, and `domain={[min, max]}` to control the scale bounds.

```jsx
<YAxis
  domain={[0, 5000]}
  ticks={[0, 1000, 2000, 3000, 4000, 5000]}
  tickFormatter={(value) => `$${value}`}
/>
```

Source: https://github.com/recharts/recharts/wiki/Axis-domains-and-ticks
