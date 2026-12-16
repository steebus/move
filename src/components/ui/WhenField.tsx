import { DateTimePickerAndroid } from '@react-native-community/datetimepicker'
import { Platform, Pressable, View } from 'react-native'
import { Field, Label } from '@/components/ui/Field'
import { Text } from '@/components/ui/Text'
import { theme } from '@/theme'

const pad = (n: number) => String(n).padStart(2, '0')
const show = (mode: 'date' | 'time', v: string) =>
  !v ? '' : mode === 'time' ? new Date(`2000-01-01T${v}`).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }) : new Date(`${v}T12:00`).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

/**
 * A day ('YYYY-MM-DD') or a time of day ('HH:MM') picked with the phone's own date or clock picker.
 * ponytail: the web keeps a typed field; the system pickers are Android's.
 */
export function WhenField({ label, mode, value, onChange, optional }: {
  label: string; mode: 'date' | 'time'; value: string; onChange: (v: string) => void; optional?: boolean
}) {
  if (Platform.OS !== 'android') {
    return <Field label={label} value={value} onChangeText={onChange} placeholder={mode === 'date' ? 'YYYY-MM-DD' : 'hh:mm'} keyboardType="numbers-and-punctuation" />
  }
  const open = () => {
    const now = new Date()
    const at = !value ? now : mode === 'date' ? new Date(`${value}T12:00`) : new Date(now.getFullYear(), now.getMonth(), now.getDate(), ...value.split(':').map(Number) as [number, number])
    DateTimePickerAndroid.open({
      mode, value: isNaN(at.getTime()) ? now : at, is24Hour: false,
      onChange: (e, d) => {
        if (e.type !== 'set' || !d) return
        onChange(mode === 'date' ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : `${pad(d.getHours())}:${pad(d.getMinutes())}`)
      },
    })
  }
  return (
    <View style={{ gap: theme.space.xs }}>
      <Label>{label}</Label>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.xs }}>
        <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={`${label}: ${show(mode, value) || 'not set'}`}
          style={{ flex: 1, borderWidth: 1, borderColor: theme.color.line, backgroundColor: theme.color.field, borderRadius: theme.radius.sm, paddingHorizontal: 14, minHeight: 48, justifyContent: 'center' }}>
          <Text style={{ fontSize: 17, color: value ? theme.color.text : theme.color.muted }}>{show(mode, value) || (mode === 'date' ? 'Pick a day' : 'Pick a time')}</Text>
        </Pressable>
        {optional && !!value && (
          <Pressable onPress={() => onChange('')} accessibilityRole="button" accessibilityLabel={`Clear ${label}`} hitSlop={8} style={{ minWidth: 44, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 20, color: theme.color.muted }}>×</Text>
          </Pressable>
        )}
      </View>
    </View>
  )
}
