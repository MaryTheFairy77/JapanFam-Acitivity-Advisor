/** Shared map look: OpenFreeMap "Positron" recoloured washi-pastel (used by the full map and the small Home map). */
import type { StyleSpecification, Map as MapLibreMap } from 'maplibre-gl'
import { getTheme, onTheme } from './theme'

export const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron'

/** Washi-pastel palette applied on top of OpenFreeMap's minimal "Positron" style. */
const PASTEL = {
  land: '#fbf3e6', water: '#bfdcf3', waterLine: '#a7cbea', park: '#dcecd2', wood: '#d3e7c8',
  building: '#f2e6d6', road: '#ffffff', major: '#f8dfe4', rail: '#e7d3c3', boundary: '#d9b8c4',
  label: '#6b5e57', halo: '#fffaf3', waterLabel: '#5b88b0',
}
/** 🌙 Dark look (Japan Fam card): navy land, ink-blue water, gold main roads. */
const NAVY: typeof PASTEL = {
  land: '#16223f', water: '#0b1328', waterLine: '#0d1830', park: '#1a2c45', wood: '#1b2e44',
  building: '#1e2b4b', road: '#2a3760', major: '#6e5a2e', rail: '#3a4670', boundary: '#5b4a3a',
  label: '#d9cdb4', halo: '#0f1a33', waterLabel: '#7f9bc4',
}
const palette = () => (getTheme() === 'dark' ? NAVY : PASTEL)

/** Which paint colours one layer gets in the current look. */
function paintFor(type: string, rawId: string): [string, string][] {
  const id = rawId.toLowerCase()
  const C = palette()
  if (type === 'background') return [['background-color', C.land]]
  if (type === 'fill') {
    if (/water|ocean|lake|river/.test(id)) return [['fill-color', C.water]]
    if (/wood|forest/.test(id)) return [['fill-color', C.wood]]
    if (/park|grass|landcover|landuse|green|pitch|cemetery/.test(id)) return [['fill-color', C.park]]
    if (/building/.test(id)) return [['fill-color', C.building]]
    if (/land|earth/.test(id)) return [['fill-color', C.land]]
    return []
  }
  if (type === 'line') {
    if (/waterway|river|stream|canal/.test(id)) return [['line-color', C.waterLine]]
    if (/motorway|trunk|primary|major/.test(id)) return [['line-color', C.major]]
    if (/rail|transit/.test(id)) return [['line-color', C.rail]]
    if (/boundary|admin/.test(id)) return [['line-color', C.boundary]]
    if (/road|highway|street|minor|path|bridge|tunnel|transportation/.test(id)) return [['line-color', C.road]]
    return []
  }
  if (type === 'symbol') return [['text-color', /water|ocean|sea|lake|river/.test(id) ? C.waterLabel : C.label], ['text-halo-color', C.halo]]
  return []
}

export function pastelize(style: StyleSpecification): StyleSpecification {
  for (const l of style.layers) {
    const layer = l as { paint?: Record<string, unknown> }
    const p = (layer.paint ??= {})
    for (const [k, v] of paintFor(l.type, l.id)) p[k] = v
  }
  return style
}

/** Re-colour a live map when the look changes (keeps our own layers, pins and position). */
export function recolor(map: MapLibreMap) {
  const layers = map.getStyle()?.layers ?? []
  for (const l of layers) {
    if ('source' in l && ['strings', 'dots', 'hotels'].includes(String(l.source))) continue // our own layers
    for (const [k, v] of paintFor(l.type, l.id)) { try { map.setPaintProperty(l.id, k, v) } catch { /* layer gone */ } }
  }
}

/** Calls recolor whenever the look changes; returns the unsubscribe. */
export const followTheme = (map: MapLibreMap) => onTheme(() => recolor(map))

