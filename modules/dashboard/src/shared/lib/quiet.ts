import { createContext, useContext } from 'react'

const Quiet = createContext(false)

/** The page gives this to its cards: whether the plan is set to quiet mode (PRG-quiet). */
export const QuietProvider = Quiet.Provider

/** Whether to leave out lateness, forecast verdicts and the red that goes with them. */
export const useQuiet = (): boolean => useContext(Quiet)
