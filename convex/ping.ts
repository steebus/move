import { ownerQuery } from './lib/owner'

// Lets the client check it's allowed in, right after sign-in.
export const ping = ownerQuery({ args: {}, handler: () => 'ok' })
