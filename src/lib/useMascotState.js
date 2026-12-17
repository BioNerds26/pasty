// src/lib/useMascotState.js
//
// One answer to "is Dodo standing on this page", for the owl and for anything drawn around her.
//
// This is a hook, so it belongs with the other hooks at the top of a component. Called below a
// loading or error return it changes the number of hooks between the skeleton render and the loaded
// one, and React throws #310: the whole dashboard goes down for every student.
import { useLocation } from "react-router-dom";

import { useFeature } from "./features";
import { MASCOT_FEATURE, mascotStateFor } from "./mascot";

export function useMascotState() {
  const { pathname } = useLocation();
  const { visible } = useFeature(MASCOT_FEATURE);
  return mascotStateFor(visible, pathname);
}
