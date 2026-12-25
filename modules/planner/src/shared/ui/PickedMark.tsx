/** The ✓ in the corner of a picked event, shared by the week and the month */
export function PickedMark() {
  return (
    <span
      aria-hidden
      data-picked-mark
      className="pointer-events-none absolute top-[3px] left-[3px] z-1 grid size-3.5 place-items-center rounded-full bg-ink text-[0.75rem]/none text-surface"
    >
      ✓
    </span>
  )
}
