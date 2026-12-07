import type { EventKind } from './types'

/** What a session can be: an ordinary one, or one of the checkpoints of its course */
export const SESSION_KINDS = ['study', 'lab', 'quiz', 'exam'] as const

export type SessionKind = (typeof SESSION_KINDS)[number]

export const isSessionKind = (kind: unknown): kind is SessionKind => SESSION_KINDS.some((own) => own === kind)

/** A lab, a quiz or an exam: the points of a course its countdown strip marks */
export const isCheckpoint = (event: { kind: EventKind }): boolean => event.kind !== 'study' && isSessionKind(event.kind)
