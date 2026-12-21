// Shown the instant a tab is clicked, while that page's data comes from the Roster Bot (so a click never looks ignored).
export default function Loading() {
  return (
    <div className="skel-page" aria-busy="true" aria-label="Loading">
      <div className="skel skel-intro" />
      <div className="skel-grid">
        <div className="skel skel-card" />
        <div className="skel skel-card" />
      </div>
      <div className="skel skel-row" />
      <div className="skel skel-row" />
      <div className="skel skel-row short" />
    </div>
  );
}
