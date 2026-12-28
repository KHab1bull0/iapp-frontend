/**
 * Loading placeholders: the grey shapes standing in for a page's content,
 * drawn the size of what replaces them, so nothing jumps when it arrives.
 * Pages come in without an animation; the shapes are what shows meanwhile.
 * Set this to false to have none (a loading view then keeps only its hidden
 * "Loading…" for screen readers).
 */
export const SKELETONS = true

/** A skeleton container's own class while skeletons are on; none while off, so no empty card shows. */
export const skeletonClass = (className?: string) => (SKELETONS ? className : undefined)
