import { describe, expect, it } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import ArtistLinks from './ArtistLinks.vue'

const mountLinks = (artists: unknown) =>
  mount(ArtistLinks, {
    props: { artists: artists as never },
    global: { stubs: { RouterLink: RouterLinkStub } },
  })

describe('ArtistLinks', () => {
  it('cria links internos separados por vírgula', () => {
    const w = mountLinks([
      { id: 'a1', name: 'Um' },
      { id: 'a2', name: 'Dois' },
    ])
    const links = w.findAllComponents(RouterLinkStub)
    expect(links).toHaveLength(2)
    expect(links[0].props('to')).toEqual({ name: 'artist', params: { id: 'a1' } })
    expect(w.text()).toBe('Um, Dois')
  })

  it('sem id vira texto simples', () => {
    const w = mountLinks([{ name: 'Sem Id' }, { id: ' ', name: 'Branco' }])
    expect(w.findAllComponents(RouterLinkStub)).toHaveLength(0)
    expect(w.text()).toBe('Sem Id, Branco')
  })

  it('vazio ou ausente não renderiza nada', () => {
    expect(mountLinks([]).text()).toBe('')
    expect(mountLinks(undefined).html()).not.toContain('artist-links')
  })

  it('escapa HTML no nome', () => {
    const w = mountLinks([{ id: 'a', name: '<b>x</b>' }])
    expect(w.find('b').exists()).toBe(false)
    expect(w.text()).toBe('<b>x</b>')
  })
})
