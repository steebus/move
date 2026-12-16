import { useEffect, useState } from 'react'
import { type TextProps } from 'react-native'
import { Text } from '@/components/ui/Text'
import { useMotion } from '@/motion'

/** A number that rolls up from 0 on an ease-out when it first shows, and to its new value when it changes. */
export function CountUp({ value, format = n => String(Math.round(n)), ms = 700, ...rest }: { value: number; format?: (n: number) => string; ms?: number } & TextProps) {
  const { reduce } = useMotion()
  const [shown, setShown] = useState(reduce ? value : 0)
  useEffect(() => {
    if (reduce) return setShown(value)
    const from = shown, start = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / ms)
      setShown(from + (value - from) * (1 - (1 - t) ** 4)) // ease-out-quart
      if (t < 1) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [value, reduce]) // eslint-disable-line react-hooks/exhaustive-deps -- starts from whatever is shown now
  return <Text {...rest}>{format(shown)}</Text>
}
