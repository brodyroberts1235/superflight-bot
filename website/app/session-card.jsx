export default function SessionCard({ s }) {
  if (s.off) {
    return (
      <div className="sess">
        <div className="sess-head"><span className="sess-name">{s.name}</span><span className="pill">Not on roster</span></div>
      </div>
    );
  }
  const state = s.away ? ["bad", `Can't march · ${s.away}`] : s.skipping ? ["bad", "Skipping"]
    : s.spots.length ? ["good", "Marching"] : s.standby ? ["warn", "Standby"] : ["", "Not assigned"];
  return (
    <div className={`sess ${state[0]}`}>
      <div className="sess-head">
        <span className="sess-name">{s.name}</span>
        <span className={`pill ${state[0]}`}>{state[1]}</span>
      </div>
      {s.spots.length ? (
        s.spots.map((sp, i) => (
          <p key={i} className="spot">
            {sp.text}
            {sp.training && <span className="tag">Training</span>}
          </p>
        ))
      ) : (
        <p className="spot none">{s.standby ? "Waiting on Standby" : "No spot right now"}</p>
      )}
      {s.house && <p className="meta">{s.house} hall</p>}
    </div>
  );
}
