import type { GenericValidator } from 'convex/values'

// Tool arguments are written once, as Convex validators. These turn them into the JSON Schema an agent reads, and
// into errors it can act on.
type Any = GenericValidator & Record<string, any>
type Json = Record<string, unknown>
const fieldsOf = (v: Any) => Object.entries(v.fields as Record<string, Any>)

export function jsonSchema(validator: GenericValidator): Json {
  const v = validator as Any
  switch (v.kind) {
    case 'string': return { type: 'string' }
    case 'float64': return { type: 'number' }
    case 'boolean': return { type: 'boolean' }
    case 'null': return { type: 'null' }
    case 'id': return { type: 'string', description: `id from ${v.tableName}` }
    case 'literal': return { type: typeof v.value, const: v.value }
    case 'array': return { type: 'array', items: jsonSchema(v.element) }
    case 'object': return {
      type: 'object',
      properties: Object.fromEntries(fieldsOf(v).map(([k, f]) => [k, jsonSchema(f)])),
      required: fieldsOf(v).filter(([, f]) => f.isOptional !== 'optional').map(([k]) => k),
      additionalProperties: false,
    }
    case 'union': return v.members.every((m: Any) => m.kind === 'literal' && typeof m.value === 'string')
      ? { type: 'string', enum: v.members.map((m: Any) => m.value) }
      : { anyOf: v.members.map(jsonSchema) }
    default: throw new Error(`no JSON Schema for ${v.kind}`)
  }
}

const show = (x: unknown) => JSON.stringify(x)?.slice(0, 80)

/** What's wrong with a value, naming the place, or null. In a union of objects it judges the one with the same `kind`. */
export function problem(validator: GenericValidator, x: unknown, at = 'arguments'): string | null {
  const v = validator as Any
  if (x === undefined) return v.isOptional === 'optional' ? null : `${at} is missing`
  const want = (ok: boolean, what: string) => (ok ? null : `${at} should be ${what}, not ${show(x)}`)
  switch (v.kind) {
    case 'string': return want(typeof x === 'string', 'text')
    case 'id': return want(typeof x === 'string', `an id from ${v.tableName}`)
    case 'float64': return want(typeof x === 'number', 'a number')
    case 'boolean': return want(typeof x === 'boolean', 'true or false')
    case 'null': return want(x === null, 'null')
    case 'literal': return want(x === v.value, show(v.value)!)
    case 'array':
      if (!Array.isArray(x)) return want(false, 'a list')
      for (const [i, y] of x.entries()) { const p = problem(v.element, y, `${at}[${i}]`); if (p) return p }
      return null
    case 'object': {
      if (typeof x !== 'object' || x === null || Array.isArray(x)) return want(false, 'an object')
      const known = fieldsOf(v).map(([k]) => k)
      const extra = Object.keys(x).find(k => !known.includes(k))
      if (extra !== undefined) return `${at} has no "${extra}"; it takes ${known.join(', ') || 'nothing'}`
      for (const [k, f] of fieldsOf(v)) { const p = problem(f, (x as Json)[k], `${at}.${k}`); if (p) return p }
      return null
    }
    case 'union': {
      const members = v.members as Any[]
      if (members.some(m => problem(m, x, at) === null)) return null
      const same = members.find(m => m.kind === 'object' && m.fields.kind && problem(m.fields.kind, (x as Json | null)?.kind) === null)
      if (same) return problem(same, x, at)
      const kinds = members.flatMap(m => (m.kind === 'literal' ? [show((m as Any).value)] : m.kind === 'object' && m.fields.kind ? [`{kind: ${show((m.fields.kind as Any).value)}, …}`] : [m.kind === 'float64' ? 'number' : m.kind]))
      return want(false, `one of ${kinds.join(', ')}`)
    }
    default: return null
  }
}
