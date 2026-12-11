/** Local Monday 00:00 of the week containing `d`. */
export const weekStart = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime()
