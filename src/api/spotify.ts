import { apiGet } from './http'
import { ApiError, isAbortError } from './errors'
import { compareReleaseDesc } from '../utils/format'
import type { Album, Artist, Paging, SearchResults, TimeRange, Track, UserProfile } from './types'

export const TOP_LIMIT = 20
export const SEARCH_LIMIT = 10

/** 204/corpo vazio vira erro tratado em vez de tela em branco. */
function required<T>(data: T | null | undefined, kind: 'server' | 'notFound'): T {
  if (data === null || data === undefined || typeof data !== 'object') throw new ApiError(kind)
  return data
}

export async function getMe(signal?: AbortSignal): Promise<UserProfile> {
  return required(await apiGet<UserProfile>('/me', { signal }), 'server')
}

export function getTopArtists(timeRange: TimeRange, signal?: AbortSignal): Promise<Paging<Artist>> {
  return apiGet<Paging<Artist>>('/me/top/artists', {
    signal,
    query: { time_range: timeRange, limit: TOP_LIMIT },
  })
}

export function getTopTracks(timeRange: TimeRange, signal?: AbortSignal): Promise<Paging<Track>> {
  return apiGet<Paging<Track>>('/me/top/tracks', {
    signal,
    query: { time_range: timeRange, limit: TOP_LIMIT },
  })
}

export async function search(query: string, signal?: AbortSignal): Promise<SearchResults> {
  const data = await apiGet<SearchResults>('/search', {
    signal,
    query: { q: query, type: 'artist,track', limit: SEARCH_LIMIT },
  })
  return data ?? {}
}

export async function getArtist(id: string, signal?: AbortSignal): Promise<Artist> {
  return required(await apiGet<Artist>(`/artists/${encodeURIComponent(id)}`, { signal }), 'notFound')
}

export async function getTrack(id: string, signal?: AbortSignal): Promise<Track> {
  return required(await apiGet<Track>(`/tracks/${encodeURIComponent(id)}`, { signal }), 'notFound')
}

/**
 * Top músicas do artista. Este endpoint pode estar indisponível/restrito para apps
 * novos: qualquer falha da API devolve null (seção omitida, sem workaround).
 * AbortError continua propagando.
 */
export async function getArtistTopTracks(
  id: string,
  market: string,
  signal?: AbortSignal,
): Promise<Track[] | null> {
  try {
    const data = await apiGet<{ tracks?: Track[] }>(
      `/artists/${encodeURIComponent(id)}/top-tracks`,
      { signal, query: { market } },
    )
    return data?.tracks ?? null
  } catch (e) {
    if (isAbortError(e)) throw e
    if (e instanceof ApiError) return null
    throw e
  }
}

export const ARTIST_ALBUMS_LIMIT = 10

/**
 * Álbuns e singles do artista (só os mais recentes, sem paginação). Sem `market`.
 * Mesmo padrão de getArtistTopTracks: qualquer ApiError, corpo vazio ou lista vazia -> null.
 */
export async function getArtistAlbums(id: string, signal?: AbortSignal): Promise<Album[] | null> {
  try {
    const data = await apiGet<{ items?: unknown }>(`/artists/${encodeURIComponent(id)}/albums`, {
      signal,
      query: { include_groups: 'album,single', limit: ARTIST_ALBUMS_LIMIT },
    })
    if (!Array.isArray(data?.items)) return null
    const albums = (data.items as Album[]).filter(
      (a) => a && typeof a.id === 'string' && a.id !== '' && typeof a.name === 'string' && a.name !== '',
    )
    if (albums.length === 0) return null
    return [...albums].sort((a, b) => compareReleaseDesc(a.release_date, b.release_date))
  } catch (e) {
    if (isAbortError(e)) throw e
    if (e instanceof ApiError) return null
    throw e
  }
}
