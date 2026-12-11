export const FEELING = ['', '😫', '😕', '😐', '🙂', '🤩']
export const minutes = (start: number, end?: number) => (end ? `${Math.max(1, Math.round((end - start) / 60000))} min` : 'in progress')
