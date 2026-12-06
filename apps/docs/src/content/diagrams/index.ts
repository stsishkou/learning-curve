// Every diagram of the guide, by the name a chapter or its prose asks for.
import { PART_7_DIAGRAMS } from './part-7.ts'
import type { Diagram } from './types.ts'

export const DIAGRAMS: Readonly<Record<string, Diagram>> = { ...PART_7_DIAGRAMS }

export const diagramByName = (name: string): Diagram | undefined => DIAGRAMS[name]
