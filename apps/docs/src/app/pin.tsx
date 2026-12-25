import { PINNED_COMMIT } from '@lc/docs-contract'
import { createContext, use } from 'react'

/** The commit the references of the chapter being rendered point at; the guide's pinned one outside a chapter. */
export const PinContext = createContext<string>(PINNED_COMMIT)

export const usePin = (): string => use(PinContext)
