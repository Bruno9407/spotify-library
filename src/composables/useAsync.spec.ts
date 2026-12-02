import { describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { useAsync } from './useAsync'
import { ApiError } from '../api/errors'

function deferred<T>() {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('useAsync', () => {
  it('carrega dados', async () => {
    const { data, loading, error } = useAsync(async () => 42)
    expect(loading.value).toBe(true)
    await flushPromises()
    expect(data.value).toBe(42)
    expect(loading.value).toBe(false)
    expect(error.value).toBeNull()
  })

  it('expõe mensagem amigável no erro e permite tentar de novo', async () => {
    let fail = true
    const { data, error, run } = useAsync(async () => {
      if (fail) throw new ApiError('server', 500)
      return 'ok'
    })
    await flushPromises()
    expect(error.value).toContain('Spotify')
    fail = false
    await run()
    expect(error.value).toBeNull()
    expect(data.value).toBe('ok')
  })

  it('ignora resposta obsoleta e aborta a requisição anterior', async () => {
    const first = deferred<string>()
    const second = deferred<string>()
    const signals: AbortSignal[] = []
    const queue = [first, second]
    const { data, run } = useAsync(
      (signal) => {
        signals.push(signal)
        return queue.shift()!.promise
      },
      { immediate: false },
    )
    const p1 = run()
    const p2 = run()
    expect(signals[0].aborted).toBe(true)
    second.resolve('novo')
    first.resolve('velho')
    await Promise.all([p1, p2])
    expect(data.value).toBe('novo')
  })

  it('AbortError não vira erro visível', async () => {
    const { error } = useAsync(async () => {
      throw new DOMException('x', 'AbortError')
    })
    await flushPromises()
    expect(error.value).toBeNull()
  })

  it('não executa sozinho com immediate: false', () => {
    let calls = 0
    useAsync(async () => calls++, { immediate: false })
    expect(calls).toBe(0)
  })
})
