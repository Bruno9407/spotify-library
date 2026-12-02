import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./http', () => ({ apiGet: vi.fn() }))

import { apiGet } from './http'
import { ApiError } from './errors'
import * as api from './spotify'

const mocked = vi.mocked(apiGet)

beforeEach(() => mocked.mockReset())

describe('spotify api', () => {
  it('top artistas/músicas usam time_range e limit 20', async () => {
    mocked.mockResolvedValue({ items: [] })
    const ctrl = new AbortController()
    await api.getTopArtists('long_term', ctrl.signal)
    await api.getTopTracks('short_term')
    expect(mocked).toHaveBeenNthCalledWith(1, '/me/top/artists', {
      signal: ctrl.signal,
      query: { time_range: 'long_term', limit: 20 },
    })
    expect(mocked).toHaveBeenNthCalledWith(2, '/me/top/tracks', {
      signal: undefined,
      query: { time_range: 'short_term', limit: 20 },
    })
  })

  it('busca usa limit 10, tipos artist,track e repassa o signal', async () => {
    mocked.mockResolvedValue({})
    const ctrl = new AbortController()
    await api.search('daft punk', ctrl.signal)
    expect(mocked).toHaveBeenCalledWith('/search', {
      signal: ctrl.signal,
      query: { q: 'daft punk', type: 'artist,track', limit: 10 },
    })
  })

  it('aplica encodeURIComponent nos ids', async () => {
    mocked.mockResolvedValue({})
    await api.getArtist('a/b?c')
    await api.getTrack('x y')
    expect(mocked.mock.calls[0][0]).toBe('/artists/a%2Fb%3Fc')
    expect(mocked.mock.calls[1][0]).toBe('/tracks/x%20y')
  })

  it('top-tracks do artista devolve as faixas', async () => {
    mocked.mockResolvedValue({ tracks: [{ id: '1' }] })
    expect(await api.getArtistTopTracks('abc', 'BR')).toEqual([{ id: '1' }])
    expect(mocked.mock.calls[0]).toEqual([
      '/artists/abc/top-tracks',
      { signal: undefined, query: { market: 'BR' } },
    ])
  })

  it('top-tracks do artista devolve null em 403/404 e propaga abort', async () => {
    mocked.mockRejectedValueOnce(new ApiError('forbidden', 403))
    expect(await api.getArtistTopTracks('abc', 'BR')).toBeNull()
    mocked.mockRejectedValueOnce(new ApiError('notFound', 404))
    expect(await api.getArtistTopTracks('abc', 'BR')).toBeNull()
    mocked.mockRejectedValueOnce(new DOMException('x', 'AbortError'))
    await expect(api.getArtistTopTracks('abc', 'BR')).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('álbuns do artista: URL/query exatas, sem market, com signal, ordenados em cópia', async () => {
    const items = [
      { id: '1', name: 'Velho', release_date: '1999' },
      { id: '2', name: 'Novo', release_date: '2021-03-01' },
      { id: '', name: 'Sem id' },
      { id: '3' },
      { id: '4', name: 'Sem data' },
    ]
    mocked.mockResolvedValue({ items })
    const ctrl = new AbortController()
    const result = await api.getArtistAlbums('a/b', ctrl.signal)
    expect(mocked).toHaveBeenCalledWith('/artists/a%2Fb/albums', {
      signal: ctrl.signal,
      query: { include_groups: 'album,single', limit: 10 },
    })
    expect(api.ARTIST_ALBUMS_LIMIT).toBe(10)
    expect(result?.map((a) => a.id)).toEqual(['2', '1', '4'])
    expect(items[0].id).toBe('1') // lista original não foi mutada
  })

  it('álbuns do artista: 204, {}, [] e itens inválidos -> null', async () => {
    for (const body of [undefined, {}, { items: [] }, { items: 'x' }, { items: [{ id: '' }] }]) {
      mocked.mockResolvedValueOnce(body)
      expect(await api.getArtistAlbums('a')).toBeNull()
    }
  })

  it('álbuns do artista: ApiError (403/404/429/500) -> null; abort e erro comum propagam', async () => {
    for (const e of [
      new ApiError('forbidden', 403),
      new ApiError('notFound', 404),
      new ApiError('rateLimited', 429),
      new ApiError('server', 500),
    ]) {
      mocked.mockRejectedValueOnce(e)
      expect(await api.getArtistAlbums('a')).toBeNull()
    }
    mocked.mockRejectedValueOnce(new DOMException('x', 'AbortError'))
    await expect(api.getArtistAlbums('a')).rejects.toMatchObject({ name: 'AbortError' })
    mocked.mockRejectedValueOnce(new TypeError('bug'))
    await expect(api.getArtistAlbums('a')).rejects.toBeInstanceOf(TypeError)
  })

  it('corpo vazio (204) em /me, artista e música vira erro tratado', async () => {
    mocked.mockResolvedValue(undefined)
    await expect(api.getMe()).rejects.toBeInstanceOf(ApiError)
    await expect(api.getArtist('a')).rejects.toMatchObject({ kind: 'notFound' })
    await expect(api.getTrack('t')).rejects.toMatchObject({ kind: 'notFound' })
    expect(await api.search('ab')).toEqual({})
    expect(await api.getArtistTopTracks('a', 'BR')).toBeNull()
  })
})
