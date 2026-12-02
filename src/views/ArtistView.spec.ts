import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, RouterLinkStub, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { reactive } from 'vue'

const route = reactive({ params: { id: 'abc' } })
vi.mock('vue-router', () => ({ useRoute: () => route }))
vi.mock('../api/spotify', () => ({
  getMe: vi.fn(),
  getArtist: vi.fn(),
  getArtistTopTracks: vi.fn(),
  getArtistAlbums: vi.fn(),
}))

import { getArtist, getArtistAlbums, getArtistTopTracks, getMe } from '../api/spotify'
import { ApiError } from '../api/errors'
import ArtistView from './ArtistView.vue'

const artistMock = vi.mocked(getArtist)
const topMock = vi.mocked(getArtistTopTracks)
const albumsMock = vi.mocked(getArtistAlbums)

const mounted: VueWrapper[] = []

function mountView() {
  const w = mount(ArtistView, {
    global: { plugins: [createPinia()], stubs: { RouterLink: RouterLinkStub } },
  })
  mounted.push(w)
  return w
}

// desmonta para que o watch do id (rota compartilhada) não dispare em wrappers antigos
afterEach(() => mounted.splice(0).forEach((w) => w.unmount()))

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getMe).mockReset().mockResolvedValue({ id: 'u', country: 'BR' })
  route.params.id = 'abc'
  artistMock.mockReset()
  topMock.mockReset().mockResolvedValue(null)
  albumsMock.mockReset().mockResolvedValue(null)
})

describe('ArtistView', () => {
  it('renderiza foto, gêneros, seguidores, popularidade e top músicas', async () => {
    artistMock.mockResolvedValue({
      id: 'abc',
      name: 'Banda X',
      genres: ['rock', 'pop'],
      followers: { total: 1500 },
      popularity: 80,
      images: [{ url: 'https://i.scdn.co/a.jpg' }],
      external_urls: { spotify: 'https://open.spotify.com/artist/abc' },
    })
    topMock.mockResolvedValue([
      { id: 't1', name: 'Hit', duration_ms: 60000, album: { id: 'a', name: 'Al' }, artists: [{ id: 'abc', name: 'Banda X' }] },
    ])
    const w = mountView()
    await flushPromises()
    expect(w.text()).toContain('Banda X')
    expect(w.text()).toContain('rock, pop')
    expect(w.text()).toContain('1.500 seguidores')
    expect(w.text()).toContain('Popularidade: 80/100')
    expect(w.text()).toContain('Hit')
    expect(w.find('img.detail-cover').attributes('src')).toBe('https://i.scdn.co/a.jpg')
    expect(topMock).toHaveBeenCalledWith('abc', 'BR', expect.any(AbortSignal))
  })

  it('omite campos ausentes e a seção de top músicas quando o endpoint falha', async () => {
    artistMock.mockResolvedValue({ id: 'abc', name: 'Banda Y', images: [{ url: 'http://insegura/a.jpg' }] })
    const w = mountView()
    await flushPromises()
    expect(w.text()).toContain('Banda Y')
    expect(w.text()).not.toContain('seguidores')
    expect(w.text()).not.toContain('Popularidade')
    expect(w.text()).not.toContain('Músicas mais populares')
    expect(w.find('img').exists()).toBe(false)
    expect(w.find('a[href]').exists()).toBe(false)
  })

  it('404 mostra "Não encontrado" sem botão de retry', async () => {
    artistMock.mockRejectedValue(new ApiError('notFound', 404))
    const w = mountView()
    await flushPromises()
    expect(w.text()).toContain('Não encontrado')
    expect(w.find('button').exists()).toBe(false)
  })

  it('erro de rede mostra Tentar de novo', async () => {
    artistMock.mockRejectedValue(new ApiError('network'))
    const w = mountView()
    await flushPromises()
    expect(w.find('button').text()).toBe('Tentar de novo')
  })

  it('ao trocar o id, limpa top músicas antigas e recarrega', async () => {
    route.params.id = 'abc'
    artistMock.mockResolvedValue({ id: 'abc', name: 'Banda A' })
    topMock.mockResolvedValueOnce([{ id: 't1', name: 'Hit Antigo' }])
    const w = mountView()
    await flushPromises()
    expect(w.text()).toContain('Hit Antigo')

    artistMock.mockResolvedValue({ id: 'zzz', name: 'Banda B' })
    topMock.mockResolvedValue(null)
    route.params.id = 'zzz'
    await flushPromises()
    expect(artistMock.mock.calls[1][0]).toBe('zzz')
    expect(topMock.mock.calls[1][0]).toBe('zzz')
    expect(w.text()).toContain('Banda B')
    expect(w.text()).not.toContain('Hit Antigo')
  })

  const albumsOf = (n: number, prefix = 'Disco') =>
    Array.from({ length: n }, (_, k) => ({ id: prefix + k, name: prefix + ' ' + k, release_date: '2020' }))

  it('renderiza a seção Álbuns e singles e chama com (id, AbortSignal)', async () => {
    artistMock.mockResolvedValue({ id: 'abc', name: 'Banda' })
    albumsMock.mockResolvedValue(albumsOf(3))
    const w = mountView()
    await flushPromises()
    expect(w.find('h2').text()).toBe('Álbuns e singles')
    expect(w.findAll('ul.grid > li.card')).toHaveLength(3)
    expect(albumsMock).toHaveBeenCalledWith('abc', expect.any(AbortSignal))
  })

  it('null ou lista vazia omitem a seção sem erro', async () => {
    artistMock.mockResolvedValue({ id: 'abc', name: 'Banda' })
    for (const value of [null, []]) {
      albumsMock.mockResolvedValue(value)
      const w = mountView()
      await flushPromises()
      expect(w.text()).not.toContain('Álbuns e singles')
      expect(w.find('[role="alert"]').exists()).toBe(false)
    }
  })

  it('loading de álbuns fica só na seção e não afeta o conteúdo principal', async () => {
    artistMock.mockResolvedValue({ id: 'abc', name: 'Banda' })
    let finish!: (v: ReturnType<typeof albumsOf>) => void
    albumsMock.mockReturnValue(new Promise((res) => (finish = res)))
    const w = mountView()
    await flushPromises()
    expect(w.text()).toContain('Banda')
    expect(w.find('[role="status"]').text()).toBe('Carregando álbuns...')
    finish(albumsOf(2))
    await flushPromises()
    expect(w.find('[role="status"]').exists()).toBe(false)
    expect(w.findAll('li.card')).toHaveLength(2)
  })

  it('troca de artista limpa os álbuns antigos e ignora resposta obsoleta', async () => {
    artistMock.mockResolvedValue({ id: 'abc', name: 'Banda A' })
    albumsMock.mockResolvedValue(albumsOf(2, 'Antigo'))
    const w = mountView()
    await flushPromises()
    expect(w.text()).toContain('Antigo 0')

    let finishOld!: (v: ReturnType<typeof albumsOf>) => void
    albumsMock.mockReturnValueOnce(new Promise((res) => (finishOld = res))) // resposta do artista zzz (lenta)
    artistMock.mockResolvedValue({ id: 'zzz', name: 'Banda B' })
    route.params.id = 'zzz'
    await flushPromises()
    expect(w.text()).not.toContain('Antigo 0')

    // troca de novo antes de a lenta chegar
    albumsMock.mockResolvedValueOnce(albumsOf(1, 'Final'))
    artistMock.mockResolvedValue({ id: 'yyy', name: 'Banda C' })
    route.params.id = 'yyy'
    await flushPromises()
    finishOld(albumsOf(1, 'Obsoleto'))
    await flushPromises()
    expect(w.text()).toContain('Final 0')
    expect(w.text()).not.toContain('Obsoleto')
  })

  it('404 do artista continua "Não encontrado" mesmo com álbuns nulos', async () => {
    artistMock.mockRejectedValue(new ApiError('notFound', 404))
    const w = mountView()
    await flushPromises()
    expect(w.text()).toContain('Não encontrado')
    expect(w.text()).not.toContain('Álbuns e singles')
  })
})
