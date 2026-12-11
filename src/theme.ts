// Training Logbook: today's page of a training log on an engineering pad. Pencil ink on green-tinted graph paper,
// one highlighter for "now", red ballpoint for personal bests. States are marks (struck, bracketed), not chips.
export const theme = {
  color: {
    bg: '#E5E6C9', // the pad
    surface: '#E5E6C9', // no white cards: boxes are ruled on the same page
    grid: '#C6CDAC', // graph-paper rule
    shade: '#D7DAB6', // pencil shading: groups a panel, or sits behind the secondary column
    field: '#F3F3E2', // a blank to write in: text and number inputs
    text: '#252A29', // graphite
    muted: '#5C6359', // light pencil
    line: '#252A29', // ruled box edge
    accent: '#252A29', // the black marker block
    accentText: '#E5E6C9',
    highlight: '#E9E562', // highlighter: the current set
    red: '#C8302A', // ballpoint: bests
    danger: '#C8302A',
    scrim: 'rgba(37,42,41,0.35)',
  },
  space: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 },
  radius: { sm: 2, md: 2, lg: 2, pill: 999 },
  rule: 1.5, // pencil line weight for ruled boxes
  font: { body: 16, title: 22, huge: 64 },
  family: {
    regular: 'AtkinsonHyperlegibleNext_400Regular',
    medium: 'AtkinsonHyperlegibleNext_500Medium',
    semibold: 'AtkinsonHyperlegibleNext_600SemiBold',
    bold: 'AtkinsonHyperlegibleNext_700Bold',
    black: 'AtkinsonHyperlegibleNext_800ExtraBold',
  },
} as const

type Weight = string | number | undefined
/** Custom fonts ship one file per weight: map a fontWeight to its family so Android doesn't fake bold. */
export const familyFor = (w: Weight) => {
  const n = w === 'bold' ? 700 : w === 'normal' || w === undefined ? 400 : Number(w)
  const f = theme.family
  return n >= 800 ? f.black : n >= 700 ? f.bold : n >= 600 ? f.semibold : n >= 500 ? f.medium : f.regular
}
