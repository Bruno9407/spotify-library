import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { reactive } from 'vue'

const route = reactive({ params: { id: 't1' } })
vi.mock('vue-router', () => ({ useRoute: () => route }))
vi.mock('../api/spotify', () => ({ getTrack: vi.fn() }))

import { getTrack } from '../api/spotify'
import { ApiError } from '../api/errors'
import TrackView from './TrackView.vue'

const trackMock = vi.mocked(getTrack)

function mountView() {
  return mount(TrackView, { global: { stubs: { RouterLink: RouterLinkStub } } })
}

beforeEach(() => {
  route.params.id = 't1'
  trackMock.mockReset()
})

describe('TrackView', () => {
  it('renderiza capa, álbum, artistas, duração e link Abrir no Spotify', async () => {
    trackMock.mockResolvedValue({
      id: 't1',
      name: 'Minha Música',
      duration_ms: 215000,
      album: { id: 'al', name: 'Meu Álbum', images: [{ url: 'https://i.scdn.co/c.jpg' }] },
      artists: [
        { id: 'a1', name: 'Um' },
        { id: 'a2', name: 'Dois' },
      ],
      external_urls: { spotify: 'https://open.spotify.com/track/t1' },
    })
    const w = mountView()
    await flushPromises()
    expect(w.text()).toContain('Minha Música')
    expect(w.text()).toContain('Meu Álbum')
    expect(w.text()).toContain('Um')
    expect(w.text()).toContain('Dois')
    expect(w.text()).toContain('3:35')
    expect(w.find('img').attributes('src')).toBe('https://i.scdn.co/c.jpg')
    const link = w.find('a.spotify-link')
    expect(link.attributes('href')).toBe('https://open.spotify.com/track/t1')
    expect(link.attributes('rel')).toBe('noopener noreferrer')
  })

  it('mostra campos extras quando presentes', async () => {
    trackMock.mockResolvedValue({
      id: 't1',
      name: 'Faixa',
      explicit: true,
      popularity: 0,
      track_number: 3,
      external_ids: { isrc: 'USRC17607839' },
      album: {
        id: 'al',
        name: 'Disco',
        release_date: '1999-05-17',
        album_type: 'album',
        total_tracks: 12,
        external_urls: { spotify: 'https://open.spotify.com/album/al' },
      },
      artists: [{ id: 'a1', name: 'Um' }],
    })
    const w = mountView()
    await flushPromises()
    const text = w.text()
    expect(text).toContain('Lançamento: 17 de maio de 1999')
    expect(text).toContain('Tipo: Álbum')
    expect(text).toContain('Faixa 3 de 12')
    expect(text).toContain('Popularidade: 0/100')
    expect(text).toContain('ISRC: USRC17607839')
    expect(w.find('.explicit-badge').exists()).toBe(true)
    const album = w.findAll('a.spotify-link').find((a) => a.text() === 'Abrir álbum no Spotify')!
    expect(album.attributes('href')).toBe('https://open.spotify.com/album/al')
    expect(album.attributes('aria-label')).toBe('Abrir álbum Disco no Spotify')
    expect(w.findAllComponents(RouterLinkStub)).toHaveLength(1)
  })

  it('omite linhas ausentes ou inválidas e links inseguros', async () => {
    trackMock.mockResolvedValue({
      id: 't1',
      name: 'Faixa',
      explicit: false,
      popularity: NaN,
      external_ids: { isrc: '<script>' },
      album: {
        id: 'al',
        name: 'Disco',
        release_date: '1999-02-31',
        album_type: 'appears_on',
        external_urls: { spotify: 'http://inseguro' },
      },
    })
    const w = mountView()
    await flushPromises()
    const text = w.text()
    for (const label of ['Lançamento', 'Tipo', 'Faixa 1', 'Popularidade', 'ISRC', 'Invalid']) {
      expect(text).not.toContain(label)
    }
    expect(w.find('.explicit-badge').exists()).toBe(false)
    expect(w.find('a').exists()).toBe(false)
  })

  it('404 mostra "Não encontrado"', async () => {
    trackMock.mockRejectedValue(new ApiError('notFound', 404))
    const w = mountView()
    await flushPromises()
    expect(w.text()).toContain('Não encontrado')
  })

  it('tolera artistas, álbum e duração ausentes sem NaN', async () => {
    trackMock.mockResolvedValue({ id: 't1', name: 'Só o nome' })
    const w = mountView()
    await flushPromises()
    expect(w.text()).toContain('Só o nome')
    expect(w.text()).not.toContain('NaN')
    expect(w.text()).not.toContain('Duração')
  })

  it('recarrega ao trocar o id da rota', async () => {
    trackMock.mockResolvedValue({ id: 't1', name: 'Primeira' })
    const w = mountView()
    await flushPromises()
    trackMock.mockResolvedValue({ id: 't2', name: 'Segunda' })
    route.params.id = 't2'
    await flushPromises()
    expect(trackMock.mock.calls[1][0]).toBe('t2')
    expect(w.text()).toContain('Segunda')
  })
})
