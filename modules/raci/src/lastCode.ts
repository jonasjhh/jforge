import { parseCode } from "../shared";

const KEY = "raci:last-code";

/** The tournament this phone had open last, to go on with. */
export const lastCode = {
  get: () => parseCode(localStorage.getItem(KEY) ?? ""),
  set: (code: string) => localStorage.setItem(KEY, code),
  /** Forgets the code if it is this one: its tournament is gone. */
  forget: (code: string) => {
    if (lastCode.get() === code) localStorage.removeItem(KEY);
  },
};
