/** True in Safari on an iPhone or iPad, before Waypoint is on the Home Screen. */
export function needsInstalling(): boolean {
  const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const fromHomeScreen = (navigator as { standalone?: boolean }).standalone === true
    || window.matchMedia('(display-mode: standalone)').matches;
  return isApple && !fromHomeScreen;
}

/** In plain words: the only page Safari shows: how to put Waypoint on the Home Screen. */
export default function InstallHelp() {
  return (
    <main className="phone-page welcome">
      <img src="./icon-180.png" alt="" width={76} height={76} />
      <h1>Add Waypoint to Your Home Screen</h1>
      <div className="panel accent-blue">
        <ol className="steps">
          <li>Tap the <b>Share</b> button in Safari (a square with an arrow pointing up). It may be behind <b>⋯</b>.</li>
          <li>Scroll down and tap <b>Add to Home Screen</b>.</li>
          <li>Tap <b>Add</b>. If you see <b>Open as Web App</b>, keep it on.</li>
          <li>Close Safari and open <b>Waypoint</b> from its new icon.</li>
        </ol>
      </div>
      <p className="muted small">After that it opens without internet, and what you write stays on this iPhone.</p>
    </main>
  );
}
