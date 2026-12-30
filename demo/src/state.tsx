import { type ReactNode, createContext, useContext, useState } from "react";
import type { FlowId } from "./data";
import { FLOWS, ROLES } from "./flows";

interface Desk { role: string; setRole: (r: string) => void; approved: (id: FlowId) => boolean; decide: (id: FlowId, yes: boolean) => void }
const Shared = createContext<Desk>(null as unknown as Desk);
export const useDesk = () => useContext(Shared);

/** Who is looking, and which decisions have been made. It starts again when the page reloads. */
export function DeskProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState(ROLES[0]);
  const [yes, setYes] = useState<FlowId[]>(FLOWS.filter((f) => f.when).map((f) => f.id));
  const decide = (id: FlowId, ok: boolean) => setYes((all) => (ok ? [...new Set([...all, id])] : all.filter((x) => x !== id)));
  return <Shared.Provider value={{ role, setRole, approved: (id) => yes.includes(id), decide }}>{children}</Shared.Provider>;
}
