export type LocationType = 'CAFE' | 'LIBRARY' | 'SPACE'
export type SeatingLevel = 'LOW' | 'MEDIUM' | 'HIGH'

export interface Place {
  slug: string
  name: string
  description?: string
  address?: string
  neighborhood?: string
  latitude: number
  longitude: number
  locationType: LocationType
  seatingLevel?: SeatingLevel
  quietLevel?: 1 | 2 | 3 | 4 | 5
  hasWifi?: boolean
  hasOutlets?: boolean
  tags: string[]
  website?: string
  gMapLink?: string
  beans?: string
}

export type SortMode = 'name' | 'distance' | 'quiet'
