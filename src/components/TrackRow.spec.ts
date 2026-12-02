import { describe, expect, it } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import TrackRow from './TrackRow.vue'

const mountRow = (track: object) =>
  mount(TrackRow, { props: { track: track as never }, global: { stubs: { RouterLink: RouterLinkStub } } })

describe('TrackRow', () => {
  it('mostra artistas e duração', () => {
    const w = mountRow({
      id: '1',
      name: 'Faixa',
      duration_ms: 65000,
      album: { id: 'a', name: 'Al' },
      artists: [{ id: 'x', name: 'Um' }, { id: 'y', name: 'Dois' }],
    })
    expect(w.text()).toContain('Um, Dois')
    expect(w.text()).toContain('1:05')
  })

  it('artistas viram links internos e explicit === true mostra o badge', () => {
    const w = mountRow({ id: '1', name: 'F', explicit: true, artists: [{ id: 'x', name: 'Um' }] })
    expect(w.findAllComponents(RouterLinkStub).map((l) => l.props('to'))).toContainEqual({
      name: 'artist',
      params: { id: 'x' },
    })
    expect(w.find('.explicit-badge').exists()).toBe(true)
    expect(mountRow({ id: '1', name: 'F', explicit: false }).find('.explicit-badge').exists()).toBe(false)
    expect(mountRow({ id: '1', name: 'F' }).find('.explicit-badge').exists()).toBe(false)
  })

  it('rank só aparece para inteiro >= 1', () => {
    const w = mount(TrackRow, {
      props: { track: { id: '1', name: 'F' }, rank: 3 },
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
    expect(w.find('.rank').text()).toBe('3')
    expect(w.find('.rank').attributes('aria-label')).toBe('Posição 3')
    for (const rank of [0, -1, 1.5, NaN, undefined]) {
      const x = mount(TrackRow, {
        props: { track: { id: '1', name: 'F' }, rank },
        global: { stubs: { RouterLink: RouterLinkStub } },
      })
      expect(x.find('.rank').exists()).toBe(false)
    }
  })

  it('tolera artists, album e duração ausentes (sem NaN)', () => {
    const w = mountRow({ id: '1', name: 'Faixa' })
    expect(w.text()).toContain('Faixa')
    expect(w.text()).not.toContain('NaN')
  })
})
