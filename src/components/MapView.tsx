import { useEffect, useRef } from 'react'
import { MapContainer, TileLayer, CircleMarker, Tooltip, GeoJSON, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type {
  Spot,
  Coordinates,
  MapBounds,
  MapViewState,
  CtaStation,
} from '../types/types'
import { ctaLineColor } from '../lib/cta'

const CHICAGO_BOUNDS = L.latLngBounds(
  L.latLng(41.644, -87.940),
  L.latLng(42.023, -87.524)
)
const CHICAGO_CENTER: [number, number] = [41.820, -87.640]

function makeIcon(selected: boolean) {
  const size = selected ? 18 : 14
  const bg = selected ? 'rgba(212,137,58,0.9)' : 'rgba(212,137,58,0.35)'
  const border = selected ? '#d4893a' : '#9a612a'
  const shadow = selected
    ? '0 0 12px rgba(212,137,58,0.65), 0 0 4px rgba(212,137,58,0.9)'
    : '0 0 5px rgba(212,137,58,0.25)'

  return L.divIcon({
    className: '',
    html: `<div style="
      width:${size}px;height:${size}px;
      border-radius:50%;
      background:${bg};
      border:2px solid ${border};
      box-shadow:${shadow};
    "></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2 - 4],
  })
}

interface MarkersLayerProps {
  spots: Spot[]
  activeId: number | null
  onSelect: (id: number) => void
}

function MarkersLayer({ spots, activeId, onSelect }: MarkersLayerProps) {
  const map = useMap()
  const markersRef = useRef<Record<number, L.Marker>>({})

  useEffect(() => {
    const existing = markersRef.current
    const visibleIds = new Set(spots.map(spot => spot.id))

    Object.entries(existing).forEach(([key, marker]) => {
      const id = Number(key)
      if (!visibleIds.has(id)) {
        marker.remove()
        delete existing[id]
      }
    })

    spots.forEach(spot => {
      let marker = existing[spot.id]

      if (!marker) {
        marker = L.marker([spot.latitude, spot.longitude], {
          icon: makeIcon(spot.id === activeId),
        }).addTo(map)

        marker.bindPopup(`<b>${spot.name}</b><p>${spot.neighborhood ?? ''}</p>`)
        marker.on('click', () => onSelect(spot.id))
        existing[spot.id] = marker
      } else {
        marker.setLatLng([spot.latitude, spot.longitude])
        marker.setIcon(makeIcon(spot.id === activeId))
      }
    })

    markersRef.current = existing

    return () => {
      Object.values(markersRef.current).forEach(marker => marker.remove())
      markersRef.current = {}
    }
  }, [spots, map, onSelect])

  useEffect(() => {
    Object.entries(markersRef.current).forEach(([key, marker]) => {
      marker.setIcon(makeIcon(Number(key) === activeId))
    })

    if (activeId != null && markersRef.current[activeId]) {
      map.panTo(markersRef.current[activeId].getLatLng(), {
        animate: true,
        duration: 0.4,
      })
    }
  }, [activeId, map])

  return null
}

function MapObserver({
  onBoundsChange,
  onViewChange,
}: {
  onBoundsChange: (bounds: MapBounds) => void
  onViewChange: (view: MapViewState) => void
  ctaVisible: boolean
  ctaLinesGeoJson: any | null
  ctaStations: CtaStation[]
}) {
  const publish = (map: L.Map) => {
    const bounds = map.getBounds()
    const center = map.getCenter()

    onBoundsChange({
      south: bounds.getSouth(),
      west: bounds.getWest(),
      north: bounds.getNorth(),
      east: bounds.getEast(),
    })

    onViewChange({
      latitude: center.lat,
      longitude: center.lng,
      zoom: map.getZoom(),
    })
  }

  const map = useMapEvents({
    moveend: () => publish(map),
    zoomend: () => publish(map),
  })

  useEffect(() => {
    publish(map)
  }, [])

  return null
}

function LocateController({ userLocation }: { userLocation: Coordinates | null }) {
  const map = useMap()

  useEffect(() => {
    if (userLocation) {
      map.flyTo([userLocation.latitude, userLocation.longitude], Math.max(map.getZoom(), 13), {
        animate: true,
        duration: 0.55,
      })
    }
  }, [userLocation, map])

  return null
}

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
  return (
    <MapContainer
      center={[initialView.latitude, initialView.longitude]}
      zoom={initialView.zoom}
      minZoom={10}
      maxZoom={18}
      maxBounds={CHICAGO_BOUNDS}
      maxBoundsViscosity={0.9}
      className="map"
      zoomControl
    >
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        subdomains="abcd"
        maxZoom={20}
      />

      <MapObserver onBoundsChange={onBoundsChange} onViewChange={onViewChange} ctaVisible={false} ctaLinesGeoJson={undefined} ctaStations={[]} />
      <LocateController userLocation={userLocation} />


      {ctaVisible && ctaLinesGeoJson && (
        <GeoJSON
          key="cta-lines"
          data={ctaLinesGeoJson}
          style={(feature: any) => {
            const props = feature?.properties ?? {}
            const line = props.lines ?? props.LINES ?? props.legend ?? props.LEGEND
            return {
              color: ctaLineColor(line),
              weight: 2,
              opacity: 0.58,
              lineCap: 'round',
              lineJoin: 'round',
              dashArray: '2 5',
            }
          }}
          onEachFeature={(feature: any, layer) => {
            const props = feature?.properties ?? {}
            const name = props.lines ?? props.LINES ?? props.description ?? props.DESCRIPTION
            if (name) layer.bindTooltip(String(name), { sticky: true })
          }}
        />
      )}

      {ctaVisible && ctaStations.map(station => (
        <CircleMarker
          key={`cta-${station.id}`}
          center={[station.latitude, station.longitude]}
          radius={2.6}
          pathOptions={{
            color: '#9a612a',
            fillColor: '#131110',
            fillOpacity: 1,
            weight: 1,
          }}
        >
          <Tooltip direction="top">
            <strong>{station.name}</strong>
            {station.lines.length > 0 && ` · ${station.lines.join(', ')}`}
          </Tooltip>
        </CircleMarker>
      ))}

      <MarkersLayer spots={spots} activeId={activeId} onSelect={onSelect} />

      {userLocation && (
        <CircleMarker
          center={[userLocation.latitude, userLocation.longitude]}
          radius={7}
          pathOptions={{ color: '#ede4d3', fillColor: '#d4893a', fillOpacity: 1, weight: 2 }}
        >
          <Tooltip direction="top">You are here</Tooltip>
        </CircleMarker>
      )}

      <MapClickHandler onClick={onMapClick} />
    </MapContainer>
  )
}

function MapClickHandler({ onClick }: { onClick: () => void }) {
  useMapEvents({ click: onClick })
  return null
}
