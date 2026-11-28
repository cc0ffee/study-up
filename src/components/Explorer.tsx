import { useCallback, useEffect, useMemo, useState } from "react"
import { Header } from "./Header"
import { Sidebar } from "./Sidebar"
import { MapView } from "./MapView"
import { DetailPanel } from "./DetailPanel"
import { useSpots } from "../hooks/useSpots"
import { fetchCtaStations, CTA_LINES_URL, nearestStation } from "../lib/cta"
import type {
  Coordinates,
  CtaStation,
  MapBounds,
  MapViewState,
  NearestStation,
  Spot,
} from "../types/types"

const DEFAULT_VIEW: MapViewState = {
  latitude: 41.8818,
  longitude: -87.6298,
  zoom: 13,
}

function parseParamNumber(params: URLSearchParams, key: string): number | null {
  const raw = params.get(key)
  if (raw === null || raw.trim() === "") return null
  const num = Number(raw)
  return Number.isFinite(num) ? num : null
}

function initialMapView(): MapViewState {
  if (typeof window === "undefined") return DEFAULT_VIEW
  const params = new URLSearchParams(window.location.search)
  const latitude = parseParamNumber(params, "lat")
  const longitude = parseParamNumber(params, "lng")
  const zoom = parseParamNumber(params, "z")
  const validCoords =
    latitude !== null &&
    longitude !== null &&
    latitude >= 41.644 &&
    latitude <= 42.023 &&
    longitude >= -87.94 &&
    longitude <= -87.524
  return {
    latitude: validCoords ? latitude : DEFAULT_VIEW.latitude,
    longitude: validCoords ? longitude : DEFAULT_VIEW.longitude,
    zoom:
      zoom !== null && zoom >= 10 && zoom <= 18 ? zoom : DEFAULT_VIEW.zoom,
  }
}

function initialAreaSearch() {
  if (typeof window === "undefined") return false
  return new URLSearchParams(window.location.search).get("area") === "1"
}

export default function Explorer({ places }: { places: Spot[] }) {
  const [collapsed, setCollapsed] = useState(false)
  const [userLocation, setUserLocation] = useState<Coordinates | null>(null)
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState<string | null>(null)
  const [mapBounds, setMapBounds] = useState<MapBounds | null>(null)
  const [searchMapArea, setSearchMapArea] = useState(initialAreaSearch)
  const [mapView, setMapView] = useState<MapViewState>(initialMapView)
  const [ctaStations, setCtaStations] = useState<CtaStation[]>([])
  const [ctaLinesGeoJson, setCtaLinesGeoJson] = useState<any | null>(null)
  const [ctaLoading, setCtaLoading] = useState(true)
  const [ctaVisible, setCtaVisible] = useState(false)

  const {
    filtered,
    search,
    setSearch,
    activeFilter,
    setActiveFilter,
    radius,
    setRadius,
    sort,
    setSort,
    activeId,
    setActiveId,
    activeSpot,
  } = useSpots(places, userLocation, mapBounds, searchMapArea)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      fetchCtaStations(),
      fetch(CTA_LINES_URL).then((res) => {
        if (!res.ok) throw new Error(`CTA lines failed: ${res.status}`)
        return res.json()
      }),
    ])
      .then(([stations, lines]) => {
        if (cancelled) return
        setCtaStations(stations)
        setCtaLinesGeoJson(lines)
      })
      .catch((err) => console.error("Could not load CTA data:", err))
      .finally(() => {
        if (!cancelled) setCtaLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const nearestCtaBySpot = useMemo(() => {
    if (!ctaStations.length) return {}
    return Object.fromEntries(
      places.flatMap((spot) => {
        const nearest = nearestStation(spot, ctaStations)
        return nearest ? [[spot.id, nearest]] : []
      }),
    ) as Record<number, NearestStation>
  }, [places, ctaStations])

  const presentTypes = useMemo(() => {
    const set = new Set(places.map((p) => p.locationType ?? "CAFE"))
    return (["CAFE", "LIBRARY", "SPACE"] as const).filter((t) => set.has(t))
  }, [places])

  const activeNearestCta = activeSpot
    ? (nearestCtaBySpot[activeSpot.id] ?? null)
    : null

  const handleSelect = useCallback((id: number) => setActiveId(id), [])
  const handleClose = useCallback(() => setActiveId(null), [])
  const toggleSidebar = useCallback(() => setCollapsed((c) => !c), [])

  const handleRandom = useCallback(() => {
    if (!filtered.length) return
    const pick = filtered[Math.floor(Math.random() * filtered.length)]
    setActiveId(pick.id)
  }, [filtered])

  const handleLocate = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported.")
      return
    }
    setLocating(true)
    setLocationError(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        })
        setSort("distance")
        setLocating(false)
      },
      () => {
        setLocationError("Could not get your location.")
        setLocating(false)
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    )
  }, [setSort])

  useEffect(() => {
    const params = new URLSearchParams()
    if (search) params.set("q", search)
    if (activeFilter !== "all") params.set("filter", activeFilter)
    if (radius !== "any") params.set("radius", radius)
    if (sort !== "name") params.set("sort", sort)
    if (searchMapArea) params.set("area", "1")
    const isDefaultView =
      Math.abs(mapView.latitude - DEFAULT_VIEW.latitude) < 1e-4 &&
      Math.abs(mapView.longitude - DEFAULT_VIEW.longitude) < 1e-4 &&
      Math.abs(mapView.zoom - DEFAULT_VIEW.zoom) < 0.05
    if (!isDefaultView) {
      params.set("lat", mapView.latitude.toFixed(5))
      params.set("lng", mapView.longitude.toFixed(5))
      params.set("z", mapView.zoom.toFixed(2))
    }
    const qs = params.toString()
    window.history.replaceState(
      null,
      "",
      qs ? `${window.location.pathname}?${qs}` : window.location.pathname,
    )
  }, [search, activeFilter, radius, sort, searchMapArea, mapView])

  return (
    <div className="app">
      <Header onRandom={handleRandom} disabled={filtered.length === 0} />

      <div className="app-body">
        <Sidebar
          spots={filtered}
          search={search}
          onSearch={setSearch}
          activeFilter={activeFilter}
          onFilter={setActiveFilter}
          radius={radius}
          onRadius={setRadius}
          sort={sort}
          onSort={setSort}
          userLocation={userLocation}
          onLocate={handleLocate}
          locating={locating}
          locationError={locationError}
          nearestCtaBySpot={nearestCtaBySpot}
          activeId={activeId}
          onSelect={handleSelect}
          collapsed={collapsed}
          onToggleCollapse={toggleSidebar}
        />

        <div className="map-wrapper">
          <MapView
            spots={filtered}
            activeId={activeId}
            onSelect={handleSelect}
            onMapClick={handleClose}
            userLocation={userLocation}
            initialView={mapView}
            onBoundsChange={setMapBounds}
            onViewChange={setMapView}
            ctaVisible={ctaVisible}
            ctaLinesGeoJson={ctaLinesGeoJson}
            ctaStations={ctaStations}
          />

          <div className="map-top-controls">
            <button
              type="button"
              className={`map-pill ${ctaVisible ? "map-pill--active" : ""}`}
              onClick={() => setCtaVisible((v) => !v)}
              disabled={ctaLoading || !ctaLinesGeoJson}
              title="Toggle Chicago L rail lines and stations"
            >
              {ctaLoading ? "CTA loading" : ctaVisible ? "CTA on" : "CTA L"}
            </button>

            <button
              type="button"
              className={`map-pill ${searchMapArea ? "map-pill--active" : ""}`}
              onClick={() => setSearchMapArea((v) => !v)}
            >
              {searchMapArea ? "Map area on" : "Map area"}
            </button>
          </div>

          <div className="map-footer-pills">
            <div className="map-badge">
              {filtered.length} {filtered.length === 1 ? "spot" : "spots"}
            </div>
            {presentTypes.length > 1 && (
              <div className="map-legend">
                {presentTypes.map((type) => (
                  <span key={type} className="legend-item">
                    <span
                      className={`type-dot type-dot--${type.toLowerCase()}`}
                      aria-hidden="true"
                    />
                    {type.toLowerCase()}
                  </span>
                ))}
              </div>
            )}
          </div>

          <DetailPanel
            spot={activeSpot}
            nearestCta={activeNearestCta}
            ctaLoading={ctaLoading}
            onClose={handleClose}
          />
        </div>
      </div>
    </div>
  )
}
