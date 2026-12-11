// Body measurements you can log. Weight in kg, body fat in %, the rest in cm.
export const BODY_KINDS = [
  { key: 'weight', label: 'Body weight', unit: 'kg' },
  { key: 'waist', label: 'Waist', unit: 'cm' },
  { key: 'chest', label: 'Chest', unit: 'cm' },
  { key: 'arm', label: 'Arm', unit: 'cm' },
  { key: 'thigh', label: 'Thigh', unit: 'cm' },
  { key: 'hips', label: 'Hips', unit: 'cm' },
  { key: 'bodyfat', label: 'Body fat', unit: '%' },
] as const
