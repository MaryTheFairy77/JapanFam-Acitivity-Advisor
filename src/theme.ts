/**
 * Look: ☀️ Light (washi cream + rose, the original) or 🌙 Dark ("Japan Fam 2026·27" card: navy, gold, red).
 * Saved per phone. Applied as <html data-theme="dark">; colours live in index.css.
 */
export type Theme = 'light' | 'dark'
const KEY = 'japanfam.theme'
const BAR: Record<Theme, string> = { light: '#fbf7f0', dark: '#0f1a33' }
const listeners = new Set<() => void>()

const read = (): Theme => { try { return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light' } catch { return 'light' } }
let theme: Theme = read()

function apply() {
  const root = document.documentElement
  if (theme === 'dark') root.dataset.theme = 'dark'; else delete root.dataset.theme
  root.style.colorScheme = theme
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', BAR[theme]))
}

export const getTheme = () => theme
export function setTheme(t: Theme) {
  theme = t
  try { localStorage.setItem(KEY, t) } catch { /* ignore */ }
  apply()
  listeners.forEach((f) => f())
}
export const onTheme = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }
/** Call once at start-up, before the first render. */
export const installTheme = () => apply()
