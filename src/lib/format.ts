export const FEELING = ['', '😫', '😕', '😐', '🙂', '🤩']
export const minutes = (start: number, end?: number) => (end ? `${Math.max(1, Math.round((end - start) / 60000))} min` : 'in progress')

export const formatSet = (s: { reps?: number; weight?: number; seconds?: number; distance?: number; toFailure?: boolean }) =>
  [
    s.reps !== undefined && `${s.reps} reps`,
    s.weight !== undefined && `${s.weight} kg`,
    s.seconds !== undefined && `${s.seconds}s`,
    s.distance !== undefined && `${s.distance} m`,
    s.toFailure && 'to failure',
  ].filter(Boolean).join(' · ')
