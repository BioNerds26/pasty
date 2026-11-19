import { createContext, useCallback, useContext, useMemo, useState } from "react";

import ParentInviteModal from "../components/ParentInviteModal";

const ParentInviteContext = createContext({ openInvite: () => {} });

// One shared "Ask my parent to subscribe" pop-up for the whole app (so the challenge results, the dashboard card and the
// upgrade pop-up can all open the same one).
//   const { openInvite } = useParentInvite();   openInvite();   openInvite({ score: 4, total: 5 });
// Mount it ABOVE UpgradeProvider, because the upgrade pop-up opens this one.
export function ParentInviteProvider({ children }) {
  const [state, setState] = useState(null); // null = closed, otherwise { challenge, n }
  const openInvite = useCallback((challenge = null) => setState((s) => ({ challenge, n: (s?.n ?? 0) + 1 })), []);
  const close = useCallback(() => setState(null), []);
  const value = useMemo(() => ({ openInvite }), [openInvite]);

  return (
    <ParentInviteContext.Provider value={value}>
      {children}
      {/* A fresh copy every time it opens, so nothing from the last time is left over */}
      {state && <ParentInviteModal key={state.n} open onClose={close} challenge={state.challenge} />}
    </ParentInviteContext.Provider>
  );
}

export const useParentInvite = () => useContext(ParentInviteContext);
