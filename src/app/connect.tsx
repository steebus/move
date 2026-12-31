import { useAction, useMutation, useQuery } from 'convex/react'
import { ConvexError } from 'convex/values'
import * as Linking from 'expo-linking'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Platform, View } from 'react-native'
import { api } from '../../convex/_generated/api'
import { Button } from '@/components/ui/Button'
import { cardStyle, Screen } from '@/components/ui/Screen'
import { Text } from '@/components/ui/Text'
import { goesTo, ownsRedirect, readClient, withParams } from '@/lib/oauth'
import { theme } from '@/theme'

const body = { fontSize: 17 } as const
const quiet = { fontSize: 15, color: theme.color.muted } as const
const leave = (url: string) => { if (Platform.OS === 'web') window.location.assign(url); else void Linking.openURL(url) }

/** Agents that can use Move over MCP. An agent signing in lands here too, with its request in the address. */
export default function Connect() {
  const p = useLocalSearchParams<{ client_id?: string; redirect_uri?: string; code_challenge?: string; code_challenge_method?: string; response_type?: string; state?: string }>()
  return p.client_id === undefined ? <Agents /> : <Approve p={p} />
}

function Approve({ p }: { p: { client_id?: string; redirect_uri?: string; code_challenge?: string; code_challenge_method?: string; response_type?: string; state?: string } }) {
  const approve = useAction(api.oauth.approve)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const client = readClient(p.client_id ?? '')
  const to = p.redirect_uri
  // Nothing is sent to an address the agent didn't register, not even a no.
  if (!client || !to || !ownsRedirect(client, to) || p.response_type !== 'code' || p.code_challenge_method !== 'S256' || !p.code_challenge) {
    return <Screen title="Can’t connect"><Text style={body}>This sign-in link is broken or incomplete. Start again from the agent.</Text></Screen>
  }
  const allow = async () => {
    setBusy(true)
    setError(undefined)
    try {
      leave(await approve({ clientId: p.client_id!, redirectUri: to, challenge: p.code_challenge!, state: p.state, zone: Intl.DateTimeFormat().resolvedOptions().timeZone }))
    } catch (e) {
      setError(e instanceof ConvexError ? String(e.data) : 'That didn’t go through. Try again.')
      setBusy(false)
    }
  }
  return (
    <Screen title="Connect an agent">
      <View style={cardStyle}>
        <Text style={{ fontSize: 20, fontWeight: '700' }}>“{client.name}” wants to use Move</Text>
        <Text style={body}>Access goes to <Text style={{ fontWeight: '700' }}>{goesTo(to)}</Text>.</Text>
        <Text style={quiet}>It will see everything here: exercises, workouts, history, injuries, body measurements. It can add, change and delete them. The name is whatever the agent calls itself, so go by where the access goes.</Text>
      </View>
      <Text style={body}>Only allow this if you just asked to connect it.</Text>
      {error && <Text accessibilityLiveRegion="polite" style={{ ...body, color: theme.color.red }}>{error}</Text>}
      <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
        <Button size="lg" label={busy ? 'Connecting…' : 'Allow'} disabled={busy} onPress={() => void allow()} />
        <Button size="lg" kind="secondary" label="Don’t allow" disabled={busy} onPress={() => leave(withParams(to, { error: 'access_denied', state: p.state }))} />
      </View>
    </Screen>
  )
}

function Agents() {
  const data = useQuery(api.oauth.agents, {})
  const disconnect = useMutation(api.oauth.disconnect)
  const date = (at: number) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  return (
    <Screen title="Agents" edges={['bottom']}>
      <View style={cardStyle}>
        <Text style={body}>Connect Claude or another MCP agent and it can read your training, suggest weights and reps, and write workouts. Add this address as a custom connector:</Text>
        <Text selectable style={{ ...body, fontWeight: '700' }}>{data?.url ?? '…'}</Text>
      </View>
      {data?.agents.length === 0 && <Text style={{ ...body, color: theme.color.muted }}>Nothing connected yet.</Text>}
      {data?.agents.map(a => (
        <View key={a._id} style={[cardStyle, { flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 17, fontWeight: '700' }}>{a.name}</Text>
            <Text style={quiet}>{goesTo(a.redirectUri)} · added {date(a.addedAt)} · last used {date(a.usedAt)}</Text>
          </View>
          <Button kind="danger" label="Disconnect" accessibilityLabel={`Disconnect ${a.name}`} onPress={() => void disconnect({ id: a._id })} />
        </View>
      ))}
    </Screen>
  )
}
