/** A thin bar that fills while a preview sound plays (decorative: the button is disabled meanwhile). */
export function PlayProgress({ seconds }: { seconds: number }) {
  return (
    <span
      className="bell-play-progress"
      aria-hidden="true"
      style={{ animationDuration: `${seconds}s` }}
    />
  );
}
