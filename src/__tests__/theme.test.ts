import { describe, expect, it, vi, beforeEach } from 'vitest'

function setup(phoneDark: boolean, stored?: string) {
  vi.resetModules()
  const store: Record<string, string> = stored ? { 'japanfam.theme': stored } : {}
  vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v }, removeItem: (k: string) => { delete store[k] } })
  vi.stubGlobal('window', { matchMedia: () => ({ matches: phoneDark, addEventListener: () => {} }) })
  return { store, load: () => import('../theme') }
}

describe('theme choice', () => {
  beforeEach(() => vi.unstubAllGlobals())
  it('defaults to auto and follows the phone', async () => {
    const t = await setup(true).load()
    expect(t.getThemeChoice()).toBe('auto')
    expect(t.getTheme()).toBe('dark')
    const l = await setup(false).load()
    expect(l.getTheme()).toBe('light')
  })
  it('a saved choice beats the phone, and auto clears it', async () => {
    const { store, load } = setup(true, 'light')
    const t = await load()
    expect(t.getTheme()).toBe('light')
    t.setThemeChoice('auto')
    expect(store['japanfam.theme']).toBeUndefined()
    expect(t.getTheme()).toBe('dark')
  })
})
