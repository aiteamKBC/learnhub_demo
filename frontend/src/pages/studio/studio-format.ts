// Small wording and number helpers shared by the studio pages.

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`

/** "3 sections, 12 lessons" for a course row. */
export function contentLabel(c: { section_count: number; lecture_count: number }) {
  return `${plural(c.section_count, 'section', 'sections')}, ${plural(c.lecture_count, 'lesson', 'lessons')}`
}

/**
 * A StatCard trend from this period and the one before ("▲ 18%"). Nothing when there is
 * nothing to compare with (the period before had none), so a first sale never reads "+∞%".
 * `fewerIsGood` flips the colour for figures where going down is the good news (refunds).
 */
export function trendOf(now: number, prev: number, fewerIsGood = false) {
  if (!prev) return undefined
  const pct = ((now - prev) / Math.abs(prev)) * 100
  const up = pct >= 0
  return { value: `${Math.round(Math.abs(pct)).toLocaleString('en-GB')}%`, up, good: fewerIsGood ? !up : up }
}
