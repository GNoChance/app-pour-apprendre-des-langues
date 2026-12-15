export type Rating = 'again' | 'hard' | 'good' | 'easy'

export type StepUse = { usedHint: boolean; unknown: boolean; repeated: boolean; easy: boolean }

/** Règles du design : aide forte = again, répéter = hard, sans aide = good, « facile » = easy. */
export function ratePhrase(o: StepUse): Rating {
  if (o.unknown || o.usedHint) return 'again'
  if (o.repeated) return 'hard'
  if (o.easy) return 'easy'
  return 'good'
}
