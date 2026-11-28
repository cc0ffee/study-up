import { distanceMiles } from "./geo"
import type { Coordinates, CtaStation, NearestStation } from "../types/types"

export const CTA_STATIONS_URL =
  "https://data.cityofchicago.org/api/v3/views/3tzw-cg4m/query.geojson?accessType=DOWNLOAD"

export const CTA_LINES_URL =
  "https://data.cityofchicago.org/api/v3/views/xbyr-jnvx/query.geojson?accessType=DOWNLOAD"

export const CTA_LINE_COLORS: Record<string, string> = {
  Red: "#c60c30",
  Blue: "#00a1de",
  Brown: "#62361b",
  Green: "#009b3a",
  Orange: "#f9461c",
  Pink: "#e27ea6",
  Purple: "#522398",
  Yellow: "#d4b800",
}

const KNOWN_LINES = Object.keys(CTA_LINE_COLORS)

function normalizeLines(raw: unknown): string[] {
  if (typeof raw !== "string") return []
  const cleaned = raw.replace(/\bLine\b/gi, "").replace(/[\/|]/g, ",").trim()
  const found = KNOWN_LINES.filter((line) =>
    cleaned.toLowerCase().includes(line.toLowerCase()),
  )
  if (found.length) return found
  return cleaned
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
}

export async function fetchCtaStations(): Promise<CtaStation[]> {
  const response = await fetch(CTA_STATIONS_URL)
  if (!response.ok)
    throw new Error(`CTA stations request failed: ${response.status}`)

  const geojson = await response.json()

  return (geojson.features ?? []).flatMap((feature: any) => {
    const coords = feature?.geometry?.coordinates
    if (!Array.isArray(coords) || coords.length < 2) return []

    const props = feature.properties ?? {}
    const longitude = Number(coords[0])
    const latitude = Number(coords[1])
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return []

    return [
      {
        id: String(
          props.station_id ??
            props.STATION_ID ??
            props.longname ??
            `${latitude},${longitude}`,
        ),
        name: String(props.longname ?? props.LONGNAME ?? "CTA station"),
        lines: normalizeLines(props.lines ?? props.LINES),
        latitude,
        longitude,
        ada: Boolean(props.ada ?? props.ADA),
      },
    ]
  })
}

export function nearestStation(
  point: Coordinates,
  stations: CtaStation[],
): NearestStation | null {
  let nearest: NearestStation | null = null
  for (const station of stations) {
    const distance = distanceMiles(point, station)
    if (!nearest || distance < nearest.distanceMiles) {
      nearest = { station, distanceMiles: distance }
    }
  }
  return nearest
}

export function ctaLineColor(raw: unknown): string {
  if (typeof raw !== "string") return "#a8461f"
  const lower = raw.toLowerCase()
  for (const [name, color] of Object.entries(CTA_LINE_COLORS)) {
    if (lower.includes(name.toLowerCase())) return color
  }
  return "#a8461f"
}
