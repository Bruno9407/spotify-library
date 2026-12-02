import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

vi.mock('../api/spotify', () => ({
  getMe: vi.fn(),
  getTopArtists: vi.fn(),
  getTopTracks: vi.fn(),
}))

import { getMe, getTopArtists, getTopTracks } from '../api/spotify'
import { ApiError } from '../api/errors'
import HomeView from './HomeView.vue'

const artists = vi.mocked(getTopArtists)
const tracks = vi.mocked(getTopTracks)

function mountHome() {
  return mount(HomeView, {
    global: { plugins: [createPinia()], stubs: { RouterLink: RouterLinkStub } },
  })
}

const track = {
  id: 't1',
  name: 'Música Um',
  duration_ms: 185000,
  album: { id: 'al', name: 'Álbum', images: [] },
  artists: [{ id: 'a1', name: 'Artista Um' }],
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getMe).mockReset().mockResolvedValue({ id: 'u1', display_name: 'Bruno', country: 'BR' })
  artists.mockReset().mockResolvedValue({ items: [{ id: 'a1', name: 'Artista Um' }] })
  tracks.mockReset().mockResolvedValue({ items: [track] })
})

describe('HomeView', () => {
  it('mostra perfil, top artistas e músicas (período padrão medium_term)', async () => {
    const w = mountHome()
    expect(w.text()).toContain('Carregando')
    await flushPromises()
    expect(w.text()).toContain('Bruno')
    expect(w.text()).toContain('Artista Um')
    expect(w.text()).toContain('Música Um')
    expect(w.text()).toContain('3:05')
    expect(artists.mock.calls[0][0]).toBe('medium_term')
  })

  it('numera top músicas e artistas e reinicia em 1 ao trocar o período', async () => {
    const mk = (id: string) => ({ ...track, id, name: `M${id}` })
    tracks.mockResolvedValueOnce({ items: [mk('a'), mk('b')] })
    const w = mountHome()
    await flushPromises()
    expect(w.findAll('.track-row .rank').map((r) => r.text())).toEqual(['1', '2'])
    expect(w.findAll('.card .rank').map((r) => r.text())).toEqual(['1.'])

    tracks.mockResolvedValueOnce({ items: [mk('c')] })
    await w.find('select').setValue('short_term')
    await flushPromises()
    expect(w.findAll('.track-row .rank').map((r) => r.text())).toEqual(['1'])
    expect(w.text()).toContain('Mc')
  })

  it('recarrega ao trocar o período', async () => {
    const w = mountHome()
    await flushPromises()
    await w.find('select').setValue('long_term')
    await flushPromises()
    expect(artists.mock.calls[1][0]).toBe('long_term')
    expect(tracks.mock.calls[1][0]).toBe('long_term')
  })

  it('mostra estado vazio', async () => {
    artists.mockResolvedValue({ items: [] })
    const w = mountHome()
    await flushPromises()
    expect(w.text()).toContain('ainda não tem artistas')
  })

  it('mostra erro e tenta de novo', async () => {
    artists.mockRejectedValueOnce(new ApiError('network'))
    const w = mountHome()
    await flushPromises()
    const retry = w.findAll('button').find((b) => b.text() === 'Tentar de novo')
    expect(retry).toBeTruthy()
    await retry!.trigger('click')
    await flushPromises()
    expect(w.text()).toContain('Artista Um')
  })
})
