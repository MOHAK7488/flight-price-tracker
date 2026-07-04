import { useEffect, useState, useCallback } from "react";
import { supabase } from "./supabaseClient";
import Login from "./components/Login";
import RouteForm from "./components/RouteForm";
import RouteList, { statusOf } from "./components/RouteList";

const TODAY_LABEL = new Date().toLocaleDateString("en-GB", {
  weekday: "short",
  day: "2-digit",
  month: "short",
});

export default function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [routes, setRoutes] = useState([]);
  const [routesLoading, setRoutesLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthLoading(false);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => setSession(session));
    return () => subscription.unsubscribe();
  }, []);

  const refresh = useCallback(() => {
    if (!session) return;
    setRoutesLoading(true);
    supabase
      .from("routes")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setRoutes(data || []);
        setRoutesLoading(false);
      });
  }, [session]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (authLoading) return null;
  if (!session) return <Login />;

  const belowCount = routes.filter((r) => statusOf(r).key === "below").length;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <div className="wordmark">
            <span className="wordmark__mark">&#9992;</span>
            FARE WATCH
          </div>
          <div className="app-header__status">
            {TODAY_LABEL} &middot; {routes.length}{" "}
            {routes.length === 1 ? "route" : "routes"} watched
            {belowCount > 0 && (
              <>
                {" "}
                &middot; <strong>{belowCount} below target</strong>
              </>
            )}
          </div>
        </div>
        <button
          className="btn-signout"
          onClick={() => supabase.auth.signOut()}
        >
          Sign out
        </button>
      </header>

      <RouteForm userId={session.user.id} onAdded={refresh} />
      <RouteList routes={routes} loading={routesLoading} onChange={refresh} />
    </div>
  );
}
