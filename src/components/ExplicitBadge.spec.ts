import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ExplicitBadge from './ExplicitBadge.vue'

describe('ExplicitBadge', () => {
  it('mostra "E" oculto para leitores de tela e texto sr-only "Explícita"', () => {
    const w = mount(ExplicitBadge)
    expect(w.classes()).toContain('explicit-badge')
    expect(w.find('[aria-hidden="true"]').text()).toBe('E')
    expect(w.find('.sr-only').text()).toBe('Explícita')
  })
})
