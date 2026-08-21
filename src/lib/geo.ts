export interface Coordinates {
  latitude: number
  longitude: number
}

const EARTH_RADIUS_MILES = 3958.7613

const toRadians = (value: number) => value * Math.PI / 180

export function distanceMiles(a: Coordinates, b: Coordinates): number {
  const lat1 = toRadians(a.latitude)
  const lat2 = toRadians(b.latitude)
  const dLat = lat2 - lat1
  const dLon = toRadians(b.longitude - a.longitude)

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2

  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.sqrt(h))
}

export function googleMapsUrl(latitude: number, longitude: number) {
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
}
