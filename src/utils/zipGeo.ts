export type ZipPoint = { zip: string; lat: number; lon: number }

export const SLC_ZIP_POINTS: ZipPoint[] = [
  { zip: "84102", lat: 40.771, lon: -111.862 },
  { zip: "84103", lat: 40.79, lon: -111.88 },
  { zip: "84105", lat: 40.736, lon: -111.86 },
  { zip: "84106", lat: 40.705, lon: -111.86 },
  { zip: "84108", lat: 40.764, lon: -111.827 },
  { zip: "84109", lat: 40.706, lon: -111.821 },
  { zip: "84111", lat: 40.754, lon: -111.887 },
  { zip: "84112", lat: 40.764, lon: -111.846 },
  { zip: "84113", lat: 40.766, lon: -111.85 },
  { zip: "84115", lat: 40.714, lon: -111.89 },
  { zip: "84117", lat: 40.657, lon: -111.835 },
  { zip: "84119", lat: 40.694, lon: -111.95 },
  { zip: "84123", lat: 40.66, lon: -111.92 },
  { zip: "84124", lat: 40.686, lon: -111.818 }
]

export function zipToLatLon(zip: string): { lat: number; lon: number } | null {
  const pt = SLC_ZIP_POINTS.find((p) => p.zip === zip)
  return pt ? { lat: pt.lat, lon: pt.lon } : null
}

