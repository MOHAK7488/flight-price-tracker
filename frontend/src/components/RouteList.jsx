import { supabase } from "../supabaseClient";

function formatDate(iso) {
  if (!iso) return "\u2014";
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

function formatMoney(currency, value) {
  if (value === null || value === undefined) return null;
  return `${currency} ${Number(value).toLocaleString("en-IN")}`;
}

export function statusOf(route) {
  if (!route.active) return { key: "paused", label: "Paused" };
  if (
    route.last_checked_price !== null &&
    route.last_checked_price !== undefined &&
    Number(route.last_checked_price) <= Number(route.threshold_price)
  ) {
    return { key: "below", label: "Below target" };
  }
  return { key: "watching", label: "Watching" };
}

export default function RouteList({ routes, loading, onChange }) {
  async function toggleActive(route) {
    await supabase
      .from("routes")
      .update({ active: !route.active })
      .eq("id", route.id);
    onChange();
  }

  async function removeRoute(route) {
    if (!window.confirm(`Remove ${route.origin} \u2192 ${route.destination}?`)) return;
    await supabase.from("routes").delete().eq("id", route.id);
    onChange();
  }

  return (
    <div className="panel">
      <div className="panel__title">Board</div>

      {!loading && routes.length > 0 && (
        <div className="board-header-row">
          <span>Route</span>
          <span>Depart</span>
          <span>Target</span>
          <span>Last fare</span>
          <span>Status</span>
          <span></span>
        </div>
      )}

      <div className="board-body">
        {loading && <div className="board-empty">Loading board\u2026</div>}

        {!loading && routes.length === 0 && (
          <div className="board-empty">
            Board is empty. Add a route above to start watching fares.
          </div>
        )}

        {!loading &&
          routes.map((route) => {
            const status = statusOf(route);
            const lastFare = formatMoney(route.currency, route.last_checked_price);
            return (
              <div
                key={route.id}
                className={`board-row${!route.active ? " board-row--paused" : ""}`}
              >
                <span className="board-row__route">
                  {route.origin} &rarr; {route.destination}
                </span>
                <span className="board-row__meta">
                  {formatDate(route.depart_date)}
                  {route.return_date ? ` \u2013 ${formatDate(route.return_date)}` : ""}
                </span>
                <span>{formatMoney(route.currency, route.threshold_price)}</span>
                <span className={lastFare ? "" : "board-row__fare--empty"}>
                  {lastFare || "not checked yet"}
                </span>
                <span>
                  <span className={`status-badge status-badge--${status.key}`}>
                    {status.label}
                  </span>
                </span>
                <span className="board-row__actions">
                  <button className="icon-btn" onClick={() => toggleActive(route)}>
                    {route.active ? "Pause" : "Resume"}
                  </button>
                  <button
                    className="icon-btn icon-btn--danger"
                    onClick={() => removeRoute(route)}
                  >
                    Remove
                  </button>
                </span>
              </div>
            );
          })}
      </div>
    </div>
  );
}
