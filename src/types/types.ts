export type LocationType = 'CAFE' | 'LIBRARY' | 'SPACE'
export type SeatingLevel = 'LOW' | 'MEDIUM' | 'HIGH'

export interface Spot {
  id: number
  name: string
  description?: string | null
  address: string
  gMapLink?: string | null
  neighborhood?: string | null
  latitude: number
  longitude: number
  locationType?: LocationType | null
  seatingLevel?: SeatingLevel | null
  quietLevel?: number | null
  hasWifi?: boolean | null
  hasOutlets?: boolean | null
  tags: string[]
}

export type FilterKey = 'all' | 'wifi' | 'outlets' | 'quiet'
export type DistanceRadius = 'any' | '1' | '3' | '5'
export type SortKey = 'name' | 'distance'

export interface Coordinates {
  latitude: number
  longitude: number
}

export interface MapBounds {
  south: number
  west: number
  north: number
  east: number
}

export interface MapViewState {
  latitude: number
  longitude: number
  zoom: number
}


export interface CtaStation {
  id: string
  name: string
  lines: string[]
  latitude: number
  longitude: number
  ada?: boolean
}

export interface NearestStation {
  station: CtaStation
  distanceMiles: number
}
