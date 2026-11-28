import { useEffect, useRef } from "react"
import maplibregl from "maplibre-gl"
import "maplibre-gl/dist/maplibre-gl.css"
import type {
  Coordinates,
  CtaStation,
  MapBounds,
  MapViewState,
  Spot,
} from "../types/types"
import { ctaLineColor } from "../lib/cta"
import {
  applyMapTheme,
  createColorResolver,
  loadMapStyle,
} from "../lib/map-style"

const CHICAGO_BOUNDS: [[number, number], [number, number]] = [
  [-87.94, 41.644],
  [-87.524, 42.023],
]

interface MapViewProps {
  spots: Spot[]
  activeId: number | null
  onSelect: (id: number) => void
  onMapClick: () => void
  userLocation: Coordinates | null
  initialView: MapViewState
  onBoundsChange: (bounds: MapBounds) => void
  onViewChange: (view: MapViewState) => void
  ctaVisible: boolean
  ctaLinesGeoJson: any | null
  ctaStations: CtaStation[]
}

function spotsToGeoJson(spots: Spot[]) {
  return {
    type: "FeatureCollection" as const,
    features: spots.map((s) => ({
      type: "Feature" as const,
      id: s.id,
      properties: {
        id: s.id,
        name: s.name,
        neighborhood: s.neighborhood ?? "",
        locationType: s.locationType ?? "CAFE",
        quiet: s.quietLevel != null && s.quietLevel >= 4 ? 1 : 0,
      },
      geometry: {
        type: "Point" as const,
        coordinates: [s.longitude, s.latitude],
      },
    })),
  }
}

function stationsToGeoJson(stations: CtaStation[]) {
  return {
    type: "FeatureCollection" as const,
    features: stations.map((s) => ({
      type: "Feature" as const,
      properties: {
        name: s.name,
        lines: s.lines.join(" · "),
        color: ctaLineColor(s.lines[0] ?? ""),
      },
      geometry: {
        type: "Point" as const,
        coordinates: [s.longitude, s.latitude],
      },
    })),
  }
}

function colorizeCtaLines(geojson: any | null) {
  if (!geojson?.features) return { type: "FeatureCollection", features: [] }
  return {
    ...geojson,
    features: geojson.features.map((f: any) => {
      const p = f.properties ?? {}
      const raw = p.lines ?? p.LINES ?? p.legend ?? p.LEGEND ?? ""
      return {
        ...f,
        properties: {
          ...p,
          _color: ctaLineColor(raw),
          _name: String(
            p.lines ?? p.LINES ?? p.description ?? p.DESCRIPTION ?? "CTA L",
          ),
        },
      }
    }),
  }
}

function applyOverlayColors(
  map: maplibregl.Map,
  resolve: (v: string) => string,
) {
  const bg = resolve("var(--background)")
  const cafe = resolve("var(--pin-cafe)")
  const library = resolve("var(--pin-library)")
  const space = resolve("var(--pin-space)")
  const accent = resolve("var(--accent)")

  const pinExpr: any = [
    "match",
    ["get", "locationType"],
    "LIBRARY",
    library,
    "SPACE",
    space,
    cafe,
  ]

  if (map.getLayer("spots-dots")) {
    map.setPaintProperty("spots-dots", "circle-color", pinExpr)
    map.setPaintProperty("spots-dots", "circle-stroke-color", bg)
  }
  if (map.getLayer("spots-active-halo")) {
    map.setPaintProperty("spots-active-halo", "circle-color", accent)
  }
  if (map.getLayer("spots-active-dot")) {
    map.setPaintProperty("spots-active-dot", "circle-color", pinExpr)
    map.setPaintProperty("spots-active-dot", "circle-stroke-color", bg)
  }
  if (map.getLayer("cta-stations")) {
    map.setPaintProperty("cta-stations", "circle-color", bg)
  }
  if (map.getLayer("user-location")) {
    map.setPaintProperty("user-location", "circle-color", accent)
    map.setPaintProperty("user-location", "circle-stroke-color", bg)
  }
}

export function MapView({
  spots,
  activeId,
  onSelect,
  onMapClick,
  userLocation,
  initialView,
  onBoundsChange,
  onViewChange,
  ctaVisible,
  ctaLinesGeoJson,
  ctaStations,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const readyRef = useRef(false)
  const resolverRef = useRef<ReturnType<typeof createColorResolver> | null>(
    null,
  )

  const spotsRef = useRef(spots)
  spotsRef.current = spots
  const activeIdRef = useRef(activeId)
  activeIdRef.current = activeId
  const ctaVisibleRef = useRef(ctaVisible)
  ctaVisibleRef.current = ctaVisible
  const ctaLinesRef = useRef(ctaLinesGeoJson)
  ctaLinesRef.current = ctaLinesGeoJson
  const ctaStationsRef = useRef(ctaStations)
  ctaStationsRef.current = ctaStations
  const userLocRef = useRef(userLocation)
  userLocRef.current = userLocation

  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect
  const onMapClickRef = useRef(onMapClick)
  onMapClickRef.current = onMapClick
  const onBoundsRef = useRef(onBoundsChange)
  onBoundsRef.current = onBoundsChange
  const onViewRef = useRef(onViewChange)
  onViewRef.current = onViewChange

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let disposed = false
    const resolver = createColorResolver()
    resolverRef.current = resolver
    const hoverPopup = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 12,
      className: "study-popup",
    })

    const publishView = (map: maplibregl.Map) => {
      const b = map.getBounds()
      const c = map.getCenter()
      onBoundsRef.current({
        south: b.getSouth(),
        west: b.getWest(),
        north: b.getNorth(),
        east: b.getEast(),
      })
      onViewRef.current({
        latitude: c.lat,
        longitude: c.lng,
        zoom: map.getZoom(),
      })
    }

    const syncTheme = () => {
      const map = mapRef.current
      if (!map || !readyRef.current) return
      applyMapTheme(map, resolver.resolve)
      applyOverlayColors(map, resolver.resolve)
    }

    const mo = new MutationObserver(syncTheme)
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    })
    const mq = matchMedia("(prefers-color-scheme: dark)")
    mq.addEventListener("change", syncTheme)

    loadMapStyle()
      .then((style) => {
        if (disposed) return

        const map = new maplibregl.Map({
          container,
          style,
          center: [initialView.longitude, initialView.latitude],
          zoom: initialView.zoom,
          minZoom: 10,
          maxZoom: 18,
          maxBounds: CHICAGO_BOUNDS,
          attributionControl: false,
        })

        map.addControl(
          new maplibregl.NavigationControl({ showCompass: false }),
          "bottom-right",
        )
        map.addControl(
          new maplibregl.AttributionControl({ compact: true }),
          "bottom-right",
        )

        mapRef.current = map

        map.on("load", () => {
          if (disposed) return
          readyRef.current = true
          applyMapTheme(map, resolver.resolve)

          const vis = ctaVisibleRef.current ? "visible" : "none"

          map.addSource("cta-lines", {
            type: "geojson",
            data: colorizeCtaLines(ctaLinesRef.current) as any,
          })
          map.addLayer({
            id: "cta-lines",
            type: "line",
            source: "cta-lines",
            layout: {
              visibility: vis,
              "line-cap": "round",
              "line-join": "round",
            },
            paint: {
              "line-color": ["get", "_color"],
              "line-width": [
                "interpolate",
                ["linear"],
                ["zoom"],
                10,
                1.8,
                15,
                3.2,
              ],
              "line-opacity": 0.62,
            },
          })

          map.addSource("cta-stations", {
            type: "geojson",
            data: stationsToGeoJson(ctaStationsRef.current) as any,
          })
          map.addLayer({
            id: "cta-stations",
            type: "circle",
            source: "cta-stations",
            layout: { visibility: vis },
            paint: {
              "circle-radius": [
                "interpolate",
                ["linear"],
                ["zoom"],
                10,
                2.5,
                15,
                4.5,
              ],
              "circle-color": resolver.resolve("var(--background)"),
              "circle-stroke-color": ["get", "color"],
              "circle-stroke-width": 1.6,
            },
          })

          map.addSource("spots", {
            type: "geojson",
            data: spotsToGeoJson(spotsRef.current) as any,
          })

          map.addLayer({
            id: "spots-dots",
            type: "circle",
            source: "spots",
            paint: {
              "circle-radius": [
                "case",
                ["==", ["get", "quiet"], 1],
                6.5,
                5.5,
              ],
              "circle-opacity": 0.9,
              "circle-stroke-width": 1.8,
            },
          })

          map.addLayer({
            id: "spots-active-halo",
            type: "circle",
            source: "spots",
            filter: ["==", ["get", "id"], activeIdRef.current ?? -1],
            paint: {
              "circle-radius": 15,
              "circle-opacity": 0.22,
            },
          })

          map.addLayer({
            id: "spots-active-dot",
            type: "circle",
            source: "spots",
            filter: ["==", ["get", "id"], activeIdRef.current ?? -1],
            paint: {
              "circle-radius": 8.5,
              "circle-stroke-width": 2.4,
            },
          })

          map.addSource("user-location", {
            type: "geojson",
            data: {
              type: "FeatureCollection",
              features: userLocRef.current
                ? [
                    {
                      type: "Feature",
                      properties: {},
                      geometry: {
                        type: "Point",
                        coordinates: [
                          userLocRef.current.longitude,
                          userLocRef.current.latitude,
                        ],
                      },
                    },
                  ]
                : [],
            },
          })

          map.addLayer({
            id: "user-location",
            type: "circle",
            source: "user-location",
            paint: {
              "circle-radius": 7,
              "circle-stroke-width": 2.5,
            },
          })

          applyOverlayColors(map, resolver.resolve)
          publishView(map)

          const setPointer = () => {
            map.getCanvas().style.cursor = "pointer"
          }
          const clearPointer = () => {
            map.getCanvas().style.cursor = ""
            hoverPopup.remove()
          }

          map.on("mouseenter", "spots-dots", (e) => {
            setPointer()
            const f = e.features?.[0]
            if (!f || f.geometry.type !== "Point") return
            const coords = f.geometry.coordinates as [number, number]
            const { name, neighborhood } = f.properties as {
              name: string
              neighborhood: string
            }
            const wrap = document.createElement("div")
            const title = document.createElement("strong")
            title.textContent = name
            wrap.append(title)
            if (neighborhood) {
              const sub = document.createElement("span")
              sub.textContent = neighborhood
              wrap.append(sub)
            }
            hoverPopup.setLngLat(coords).setDOMContent(wrap).addTo(map)
          })
          map.on("mouseleave", "spots-dots", clearPointer)

          map.on("mouseenter", "cta-stations", (e) => {
            setPointer()
            const f = e.features?.[0]
            if (!f || f.geometry.type !== "Point") return
            const coords = f.geometry.coordinates as [number, number]
            const { name, lines } = f.properties as {
              name: string
              lines: string
            }
            const wrap = document.createElement("div")
            const title = document.createElement("strong")
            title.textContent = name
            wrap.append(title)
            if (lines) {
              const sub = document.createElement("span")
              sub.textContent = `CTA · ${lines}`
              wrap.append(sub)
            }
            hoverPopup.setLngLat(coords).setDOMContent(wrap).addTo(map)
          })
          map.on("mouseleave", "cta-stations", clearPointer)

          map.on("click", "spots-dots", (e) => {
            const id = Number(e.features?.[0]?.properties?.id)
            if (Number.isFinite(id)) onSelectRef.current(id)
          })

          map.on("click", (e) => {
            const hit = map.queryRenderedFeatures(e.point, {
              layers: ["spots-dots"],
            })
            if (!hit.length) onMapClickRef.current()
          })

          map.on("moveend", () => publishView(map))
          map.on("zoomend", () => publishView(map))
        })
      })
      .catch((err) => {
        console.error("Map initialization failed:", err)
      })

    return () => {
      disposed = true
      readyRef.current = false
      mo.disconnect()
      mq.removeEventListener("change", syncTheme)
      hoverPopup.remove()
      mapRef.current?.remove()
      mapRef.current = null
      resolver.dispose()
      resolverRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const src = map.getSource("spots") as maplibregl.GeoJSONSource | undefined
    src?.setData(spotsToGeoJson(spots) as any)
  }, [spots])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const filter: any = ["==", ["get", "id"], activeId ?? -1]
    if (map.getLayer("spots-active-halo"))
      map.setFilter("spots-active-halo", filter)
    if (map.getLayer("spots-active-dot"))
      map.setFilter("spots-active-dot", filter)

    if (activeId != null) {
      const spot = spots.find((s) => s.id === activeId)
      if (spot) {
        map.easeTo({
          center: [spot.longitude, spot.latitude],
          zoom: Math.max(map.getZoom(), 13.5),
          duration: 420,
        })
      }
    }
  }, [activeId, spots])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const vis = ctaVisible ? "visible" : "none"
    if (map.getLayer("cta-lines"))
      map.setLayoutProperty("cta-lines", "visibility", vis)
    if (map.getLayer("cta-stations"))
      map.setLayoutProperty("cta-stations", "visibility", vis)
  }, [ctaVisible])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const src = map.getSource("cta-lines") as
      | maplibregl.GeoJSONSource
      | undefined
    src?.setData(colorizeCtaLines(ctaLinesGeoJson) as any)
  }, [ctaLinesGeoJson])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const src = map.getSource("cta-stations") as
      | maplibregl.GeoJSONSource
      | undefined
    src?.setData(stationsToGeoJson(ctaStations) as any)
  }, [ctaStations])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const src = map.getSource("user-location") as
      | maplibregl.GeoJSONSource
      | undefined
    src?.setData({
      type: "FeatureCollection",
      features: userLocation
        ? [
            {
              type: "Feature",
              properties: {},
              geometry: {
                type: "Point",
                coordinates: [userLocation.longitude, userLocation.latitude],
              },
            },
          ]
        : [],
    })
    if (userLocation) {
      map.flyTo({
        center: [userLocation.longitude, userLocation.latitude],
        zoom: Math.max(map.getZoom(), 13),
        duration: 550,
      })
    }
  }, [userLocation])

  return <div ref={containerRef} className="map" />
}
