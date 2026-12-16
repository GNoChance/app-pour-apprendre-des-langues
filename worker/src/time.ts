const fmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23', weekday: 'short',
})

function parts(ms: number) {
  const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((x) => [x.type, x.value]))
  return { y: Number(p.year), m: Number(p.month), d: Number(p.day), h: Number(p.hour), wd: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday) }
}

/** Jour calendaire AAAA-MM-JJ en Europe/Paris. */
export function parisDay(ms: number): string {
  const { y, m, d } = parts(ms)
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/** ms UTC du lundi 00:00 (Paris) de la semaine qui contient `ms`. */
export function parisWeekStart(ms: number): number {
  const { y, m, d, wd } = parts(ms)
  const monday = Date.UTC(y, m - 1, d) - wd * 86_400_000 // minuit UTC de la date locale du lundi
  // minuit Paris = minuit UTC moins le décalage (1 h ou 2 h) ; on garde celui qui tombe bien à 00 h Paris
  for (const off of [2, 1]) {
    const cand = monday - off * 3_600_000
    if (parts(cand).h === 0 && parisDay(cand) === parisDay(monday + 12 * 3_600_000)) return cand
  }
  return monday - 3_600_000
}
