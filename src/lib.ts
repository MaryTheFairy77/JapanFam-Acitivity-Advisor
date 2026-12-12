import { getTheme } from './theme'
import { createClient } from '@supabase/supabase-js'

// The publishable key is safe to ship in the browser (access is controlled by RLS).
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? 'https://bbquqkxsggzzbzocsias.supabase.co'
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_qhxAf2IcE5hycZoSZNgl6w_o6yRei3f'

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

export type Kind = 'restaurant' | 'activity'
export type HotelId = 'osaka' | 'toranomon' | 'jw_tokyo'
export type Region = 'kansai' | 'kanto'
/** Fields filled automatically (shown with a yellow ✨ until a person types over them). */
export type AutoField = 'pin' | 'nearest_hotels' | 'travel' | 'website_url' | 'halal' | 'price' | 'wait' | 'maps_url'

export type Group = 'adult' | 'teen' | 'kid'
export interface Member { id: string; name: string; nickname: string | null; emoji: string; avatar_bg?: string | null; grp: Group; is_admin: boolean; created_at: string }
/** Pastel circle behind each avatar emoji (members pick one on their profile). */
export const PASTELS = ['#fde2e4', '#ffe5d0', '#fff1c1', '#d8f3dc', '#ccfbf1', '#dbeafe', '#e9d5ff', '#f5f5f4']
export const avatarBg = (m: Pick<Member, 'id' | 'avatar_bg'>) => m.avatar_bg && PASTELS.includes(m.avatar_bg) ? m.avatar_bg
  : PASTELS[[...m.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % (PASTELS.length - 1)]
export interface Attendee { member_id: string; place_id: string }
export const displayName = (m: Pick<Member, 'name' | 'nickname'>) => m.nickname?.trim() || m.name
export const GROUPS: { key: Group; label: string; one: string; many: string }[] = [
  { key: 'adult', label: 'Adults', one: 'adult', many: 'adults' },
  { key: 'teen', label: 'Teens', one: 'teen', many: 'teens' },
  { key: 'kid', label: 'Kids', one: 'kid', many: 'kids' },
]
export const EMOJIS = ['🌸', '🍣', '🍜', '🍡', '🍵', '🗻', '⛩️', '🎎', '🐼', '🦊', '🐱', '🐰', '🐥', '🐉', '🦖', '🎮', '🌙', '🪷', '🌺', '🎌', '🐟', '🍙', '🧋', '🎏']

/** Make sure this device has an (anonymous) session — needed for the family-code gate. */
export async function ensureSession() {
  const { data } = await supabase.auth.getSession()
  if (data.session) return null
  const { error } = await supabase.auth.signInAnonymously()
  return error ? error.message : null
}
/** Has this phone joined the family? Remembered on the phone so the app still opens offline. */
export async function isFamily() {
  const KEY = 'japanfam.joined'
  const remembered = () => { try { return localStorage.getItem(KEY) === '1' } catch { return false } }
  let session = null
  try { session = (await supabase.auth.getSession()).data.session } catch { /* offline token refresh */ }
  if (!session) return !navigator.onLine && remembered()
  try {
    const { data, error } = await supabase.rpc('is_family')
    if (!error) { try { localStorage.setItem(KEY, data === true ? '1' : '0') } catch { /* ignore */ } return data === true }
  } catch { /* offline */ }
  return remembered()
}
export interface Vote { member_id: string; place_id: string }
export interface Place {
  id: string
  kind: Kind
  name: string
  description: string | null
  price_jpy: number | null
  halal: string | null
  nearest_hotels: HotelId[]
  travel_text: string | null
  travel_minutes: number | null
  wait_text: string | null
  wait_minutes: number | null
  long_line: string | null
  taste: 'sweet' | 'savory' | 'both' | null
  maps_url: string | null
  website_url: string | null
  image_url: string | null
  auto_fields: AutoField[]
  auto_sources: string | null
  category: Category | null
  /** ☀️ takes the whole day (theme park / day trip): planner plans it alone, food = supper after Maghrib */
  full_day: boolean
  lat: number | null
  lng: number | null
  visit_minutes: number | null
  visited: boolean
  visited_at: string | null
  created_by: string | null
  /** people who suggested the same idea: credited + can edit like the creator */
  co_owners: string[]
  /** 📍 extra locations of the same place (a chain): every one gets a map pin; lat/lng = the one closest to a hotel */
  branches?: PlaceBranch[] | null
  created_at: string
}

export const HOTELS: Record<HotelId, { name: string; short: string; city: string; region: Region; lat: number; lng: number; maps: string }> = {
  osaka: {
    name: 'The Osaka Station Hotel (Marriott)', short: 'Osaka Station', city: 'Osaka', region: 'kansai',
    lat: 34.7029, lng: 135.4951,
    maps: 'https://www.google.com/maps/search/?api=1&query=The+Osaka+Station+Hotel+Autograph+Collection',
  },
  toranomon: {
    name: 'Hotel Toranomon Hills (Hyatt)', short: 'Toranomon Hills', city: 'Tokyo', region: 'kanto',
    lat: 35.6671, lng: 139.7496,
    maps: 'https://www.google.com/maps/search/?api=1&query=Hotel+Toranomon+Hills+Unbound+Collection+by+Hyatt',
  },
  jw_tokyo: {
    name: 'JW Marriott Hotel Tokyo', short: 'JW Tokyo', city: 'Tokyo', region: 'kanto',
    lat: 35.6362, lng: 139.7403,
    maps: 'https://www.google.com/maps/search/?api=1&query=JW+Marriott+Hotel+Tokyo',
  },
}
export const HOTEL_IDS = Object.keys(HOTELS) as HotelId[]

/**
 * Where we sleep each night (checked with Maryam 14 Nov 2026; Osaka check-out moved to 4 Jan on 22 Nov). Dates are Japan dates, 'YYYY-MM-DD'.
 * Tokyo (Toranomon) 26–28 Dec · Osaka 29 Dec – 3 Jan · Tokyo (JW) 4–7 Jan · fly home 8 Jan.
 */
export const STAYS: { hotel: HotelId; checkIn: string; checkOut: string }[] = [
  { hotel: 'toranomon', checkIn: '2026-12-26', checkOut: '2026-12-29' },
  { hotel: 'osaka', checkIn: '2026-12-29', checkOut: '2027-01-04' },
  { hotel: 'jw_tokyo', checkIn: '2027-01-04', checkOut: '2027-01-08' },
]
/** One entry per trip day, 26 Dec → 8 Jan. Moving days have `from` (morning hotel) + `hotel` (night hotel); the last day has no night. */
export type TripDay = { date: string; hotel: HotelId | null; from: HotelId | null; moving: boolean; last: boolean }
export function tripDays(): TripDay[] {
  const out: TripDay[] = []
  const nightAt = (d: string) => STAYS.find((s) => d >= s.checkIn && d < s.checkOut)?.hotel ?? null
  const start = new Date(STAYS[0].checkIn + 'T00:00:00Z'), end = new Date(STAYS[STAYS.length - 1].checkOut + 'T00:00:00Z')
  for (let t = start.getTime(); t <= end.getTime(); t += 864e5) {
    const date = new Date(t).toISOString().slice(0, 10)
    const prev = new Date(t - 864e5).toISOString().slice(0, 10)
    const hotel = nightAt(date), from = nightAt(prev)
    out.push({ date, hotel, from, moving: from != null && hotel != null && from !== hotel, last: hotel == null })
  }
  return out
}

export const REGIONS: Record<Region, { label: string; center: [number, number]; zoom: number }> = {
  kansai: { label: 'Osaka & Kyoto', center: [34.75, 135.55], zoom: 10 },
  kanto: { label: 'Tokyo & Fuji', center: [35.6, 139.5], zoom: 9 },
}

export const HALAL_OPTIONS = ['Halal certified', 'Muslim friendly', 'Pork-free', 'Not halal', 'Unknown'] as const

// Rough conversion for display only — tweak as the rate moves.
export const ZAR_PER_JPY = 0.12

export const fmtYen = (n: number | null) => (n == null ? '—' : n === 0 ? 'Free' : `¥${n.toLocaleString()}`)
export const fmtZar = (n: number | null) => (n == null ? '' : `≈ R${Math.round(n * ZAR_PER_JPY).toLocaleString()}`)
export const fmtMin = (n: number | null) => {
  if (n == null) return '—'
  if (n < 60) return `${n} min`
  const h = Math.floor(n / 60), m = n % 60
  return m ? `${h}h ${m}m` : `${h}h`
}

/** "1 hr 42 min drive" → 102, "~60-90 min" → 75 (midpoint). */
export function parseMinutes(s: string): number | null {
  const t = s.toLowerCase()
  const hr = t.match(/(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour)/)
  const range = t.match(/(\d+)\s*[-–]\s*(\d+)\s*(m|min)/)
  const min = t.match(/(\d+)\s*(m|min)/)
  let total = 0, found = false
  if (hr) { total += parseFloat(hr[1]) * 60; found = true }
  if (range) { total += (parseInt(range[1]) + parseInt(range[2])) / 2; found = true }
  else if (min) { total += parseInt(min[1]); found = true }
  return found ? Math.round(total) : null
}

/** Pull coordinates out of a full Google Maps URL (…!3dLAT!4dLNG or …@LAT,LNG). */
export function parseLatLng(url: string): { lat: number; lng: number } | null {
  const pin = url.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/)
  if (pin) return { lat: +pin[1], lng: +pin[2] }
  const at = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)
  if (at) return { lat: +at[1], lng: +at[2] }
  const q = url.match(/[?&](?:q|query)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/)
  if (q) return { lat: +q[1], lng: +q[2] }
  return null
}

/** Great-circle distance in km. */
export function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371, toR = Math.PI / 180
  const dLat = (b.lat - a.lat) * toR, dLng = (b.lng - a.lng) * toR
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/**
 * Rough door-to-door estimate in Japan:
 * walk ≤1.2 km at ~13 min/km, otherwise train ≈ 12 min overhead + 2.2 min/km (roads wind, so ×1.3).
 */
export function estimateTravel(distKm: number): { minutes: number; text: string } {
  if (distKm <= 1.2) {
    const m = Math.max(2, Math.round(distKm * 13))
    return { minutes: m, text: `~${m} min walk (est.)` }
  }
  const m = Math.round(12 + distKm * 1.3 * 2.2)
  return { minutes: m, text: `~${fmtMin(m)} by train/car (est., ${distKm.toFixed(1)} km)` }
}

/**
 * Long trips go by train between big stations, so a straight-line guess is far too slow (Osaka → Kiyomizu came out 2h12).
 * For trips over 20 km: local leg to the nearest hub + the real train time + local leg at the other end (whichever is fastest).
 * Train times (Nov 2026): Osaka–Kyoto JR Special Rapid 29 min, Osaka–Nara JR 50, Kyoto–Nara Kintetsu 45,
 * Shinjuku–Kawaguchiko Fuji Excursion 1h55, Tokyo–Shinjuku 15; +8 min for buying tickets / waiting.
 */
const HUBS = {
  osaka: { lat: 34.7025, lng: 135.4959 }, kyoto: { lat: 34.9858, lng: 135.7588 }, nara: { lat: 34.6809, lng: 135.8197 },
  shinjuku: { lat: 35.6896, lng: 139.7006 }, tokyo: { lat: 35.6812, lng: 139.7671 }, kawaguchiko: { lat: 35.4985, lng: 138.769 },
} as const
type Hub = keyof typeof HUBS
const RAIL: [Hub, Hub, number][] = [['osaka', 'kyoto', 29], ['osaka', 'nara', 50], ['kyoto', 'nara', 45], ['shinjuku', 'kawaguchiko', 115], ['tokyo', 'shinjuku', 15], ['tokyo', 'kawaguchiko', 130]]
const railMin = (a: Hub, b: Hub) => a === b ? 0 : RAIL.find(([x, y]) => (x === a && y === b) || (x === b && y === a))?.[2]
export function travelBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): { minutes: number; text: string } {
  const d = km(a, b)
  const direct = estimateTravel(d)
  if (d <= 20) return direct
  let best = direct.minutes
  const hubs = Object.keys(HUBS) as Hub[]
  for (const ha of hubs) {
    const da = km(a, HUBS[ha]); if (da > 15) continue
    for (const hb of hubs) {
      const db = km(b, HUBS[hb]); if (db > 15) continue
      const r = railMin(ha, hb); if (r == null) continue
      const t = estimateTravel(da).minutes + r + 8 + estimateTravel(db).minutes
      if (t < best) best = t
    }
  }
  return best < direct.minutes ? { minutes: best, text: `~${fmtMin(best)} by train (est., ${d.toFixed(0)} km)` } : direct
}

export function nearestHotel(p: { lat: number | null; lng: number | null }) {
  if (p.lat == null || p.lng == null) return null
  return HOTEL_IDS
    .map((id) => ({ id, km: km(p as { lat: number; lng: number }, HOTELS[id]) }))
    .sort((a, b) => a.km - b.km)[0]
}

export const regionOf = (p: { lng: number | null; nearest_hotels?: HotelId[] }): Region | null =>
  p.lng != null ? (p.lng < 137 ? 'kansai' : 'kanto')
  : p.nearest_hotels?.length ? HOTELS[p.nearest_hotels[0]].region : null

/** Fields still worth filling in (used for the "needs info" nudges). */
export function missingFields(p: Place): string[] {
  const m: string[] = []
  if (p.price_jpy == null) m.push('price')
  if (p.travel_minutes == null) m.push('travel time')
  if (p.wait_minutes == null && !p.wait_text) m.push('wait')
  if (p.lat == null) m.push('map pin')
  if (!p.maps_url) m.push('Maps link')
  if (p.kind === 'restaurant' && (!p.halal || p.halal === 'Unknown')) m.push('halal status')
  if (p.kind === 'restaurant' && !p.taste) m.push('sweet/savoury')
  return m
}

export const halalTone = (h: string | null) =>
  h === 'Halal certified' ? 'bg-emerald-100 text-emerald-800'
  : h === 'Muslim friendly' ? 'bg-teal-100 text-teal-800'
  : h === 'Pork-free' ? 'bg-amber-100 text-amber-800'
  : h === 'Not halal' ? 'bg-rose-100 text-rose-800'
  : 'bg-stone-100 text-stone-600'

export function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return
  const cols = Object.keys(rows[0])
  const esc = (v: unknown) => {
    const s = v == null ? '' : Array.isArray(v) ? v.join('; ') : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = '﻿' + [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = filename
  a.click()
  URL.revokeObjectURL(a.href)
}

/** Only allow plain web links in hrefs (blocks javascript:/data: links). */
export const safeUrl = (u: string | null | undefined) => (u && /^https?:\/\//i.test(u.trim()) ? u.trim() : undefined)

/** Tidy a typed link: add https:// if missing. Returns null for empty, false if it isn't a usable web link. */
export function normalizeUrl(u: string): string | null | false {
  const t = u.trim()
  if (!t) return null
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`
  try {
    const url = new URL(withScheme)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : false
  } catch { return false }
}

/** Trip-planner code, kept in memory only for this session (never saved on the phone). */
let plannerCode: string | null = null
export const getPlannerCode = () => plannerCode
export const setPlannerCode = (c: string | null) => { plannerCode = c }

export const LIMITS = { name: 120, description: 500, short: 200, longLine: 300, url: 2000, nickname: 20 } as const

// ── Photos ─────────────────────────────────────────────
export const PHOTO_BUCKET = 'place-photos'
export const isStoragePhoto = (u: string | null | undefined): u is string => !!u && u.startsWith('storage:')

/** Shrink a phone photo to ≤1280px JPEG (keeps uploads small and strips EXIF/location data). */
export async function compressImage(file: File, max = 1280): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale)
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Could not read that photo'))), 'image/jpeg', 0.82))
}

/** Upload → returns the value to store in places.image_url ("storage:<path>"). */
export async function uploadPhoto(file: File): Promise<string> {
  const blob = await compressImage(file)
  if (blob.size > 3 * 1024 * 1024) throw new Error('Photo is too big, even after shrinking')
  const path = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: false })
  if (error) throw error
  return `storage:${path}`
}

export async function claimMember(id: string) {
  await supabase.rpc('claim_member', { member: id })
}

// ── Comparative tints ──────────────────────────────────
/** Where `v` sits among `all` (0 = cheapest/shortest, 1 = priciest/longest), or null if not comparable. */
export function rankOf(v: number | null | undefined, all: number[]): number | null {
  if (v == null || all.length < 2) return null
  const below = all.filter((x) => x < v).length, equal = all.filter((x) => x === v).length
  return (below + (equal - 1) / 2) / (all.length - 1)
}

/** Soft pastel wash: green (low) → neutral cream (middle) → pink-red (high). Only a tint, to stay on theme. */
export function tint(r: number | null): { bg: string; fg: string } {
  const dark = getTheme() === 'dark' // 🌙 navy versions of the same green → neutral → red scale
  if (r == null) return dark ? { bg: '#1e2c4e', fg: '#f3ead8' } : { bg: '#faf8f5', fg: '#1f1a17' }
  const lerp = (a: number, b: number, t: number) => Math.round(a + (b - a) * t)
  const lo = dark ? [22, 70, 62] : [226, 244, 233], mid = dark ? [30, 44, 78] : [250, 247, 241], hi = dark ? [92, 34, 58] : [253, 228, 230] // #e2f4e9 · #faf7f1 · #fde4e6
  const [a, b, t] = r < 0.5 ? [lo, mid, r / 0.5] : [mid, hi, (r - 0.5) / 0.5]
  const c = a.map((x, i) => lerp(x, b[i], t))
  const fg = dark ? (r < 0.34 ? '#8ee6b4' : r > 0.66 ? '#ffa3ae' : '#f3ead8') : (r < 0.34 ? '#1f6b45' : r > 0.66 ? '#9f1d2c' : '#1f1a17')
  return { bg: `rgb(${c.join(',')})`, fg }
}

/** Things to do are either 🎢 activities or 🛍 shopping (separate sub-tabs under "Do"). */
export type Category = 'activity' | 'shopping'
export const CATEGORIES: Record<Category, { emoji: string; label: string; one: string }> = {
  activity: { emoji: '🎢', label: 'Activities', one: 'activity' },
  shopping: { emoji: '🛍️', label: 'Shopping', one: 'shop' },
}
export const CATEGORY_IDS = Object.keys(CATEGORIES) as Category[]
/** Which Do sub-tab a place belongs to (anything not shopping is an activity). */
export const catOf = (p: Pick<Place, 'category'>): Category => (p.category === 'shopping' ? 'shopping' : 'activity')

export const isKid = (m: Pick<Member, 'grp'>) => m.grp === 'kid'

// ── Free look-up (OpenStreetMap / Nominatim) ───────────
export interface Lookup { lat: number; lng: number; label: string; website?: string; halal?: string }

/** Find a place in Japan by name. Also picks up the website and halal tags when OpenStreetMap has them. */
export async function lookupPlace(name: string, cityHint?: string): Promise<Lookup | null> {
  const tries = cityHint ? [`${name}, ${cityHint}`, name] : [name]
  for (const q of tries) {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=jp&extratags=1&q=${encodeURIComponent(q)}`)
    if (!res.ok) continue
    const [hit] = await res.json()
    if (!hit) continue
    const tags: Record<string, string> = hit.extratags ?? {}
    const web = safeUrl(tags.website ?? tags['contact:website'])
    const diet = tags['diet:halal']
    return {
      lat: +hit.lat, lng: +hit.lon, label: String(hit.display_name ?? '').split(',').slice(0, 2).join(','),
      website: web, halal: diet === 'only' ? 'Halal certified' : diet === 'yes' ? 'Muslim friendly' : undefined,
    }
  }
  return null
}

export interface PlaceBranch { lat: number; lng: number; area: string }
/** Trip areas for multi-branch search (Maryam, 17 Nov 2026): only Tokyo and Osaka/Kyoto. viewbox = left,top,right,bottom. */
export const SEARCH_AREAS = [
  { id: 'tokyo', label: 'Tokyo', box: '139.55,35.85,139.95,35.55' },
  { id: 'kansai', label: 'Osaka / Kyoto', box: '135.25,35.1,135.85,34.55' },
] as const
export interface Branch extends Lookup { id: string; name: string; area: string; hotel: HotelId; km: number }

const latin = (x?: string) => (x && /^[\x00-\u024f\s.'’-]+$/.test(x) ? x : undefined)
/**
 * 🔎 Every branch of a chain (e.g. "Round1") in Tokyo + Osaka/Kyoto, closest to one of our hotels first.
 * Extra words that stop OpenStreetMap matching ("round1 gaming arena") are dropped from the end until something is found.
 * Nominatim's free-use rule: max 1 request a second, so searches are spaced out.
 */
export async function searchBranches(text: string): Promise<Branch[]> {
  const words = text.trim().split(/\s+/).filter(Boolean)
  for (let n = words.length; n >= 1; n--) {
    const q = words.slice(0, n).join(' ')
    if (n < words.length && q.length < 3) break
    const hits: Branch[] = []
    for (const [i, a] of SEARCH_AREAS.entries()) {
      if (i || n < words.length) await new Promise((r) => setTimeout(r, 1100))
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=40&countrycodes=jp&bounded=1&viewbox=${a.box}` +
        `&namedetails=1&addressdetails=1&extratags=1&accept-language=en&q=${encodeURIComponent(q)}`)
      if (!res.ok) continue
      for (const h of await res.json()) {
        if (['highway', 'boundary', 'place', 'landuse', 'railway', 'waterway', 'natural'].includes(h.category)) continue
        const ad = h.address ?? {}, nd = h.namedetails ?? {}, tags: Record<string, string> = h.extratags ?? {}
        const area = [ad.city_district, ad.suburb, ad.quarter, ad.neighbourhood, ad.city, ad.town].map(latin).find(Boolean) ?? a.label
        const at = { lat: +h.lat, lng: +h.lon }
        const best = HOTEL_IDS.map((id) => ({ id, km: km(at, HOTELS[id]) })).sort((x, y) => x.km - y.km)[0]
        const diet = tags['diet:halal']
        hits.push({ id: `${h.osm_type}${h.osm_id}`, name: latin(nd['name:en']) ?? latin(h.name) ?? latin(nd.brand_en ?? nd['brand:en']) ?? h.name ?? q,
          area, ...at, label: area, hotel: best.id, km: best.km, website: safeUrl(tags.website ?? tags['contact:website']),
          halal: diet === 'only' ? 'Halal certified' : diet === 'yes' ? 'Muslim friendly' : undefined,
          building: h.category === 'building' } as Branch & { building: boolean })
      }
    }
    // the same place is often in OpenStreetMap twice (the building + the business): keep one within 150 m
    const out: Branch[] = []
    for (const b of hits.sort((x, y) => Number((x as { building?: boolean }).building) - Number((y as { building?: boolean }).building)))
      if (!out.some((o) => km(o, b) < 0.15)) out.push(b)
    if (out.length) return out.sort((x, y) => x.km - y.km)
  }
  return []
}

// ── Estimates for empty numbers (never stored; shown yellow) ──
export interface Estimates { price: Record<Kind, number>; wait: Record<Kind, number>; visit: Record<Kind, number> }
const median = (xs: number[]) => {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b), m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2)
}
/** Family's typical value per kind (median of what people entered), with sensible fallbacks. */
export function estimates(places: Place[]): Estimates {
  const by = (kind: Kind, k: 'price_jpy' | 'wait_minutes' | 'visit_minutes') =>
    median(places.filter((p) => p.kind === kind && p[k] != null).map((p) => p[k] as number))
  return {
    price: { restaurant: by('restaurant', 'price_jpy') ?? 2000, activity: by('activity', 'price_jpy') ?? 3000 },
    wait: { restaurant: by('restaurant', 'wait_minutes') ?? 15, activity: by('activity', 'wait_minutes') ?? 30 },
    visit: { restaurant: by('restaurant', 'visit_minutes') ?? 60, activity: by('activity', 'visit_minutes') ?? 120 },
  }
}
/**
 * Same place with empty wait/visit filled from estimates — for stats, tints and the planner.
 * PRICE IS NEVER GUESSED: an unknown price stays null and is shown as "❓ unknown" everywhere.
 */
export const withEstimates = (p: Place, e: Estimates): Place => ({
  ...p,
  travel_minutes: p.travel_minutes ?? travelFromPin(p)?.minutes ?? null, // distance-based, not averaged
  wait_minutes: p.wait_minutes ?? e.wait[p.kind],
  visit_minutes: p.visit_minutes ?? e.visit[p.kind],
})
/** ✨ generated-value yellow (gold on navy in dark mode). */
export const YELLOW = {
  get bg() { return getTheme() === 'dark' ? '#4b4430' : '#fdf4c8' },
  get fg() { return getTheme() === 'dark' ? '#f6d77a' : '#7a5b00' },
}

/**
 * Fill a saved place from a look-up. RULE: a field may only be written if it is blank OR was itself generated (✨).
 * Anything a person typed is never touched. Returns the full updated row + what was (re)filled.
 */
export function autoFillPlace(p: Place, lk: Lookup): { row: Place; added: AutoField[] } {
  const row: Place = { ...p, auto_fields: [...(p.auto_fields ?? [])] }
  const gen = (f: AutoField) => row.auto_fields.includes(f)
  const added: AutoField[] = []
  if (row.lat == null || row.lng == null || gen('pin')) { row.lat = lk.lat; row.lng = lk.lng; added.push('pin') }
  const near = nearestHotel({ lat: row.lat, lng: row.lng })!
  if (!row.nearest_hotels.length || gen('nearest_hotels')) { row.nearest_hotels = [near.id]; added.push('nearest_hotels') }
  if ((row.travel_minutes == null && !row.travel_text) || gen('travel')) {
    // distance from the pin to the closest (chosen) hotel, never an average
    const t = travelFromPin(row)!
    row.travel_minutes = t.minutes; row.travel_text = t.text; added.push('travel')
  }
  if ((!row.website_url || gen('website_url')) && lk.website) { row.website_url = lk.website; added.push('website_url') }
  if (!row.maps_url || gen('maps_url')) { row.maps_url = mapsSearchLink(row.name, row.lat!, row.lng!); added.push('maps_url') }
  if (row.kind === 'restaurant' && (!row.halal || row.halal === 'Unknown' || gen('halal')) && lk.halal) { row.halal = lk.halal; added.push('halal') }
  row.auto_fields = [...new Set([...row.auto_fields, ...added])]
  return { row, added }
}

// ── Short Google Maps links (maps.app.goo.gl) ──────────
export const isShortMapsLink = (u: string) => /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test(u.trim())

/**
 * Turn a Google-style Japanese address into search strings OpenStreetMap understands, best first.
 * "Japan, 〒542-0074 Osaka, Chuo Ward, Sennichimae, 1 Chome−5−19 1F Best Halal Ramen Marhaba!"
 *   → "Sennichimae 1-chome, Chuo Ward, Osaka", "1-5-19 Sennichimae, Chuo Ward, Osaka", "Sennichimae, Chuo Ward, Osaka", …
 */
export function addressCandidates(address: string): string[] {
  const clean = address.replace(/\+/g, ' ').replace(/^\s*Japan,\s*/i, '').replace(/〒?\s*\d{3}-\d{4}\s*/, '').replace(/[−–—]/g, '-').trim()
  const parts = clean.split(/\s*,\s*/).filter(Boolean)
  const out: string[] = []
  const last = parts[parts.length - 1] ?? ''
  const ch = last.match(/(\d+)\s*-?\s*chome(?:-(\d+))?(?:-(\d+))?/i)
  if (ch && parts.length >= 3) {
    const [city, ward] = parts, district = parts[parts.length - 2]
    out.push(`${district} ${ch[1]}-chome, ${ward}, ${city}`)
    if (ch[2]) out.push(`${ch[1]}-${ch[2]}${ch[3] ? '-' + ch[3] : ''} ${district}, ${ward}, ${city}`)
    out.push(`${district}, ${ward}, ${city}`)
  }
  // generic: drop the most specific part one at a time
  for (let n = parts.length; n >= 2; n--) out.push(parts.slice(0, n).reverse().join(', '))
  return [...new Set(out)].slice(0, 5)
}

/** Resolve any Google Maps link to a pin. exact=false means "found from the address" (shown ✨ until confirmed). */
export async function resolveMapsLink(url: string): Promise<{ lat: number; lng: number; exact: boolean; name?: string | null } | null> {
  const direct = parseLatLng(url)
  const nameInUrl = (() => { try { const m = decodeURIComponent(url).match(/\/maps\/place\/([^/@]+)/); return m ? m[1].replace(/\+/g, ' ').split(',')[0].trim() : null } catch { return null } })()
  if (direct) return { ...direct, exact: true, name: nameInUrl }
  if (!/^https?:\/\/([a-z.]*google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl)\//i.test(url.trim())) return null
  const { data, error } = await supabase.functions.invoke('resolve-maps', { body: { url: url.trim() } })
  if (error || !data) return null
  const name = typeof data.name === 'string' ? data.name : nameInUrl
  if (typeof data.lat === 'number') return { lat: data.lat, lng: data.lng, exact: true, name }
  if (typeof data.address === 'string') {
    for (const q of addressCandidates(data.address)) {
      const lk = await lookupPlace(q).catch(() => null)
      if (lk) return { lat: lk.lat, lng: lk.lng, exact: false, name }
      await new Promise((r) => setTimeout(r, 1000)) // OpenStreetMap asks for ≤1 request/second
    }
  }
  return null
}

// ── TikTok + Instagram links (read on the server by "read-post"; Gemini FREE tier finds the place(s) in the caption) ──
export const isInstagramLink = (u: string) => /^https?:\/\/(www\.)?instagram\.com\//i.test(u.trim())
export const isTikTokLink = (u: string) => /^https?:\/\/((www|m|vm|vt)\.)?tiktok\.com\//i.test(u.trim())
export const isMapsLinkText = (s: string) => /^https?:\/\/([a-z.]*google\.[a-z.]+\/maps|maps\.google\.|maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(s.trim())
export const isSocialLink = (u: string) => isInstagramLink(u) || isTikTokLink(u)
/** The first web link in pasted text ("Check this out! https://vm.tiktok.com/abc/ 😋" → the link), else null. */
export const firstUrl = (text: string) => text.match(/https?:\/\/[^\s<>"“”]+/i)?.[0]?.replace(/[)\].,!?;:]+$/, '') ?? null

export type PostPlace = { name: string; area: string | null; kind: Kind | 'shopping' | null; description: string | null; halal: string | null }
export type PostResult = {
  platform?: 'tiktok' | 'instagram'; source?: string; creator?: string | null
  /** cover picture, already copied into our storage ("storage:covers/…") */
  image?: string | null
  places?: PostPlace[]; error?: string
}
export async function readPost(url: string): Promise<PostResult> {
  // never spin forever: give up after 35 s (the server stops at ~8 s per site + ~10 s per Gemini model)
  const timeout = new Promise<PostResult>((r) => setTimeout(() => r({ error: 'timeout' }), 35000))
  const call = supabase.functions.invoke('read-post', { body: { url: url.trim() } })
    .then(({ data, error }) => (error || !data ? { error: 'failed' } : data as PostResult), () => ({ error: 'failed' }))
  return Promise.race([call, timeout])
}
/** "✨ From TikTok (@navito_halal): …" — marks AI-written text so nobody mistakes it for a family member's words. */
export const postDescription = (platform: PostResult['platform'], creator: string | null | undefined, text: string | null) =>
  text ? `✨ From ${platform === 'tiktok' ? 'TikTok' : 'Instagram'}${creator ? ` (${creator})` : ''}: ${text}` : null
/** The TikTok / Instagram post a place came from (kept in auto_sources), for the "Watch" button. */
export function postLink(p: Pick<Place, 'auto_sources'>): { href: string; platform: 'tiktok' | 'instagram' } | null {
  for (const u of (p.auto_sources ?? '').split(/\s+/)) {
    const href = safeUrl(u)
    if (href && isTikTokLink(href)) return { href, platform: 'tiktok' }
    if (href && isInstagramLink(href)) return { href, platform: 'instagram' }
  }
  return null
}

// ── "Already added?" (read-only check before saving; never changes data) ──
/** Lower-case letters/digits only, without "(Shibuya)"-style suffixes and filler words. */
export function normName(s: string) {
  return s.toLowerCase().replace(/\(.*?\)/g, ' ').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(the|halal|restaurant|tokyo|osaka|kyoto|japan|store|shop|branch)\b/g, ' ').replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9fff]+/g, '')
}
/**
 * An existing place that is very likely the same one: same post link, or the same name (one contains the other, ≥5 letters and ≥ half as long)
 * and — when both have pins — within 1.5 km. Branch cards ("ROUND1 (Tokyo)") count as the same place.
 */
export function findDuplicate(places: Place[], c: { name: string; lat?: number | null; lng?: number | null; source?: string | null }): Place | null {
  const src = c.source?.replace(/[?#].*$/, '').replace(/\/$/, '')
  if (src) {
    const hit = places.find((p) => (p.auto_sources ?? '').split(/\s+/).some((u) => u.replace(/[?#].*$/, '').replace(/\/$/, '') === src))
    if (hit) return hit
  }
  const n = normName(c.name)
  if (n.length < 4) return null
  return places.find((p) => {
    const m = normName(p.name)
    if (m.length < 4) return false
    const [a, b] = m.length <= n.length ? [m, n] : [n, m]
    // one name inside the other, and not just a generic word ("ramen" inside "wagyuramenshinjukutei")
    const same = m === n || (a.length >= 5 && a.length >= b.length / 2 && b.includes(a))
    if (!same) return false
    if (c.lat == null || c.lng == null || p.lat == null || p.lng == null) return true
    const pins = [{ lat: p.lat, lng: p.lng }, ...((p.branches ?? []) as PlaceBranch[])]
    return pins.some((b) => km({ lat: c.lat!, lng: c.lng! }, b) <= 1.5)
  }) ?? null
}

/** A Google Maps search for this name, centred on the pin: opens the real listing in most cases (free, no API). */
export const mapsSearchLink = (name: string, lat: number, lng: number) =>
  `https://www.google.com/maps/search/${encodeURIComponent(name.replace(/\s*\(.*?\)\s*/g, ' ').trim())}/@${lat.toFixed(6)},${lng.toFixed(6)},17z`

/**
 * Travel estimate from a pin: distance to the CLOSEST hotel (of the ones chosen for the place, or of all three),
 * then the walk/train formula. Never a cross-place average.
 */
export function travelFromPin(p: { lat: number | null; lng: number | null; nearest_hotels?: HotelId[] }) {
  if (p.lat == null || p.lng == null) return null
  const pool = p.nearest_hotels?.length ? p.nearest_hotels : HOTEL_IDS
  const best = pool.map((id) => ({ id, km: km({ lat: p.lat!, lng: p.lng! }, HOTELS[id]) })).sort((a, b) => a.km - b.km)[0]
  const e = travelBetween({ lat: p.lat, lng: p.lng }, HOTELS[best.id])
  return { hotel: best.id, km: best.km, minutes: e.minutes, text: e.text }
}
