import { getCurrentScope, onScopeDispose, ref, type Ref } from 'vue'
import { ApiError, isAbortError, toMessage } from '../api/errors'

/**
 * Executa uma função assíncrona com estados de loading/erro.
 * Cada run cancela o anterior (AbortController) e ignora respostas obsoletas (id).
 */
export function useAsync<T>(fn: (signal: AbortSignal) => Promise<T>, options: { immediate?: boolean } = {}) {
  const data = ref<T | null>(null) as Ref<T | null>
  const error = ref<string | null>(null)
  const loading = ref(false)
  const notFound = ref(false)
  let controller: AbortController | null = null
  let requestId = 0

  async function run(): Promise<void> {
    controller?.abort()
    const current = new AbortController()
    controller = current
    const id = ++requestId
    loading.value = true
    error.value = null
    notFound.value = false
    try {
      const result = await fn(current.signal)
      if (id === requestId) data.value = result
    } catch (e) {
      if (isAbortError(e)) return
      if (id === requestId) {
        data.value = null
        error.value = toMessage(e)
        notFound.value = e instanceof ApiError && e.kind === 'notFound'
      }
    } finally {
      if (id === requestId) loading.value = false
    }
  }

  if (getCurrentScope()) onScopeDispose(() => controller?.abort())
  if (options.immediate !== false) void run()

  return { data, error, loading, notFound, run }
}
