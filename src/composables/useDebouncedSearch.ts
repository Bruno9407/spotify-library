import { getCurrentScope, onScopeDispose, ref, watch, type Ref } from 'vue'
import { search } from '../api/spotify'
import { isAbortError, toMessage } from '../api/errors'
import type { SearchResults } from '../api/types'

export const MIN_QUERY_LENGTH = 2
export const SEARCH_DEBOUNCE_MS = 400

export function useDebouncedSearch(term: Ref<string>, delay = SEARCH_DEBOUNCE_MS) {
  const results = ref<SearchResults | null>(null)
  const error = ref<string | null>(null)
  const loading = ref(false)
  /** Termo da última busca concluída/em andamento (para "Nenhum resultado para X"). */
  const query = ref('')

  let timer: ReturnType<typeof setTimeout> | null = null
  let controller: AbortController | null = null
  let requestId = 0

  function cancel(): void {
    if (timer) clearTimeout(timer)
    timer = null
    controller?.abort()
    controller = null
    requestId++ // invalida qualquer resposta em voo
  }

  async function execute(q: string): Promise<void> {
    cancel()
    const current = new AbortController()
    controller = current
    const id = requestId
    query.value = q
    loading.value = true
    error.value = null
    try {
      const data = await search(q, current.signal)
      if (id === requestId) results.value = data
    } catch (e) {
      if (isAbortError(e)) return
      if (id === requestId) {
        results.value = null
        error.value = toMessage(e)
      }
    } finally {
      if (id === requestId) loading.value = false
    }
  }

  watch(term, (value) => {
    const q = value.trim()
    cancel()
    if (q.length < MIN_QUERY_LENGTH) {
      results.value = null
      error.value = null
      loading.value = false
      query.value = ''
      return
    }
    loading.value = true
    timer = setTimeout(() => void execute(q), delay)
  })

  function retry(): void {
    const q = term.value.trim()
    if (q.length >= MIN_QUERY_LENGTH) void execute(q)
  }

  if (getCurrentScope()) onScopeDispose(cancel)

  return { results, error, loading, query, retry }
}
