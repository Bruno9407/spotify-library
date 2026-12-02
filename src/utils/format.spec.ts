import { describe, expect, it } from 'vitest'
import {
  albumTypeLabel,
  compareReleaseDesc,
  formatDuration,
  formatNumber,
  formatPlan,
  formatReleaseDate,
  formatTrackPosition,
  pickImage,
  releaseYear,
  safeHttpsUrl,
} from './format'

describe('format', () => {
  it('formatDuration em mm:ss', () => {
    expect(formatDuration(215000)).toBe('3:35')
    expect(formatDuration(5000)).toBe('0:05')
    expect(formatDuration(600000)).toBe('10:00')
    expect(formatDuration(-1)).toBe('0:00')
  })

  it('formatNumber usa separador pt-BR', () => {
    expect(formatNumber(1234567)).toBe('1.234.567')
  })

  it('safeHttpsUrl só aceita https', () => {
    expect(safeHttpsUrl('https://open.spotify.com/x')).toBe('https://open.spotify.com/x')
    expect(safeHttpsUrl('http://x.com')).toBeNull()
    expect(safeHttpsUrl('javascript:alert(1)')).toBeNull()
    expect(safeHttpsUrl(undefined)).toBeNull()
  })

  it('pickImage ignora urls não https', () => {
    expect(pickImage([{ url: 'http://a/1.jpg' }, { url: 'https://i.scdn.co/2.jpg' }])).toBe(
      'https://i.scdn.co/2.jpg',
    )
    expect(pickImage([])).toBeNull()
    expect(pickImage(undefined)).toBeNull()
  })

  it('formatPlan', () => {
    expect(formatPlan('premium')).toBe('Premium')
    expect(formatPlan('free')).toBe('Gratuito')
    expect(formatPlan(undefined)).toBeNull()
  })

  it('formatDuration tolera valor indefinido ou NaN', () => {
    expect(formatDuration(undefined)).toBe('0:00')
    expect(formatDuration(NaN)).toBe('0:00')
  })

  it('formatReleaseDate por precisão', () => {
    expect(formatReleaseDate('1999')).toBe('1999')
    expect(formatReleaseDate('1999-05')).toBe('maio de 1999')
    expect(formatReleaseDate('1999-05-17')).toBe('17 de maio de 1999')
    expect(formatReleaseDate('2000-02-29')).toBe('29 de fevereiro de 2000')
  })

  it('formatReleaseDate rejeita inválidos sem "Invalid"', () => {
    for (const v of ['', 'abc', '1999-13', '1999-00', '1999-02-31', '1900-02-29', '1999-05-00', '1999-5-1', '1999-05-17T00:00', undefined, null, 1999, '0000']) {
      expect(formatReleaseDate(v)).toBeNull()
    }
  })

  it('releaseYear', () => {
    expect(releaseYear('1999-05-17')).toBe('1999')
    expect(releaseYear('x')).toBeNull()
  })

  it('albumTypeLabel', () => {
    expect(albumTypeLabel('album')).toBe('Álbum')
    expect(albumTypeLabel('single')).toBe('Single')
    expect(albumTypeLabel('compilation')).toBe('Coletânea')
    expect(albumTypeLabel('appears_on')).toBeNull()
    expect(albumTypeLabel(undefined)).toBeNull()
  })

  it('formatTrackPosition', () => {
    expect(formatTrackPosition(3, 12)).toBe('Faixa 3 de 12')
    expect(formatTrackPosition(3)).toBe('Faixa 3')
    expect(formatTrackPosition(13, 12)).toBe('Faixa 13')
    expect(formatTrackPosition(3, 0)).toBe('Faixa 3')
    for (const n of [0, -1, 1.5, NaN, '3', undefined, null]) expect(formatTrackPosition(n, 12)).toBeNull()
  })

  it('compareReleaseDesc ordena do mais recente, ausentes por último, parciais ok', () => {
    const dates = [undefined, '1999', '2020-05-01', 'lixo', '2020-05', '2021', '2020-05-17']
    expect([...dates].sort(compareReleaseDesc)).toEqual([
      '2021',
      '2020-05-17',
      '2020-05-01',
      '2020-05',
      '1999',
      'lixo',
      undefined,
    ])
  })
})
