import { createContext, useCallback, useContext, useMemo, useState } from "react";

import UpgradeModal from "../components/UpgradeModal";

const UpgradeContext = createContext({ openUpgrade: () => {} });

// One shared "Upgrade to Pasty Pro" pop-up for the whole app.
//   const { openUpgrade } = useUpgrade();   openUpgrade("Optional line about what they tried to open");
export function UpgradeProvider({ children }) {
  const [reason, setReason] = useState(null); // null = closed, "" = open without a reason
  const openUpgrade = useCallback((text = "") => setReason(text), []);
  const value = useMemo(() => ({ openUpgrade }), [openUpgrade]);

  return (
    <UpgradeContext.Provider value={value}>
      {children}
      <UpgradeModal open={reason !== null} onClose={() => setReason(null)} reason={reason || undefined} />
    </UpgradeContext.Provider>
  );
}

export const useUpgrade = () => useContext(UpgradeContext);
