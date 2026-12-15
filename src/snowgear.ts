/** 🏂 GALA Yuzawa rental (FISCHER SNOW BASE), season 2026-27. Prices/sizes from gala.co.jp/winter/rental, checked 15 Dec 2026. Re-check before booking. */
export type Activity = 'snowboard' | 'ski' | 'none' | 'undecided'
export interface SnowGear {
  member_id: string; activity: Activity; mode: 'set' | 'separate'; items: string[]; wear: boolean; goggles: boolean; helmet: boolean
  days: 1 | 2; height_cm: number | null; boot_cm: number | null; shoe_size: string | null; length_cm: number | null; wear_size: string | null; notes: string | null
  updated_by?: string | null; updated_at?: string
}
export const GALA_URL = 'https://gala.co.jp/winter/rental/?wovn=en'
export const blankGear = (member_id: string): SnowGear => ({ member_id, activity: 'undecided', mode: 'set', items: [], wear: false, goggles: false, helmet: false, days: 1, height_cm: null, boot_cm: null, shoe_size: null, length_cm: null, wear_size: null, notes: null })

// ¥ per day: [adult/middle school+, elementary and under]
export const PRICE = {
  set: [6500, 4000], single: [4000, 2500], wear: [5500, 3000], goggles: [1800, 1800], helmet: [2300, 2300], pickupBox: 1000,
} as const

const range = (a: number, b: number, step: number) => Array.from({ length: Math.round((b - a) / step) + 1 }, (_, i) => +(a + i * step).toFixed(1))
export const SIZES = {
  bootAdult: { ski: range(22.5, 33.5, 0.5), snowboard: range(22.5, 31.5, 0.5) },
  bootChild: { ski: range(15, 24, 0.5), snowboard: range(17, 22, 0.5) },
  lengthAdult: { ski: [145, 155, 165], snowboard: [135, 145, 155, 165] },
  lengthChild: { ski: range(70, 140, 10), snowboard: range(90, 130, 10) },
  wearAdult: ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'],
  wearChild: ['100', '110', '120', '130', '140'],
}

/** Estimated rental cost in ¥ (excludes the ¥1,000 pick-up-box fee). */
export function cost(g: SnowGear, child: boolean): number {
  if (g.activity === 'none' || g.activity === 'undecided') return 0
  const i = child ? 1 : 0
  let day = g.mode === 'set' ? PRICE.set[i] : g.items.length * PRICE.single[i]
  if (g.wear) day += PRICE.wear[i]
  if (g.goggles) day += PRICE.goggles[i]
  if (g.helmet) day += PRICE.helmet[i]
  return day * g.days
}
export const yen = (n: number) => `¥${n.toLocaleString('en-US')}`

/** One-line description of a person's order, for the order sheet / copy-to-clipboard. */
export function describe(g: SnowGear): string {
  if (g.activity === 'none') return 'Not renting (not on the snow)'
  if (g.activity === 'undecided') return 'Not decided yet'
  const a = g.activity === 'ski' ? 'Ski' : 'Snowboard'
  const main = g.activity === 'ski' ? 'skis' : 'board'
  const parts: string[] = []
  if (g.mode === 'set') parts.push(`${a} set (${g.activity === 'ski' ? 'skis, boots, poles' : 'board, boots'})`)
  else parts.push(a + ': ' + ([g.items.includes('main') && main, g.items.includes('boots') && 'boots'].filter(Boolean).join(' + ') || 'no items picked'))
  if (g.wear) parts.push('wear (jacket + pants)')
  if (g.goggles) parts.push('goggles')
  if (g.helmet) parts.push('helmet')
  const sz = [g.height_cm && `${g.height_cm} cm tall`, g.boot_cm && `boots ${g.boot_cm} cm${g.shoe_size ? ' (' + shoeLabel(g.shoe_size) + ')' : ''}`, g.length_cm && `${main} ${g.length_cm} cm`, g.wear_size && `wear ${g.wear_size}`].filter(Boolean)
  return `${parts.join(', ')} · 1 day${sz.length ? ' · ' + sz.join(', ') : ''}${g.notes ? ' · "' + g.notes + '"' : ''}`
}

/** Who answers for whom (first names, lower case). Anyone grown-up can still edit anyone's row; this just points the right parent at the right kid. */
export const GUARDIANS: Record<string, string[]> = { yahya: ['latiefa'], yusra: ['latiefa'], ziya: ['khadeeja', 'imraan'], burooj: ['naasir', 'yumna'] }
const first = (m: { name: string }) => m.name.trim().split(/\s+/)[0].toLowerCase()
export const guardiansOf = <M extends { name: string }>(kid: M, members: M[]): M[] => members.filter((x) => (GUARDIANS[first(kid)] ?? []).includes(first(x)))
export const kidsOf = <M extends { name: string }>(parent: M, members: M[]): M[] => members.filter((k) => (GUARDIANS[first(k)] ?? []).includes(first(parent)))
export const answered = (r: SnowGear | null | undefined): boolean => !!r && r.activity !== 'undecided'

/** Price list for the ℹ️ panel (¥ per day, 2026-27): [label, adult, child|null (same for everyone)] */
export const PRICE_LIST: { group: string; rows: [string, number, number | null][] }[] = [
  { group: 'Sets', rows: [['Snowboard set (board + boots)', 6500, 4000], ['Ski set (skis + boots + poles)', 6500, 4000], ['Wear set (jacket + pants)', 5500, 3000]] },
  { group: 'Single items', rows: [['Skis / ski boots', 4000, 2500], ['Snowboard / snowboard boots', 4000, 2500], ['Goggles', 1800, null], ['Helmet', 2300, null], ['Snow boots', 1800, null], ['Sled', 2500, null]] },
  { group: 'Extras', rows: [['Skip-the-queue pick-up box (per person)', 1000, null], ['Switch ski ↔ snowboard (once)', 1000, null]] },
  { group: 'Buy there (not rented)', rows: [['Gloves', 1500, null], ['Beanie', 1500, null], ['Neck tube', 2500, null]] },
]

/** Rows for the CSV the family sends to whoever books: one row per person, then a totals row. Text cells that look like formulas get a leading apostrophe. */
export function exportRows<M extends { id: string; name: string; nickname: string | null; grp: string }>(members: M[], rows: SnowGear[]): Record<string, unknown>[] {
  const safe = (t: string | null) => (t && /^[=+\-@\t\r]/.test(t) ? "'" + t : t ?? '')
  const yn = (b: boolean) => (b ? 'Yes' : 'No')
  let total = 0, renting = 0
  const out = members.map((m) => {
    const r = rows.find((x) => x.member_id === m.id)
    const child = m.grp === 'kid'
    const go = !!r && (r.activity === 'ski' || r.activity === 'snowboard')
    const price = go ? cost(r!, child) : 0
    if (go) { total += price; renting++ }
    const set = go && r!.mode === 'set'
    const sep = go && r!.mode === 'separate'
    const main = r?.activity === 'ski' ? 'Skis' : 'Snowboard'
    return {
      'Name': m.nickname?.trim() || m.name,
      'Age group': child ? 'Child (elementary & under)' : 'Adult / middle school+',
      'Status': go ? 'Renting' : r?.activity === 'none' ? 'Not renting' : 'Not answered',
      'Ski or snowboard': go ? (r!.activity === 'ski' ? 'Ski' : 'Snowboard') : '',
      'Set or separate': go ? (set ? 'Set' : 'Separate items') : '',
      [`Skis / board`]: go ? yn(set || (sep && r!.items.includes('main'))) : '',
      'Boots': go ? yn(set || (sep && r!.items.includes('boots'))) : '',
      'Jacket + pants': go ? yn(r!.wear) : '',
      'Goggles': go ? yn(r!.goggles) : '',
      'Helmet': go ? yn(r!.helmet) : '',
      'Height (cm)': go ? r!.height_cm ?? '' : '',
      'Shoe size': go && r!.shoe_size ? shoeLabel(r!.shoe_size) : '',
      'Boot size (cm)': go ? r!.boot_cm ?? '' : '',
      [`${main} length (cm)`]: go ? r!.length_cm ?? '' : '',
      'Clothing size': go ? r!.wear_size ?? '' : '',
      'Notes': go || r ? safe(r?.notes ?? null) : '',
      'Days': go ? 1 : '',
      'Est. price (¥)': go ? price : '',
    }
  })
  // two different length headers (Ski / Snowboard) would make ragged columns: normalise to one header
  const norm = out.map((o) => {
    const e: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(o)) e[/ length \(cm\)$/.test(k) ? 'Ski / board length (cm)' : k] = v
    return e
  })
  const blank: Record<string, unknown> = Object.fromEntries(Object.keys(norm[0] ?? {}).map((k) => [k, '']))
  norm.push({ ...blank, 'Name': 'TOTAL', 'Status': `${renting} renting`, 'Est. price (¥)': total })
  return norm
}

// ── Shoe sizes: people know their UK (South African) size, GALA wants boot size in cm. ──
// Codes: W5.5 = women's UK 5.5, M9 = men's UK 9, C10 = kids' UK child 10, Y2 = kids' UK youth 2.
export type ShoeGroup = 'W' | 'M' | 'K'
const seq = (a: number, b: number, step: number) => range(a, b, step)
export const SHOE_CODES: Record<ShoeGroup, string[]> = {
  W: seq(3, 10, 0.5).map((n) => 'W' + n),
  M: seq(6, 13, 0.5).map((n) => 'M' + n),
  K: [...seq(8, 13, 1).map((n) => 'C' + n), ...seq(1, 5, 1).map((n) => 'Y' + n)],
}
export const shoeGroupOf = (code: string | null): ShoeGroup | null => (!code ? null : code[0] === 'W' ? 'W' : code[0] === 'M' ? 'M' : 'K')
const footCm = (code: string): number => {
  const n = Number(code.slice(1)); const u = code[0] === 'C' ? n - 13.33 : n  // UK sizes run on one scale: child 13 is followed by 1
  return ((u + 25) / 3) * 2.54 - 1.5
}
/** GALA boot size (cm, 0.5 steps, rounded up) for a shoe code, kept inside GALA's range for the item. */
export function bootCmFor(code: string, activity: 'ski' | 'snowboard', child: boolean): number {
  const list = (child ? SIZES.bootChild : SIZES.bootAdult)[activity]
  const cm = Math.ceil(footCm(code) * 2) / 2
  return Math.min(list[list.length - 1], Math.max(list[0], cm))
}
export function shoeLabel(code: string, long = true): string {
  const eu = Math.round((footCm(code) + 1.5) * 1.5)
  const n = code.slice(1)
  const uk = code[0] === 'C' ? `UK child ${n}` : `UK ${n}`
  const who = code[0] === 'W' ? "Women's" : code[0] === 'M' ? "Men's" : 'Kids'
  return long ? `${who} ${uk} · EU ${eu}` : `${uk} · EU ${eu}`
}
