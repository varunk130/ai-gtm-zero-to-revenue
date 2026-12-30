import { useEffect, useState } from "react";
import { ROLES } from "./flows";
import { WIDGETS } from "./flows/index";
import { Dashboard } from "./pages/Dashboard";
import { How } from "./pages/How";
import { Overview } from "./pages/Overview";
import { Workflows } from "./pages/Workflows";
import { useDesk } from "./state";

const PAGES = [["", "Overview"], ["dashboard", "Dashboard"], ["workflows", "Workflows"], ["how", "How it works"]] as const;
const route = () => location.hash.replace(/^#\/?/, "").split("/");

export function App() {
  const [[page, part], go] = useState(route), { role, setRole } = useDesk();
  useEffect(() => {
    const change = () => { const was = document.body.dataset.page, now = route(); go(now); if (was !== now[0]) scrollTo(0, 0); document.body.dataset.page = now[0]; };
    document.body.dataset.page = route()[0];
    addEventListener("hashchange", change);
    return () => removeEventListener("hashchange", change);
  }, []);

  // One widget on its own, for embedding in another page.
  const Alone = WIDGETS[new URLSearchParams(location.search).get("show") ?? ""];
  if (Alone) return <main className="alone"><Alone /><p className="hint">Zero to Revenue, a go-to-market (GTM) demo. Simulated data.</p></main>;

  return (
    <>
      <header className="top"><div className="wrap">
        <a className="brand" href="#/"><svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="6" /><circle cx="12" cy="13" r="5" /><path d="M0 14h24v4a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6z" /></svg>Zero to Revenue<span>GTM</span></a>
        <nav aria-label="Pages">{PAGES.map(([id, name]) => <a key={id} href={`#/${id}`} aria-current={(page || "") === id ? "page" : undefined}>{name}</a>)}</nav>
        <label className="view-as">View as<select value={role} onChange={(e) => { setRole(e.target.value); if (page !== "dashboard") location.hash = "#/dashboard"; }}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></label>
      </div></header>
      <main className="wrap">{page === "dashboard" ? <Dashboard /> : page === "workflows" ? <Workflows part={part} /> : page === "how" ? <How /> : <Overview />}</main>
      <footer className="wrap">Helix Biosciences, its customers, deals and messages are made up. Nothing is ever sent.</footer>
    </>
  );
}
