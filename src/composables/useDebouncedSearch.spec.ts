import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'

vi.mock('../api/spotify', () => ({ search: vi.fn() }))

import { search } from '../api/spotify'
import { useDebouncedSearch } from './useDebouncedSearch'

const mocked = vi.mocked(search)

beforeEach(() => {
  vi.useFakeTimers()
  mocked.mockReset()
})
afterEach(() => vi.useRealTimers())

async function type(term: ReturnType<typeof ref<string>>, value: string) {
  term.value = value
  await nextTick()
}

describe('useDebouncedSearch', () => {
  it('não busca com menos de 2 caracteres', async () => {
    const term = ref('')
    useDebouncedSearch(term)
    await type(term, 'a')
    await vi.advanceTimersByTimeAsync(1000)
    expect(mocked).not.toHaveBeenCalled()
  })

  it('aplica debounce de 400ms e só busca o último termo', async () => {
    mocked.mockResolvedValue({ artists: { items: [] } })
    const term = ref('')
    const { results, query } = useDebouncedSearch(term)
    await type(term, 'da')
    await vi.advanceTimersByTimeAsync(300)
    await type(term, 'daft')
    await vi.advanceTimersByTimeAsync(399)
    expect(mocked).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(mocked).toHaveBeenCalledTimes(1)
    expect(mocked.mock.calls[0][0]).toBe('daft')
    expect(query.value).toBe('daft')
    expect(results.value).toEqual({ artists: { items: [] } })
  })

  it('ignora respostas obsoletas e aborta a requisição anterior', async () => {
    const resolvers: Array<(v: object) => void> = []
    const signals: AbortSignal[] = []
    mocked.mockImplementation((_q, signal) => {
      signals.push(signal as AbortSignal)
      return new Promise((res) => resolvers.push(res as (v: object) => void))
    })
    const term = ref('')
    const { results } = useDebouncedSearch(term)
    await type(term, 'abc')
    await vi.advanceTimersByTimeAsync(400)
    await type(term, 'abcd')
    expect(signals[0].aborted).toBe(true)
    await vi.advanceTimersByTimeAsync(400)
    resolvers[1]({ tag: 'novo' })
    resolvers[0]({ tag: 'velho' })
    await vi.advanceTimersByTimeAsync(0)
    expect(results.value).toEqual({ tag: 'novo' })
  })

  it('limpa o resultado ao apagar o termo', async () => {
    mocked.mockResolvedValue({ tracks: { items: [] } })
    const term = ref('')
    const { results, query } = useDebouncedSearch(term)
    await type(term, 'abc')
    await vi.advanceTimersByTimeAsync(400)
    expect(results.value).not.toBeNull()
    await type(term, '')
    expect(results.value).toBeNull()
    expect(query.value).toBe('')
  })

  it('expõe erro amigável e permite retry', async () => {
    mocked.mockRejectedValueOnce(new Error('boom'))
    mocked.mockResolvedValueOnce({})
    const term = ref('')
    const { error, results, retry } = useDebouncedSearch(term)
    await type(term, 'abc')
    await vi.advanceTimersByTimeAsync(400)
    expect(error.value).toBeTruthy()
    retry()
    await vi.advanceTimersByTimeAsync(0)
    expect(error.value).toBeNull()
    expect(results.value).toEqual({})
  })
})
