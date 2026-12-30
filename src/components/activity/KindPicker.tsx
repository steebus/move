import { Feather } from '@expo/vector-icons'
import { Pressable, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { Text } from '@/components/ui/Text'
import { ACTIVITY, ACTIVITY_KINDS, type ActivityKind } from '@/lib/activity'
import { enter } from '@/motion'
import { theme } from '@/theme'

/** "What kind?": the four activity kinds as big tiles, two by two. */
export function KindPicker({ onPick, kinds = ACTIVITY_KINDS }: { onPick: (k: ActivityKind) => void; kinds?: readonly ActivityKind[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
      {kinds.map((k, i) => (
        <Animated.View key={k} entering={enter.item(i)} style={{ flexBasis: '47%', flexGrow: 1 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${ACTIVITY[k].label}: ${ACTIVITY[k].hint}`} onPress={() => onPick(k)}
            style={({ pressed }) => ({
              minHeight: 88, padding: theme.space.md, gap: 3, borderRadius: theme.radius.md, borderWidth: 1,
              borderColor: theme.color.line, backgroundColor: pressed ? theme.color.soft : theme.color.surface,
            })}>
            <Feather name={ACTIVITY[k].icon} size={20} color={theme.color.accent} />
            <Text style={{ fontSize: 17, fontWeight: '700' }}>{ACTIVITY[k].label}</Text>
            <Text style={{ fontSize: 13, color: theme.color.muted }}>{ACTIVITY[k].hint}</Text>
          </Pressable>
        </Animated.View>
      ))}
    </View>
  )
}

/** A small kind tag for cards and rows. */
export function KindTag({ kind }: { kind: ActivityKind }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Feather name={ACTIVITY[kind].icon} size={13} color={theme.color.accent} />
      <Text style={{ fontSize: 13, fontWeight: '700', color: theme.color.accent }}>{ACTIVITY[kind].label}</Text>
    </View>
  )
}

/** The kind as just its icon, for the start of a card's title. */
export const KindIcon = ({ kind }: { kind: ActivityKind }) => (
  <Feather name={ACTIVITY[kind].icon} size={16} color={theme.color.accent} accessibilityLabel={ACTIVITY[kind].label} />
)
