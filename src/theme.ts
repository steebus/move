// Race Day: cool white kit, one cobalt that owns identity and action, volt for "now", amber for sick days,
// red only for bests and danger. Condensed scoreboard numerals over a hyperlegible body face.
import { Appearance } from 'react-native'

const cobalt = '#2340E8'
const light = {
  color: {
    bg: '#F4F5F8', // the floor every screen sits on
    surface: '#FFFFFF', // cards and sheets
    grid: '#E4E7EE', // faint dividers inside tables
    shade: '#ECEEF3', // secondary panel, hover on the web
    field: '#FFFFFF', // inputs
    text: '#0E1220', // ink
    muted: '#5B6275', // secondary ink (5.9:1 on bg)
    line: '#DDE1E9', // card and field edges
    accent: cobalt, // the brand: primary action, active nav, today
    accentPress: '#1A33CC',
    accentText: '#FFFFFF',
    soft: '#E8ECFE', // cobalt tint: pressed rows, selected chips, planned days
    highlight: '#D5F24A', // volt: the one current thing (current set, live workout)
    highlightPress: '#C8E83A',
    ink: '#0E1220', // text on volt, in both themes
    red: '#E5332A', // bests, to-failure, danger
    danger: '#E5332A',
    dangerSoft: '#FDECEB',
    dangerEdge: '#F3B8B5',
    sick: '#E08A00', // sickness, on the calendar and the body map
    sickSoft: '#FFF1D6',
    sickText: '#8A5300',
    scrim: 'rgba(14,18,32,0.45)',
    bar: cobalt, // the web top bar
    onAccentHover: 'rgba(255,255,255,0.14)', // white wash over cobalt
    onAccentPress: 'rgba(255,255,255,0.28)',
    outline: '#9AA2B4', // body map figure edges and the rested swatch
  },
  /** Training load, light → heavy, as cobalt tints (body map, legends, rest ring). */
  load: ['transparent', '#C9D2FB', '#7C8FF2', cobalt] as readonly string[],
  /** One colour per activity kind, [deep, bright], for page wipes and anything that says which kind it is. */
  kind: {
    workout: [cobalt, '#8FA0FF'], run: ['#FF5A36', '#FFB199'], climb: ['#0F9F7C', '#7FE0C4'], mixed: ['#7C4DFF', '#C7A8FF'],
  } as Record<'workout' | 'run' | 'climb' | 'mixed', readonly [string, string]>,
  /** Soft two-layer lift for cards; RN 0.88 draws boxShadow on Android and web alike. */
  lift: '0px 1px 2px rgba(14,18,32,0.06), 0px 6px 20px rgba(14,18,32,0.05)',
  nudge: '0px 1px 3px rgba(14,18,32,0.12)', // the selected segment
}

// Night kit: deep navy floor, cards a step lighter, cobalt lifted so it reads on dark. Volt stays volt.
const dark: typeof light = {
  color: {
    bg: '#0B0E17',
    surface: '#151A27',
    grid: '#232A3B',
    shade: '#1C2232',
    field: '#10141F',
    text: '#EEF1F7',
    muted: '#9AA3B8',
    line: '#2A3245',
    accent: '#5068F5', // white text on it clears 4.5:1
    accentPress: '#4058E0',
    accentText: '#FFFFFF',
    soft: '#1E2752',
    highlight: '#D5F24A',
    highlightPress: '#C8E83A',
    ink: '#0E1220',
    red: '#FF5D52',
    danger: '#FF5D52',
    dangerSoft: '#3A1715',
    dangerEdge: '#6E2A26',
    sick: '#FFA62B',
    sickSoft: '#3A2A0C',
    sickText: '#FFC878',
    scrim: 'rgba(0,0,0,0.6)',
    bar: '#1B2A8F', // deep cobalt: the brand without a glowing strip at night
    onAccentHover: 'rgba(255,255,255,0.14)',
    onAccentPress: 'rgba(255,255,255,0.28)',
    outline: '#5E6780',
  },
  load: ['transparent', '#26316F', '#4057E0', '#93A3FF'],
  kind: { workout: ['#3550F0', '#1B2A8F'], run: ['#F0532F', '#7A2A17'], climb: ['#14A784', '#0B4F3F'], mixed: ['#7C4DFF', '#3A2580'] },
  lift: '0px 1px 2px rgba(0,0,0,0.4)',
  nudge: '0px 1px 3px rgba(0,0,0,0.5)',
}

// ponytail: read once at start-up; switching the phone's theme applies on the next launch.
export const scheme = Appearance.getColorScheme() === 'dark' ? 'dark' : 'light'
const palette = scheme === 'dark' ? dark : light

export const theme = {
  ...palette,
  space: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 },
  radius: { sm: 10, md: 16, lg: 24, pill: 999 },
  rule: 1, // hairline edge weight
  font: { body: 16, title: 22, huge: 64 },
  family: {
    regular: 'AtkinsonHyperlegibleNext_400Regular',
    medium: 'AtkinsonHyperlegibleNext_500Medium',
    semibold: 'AtkinsonHyperlegibleNext_600SemiBold',
    bold: 'AtkinsonHyperlegibleNext_700Bold',
    black: 'AtkinsonHyperlegibleNext_800ExtraBold',
    display: 'BarlowCondensed_700Bold', // titles
    numeral: 'BarlowCondensed_600SemiBold', // big live numbers
  },
} as const

/** A display headline: condensed, upper-case, slightly open. */
export const display = (fontSize: number) =>
  ({ fontFamily: theme.family.display, fontSize, lineHeight: Math.round(fontSize * 1.02), textTransform: 'uppercase', letterSpacing: 0.4 }) as const

/** A big live number: condensed, tabular. */
export const numeral = (fontSize: number) =>
  ({ fontFamily: theme.family.numeral, fontSize, lineHeight: Math.round(fontSize * 1.05), fontVariant: ['tabular-nums'] }) as const

type Weight = string | number | undefined
/** Custom fonts ship one file per weight: map a fontWeight to its family so Android doesn't fake bold. */
export const familyFor = (w: Weight) => {
  const n = w === 'bold' ? 700 : w === 'normal' || w === undefined ? 400 : Number(w)
  const f = theme.family
  return n >= 800 ? f.black : n >= 700 ? f.bold : n >= 600 ? f.semibold : n >= 500 ? f.medium : f.regular
}
