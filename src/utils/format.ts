import type { SpotifyImage } from '../api/types'

/** 215000 -> "3:35" */
export function formatDuration(ms: number | null | undefined): string {
  const total = typeof ms === 'number' && Number.isFinite(ms) ? Math.max(0, Math.floor(ms / 1000)) : 0
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('pt-BR').format(n)
}

/** Só aceita URLs https://; qualquer outra coisa vira null. */
export function safeHttpsUrl(url: unknown): string | null {
  return typeof url === 'string' && url.startsWith('https://') ? url : null
}

/** Primeira imagem com URL https válida (o Spotify devolve da maior para a menor). */
export function pickImage(images?: SpotifyImage[] | null): string | null {
  for (const img of images ?? []) {
    const url = safeHttpsUrl(img?.url)
    if (url) return url
  }
  return null
}

export function formatPlan(product?: string): string | null {
  if (!product) return null
  return product === 'premium' ? 'Premium' : product === 'free' ? 'Gratuito' : product
}

const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

interface DateParts {
  year: number
  month?: number
  day?: number
}

/** Valida "YYYY", "YYYY-MM" ou "YYYY-MM-DD" sem usar Date (evita "Invalid Date" e fuso). */
function parseReleaseDate(value: unknown): DateParts | null {
  if (typeof value !== 'string') return null
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(value)
  if (!m) return null
  const year = Number(m[1])
  if (year < 1) return null
  if (m[2] === undefined) return { year }
  const month = Number(m[2])
  if (month < 1 || month > 12) return null
  if (m[3] === undefined) return { year, month }
  const day = Number(m[3])
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
  const daysInMonth = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]
  if (day < 1 || day > daysInMonth) return null
  return { year, month, day }
}

/** "1999" -> "1999"; "1999-05" -> "maio de 1999"; "1999-05-17" -> "17 de maio de 1999". */
export function formatReleaseDate(value: unknown): string | null {
  const p = parseReleaseDate(value)
  if (!p) return null
  if (p.month === undefined) return String(p.year)
  const month = MONTHS[p.month - 1]
  return p.day === undefined ? `${month} de ${p.year}` : `${p.day} de ${month} de ${p.year}`
}

export function releaseYear(value: unknown): string | null {
  const p = parseReleaseDate(value)
  return p ? String(p.year) : null
}

export function albumTypeLabel(type: unknown): string | null {
  if (type === 'album') return 'Álbum'
  if (type === 'single') return 'Single'
  if (type === 'compilation') return 'Coletânea'
  return null
}

function validPosition(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 1
}

export function formatTrackPosition(n: unknown, total?: unknown): string | null {
  if (!validPosition(n)) return null
  return validPosition(total) && n <= total ? `Faixa ${n} de ${total}` : `Faixa ${n}`
}

function dateKey(value: unknown): number | null {
  const p = parseReleaseDate(value)
  return p ? p.year * 10000 + (p.month ?? 0) * 100 + (p.day ?? 0) : null
}

/** Comparador para sort: mais recente primeiro; datas ausentes/inválidas por último. */
export function compareReleaseDesc(a: unknown, b: unknown): number {
  const ka = dateKey(a)
  const kb = dateKey(b)
  if (ka === null && kb === null) return 0
  if (ka === null) return 1
  if (kb === null) return -1
  return kb - ka
}
