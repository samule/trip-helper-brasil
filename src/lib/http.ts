export type FetchFn = typeof fetch

export class ApiError extends Error {}

/** GET a URL and parse JSON. Throws ApiError with a readable message on any failure. */
export async function getJson(url: string, fetchFn: FetchFn = fetch): Promise<unknown> {
  let res: Response
  try {
    res = await fetchFn(url, { headers: { Accept: 'application/json' } })
  } catch {
    throw new ApiError('No hay conexión con el servicio. Probá de nuevo en un rato.')
  }
  let body: unknown = null
  try {
    body = await res.json()
  } catch {
    // body stays null; handled below
  }
  if (!res.ok) {
    // Open-Meteo explains errors as {"error": true, "reason": "..."}
    const reason =
      body && typeof body === 'object' && 'reason' in body ? String(body.reason) : res.statusText
    if (res.status === 429) throw new ApiError('Demasiados pedidos seguidos. Esperá un momento.')
    throw new ApiError(`El servicio respondió ${res.status}: ${reason}`)
  }
  if (body === null) throw new ApiError('La respuesta no es JSON válido.')
  return body
}
