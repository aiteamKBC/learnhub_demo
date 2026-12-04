import type { useCourse } from '@/features/catalog/api'

// Live intakes on the programme page (M37): shared rules for the buy box and the intakes list.

export type Intake = NonNullable<ReturnType<typeof useCourse>['data']>['intakes'][number]

/** Can a live place on this intake be bought now? Booking open and a place left. M38: an
 * intake whose weekly groups aren't set yet books too; the learner picks a slot later. */
export const bookable = (i: Intake) => i.booking_open && i.places_left !== 0
