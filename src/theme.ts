/**
 * Look: ☀️ Light (washi cream + rose, the original) or 🌙 Dark ("Japan Fam 2026·27" card: navy, gold, red).
 * Choice per phone: 'auto' (default) follows the phone's own light/dark setting, live; 'light'/'dark' pin it.
 * Applied as <html data-theme="dark">; colours live in index.css.
 */
export type Theme = 'light' | 'dark'
export type ThemeChoice = 'auto' | Theme
const KEY = 'japanfam.theme'
const BAR: Record<Theme, string> = { light: '#fbf7f0', dark: '#0f1a33' }
const listeners = new Set<() => void>()

const readChoice = (): ThemeChoice => {
  try { const v = localStorage.getItem(KEY); return v === 'dark' || v === 'light' ? v : 'auto' } catch { return 'auto' }
}
let choice: ThemeChoice = readChoice()
const phoneQuery = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null)
const phoneIsDark = () => !!phoneQuery()?.matches

/** The look actually showing right now. */
export const getTheme = (): Theme => (choice === 'auto' ? (phoneIsDark() ? 'dark' : 'light') : choice)
export const getThemeChoice = () => choice

function apply() {
  if (typeof document === 'undefined') return
  const t = getTheme(), root = document.documentElement
  if (t === 'dark') root.dataset.theme = 'dark'; else delete root.dataset.theme
  root.style.colorScheme = t
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', BAR[t]))
}
const changed = () => { apply(); listeners.forEach((f) => f()) }

export function setThemeChoice(c: ThemeChoice) {
  choice = c
  try { if (c === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, c) } catch { /* ignore */ }
  changed()
}
/** Quick switch (face menu): pins the opposite of what's showing. */
export const setTheme = (t: Theme) => setThemeChoice(t)
export const onTheme = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }

/** Call once at start-up, before the first render. Also follows the phone when it flips (e.g. at sunset). */
export function installTheme() {
  apply()
  phoneQuery()?.addEventListener?.('change', () => { if (choice === 'auto') changed() })
}
