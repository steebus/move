// Race Day: cool white kit, one cobalt that owns identity and action, volt for "now", amber for sick days,
// red only for bests and danger. Condensed scoreboard numerals over a hyperlegible body face.
const cobalt = '#2340E8'
export const theme = {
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
    accentText: '#FFFFFF',
    soft: '#E8ECFE', // cobalt tint: pressed rows, selected chips, planned days
    highlight: '#D5F24A', // volt: the one current thing (current set, live workout)
    red: '#E5332A', // bests, to-failure, danger
    danger: '#E5332A',
    sick: '#E08A00', // sickness, on the calendar and the body map
    sickSoft: '#FFF1D6',
    scrim: 'rgba(14,18,32,0.45)',
  },
  /** Training load, light → heavy, as cobalt tints (body map, legends, rest ring). */
  load: ['transparent', '#C9D2FB', '#7C8FF2', cobalt] as const,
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
  /** Soft two-layer lift for cards; RN 0.88 draws boxShadow on Android and web alike. */
  lift: '0px 1px 2px rgba(14,18,32,0.06), 0px 6px 20px rgba(14,18,32,0.05)',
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
