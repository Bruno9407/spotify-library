import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import StateBox from './StateBox.vue'

describe('StateBox', () => {
  it('mostra loading', () => {
    const w = mount(StateBox, { props: { loading: true } })
    expect(w.text()).toContain('Carregando')
  })

  it('mostra erro e emite retry', async () => {
    const w = mount(StateBox, { props: { error: 'Falhou' } })
    expect(w.text()).toContain('Falhou')
    await w.find('button').trigger('click')
    expect(w.emitted('retry')).toHaveLength(1)
  })

  it('esconde o botão quando canRetry é false', () => {
    const w = mount(StateBox, { props: { error: 'Não encontrado.', canRetry: false } })
    expect(w.find('button').exists()).toBe(false)
  })

  it('mostra vazio com mensagem', () => {
    const w = mount(StateBox, { props: { empty: true, emptyMessage: 'Nada aqui' } })
    expect(w.text()).toContain('Nada aqui')
  })

  it('renderiza o slot quando está tudo ok', () => {
    const w = mount(StateBox, { slots: { default: '<p>conteúdo</p>' } })
    expect(w.text()).toBe('conteúdo')
  })
})
