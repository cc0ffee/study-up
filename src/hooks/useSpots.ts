import { useMemo, useState } from 'react'
import { distanceMiles } from '../lib/geo'
import type {
  Spot,
  FilterKey,
  DistanceRadius,
  SortKey,
  Coordinates,
  MapBounds,
} from '../types/types'

function urlParam(name: string) {
  if (typeof window === 'undefined') return null
  return new URLSearchParams(window.location.search).get(name)
}

function initialFilter(): FilterKey {
  const value = urlParam('filter')
  return value === 'wifi' || value === 'outlets' || value === 'quiet' ? value : 'all'
}

function initialRadius(): DistanceRadius {
  const value = urlParam('radius')
  return value === '1' || value === '3' || value === '5' ? value : 'any'
}

function initialSort(): SortKey {
  return urlParam('sort') === 'distance' ? 'distance' : 'name'
}

export function useSpots(
  spots: Spot[],
  userLocation: Coordinates | null,
  mapBounds: MapBounds | null,
  searchMapArea: boolean,
) {
  const [search, setSearch] = useState(() => urlParam('q') ?? '')
  const [activeFilter, setActiveFilter] = useState<FilterKey>(initialFilter)
  const [radius, setRadius] = useState<DistanceRadius>(initialRadius)
  const [sort, setSort] = useState<SortKey>(initialSort)
  const [activeId, setActiveId] = useState<number | null>(null)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const radiusMiles = radius === 'any' ? null : Number(radius)

    const result = spots.filter(s => {
      const matchSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        (s.neighborhood ?? '').toLowerCase().includes(q) ||
        (s.description ?? '').toLowerCase().includes(q) ||
        s.tags.some(tag => tag.toLowerCase().includes(q))

      const matchFilter =
        activeFilter === 'all'     ? true :
        activeFilter === 'wifi'    ? s.hasWifi === true :
        activeFilter === 'outlets' ? s.hasOutlets === true :
        activeFilter === 'quiet'   ? (s.quietLevel != null && s.quietLevel >= 4) :
        true

      const matchRadius =
        radiusMiles == null || userLocation == null
          ? true
          : distanceMiles(userLocation, s) <= radiusMiles

      const matchMap =
        !searchMapArea || mapBounds == null
          ? true
          : (
              s.latitude >= mapBounds.south &&
              s.latitude <= mapBounds.north &&
              s.longitude >= mapBounds.west &&
              s.longitude <= mapBounds.east
            )

      return matchSearch && matchFilter && matchRadius && matchMap
    })

    return result.sort((a, b) => {
      if (sort === 'distance' && userLocation) {
        return distanceMiles(userLocation, a) - distanceMiles(userLocation, b)
      }
      return a.name.localeCompare(b.name)
    })
  }, [
    spots,
    search,
    activeFilter,
    radius,
    sort,
    userLocation,
    mapBounds,
    searchMapArea,
  ])

  const activeSpot = useMemo(
    () => spots.find(s => s.id === activeId) ?? null,
    [spots, activeId]
  )

  return {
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
  }
}
