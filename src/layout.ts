import { useWindowDimensions } from 'react-native'

// Foldable-aware layout: the Magic V5's outer screen is narrow, the inner one near-square.
export const WIDE_DP = 600

export function useLayout() {
  const { width, height } = useWindowDimensions()
  const wide = width >= WIDE_DP
  return { width, height, wide, columns: wide ? 2 : 1, maxContent: wide ? 1100 : width }
}
