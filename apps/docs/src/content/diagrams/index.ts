// Every diagram of the guide, by the name a chapter or its prose asks for.
import type { Diagram } from './types.ts'

export const DIAGRAMS: Readonly<Record<string, Diagram>> = {}

export const diagramByName = (name: string): Diagram | undefined => DIAGRAMS[name]
