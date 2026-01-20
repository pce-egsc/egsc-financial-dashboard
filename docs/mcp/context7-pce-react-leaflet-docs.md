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

## Geographic circles (meters) with `Circle`

Use `Circle` (not `CircleMarker`) when you want a radius measured in meters so the bubble represents geographic area on the ground (scales with zoom).

```jsx
import { MapContainer, TileLayer, Circle } from "react-leaflet"

<MapContainer center={center} zoom={13} style={{ height: "400px" }}>
  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
  <Circle
    center={center}
    radius={500} // meters
    pathOptions={{ color: "red", fillColor: "#f03", fillOpacity: 0.5 }}
  />
</MapContainer>
```

Source: https://react-leaflet.js.org/docs/example-other-layers

## Fit the map view to bounds (`useMap` + `fitBounds`, or `MapContainer bounds`)

You can set an initial view by passing `bounds` to `MapContainer`, and you can also imperatively update the view via `useMap()` and `map.fitBounds(bounds)`.

```jsx
import { MapContainer, TileLayer, useMap } from "react-leaflet"

function AutoFit({ bounds }) {
  const map = useMap()
  React.useEffect(() => {
    map.fitBounds(bounds)
  }, [map, bounds])
  return null
}

<MapContainer bounds={outerBounds}>
  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
  <AutoFit bounds={outerBounds} />
</MapContainer>
```

Source: https://react-leaflet.js.org/docs/example-view-bounds

## Move zoom controls (`zoomControl={false}` + `<ZoomControl position="..." />`)

Disable the default zoom control on `MapContainer` and add a `ZoomControl` at a custom position:

```jsx
import { MapContainer, TileLayer, ZoomControl } from "react-leaflet"

<MapContainer center={center} zoom={13} zoomControl={false}>
  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
  <ZoomControl position="topright" />
</MapContainer>
```

Source: https://context7.com/context7/react-leaflet_js/llms.txt
