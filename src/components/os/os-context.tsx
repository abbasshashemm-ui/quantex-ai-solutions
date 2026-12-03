"use client";

import { createContext, useContext } from "react";

export type OsControls = {
  /** Opens the assistant window; a question, when given, is sent at once. */
  openAssistant: (question?: string) => void;
  /** Opens the command bar over whatever is on screen. */
  openCommand: () => void;
};

export const OsContext = createContext<OsControls>({
  openAssistant: () => {},
  openCommand: () => {},
});

export function useOs(): OsControls {
  return useContext(OsContext);
}
