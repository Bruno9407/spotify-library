import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import AlbumCard from './AlbumCard.vue'

describe('AlbumCard', () => {
  it('mostra capa, nome, ano, tipo e link do álbum', () => {
    const w = mount(AlbumCard, {
      props: {
        album: {
          id: 'al',
          name: 'Disco',
          release_date: '2020-05-17',
          album_type: 'single',
          images: [{ url: 'https://i.scdn.co/x.jpg' }],
          external_urls: { spotify: 'https://open.spotify.com/album/al' },
        },
      },
    })
    expect(w.find('img').attributes('src')).toBe('https://i.scdn.co/x.jpg')
    expect(w.find('img').attributes('alt')).toBe('')
    expect(w.text()).toContain('Disco')
    expect(w.text()).toContain('2020 · Single')
    const a = w.get('a')
    expect(a.attributes('href')).toBe('https://open.spotify.com/album/al')
    expect(a.attributes('aria-label')).toBe('Abrir álbum Disco no Spotify')
  })

  it('usa placeholder e omite campos/links ausentes ou inseguros', () => {
    const w = mount(AlbumCard, {
      props: {
        album: {
          id: 'al',
          name: 'Disco',
          release_date: 'lixo',
          album_type: 'appears_on',
          images: [{ url: 'http://x/y.jpg' }],
          external_urls: { spotify: 'http://x' },
        },
      },
    })
    expect(w.find('img').exists()).toBe(false)
    expect(w.find('.placeholder').attributes('aria-hidden')).toBe('true')
    expect(w.find('.muted').exists()).toBe(false)
    expect(w.find('a').exists()).toBe(false)
  })
})
