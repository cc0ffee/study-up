import type {
  Map as MapLibreMap,
  StyleSpecification,
  SymbolLayerSpecification,
} from "maplibre-gl"

export const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/positron"

const LABEL_FONTS = [
  "IBM Plex Sans",
  "Noto Sans",
  "Helvetica Neue",
  "Arial",
  "Segoe UI",
]

type PaintOverrides = Partial<
  Record<
    | "background-color"
    | "fill-color"
    | "fill-outline-color"
    | "line-color"
    | "text-color"
    | "text-halo-color",
    string
  >
>

type TextField = NonNullable<SymbolLayerSpecification["layout"]>["text-field"]

const NAME_KEYS = ["name:en", "name:latin", "name"] as const

const singleLanguage = (tf: TextField): TextField => {
  if (!JSON.stringify(tf)?.includes("name:nonlatin")) return tf
  return ["coalesce", ...NAME_KEYS.map((k) => ["get", k])] as TextField
}

export async function loadMapStyle(): Promise<StyleSpecification> {
  const res = await fetch(MAP_STYLE_URL)
  if (!res.ok) throw new Error(`Unable to load map style (${res.status})`)

  const style = (await res.json()) as StyleSpecification
  delete style.glyphs
  delete style.sources.ne2_shaded
  style.transition = { duration: 0, delay: 0 }

  for (const layer of style.layers) {
    if (layer.type === "symbol" && "text-field" in (layer.layout ?? {})) {
      layer.layout ??= {}
      layer.layout["text-font"] = LABEL_FONTS
      layer.layout["text-field"] = singleLanguage(layer.layout["text-field"])
    }
  }

  return style
}

export function createColorResolver() {
  const probe = document.createElement("span")
  probe.hidden = true
  document.body.append(probe)

  const canvas = document.createElement("canvas")
  canvas.width = 1
  canvas.height = 1
  const ctx = canvas.getContext("2d", { willReadFrequently: true })

  const resolve = (value: string) => {
    probe.style.color = value
    const computed = getComputedStyle(probe).color
    if (!ctx) return computed
    ctx.clearRect(0, 0, 1, 1)
    ctx.fillStyle = computed
    ctx.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
    return `rgba(${r}, ${g}, ${b}, ${a / 255})`
  }

  return { resolve, dispose: () => probe.remove() }
}

export function applyMapTheme(
  map: MapLibreMap,
  resolve: (value: string) => string,
) {
  const order = map.getLayersOrder()
  if (!order.length) return

  const c = (token: string) => resolve(`var(${token})`)
  const pair = (light: string, dark: string) =>
    resolve(`light-dark(${light}, ${dark})`)

  const surface = {
    land: c("--sand-1"),
    park: pair("#f4f5f2", "#161916"),
    wood: pair("#eef1eb", "#191d18"),
    residential: c("--sand-2"),
    building: pair("#f2f2f4", "#18181b"),
    buildingEdge: pair("#e4e4e8", "#222226"),
    water: pair("#e6e9ee", "#1b1f26"),
    waterway: pair("#dce1e8", "#232933"),
  }

  const route = {
    casing: pair("#e0e0e5", "#1c1c20"),
    motorway: pair("#ffffff", "#34343c"),
    major: pair("#fbfbfc", "#2c2c33"),
    minor: pair("#ededf0", "#24242a"),
    subtle: pair("#f1f1f4", "#202025"),
    path: pair("#ececef", "#222227"),
    rail: pair("#d8d8df", "#2d2d35"),
  }

  const edge = pair("#d2d2da", "#35353e")
  const halo = surface.land

  const text = {
    strong: c("--sand-12"),
    mid: c("--sand-11"),
    soft: c("--sand-9"),
    water: pair("#6e7888", "#7d8899"),
    shield: pair("#3a3a42", "#c8c8d0"),
  }

  const label = (ink: string): PaintOverrides => ({
    "text-color": ink,
    "text-halo-color": halo,
  })

  const paints: Record<string, PaintOverrides> = {
    background: { "background-color": surface.land },
    park: { "fill-color": surface.park },
    landcover_wood: { "fill-color": surface.wood },
    landcover_ice_shelf: { "fill-color": surface.residential },
    landcover_glacier: { "fill-color": surface.residential },
    landuse_residential: { "fill-color": surface.residential },
    water: { "fill-color": surface.water },
    waterway: { "line-color": surface.waterway },
    building: {
      "fill-color": surface.building,
      "fill-outline-color": surface.buildingEdge,
    },
    "aeroway-area": { "fill-color": surface.residential },
    "aeroway-runway": { "line-color": route.motorway },
    "aeroway-runway-casing": { "line-color": route.casing },
    "aeroway-taxiway": { "line-color": route.minor },
    road_area_pier: { "fill-color": surface.land },
    road_pier: { "line-color": surface.land },
    tunnel_motorway_casing: { "line-color": route.casing },
    tunnel_motorway_inner: { "line-color": route.minor },
    highway_path: { "line-color": route.path },
    highway_minor: { "line-color": route.minor },
    highway_major_casing: { "line-color": route.casing },
    highway_major_inner: { "line-color": route.major },
    highway_major_subtle: { "line-color": route.subtle },
    highway_motorway_casing: { "line-color": route.casing },
    highway_motorway_inner: { "line-color": route.motorway },
    highway_motorway_subtle: { "line-color": route.subtle },
    highway_motorway_bridge_casing: { "line-color": route.casing },
    highway_motorway_bridge_inner: { "line-color": route.motorway },
    railway: { "line-color": route.rail },
    railway_dashline: { "line-color": surface.land },
    railway_service: { "line-color": route.rail },
    railway_service_dashline: { "line-color": surface.land },
    railway_transit: { "line-color": route.rail },
    railway_transit_dashline: { "line-color": surface.land },
    boundary_2: { "line-color": edge },
    boundary_3: { "line-color": edge },
    boundary_disputed: { "line-color": edge },
    waterway_line_label: label(text.water),
    water_name_point_label: {
      "text-color": text.water,
      "text-halo-color": surface.water,
    },
    water_name_line_label: {
      "text-color": text.water,
      "text-halo-color": surface.water,
    },
    "highway-name-path": label(text.soft),
    "highway-name-minor": label(text.soft),
    "highway-name-major": label(text.mid),
    "highway-shield-non-us": { "text-color": text.shield },
    "highway-shield-us-interstate": { "text-color": text.shield },
    road_shield_us: { "text-color": text.shield },
    airport: label(text.mid),
    label_other: label(text.mid),
    label_village: label(text.mid),
    label_town: label(text.mid),
    label_state: label(text.mid),
    label_city: label(text.strong),
    label_city_capital: label(text.strong),
    label_country_3: label(text.mid),
    label_country_2: label(text.strong),
    label_country_1: label(text.strong),
  }

  for (const id of order) {
    const overrides = paints[id]
    if (!overrides) continue
    for (const [prop, val] of Object.entries(overrides)) {
      if (val) map.setPaintProperty(id, prop, val)
    }
  }
}
