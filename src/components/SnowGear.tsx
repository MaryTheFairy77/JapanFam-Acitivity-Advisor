import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronRight, Copy, Download, ExternalLink, Info, X } from 'lucide-react'
import { useYenRate } from '../tools'
import { displayName, downloadCsv, isKid, supabase, type Member } from '../lib'
import { GALA_URL, PRICE, PRICE_LIST, SIZES, answered, blankGear, cost, describe, exportRows, hasOrder, onSnow, EXTRA_ITEMS, PREMIUM, guardiansOf, kidsOf, yen, SHOE_CODES, bootCmFor, shoeGroupOf, shoeLabel, type ShoeGroup, type Activity, type SnowGear } from '../snowgear'
import { Avatar } from './Face'

/** Loads everyone's snow-gear rows. Small table, so no snapshot/offline copy: it simply shows nothing when offline. */
function useSnowGear() {
  const [rows, setRows] = useState<SnowGear[]>([])
  const [loaded, setLoaded] = useState(false)
  const refresh = useCallback(async () => {
    const { data } = await Promise.resolve(supabase.from('snow_gear').select('*')).catch(() => ({ data: null }))
    if (data) setRows((data as SnowGear[]).map((r) => ({ ...r, extras: r.extras ?? [] })))
    setLoaded(true)
  }, [])
  useEffect(() => { refresh() }, [refresh])
  return { rows, loaded, refresh }
}

/** 🏂 card on the Home page: how many people have said what they want; tap to open the sheet. */
export function SnowGearCard({ me, members }: { me: Member; members: Member[] }) {
  const { rows, loaded, refresh } = useSnowGear()
  const [open, setOpen] = useState(false)
  const decided = rows.filter(answered).length
  const mine = rows.find((r) => r.member_id === me.id)
  const running = members.reduce((s, m) => s + cost(rows.find((r) => r.member_id === m.id) ?? blankGear(m.id), isKid(m)), 0)
  const owed = kidsOf(me, members).filter((k) => !answered(rows.find((r) => r.member_id === k.id)))
  const sub = !loaded ? 'GALA Yuzawa rental' : `${answered(mine) ? "You're down" : 'Tell us what you want'} · ${decided} of ${members.length} answered · ${yen(running)} so far`
  return (
    <>
      <button data-sound="tab" onClick={() => setOpen(true)} className="flex w-full items-center gap-3 rounded-[22px] border-2 border-iris/60 bg-white/90 p-3 text-left shadow-sm active:scale-[.99]">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-3xl">🏂</span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold">Snow gear rental</span>
          <span className="block text-xs text-stone-500">{sub}</span>
          {loaded && owed.length > 0 && <span className="block text-xs font-semibold text-red-700">Still needed for {owed.map(displayName).join(', ')}</span>}
        </span>
        <ChevronRight className="h-5 w-5 text-stone-400" />
      </button>
      {open && <SnowGearSheet me={me} members={members} rows={rows} onClose={() => setOpen(false)} onSaved={refresh} />}
    </>
  )
}


function SnowGearSheet({ me, members, rows, onClose, onSaved }: { me: Member; members: Member[]; rows: SnowGear[]; onClose: () => void; onSaved: () => void }) {
  const [view, setView] = useState<'mine' | 'all'>('mine')
  const [info, setInfo] = useState(false)
  const rate = useYenRate()
  const rand = (n: number) => `R${Math.round(n * rate.zarPerYen).toLocaleString('en-ZA')}`
  const [who, setWho] = useState(me.id)
  const person = members.find((m) => m.id === who) ?? me
  const myKids = useMemo(() => kidsOf(me, members), [me, members])
  const owedKids = myKids.filter((k) => !answered(rows.find((r) => r.member_id === k.id)))
  const forOthers = person.id !== me.id
  const canEdit = !isKid(me) || !forOthers
  const [g, setG] = useState<SnowGear>(() => rows.find((r) => r.member_id === who) ?? blankGear(who))
  const [saving, setSaving] = useState(false)
  const [shoeGroup, setShoeGroup] = useState<ShoeGroup | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => { const r = rows.find((x) => x.member_id === who) ?? blankGear(who); setG(r); setShoeGroup(shoeGroupOf(r.shoe_size) ?? (isKid(members.find((m) => m.id === who) ?? me) ? 'K' : null)); setMsg(null) }, [who]) // eslint-disable-line react-hooks/exhaustive-deps
  const child = isKid(person)
  const set = <K extends keyof SnowGear>(k: K, v: SnowGear[K]) => { setG((p) => ({ ...p, [k]: v })); setMsg(null) }
  const toggleExtra = (k: string) => { setG((p) => ({ ...p, extras: p.extras.includes(k) ? p.extras.filter((x) => x !== k) : [...p.extras, k] })); setMsg(null) }
  const on = onSnow(g)
  const hasSled = g.extras.includes('sled') || g.extras.includes('psled')
  const sledOnly = g.activity === 'none' && hasSled
  const nothing = g.activity === 'none' && !hasSled
  const sk = g.activity === 'ski' ? 'ski' : 'snowboard'
  const lens = (child ? SIZES.lengthChild : SIZES.lengthAdult)[sk]
  const wears = child ? SIZES.wearChild : SIZES.wearAdult
  const total = cost(g, child)

  const save = async () => {
    setSaving(true); setMsg(null)
    const boot = g.shoe_size && on ? bootCmFor(g.shoe_size, sk, child) : g.boot_cm
    const row = { ...g, boot_cm: boot, days: 1, member_id: who, updated_by: me.id, updated_at: new Date().toISOString() }
    const { error } = await supabase.from('snow_gear').upsert(row)
    setSaving(false)
    if (error) setMsg('Could not save: ' + error.message)
    else { setMsg('Saved ✓'); onSaved() }
  }

  const all = useMemo(() => members.map((m) => ({ m, r: rows.find((r) => r.member_id === m.id) ?? null })), [members, rows])
  const renting = all.filter((x) => hasOrder(x.r))
  const grand = renting.reduce((s, x) => s + cost(x.r!, isKid(x.m)), 0)
  const copy = async () => {
    const lines = [`Snow gear order, GALA Yuzawa (${renting.length} ordering)`,
      ...renting.map((x) => `• ${displayName(x.m)}${isKid(x.m) ? ' (child)' : ''}: ${describe(x.r!)}`),
      `Estimated total ${yen(grand)} + ${yen(PRICE.pickupBox)} pick-up box each if used`]
    try { await navigator.clipboard.writeText(lines.join('\n')); setMsg('Copied ✓') } catch { setMsg('Could not copy') }
  }

  const Chip = ({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) => (
    <button type="button" onClick={onClick} aria-pressed={active} disabled={!canEdit}
      className={`min-h-[44px] rounded-full border px-4 text-sm font-medium ${active ? 'border-iris bg-iris text-white' : 'border-stone-300 bg-white'}`}>{children}</button>
  )
  const Pick = ({ label, value, opts, onChange, unit }: { label: string; value: string | number | null; opts: (string | number)[]; onChange: (v: string) => void; unit?: string }) => (
    <label className="block">
      <span className="text-sm font-medium text-stone-600">{label}</span>
      <select value={value ?? ''} disabled={!canEdit} onChange={(e) => onChange(e.target.value)} className="mt-1 h-12 w-full rounded-xl border border-stone-300 bg-white px-3">
        <option value="">Not sure</option>
        {opts.map((o) => <option key={o} value={o}>{o}{unit ? ' ' + unit : ''}</option>)}
      </select>
    </label>
  )

  return (
    <div className="fixed inset-0 z-[950] flex items-end justify-center bg-black/40" onClick={onClose}>
      <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto sheet rounded-t-3xl bg-washi p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl"
        onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Snow gear rental">
        <div className="mb-3 flex items-center">
          <h2 className="flex-1 font-display text-xl">🏂 Snow gear rental</h2>
          <button onClick={() => setInfo((v) => !v)} aria-label="Price list" aria-expanded={info} className={`mr-2 flex h-11 w-11 items-center justify-center rounded-full ${info ? 'bg-iris text-white' : 'bg-white'}`}><Info className="h-5 w-5" /></button>
          <button onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full bg-white"><X className="h-5 w-5" /></button>
        </div>
        {info && (
          <div className="mb-3 space-y-3 rounded-2xl bg-white p-3 text-sm">
            <p className="text-xs text-stone-500">Per day, GALA Yuzawa 2026-27. Child = elementary school and under. Rand at ¥1 = R{rate.zarPerYen.toFixed(3)} ({rate.live ? 'latest rate' : 'approximate'}), banks add fees.</p>
            {PRICE_LIST.map((grp) => (
              <details key={grp.group} open={grp.group === 'Sets'} className="rounded-xl border border-stone-200">
                <summary className="min-h-[44px] cursor-pointer list-none px-3 py-3 font-semibold">{grp.group}</summary>
                <ul className="border-t border-stone-100">
                  {grp.rows.map(([label, adult, child]) => (
                    <li key={label} className="flex items-start gap-2 border-b border-stone-100 px-3 py-2 last:border-0">
                      <span className="flex-1">{label}</span>
                      <span className="text-right tabular-nums">
                        <span className="block font-medium">¥{adult.toLocaleString('en-US')} · {rand(adult)}</span>
                        {child != null && <span className="block text-xs text-stone-500">child ¥{child.toLocaleString('en-US')} · {rand(child)}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
            <p className="text-xs text-stone-500">Premium skis/boards and premium wear can't be booked online, only on the day, so they aren't in the estimates.</p>
          </div>
        )}
        <div className="mb-3 grid grid-cols-2 gap-1 rounded-full bg-stone-200/70 p-1 text-sm font-medium">
          {([['mine', 'My gear'], ['all', 'Everyone']] as const).map(([k, l]) => (
            <button key={k} onClick={() => { setView(k); setMsg(null) }} aria-pressed={view === k} className={`min-h-[40px] rounded-full ${view === k ? 'bg-white shadow' : ''}`}>{l}</button>
          ))}
        </div>

        {view === 'mine' ? (
          <div className="space-y-4">
            <label className="block">
              <span className="text-sm font-medium text-stone-600">Filling in for</span>
              <span className="mt-1 flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-3">
                <Avatar m={person} className="h-8 w-8 text-lg" />
                <select value={who} onChange={(e) => setWho(e.target.value)} className="h-12 min-w-0 flex-1 bg-transparent">
                  <option value={me.id}>Me · {displayName(me)}</option>
                  {myKids.length > 0 && <optgroup label="My kids">{myKids.map((m) => <option key={m.id} value={m.id}>{displayName(m)}{answered(rows.find((r) => r.member_id === m.id)) ? ' ✓' : ' ✗'}</option>)}</optgroup>}
                  <optgroup label="Everyone else">{members.filter((m) => m.id !== me.id && !myKids.includes(m)).map((m) => <option key={m.id} value={m.id}>{displayName(m)}</option>)}</optgroup>
                </select>
              </span>
            </label>
            {owedKids.length > 0 && (
              <div className="rounded-xl bg-red-50 p-3">
                <p className="text-sm font-medium text-red-700">Still to answer for your kids:</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {owedKids.map((k) => <button key={k.id} type="button" onClick={() => setWho(k.id)} className={`flex min-h-[44px] items-center gap-2 rounded-full border px-3 text-sm font-medium ${who === k.id ? 'border-red-500 bg-red-500 text-white' : 'border-red-300 bg-white text-red-700'}`}><Avatar m={k} className="h-6 w-6 text-sm" />{displayName(k)}</button>)}
                </div>
              </div>
            )}
            {!canEdit && <p className="rounded-xl bg-amber-50 p-3 text-sm">You can only change your own gear. Ask a grown-up to fill in for others.</p>}

            <div>
              <p className="mb-2 text-sm font-medium text-stone-600">What do they want to do on the snow?</p>
              <div className="flex flex-wrap gap-2">
                <Chip active={g.activity === 'snowboard'} onClick={() => set('activity', 'snowboard')}>🏂 Snowboard</Chip>
                <Chip active={g.activity === 'ski'} onClick={() => set('activity', 'ski')}>⛷️ Ski</Chip>
                <Chip active={sledOnly} onClick={() => { setG((p) => ({ ...p, activity: 'none', extras: p.extras.includes('sled') || p.extras.includes('psled') ? p.extras : [...p.extras, 'sled'] })); setMsg(null) }}>🛷 Sled</Chip>
                <Chip active={nothing} onClick={() => { setG((p) => ({ ...p, activity: 'none', extras: [] })); setMsg(null) }}>🙅 Nothing</Chip>
                <Chip active={g.activity === 'undecided'} onClick={() => set('activity', 'undecided')}>🤔 Not sure yet</Chip>
              </div>
            </div>

            {on && (
              <>
                <div>
                  <p className="mb-2 text-sm font-medium text-stone-600">{sk === 'ski' ? 'Skis' : 'Snowboard'}: set or separate items?</p>
                  <div className="flex flex-wrap gap-2">
                    <Chip active={g.mode === 'set'} onClick={() => set('mode', 'set')}>{sk === 'ski' ? 'Set: skis + boots + poles' : 'Set: board + boots'}</Chip>
                    <Chip active={g.mode === 'separate'} onClick={() => set('mode', 'separate')}>Pick items</Chip>
                  </div>
                  {g.mode === 'separate' && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {([['main', sk === 'ski' ? 'Skis' : 'Board'], ['boots', 'Boots']] as const).map(([k, l]) => (
                        <Chip key={k} active={g.items.includes(k)} onClick={() => set('items', g.items.includes(k) ? g.items.filter((x) => x !== k) : [...g.items, k])}>{l}</Chip>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <p className="mb-2 text-sm font-medium text-stone-600">Extras</p>
                  <div className="flex flex-wrap gap-2">
                    <Chip active={g.wear} onClick={() => set('wear', !g.wear)}>🧥 Jacket + pants</Chip>
                    <Chip active={g.goggles} onClick={() => set('goggles', !g.goggles)}>🥽 Goggles</Chip>
                    <Chip active={g.helmet} onClick={() => set('helmet', !g.helmet)}>⛑️ Helmet</Chip>
                  </div>
                  <p className="mt-1 text-xs text-stone-500">Goggles and helmet are rented. Gloves, beanies and neck tubes are bought there (pick them under Other rentals below). Bring your own thermals.</p>
                </div>
                <div>
                  <p className="mb-2 text-sm font-medium text-stone-600">Shoe size</p>
                  <div className="flex flex-wrap gap-2">
                    {([['W', "👩 Women's"], ['M', "👨 Men's"], ['K', '🧒 Kids']] as const).map(([k, l]) => (
                      <Chip key={k} active={shoeGroup === k} onClick={() => { setShoeGroup(k); if (shoeGroupOf(g.shoe_size) !== k) set('shoe_size', null) }}>{l}</Chip>
                    ))}
                  </div>
                  {shoeGroup && (
                    <label className="mt-2 block">
                      <select value={g.shoe_size ?? ''} disabled={!canEdit} onChange={(e) => { const v = e.target.value || null; setG((p) => ({ ...p, shoe_size: v, boot_cm: v ? bootCmFor(v, sk, child) : null })); setMsg(null) }}
                        className="h-12 w-full rounded-xl border border-stone-300 bg-white px-3" aria-label="Shoe size">
                        <option value="">Not sure</option>
                        {SHOE_CODES[shoeGroup].map((c) => <option key={c} value={c}>{shoeLabel(c, false)}</option>)}
                      </select>
                    </label>
                  )}
                  {g.shoe_size && <p className="mt-1 text-xs text-stone-500">GALA boot size we'll order: <b>{bootCmFor(g.shoe_size, sk, child)} cm</b>. In between sizes, boots round up.</p>}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-sm font-medium text-stone-600">Height (cm)</span>
                    <input inputMode="numeric" disabled={!canEdit} value={g.height_cm ?? ''} onChange={(e) => set('height_cm', e.target.value ? Math.min(230, Number(e.target.value.replace(/\D/g, '')) || 0) || null : null)}
                      className="mt-1 h-12 w-full rounded-xl border border-stone-300 bg-white px-3" placeholder="e.g. 165" />
                  </label>
                  {(g.mode === 'set' || g.items.includes('main')) && <Pick label={sk === 'ski' ? 'Ski length' : 'Board length'} unit="cm" value={g.length_cm} opts={lens} onChange={(v) => set('length_cm', v ? Number(v) : null)} />}
                  {g.wear && <Pick label="Clothing size" value={g.wear_size} opts={wears} onChange={(v) => set('wear_size', v || null)} />}
                </div>
                <p className="text-xs text-stone-500">Not sure of a size? Leave it as "Not sure": GALA also fits clothing by the height entered on the order, and you can swap sizes at their exchange counter.</p>
                <label className="block">
                  <span className="text-sm font-medium text-stone-600">Notes (optional)</span>
                  <input maxLength={300} disabled={!canEdit} value={g.notes ?? ''} onChange={(e) => set('notes', e.target.value || null)} className="mt-1 h-12 w-full rounded-xl border border-stone-300 bg-white px-3" placeholder="e.g. first time, wide feet" />
                </label>
              </>
            )}
            {g.activity !== 'undecided' && !nothing && (
              <>
                <div>
                  <p className="mb-2 text-sm font-medium text-stone-600">Other rentals and things to buy</p>
                  <div className="flex flex-wrap gap-2">
                    {EXTRA_ITEMS.map((e) => <Chip key={e.k} active={g.extras.includes(e.k)} onClick={() => toggleExtra(e.k)}>{e.label}</Chip>)}
                  </div>
                  <p className="mt-1 text-xs text-stone-500">Sleds are collected at Cheers (top of the gondola). Snow boots, gloves, beanies and neck tubes are at Cowabunga (gondola base).</p>
                </div>
                {on && !child && (
                  <div>
                    <p className="mb-2 text-sm font-medium text-stone-600">⭐ Premium gear (adults)</p>
                    <div className="flex flex-wrap gap-2">
                      <Chip active={g.extras.includes('pgear')} onClick={() => toggleExtra('pgear')}>{sk === 'ski' ? 'Premium skis' : 'Premium snowboard'} (+ boots {yen(PREMIUM.gearSet)})</Chip>
                      <Chip active={g.extras.includes('pwear')} onClick={() => toggleExtra('pwear')}>Premium jacket + pants ({yen(PREMIUM.wear)})</Chip>
                      {sk === 'ski' && g.extras.includes('pgear') && <Chip active={g.extras.includes('ppole')} onClick={() => toggleExtra('ppole')}>Premium poles ({yen(PREMIUM.pole)})</Chip>}
                    </div>
                    <p className="mt-1 text-xs text-red-700">Premium can't be booked online. It's rented on the day at Cowabunga (3F, last rental 12:00), so it's not part of the online order.</p>
                  </div>
                )}
                <p className="rounded-xl bg-sky-100 p-3 text-sm">Estimate: <b>{yen(total)}</b> for the day{child ? ' (child price)' : ''}. Skip-the-queue pick-up box is ¥1,000 extra each.</p>
              </>
            )}
            <div className="flex items-center gap-3">
              <button onClick={save} disabled={saving || !canEdit} className="min-h-[52px] flex-1 rounded-2xl bg-torii px-5 text-lg font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save'}</button>
              {msg && <span className="text-sm text-stone-600" role="status">{msg}</span>}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="rounded-xl bg-sky-100 p-3 text-sm">Running total: <b className="text-base">{yen(grand)}</b> · {renting.length} ordering, 1 day each<span className="block text-xs text-stone-500">Pick-up box (¥1,000 each) not included. Goes up as people answer.</span></p>
            <p className="text-sm font-medium"><span className="text-emerald-700">✓ {all.filter((x) => answered(x.r)).length} answered</span> · <span className="text-red-700">✗ {all.filter((x) => !answered(x.r)).length} still to answer</span></p>
            <ul className="overflow-hidden rounded-2xl bg-white">
              {all.map(({ m, r }) => { const done = answered(r); const who2 = guardiansOf(m, members).map(displayName); return (
                <li key={m.id} className={`flex gap-3 border-b border-stone-100 border-l-4 px-3 py-3 last:border-b-0 ${done ? 'border-l-emerald-500 bg-emerald-50/60' : 'border-l-red-500 bg-red-50/70'}`}>
                  <Avatar m={m} className="h-9 w-9 shrink-0 text-xl" />
                  <span className="min-w-0 flex-1">
                    <span className={`block font-medium ${done ? 'text-emerald-800' : 'text-red-700'}`}>{done ? '✓ ' : '✗ '}{displayName(m)}{r && hasOrder(r) && <span className="ml-2 text-xs font-normal text-stone-500">{yen(cost(r, isKid(m)))}</span>}</span>
                    <span className={`block text-xs ${done ? 'text-stone-600' : 'text-red-700'}`}>{done ? describe(r!) : `Not answered yet${who2.length ? ' · ' + who2.join(' or ') + ' to fill in' : ''}`}</span>
                  </span>
                  <button onClick={() => { setWho(m.id); setView('mine') }} className="self-start text-xs font-medium text-iris">Edit</button>
                </li>
              ) })}
            </ul>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={copy} className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-white text-sm font-semibold"><Copy className="h-4 w-4" /> Copy summary</button>
              <button onClick={() => { downloadCsv(`snow-gear-order-${new Date().toISOString().slice(0, 10)}.csv`, exportRows(members, rows)); setMsg('Table downloaded ✓') }}
                className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-white text-sm font-semibold"><Download className="h-4 w-4" /> Export table (CSV)</button>
            </div>
            {msg && <p className="text-center text-sm text-stone-600" role="status">{msg}</p>}
          </div>
        )}

        <a href={GALA_URL} target="_blank" rel="noreferrer" className="mt-4 flex items-center justify-center gap-2 text-sm text-iris"><ExternalLink className="h-4 w-4" /> GALA Yuzawa rental page · 2026-27 prices</a>
        <p className="mt-1 text-center text-xs text-stone-500">Skip-the-queue pick-up box: book by 12:00 two days before, credit card, one booking per person. Regular online booking takes up to 4 people.</p>
      </div>
    </div>
  )
}
