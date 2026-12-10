import { useEffect, useRef } from "react"
import { distanceMiles } from "../lib/geo"
import type {
  Coordinates,
  DistanceRadius,
  FilterKey,
  NearestStation,
  SortKey,
  Spot,
} from "../types/types"

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "all" },
  { key: "wifi", label: "wifi" },
  { key: "outlets", label: "outlets" },
  { key: "quiet", label: "quiet" },
]

const RADII: { key: DistanceRadius; label: string }[] = [
  { key: "any", label: "any" },
  { key: "1", label: "<1 mi" },
  { key: "3", label: "<3 mi" },
  { key: "5", label: "<5 mi" },
]

interface SidebarProps {
  spots: Spot[]
  search: string
  onSearch: (v: string) => void
  activeFilter: FilterKey
  onFilter: (k: FilterKey) => void
  radius: DistanceRadius
  onRadius: (r: DistanceRadius) => void
  sort: SortKey
  onSort: (s: SortKey) => void
  userLocation: Coordinates | null
  onLocate: () => void
  locating: boolean
  locationError: string | null
  nearestCtaBySpot: Record<number, NearestStation>
  activeId: number | null
  onSelect: (id: number) => void
  showTypes: boolean
  collapsed: boolean
  onToggleCollapse: () => void
}

export function Sidebar({
  spots,
  search,
  onSearch,
  activeFilter,
  onFilter,
  radius,
  onRadius,
  sort,
  onSort,
  userLocation,
  onLocate,
  locating,
  locationError,
  nearestCtaBySpot,
  activeId,
  onSelect,
  showTypes,
  collapsed,
  onToggleCollapse,
}: SidebarProps) {
  const activeRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    activeRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })
  }, [activeId])

  return (
    <aside className={`sidebar ${collapsed ? "sidebar--collapsed" : ""}`}>
      <button
        type="button"
        className="sidebar-toggle"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
      >
        <span>{collapsed ? "search & list" : "hide list"}</span>
        <span aria-hidden="true">{collapsed ? "▾" : "▴"}</span>
      </button>

      <div className="filters">
        <input
          id="spot-search"
          className="search-input"
          type="search"
          aria-label="Search study spots"
          placeholder="Search cafés, neighborhoods…"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          autoComplete="off"
          spellCheck={false}
        />

        <div className="filter-tabs" role="tablist" aria-label="Filter spots">
          {FILTERS.map((f) => (
            <button
              type="button"
              role="tab"
              aria-selected={activeFilter === f.key}
              key={f.key}
              className={`filter-tab ${activeFilter === f.key ? "filter-tab--active" : ""}`}
              onClick={() => onFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="meta-bar">
          <span className="result-count">
            {spots.length} {spots.length === 1 ? "spot" : "spots"}
          </span>

          <div className="meta-actions">
            <button
              type="button"
              className={`text-action ${userLocation ? "text-action--active" : ""}`}
              onClick={onLocate}
              disabled={locating}
            >
              {locating ? "locating…" : userLocation ? "near me ✓" : "near me"}
            </button>
            {userLocation && (
              <>
                <span className="meta-sep" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  className="text-action"
                  onClick={() => onSort(sort === "distance" ? "name" : "distance")}
                >
                  {sort === "distance" ? "nearest" : "a–z"}
                </button>
              </>
            )}
          </div>
        </div>

        {userLocation && (
          <div className="radius-row" role="group" aria-label="Distance radius">
            {RADII.map((r) => (
              <button
                type="button"
                key={r.key}
                className={`radius-tab ${radius === r.key ? "radius-tab--active" : ""}`}
                onClick={() => onRadius(r.key)}
              >
                {r.label}
              </button>
            ))}
          </div>
        )}

        {locationError && <div className="geo-error">{locationError}</div>}
      </div>

      <div className="spot-list">
        {spots.length === 0 && (
          <div className="empty-state">No spots match.</div>
        )}

        {spots.map((spot) => {
          const distance = userLocation
            ? distanceMiles(userLocation, spot)
            : null
          const typeKey = (spot.locationType ?? "CAFE").toLowerCase()
          const cta = nearestCtaBySpot[spot.id]
          const specs = [
            spot.hasWifi ? "wifi" : null,
            spot.hasOutlets ? "outlets" : null,
            spot.quietLevel != null ? `quiet ${spot.quietLevel}/5` : null,
          ].filter(Boolean)

          return (
            <button
              type="button"
              key={spot.id}
              ref={spot.id === activeId ? activeRef : null}
              className={`spot-item ${spot.id === activeId ? "spot-item--active" : ""}`}
              onClick={() => onSelect(spot.id)}
            >
              <div className="spot-item-top">
                <span className="spot-name-wrap">
                  {showTypes && (
                    <span
                      className={`type-dot type-dot--${typeKey}`}
                      aria-hidden="true"
                    />
                  )}
                  <span className="spot-name">{spot.name}</span>
                </span>
                {distance != null && (
                  <span className="spot-distance">
                    {distance.toFixed(1)} mi
                  </span>
                )}
              </div>

              <div className="spot-sub">
                <span>{spot.neighborhood ?? "Chicago"}</span>
                {cta && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      {cta.station.name} ({cta.distanceMiles.toFixed(1)} mi)
                    </span>
                  </>
                )}
              </div>

              {(specs.length > 0 || spot.tags.length > 0) && (
                <div className="spot-meta-line">
                  {specs.length > 0 && <span>{specs.join(" · ")}</span>}
                  {spot.tags.length > 0 && (
                    <span className="spot-tags-inline">
                      {spot.tags.slice(0, 3).map((t) => `#${t}`).join(" ")}
                    </span>
                  )}
                </div>
              )}
            </button>
          )
        })}
      </div>
    </aside>
  )
}
