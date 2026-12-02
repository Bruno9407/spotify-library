import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import OpenInSpotifyLink from './OpenInSpotifyLink.vue'

describe('OpenInSpotifyLink', () => {
  it('renderiza link seguro para https', () => {
    const a = mount(OpenInSpotifyLink, { props: { url: 'https://open.spotify.com/track/1' } }).get('a')
    expect(a.attributes('href')).toBe('https://open.spotify.com/track/1')
    expect(a.attributes('target')).toBe('_blank')
    expect(a.attributes('rel')).toBe('noopener noreferrer')
  })

  it('aceita label e aria-label personalizados; padrão é Abrir no Spotify', () => {
    const url = 'https://open.spotify.com/x'
    expect(mount(OpenInSpotifyLink, { props: { url } }).text()).toBe('Abrir no Spotify')
    const a = mount(OpenInSpotifyLink, {
      props: { url, label: 'Abrir álbum', ariaLabel: 'Abrir álbum X no Spotify' },
    }).get('a')
    expect(a.text()).toBe('Abrir álbum')
    expect(a.attributes('aria-label')).toBe('Abrir álbum X no Spotify')
  })

  it('não renderiza para URL não https ou ausente', () => {
    expect(mount(OpenInSpotifyLink, { props: { url: 'javascript:alert(1)' } }).find('a').exists()).toBe(false)
    expect(mount(OpenInSpotifyLink, { props: { url: 'http://x.com' } }).find('a').exists()).toBe(false)
    expect(mount(OpenInSpotifyLink, { props: {} }).find('a').exists()).toBe(false)
  })
})
