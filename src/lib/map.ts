// Link to OpenStreetMap centered on a place. Just a URL: no map library, no API key.
// Format: https://www.openstreetmap.org/?mlat=<lat>&mlon=<lon>#map=<zoom>/<lat>/<lon>
// - mlat/mlon put a marker on the place
// - #map=zoom/lat/lon centers the view (12 ~ a whole city)

export const OSM_URL = 'https://www.openstreetmap.org/'

// 5 decimals is about 1 meter: plenty for a map, and keeps the URL short.
const round = (n: number) => String(Number(n.toFixed(5)))

export function osmMapUrl(lat: number, lon: number, zoom = 12): string {
  const la = round(lat)
  const lo = round(lon)
  return `${OSM_URL}?mlat=${la}&mlon=${lo}#map=${zoom}/${la}/${lo}`
}
