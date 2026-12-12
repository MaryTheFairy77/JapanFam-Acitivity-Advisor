import { useEffect, useState } from 'react'
import { Pencil } from 'lucide-react'
import { Avatar } from './Face'
import { EMOJIS, GROUPS, PASTELS, avatarBg, LIMITS, autoFillPlace, displayName, getPlannerCode, lookupPlace, resolveMapsLink, setPlannerCode, supabase, HOTELS, type Group, type Member, type Place } from '../lib'
import Privacy from './Privacy'
import { TRACKS, getPrefs, setPrefs, type Track } from '../sound'
import { getThemeChoice, setThemeChoice, type ThemeChoice } from '../theme'

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[900] flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[88vh] w-full max-w-lg overflow-y-auto sheet rounded-t-3xl bg-washi p-5 sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-2xl">{title}</h2>
          <button onClick={onClose} className="text-2xl text-stone-400">×</button>
        </div>
        {children}
      </div>
    </div>
  )
}

/** Profile (Maryam, 15 Nov 2026): big avatar in the middle + ✏️ badge on its edge → pick emoji, pastel background, nickname. */
export function ProfileSheet({ me, places, onClose, onSaved, onSwitch }: {
  me: Member; places: Place[]; onClose: () => void; onSaved: () => void; onSwitch: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [nickname, setNickname] = useState(me.nickname ?? '')
  const [emoji, setEmoji] = useState(me.emoji)
  const [bg, setBg] = useState(avatarBg(me))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [stats, setStats] = useState<{ votes: number; ideas: number; hearts: number } | null>(null)
  useEffect(() => {
    (async () => {
      const [v, i] = await Promise.all([
        supabase.from('votes').select('place_id', { count: 'exact', head: true }).eq('member_id', me.id),
        supabase.from('day_ideas').select('activity_ids').eq('member_id', me.id),
      ])
      const keys = (i.data ?? []).map((r: { activity_ids: string[] }) => [...new Set(r.activity_ids)].sort().join('+')).filter(Boolean)
      const h = keys.length ? await supabase.from('day_hearts').select('member_id', { count: 'exact', head: true }).in('combo_key', keys) : { count: 0 }
      setStats({ votes: v.count ?? 0, ideas: keys.length, hearts: h.count ?? 0 })
    })()
  }, [me.id])

  async function save() {
    setBusy(true); setErr(null)
    const { error } = await supabase.from('members').update({ nickname: nickname.trim() || null, emoji, avatar_bg: bg }).eq('id', me.id)
    setBusy(false)
    if (error) setErr(error.message); else { setEditing(false); onSaved() }
  }
  const view = { ...me, emoji, avatar_bg: bg }

  return (
    <Sheet title={editing ? 'Edit profile' : 'Your profile'} onClose={onClose}>
      <div className="flex flex-col items-center pb-2">
        <div className="relative">
          <Avatar m={view} className="h-28 w-28 text-6xl shadow-sm" />
          {!editing && (
            <button onClick={() => setEditing(true)} aria-label="Edit profile"
              className="absolute bottom-0.5 right-0.5 flex h-10 w-10 items-center justify-center rounded-full border-2 border-washi bg-iris text-white shadow">
              <Pencil className="h-4 w-4" />
            </button>
          )}
        </div>
        <p className="mt-3 font-display text-2xl">{nickname.trim() || me.name}</p>
        <p className="text-sm text-stone-500">{GROUPS.find((g) => g.key === me.grp)?.label.slice(0, -1)}{me.is_admin ? ' · trip planner ⭐' : ''}</p>
      </div>

      {editing ? (
        <>
          <p className="mt-3 text-sm font-medium text-stone-700">Background</p>
          <div className="mt-1 flex justify-between gap-1">
            {PASTELS.map((c) => (
              <button key={c} onClick={() => setBg(c)} aria-label={`Background ${c}`} aria-pressed={bg === c}
                className={`h-10 w-10 rounded-full border ${bg === c ? 'border-transparent ring-[3px] ring-torii ring-offset-2 ring-offset-washi' : 'border-stone-200'}`} style={{ backgroundColor: c }} />
            ))}
          </div>
          <p className="mt-4 text-sm font-medium text-stone-700">Avatar</p>
          <div className="mt-1 grid grid-cols-6 gap-2">
            {EMOJIS.map((em) => (
              <button key={em} onClick={() => setEmoji(em)} aria-pressed={emoji === em}
                className={`aspect-square rounded-full text-2xl ${emoji === em ? 'ring-[3px] ring-torii' : ''}`} style={{ backgroundColor: emoji === em ? bg : '#fff' }}>{em}</button>
            ))}
          </div>
          <label className="mt-4 block text-sm font-medium text-stone-700">Nickname
            <input value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder={me.name} maxLength={LIMITS.nickname}
              className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 outline-none focus:border-torii" />
          </label>
          {err && <p className="mt-2 text-sm text-torii">{err}</p>}
          <button onClick={save} disabled={busy} className="mt-5 w-full rounded-full bg-torii py-3 font-semibold text-white disabled:opacity-40">
            {busy ? 'Saving…' : 'Save'}
          </button>
          <button onClick={() => { setEditing(false); setEmoji(me.emoji); setBg(avatarBg(me)); setNickname(me.nickname ?? '') }} className="mt-2 w-full rounded-full border border-stone-300 bg-white py-3 text-sm">Cancel</button>
        </>
      ) : (
        <>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {([['👍', 'votes', stats?.votes], ['💡', 'days suggested', stats?.ideas], ['❤️', 'hearts got', stats?.hearts]] as const).map(([i, l, n]) => (
              <div key={l} className="rounded-2xl bg-white p-2.5 text-center">
                <p className="text-xl font-bold">{n ?? '·'}</p><p className="text-[11px] text-stone-500">{i} {l}</p>
              </div>
            ))}
          </div>
          <SoundSettings />
          <ExportAll />
      <button onClick={onSwitch} className="mt-3 w-full rounded-full border border-stone-300 bg-white py-3 text-sm">Switch to someone else</button>
      {me.is_admin && <AddMember onAdded={onSaved} />}
      {me.is_admin && <FillGaps places={places} onDone={onSaved} />}
      {DEVS.includes(me.name) && (
        <div className="mt-3 rounded-2xl border border-dashed border-stone-300 p-3">
          <p className="text-sm font-semibold">🛠 Dev tools</p>
          <p className="text-xs text-stone-500">Only visible to {DEVS.join(', ')}.</p>
          <FillGaps places={places} onDone={onSaved} mode="all" />
        </div>
      )}
      <Privacy className="mt-5" />
        </>
      )}
    </Sheet>
  )
}

/** Trip planners only: add a family member (checked server-side with the planner code). */
function AddMember({ onAdded }: { onAdded: () => void }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [grp, setGrp] = useState<Group>('adult')
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (!open) return <button onClick={() => setOpen(true)} className="mt-2 w-full rounded-full border border-dashed border-stone-300 py-3 text-sm text-stone-600">⭐ Add a family member</button>

  async function add() {
    const c = getPlannerCode() ?? code
    setBusy(true); setMsg(null)
    const { data, error } = await supabase.rpc('planner_add_member', { member_name: name, member_grp: grp, member_emoji: '🙂', code: c })
    setBusy(false)
    if (error) setMsg(/duplicate|unique/i.test(error.message) ? 'That name already exists.' : /Too many/.test(error.message) ? 'Too many wrong codes. Wait 15 minutes.' : error.message)
    else if (!data) { setPlannerCode(null); setMsg('Wrong trip-planner code.') }
    else { setPlannerCode(c); setName(''); setMsg('Added ✓'); onAdded() }
  }
  const input = 'mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 outline-none focus:border-torii'
  return (
    <div className="mt-3 space-y-2 rounded-2xl bg-white p-3">
      <p className="text-sm font-medium">⭐ Add a family member</p>
      <input className={input} placeholder="First name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      <select className={input} value={grp} onChange={(e) => setGrp(e.target.value as Group)}>
        {GROUPS.map((g) => <option key={g.key} value={g.key}>{g.label.slice(0, -1)}</option>)}
      </select>
      {!getPlannerCode() && <input className={input} type="password" placeholder="Trip-planner code" value={code} onChange={(e) => setCode(e.target.value)} />}
      {msg && <p className="text-sm text-torii">{msg}</p>}
      <button onClick={add} disabled={busy || !name.trim()} className="w-full rounded-full bg-iris py-2.5 text-sm font-semibold text-white disabled:opacity-40">{busy ? 'Adding…' : 'Add'}</button>
    </div>
  )
}

function SoundSettings() {
  const [p, setP] = useState(getPrefs())
  const [look, setLook] = useState<ThemeChoice>(getThemeChoice())
  const toggle = (k: 'clicks' | 'ambience') => { setPrefs({ [k]: !p[k] }); setP(getPrefs()) }
  const row = (k: 'clicks' | 'ambience', label: string, hint: string) => (
    <label className="flex items-center justify-between gap-3 py-2">
      <span><span className="block text-sm font-medium">{label}</span><span className="block text-xs text-stone-500">{hint}</span></span>
      <input type="checkbox" data-sound="none" checked={p[k]} onChange={() => toggle(k)} className="h-5 w-5 accent-torii" />
    </label>
  )
  return (
    <div className="mt-3 rounded-2xl bg-white px-3 py-1">
      {row('clicks', '🔔 Button sounds', 'Soft taps, chimes and bells')}
      {row('ambience', '🎶 Background music', TRACKS[p.track].hint)}
      <div className="flex gap-1.5 pb-2">
        {(Object.keys(TRACKS) as Track[]).map((t) => (
          <button key={t} data-sound="tab" onClick={() => { setPrefs({ track: t, ...(p.ambience ? {} : { ambience: true }) }); setP(getPrefs()) }}
            className={`flex-1 rounded-xl border px-2 py-2 text-xs ${p.track === t ? 'border-torii bg-torii/10 font-semibold' : 'border-stone-200 bg-white'}`}>
            {TRACKS[t].label}
          </button>
        ))}
      </div>
      <div className="border-t border-stone-100 py-2">
        <span className="block text-sm font-medium">🌙 Light or dark</span>
        <span className="block text-xs text-stone-500">Auto follows your phone's setting. Dark is navy, gold &amp; red, like the Japan Fam card.</span>
        <div className="mt-2 flex gap-1.5">
          {([['auto', '📱 Auto'], ['light', '☀️ Light'], ['dark', '🌙 Dark']] as const).map(([k, label]) => (
            <button key={k} data-sound="tab" aria-pressed={look === k} onClick={() => { setThemeChoice(k); setLook(k) }}
              className={`flex-1 rounded-xl border px-2 py-2 text-xs ${look === k ? 'border-torii bg-torii/10 font-semibold' : 'border-stone-200 bg-white'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Trip planners only: look up every place that has no pin yet (free OpenStreetMap search, 1 per second). */
/** Who sees the dev tools (Maryam built the app). The actions still need the planner code server-side. */
const DEVS = ['Maryam']

function FillGaps({ places, onDone, mode = 'gaps' }: { places: Place[]; onDone: () => void; mode?: 'gaps' | 'all' }) {
  // places with no pin, or with ✨ generated info that can be refreshed (human-entered info is never touched)
  const todo = mode === 'all' ? places
    : places.filter((p) => p.lat == null || p.lng == null || !p.maps_url || (p.auto_fields ?? []).length > 0)
  const [code, setCode] = useState('')
  const [log, setLog] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  if (!todo.length && mode === 'gaps') return null

  async function run() {
    const c = getPlannerCode() ?? code
    setBusy(true); setLog([])
    let ok = 0
    for (const p of todo) {
      const hint = p.nearest_hotels.length ? `${HOTELS[p.nearest_hotels[0]].city}, Japan` : undefined
      // prefer the place's own Google Maps link, then search by name
      const fromLink = p.maps_url ? await resolveMapsLink(p.maps_url).catch(() => null) : null
      const lk = fromLink ? { ...fromLink, label: 'Google Maps link' }
        : (await lookupPlace(p.name, hint).catch(() => null))
          ?? (p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng, label: 'existing pin' } : null) // still fill blanks around a known pin
      if (!lk) { setLog((l) => [...l, `❔ ${p.name}: not found`]); await new Promise((r) => setTimeout(r, 1100)); continue }
      const { row, added: a0 } = autoFillPlace(p, lk)
      let added = a0
      if (fromLink?.exact) { row.auto_fields = row.auto_fields.filter((f) => f !== 'pin'); added = added.filter((f) => f !== 'pin') }
      const { data, error } = await supabase.rpc('planner_update_place', { place: p.id, data: row, code: c })
      if (error || data !== true) { setPlannerCode(null); setLog((l) => [...l, error?.message.includes('Too many') ? '⛔ Too many wrong codes, wait 15 min' : '⛔ Wrong trip-planner code']); break }
      setPlannerCode(c); ok++
      setLog((l) => [...l, `✨ ${p.name}: ${added.join(', ')}`])
      await new Promise((r) => setTimeout(r, 1100)) // be polite to the free OpenStreetMap service
    }
    setBusy(false)
    if (ok) onDone()
  }
  const input = 'mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 outline-none focus:border-torii'
  return (
    <div className="mt-3 space-y-2 rounded-2xl bg-[#fdf4c8]/60 p-3">
      <p className="text-sm font-medium">{mode === 'all' ? '↻ Re-run auto-fill on everything' : '✨ Fill missing info'} ({todo.length} place{todo.length === 1 ? '' : 's'})</p>
      <p className="text-xs text-stone-600">Looks each place up and fills blank or ✨ info (pin, hotel, travel). Anything a person typed is never changed.</p>
      {!getPlannerCode() && <input className={input} type="password" placeholder="Trip-planner code" value={code} onChange={(e) => setCode(e.target.value)} />}
      <button onClick={run} disabled={busy || (!getPlannerCode() && !code)} className="w-full rounded-full bg-iris py-2.5 text-sm font-semibold text-white disabled:opacity-40">{busy ? `Looking up… (${log.length}/${todo.length})` : mode === 'all' ? 'Re-run on all places' : 'Fill missing info'}</button>
      {log.length > 0 && <ul className="space-y-0.5 text-xs text-stone-700">{log.map((l, i) => <li key={i}>{l}</li>)}</ul>}
    </div>
  )
}

/** 📥 Export everything to one spreadsheet (Food, Activities, Shopping, Trip plan, Day ideas, People). */
function ExportAll() {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  return (
    <div className="mt-3">
      <button disabled={busy} onClick={async () => {
        setBusy(true); setMsg(null)
        try {
          const { exportEverything } = await import('../exportAll')
          const r = await exportEverything()
          setMsg(`✓ Downloaded: ${r.food} food, ${r.acts} activities, ${r.shops} shops, the trip plan and ${r.ideas} day ideas`)
        } catch (e) { setMsg((e as Error).message || 'Couldn’t export. Check your internet.') }
        setBusy(false)
      }} className="flex w-full items-center justify-center gap-2 rounded-full border border-stone-300 bg-white py-3 text-sm font-medium disabled:opacity-50">
        {busy ? '⏳ Making the spreadsheet…' : '📥 Export everything (Excel / Google Sheets)'}
      </button>
      {msg && <p className="mt-1.5 text-center text-xs text-stone-600">{msg}</p>}
    </div>
  )
}
