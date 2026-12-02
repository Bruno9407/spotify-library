export type TimeRange = 'short_term' | 'medium_term' | 'long_term'

export interface SpotifyImage {
  url: string
  width?: number | null
  height?: number | null
}

export interface ExternalUrls {
  spotify?: string
}

export interface UserProfile {
  id: string
  display_name?: string | null
  images?: SpotifyImage[]
  followers?: { total: number }
  country?: string
  product?: string
  external_urls?: ExternalUrls
}

export interface ArtistSimple {
  id: string
  name: string
  external_urls?: ExternalUrls
}

export interface Artist extends ArtistSimple {
  images?: SpotifyImage[]
  genres?: string[]
  followers?: { total: number }
  popularity?: number
}

export interface ExternalIds {
  isrc?: string
}

/** Valores conhecidos; a API pode devolver outras strings. */
export type AlbumType = 'album' | 'single' | 'compilation' | (string & Record<never, never>)

export interface Album {
  id: string
  name: string
  images?: SpotifyImage[]
  release_date?: string
  release_date_precision?: 'year' | 'month' | 'day' | (string & Record<never, never>)
  album_type?: AlbumType
  total_tracks?: number
  external_urls?: ExternalUrls
}

export interface Track {
  id: string
  name: string
  duration_ms?: number
  album?: Album
  artists?: ArtistSimple[]
  external_urls?: ExternalUrls
  explicit?: boolean
  track_number?: number
  popularity?: number
  external_ids?: ExternalIds
}

export interface Paging<T> {
  items: T[]
  total?: number
}

export interface SearchResults {
  artists?: Paging<Artist>
  tracks?: Paging<Track>
}
