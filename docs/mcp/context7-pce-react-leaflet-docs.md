# Context7 docs cache — React-Leaflet (PCE Financial Dashboard)

Library: `/websites/react-leaflet_js`

## Tooltips nested inside shapes (e.g., CircleMarker)

React-Leaflet tooltips can be nested inside shapes/markers:

```jsx
import { MapContainer, TileLayer, CircleMarker, Tooltip } from "react-leaflet"

<MapContainer center={center} zoom={13} style={{ height: "400px" }}>
  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
  <CircleMarker center={[51.51, -0.12]} radius={20}>
    <Tooltip>Tooltip for CircleMarker</Tooltip>
  </CircleMarker>
</MapContainer>
```

Source: https://react-leaflet.js.org/docs/v4/example-tooltips

## Map container needs a height

The map container must have a defined height to render correctly (example uses `style={{ height: '400px' }}`).

Source: https://react-leaflet.js.org/docs/start-setup

