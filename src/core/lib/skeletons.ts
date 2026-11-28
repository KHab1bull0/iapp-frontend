/**
 * Loading placeholders (the grey shapes standing in for a page's content)
 * are switched off: every page now comes in with its own animation, and
 * the shapes before it felt like extra noise. The skeleton code is kept;
 * set this to true to bring them back everywhere.
 *
 * While off, a loading view keeps only its hidden "Loading…" for screen
 * readers (aria-busy stays), so assistive tech still hears it.
 */
export const SKELETONS = false

/** A skeleton container's own class while skeletons are on; none while off, so no empty card shows. */
export const skeletonClass = (className?: string) => (SKELETONS ? className : undefined)
