import { addDays, moduleHours, mondayOf, nowMinsk, parseModules, ymd, type Plan } from '@lc/plan-domain'
import { MIN_WEEKS, accuracyReport, newCoursePace } from '@lc/plan-domain/insights'
import { draftLinks, draftText, type IntakeAnswer } from '@lc/plan-domain/intake'
import { parseNoteAppend, sessionOfKey, type SessionNote } from '@lc/plan-domain/notes'
import {
  PLAN_SCHEMA,
  UPDATE_SCHEMA,
  catchUpPrompt,
  catchUpReport,
  compactPlan,
  historyMove,
  historyReport,
  historyStepTarget,
  parseUpdate,
  planBrief,
  planGuide,
  reportPreview,
  updateOutcome,
  weekReviewPrompt,
} from '@lc/plan-domain/protocol'
import { rebalanceReply } from '@lc/plan-domain/rebalance'
import {
  failureMessage,
  parseFreeTimeQuery,
  parseHistoryQuery,
  parseHistoryStep,
  parseRebalanceArgs,
  type Actor,
  type PlanFailure,
  type PlanServices,
  type Result,
} from '@lc/plan-service'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import {
  CallToolRequestSchema,
  GetPromptRequestSchema,
  ListPromptsRequestSchema,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js'

import { PROMPTS, RESOURCES, TOOLS } from './tools'

const text = (value: string) => ({ content: [{ type: 'text' as const, text: value }] })
const json = (value: unknown) => text(JSON.stringify(value, null, 2))
/** The answer of a tool that declares an `outputSchema`: the object, and its JSON for clients that read text only. */
const typed = (value: object) => ({ ...json(value), structuredContent: { ...value } })
const refused = (message: string) => ({ ...text(message), isError: true })

const day = (value: unknown) => (typeof value === 'string' ? value : '')

/** Days `get_plan` shows when it is given none: eight weeks from the Monday of this week. */
const WINDOW_DAYS = 8 * 7

function narrowed(plan: Plan, args: Record<string, unknown>, now: number): Plan {
  // The whole plan is several times what an assistant needs to answer about the coming weeks.
  const window = !day(args.from) && !day(args.to)
  const from = window ? ymd(mondayOf(now)) : day(args.from)
  const to = window ? addDays(from, WINDOW_DAYS - 1) : day(args.to)
  const shown = compactPlan(plan, args.descriptions === true)
  return {
    ...shown,
    events: shown.events.filter(
      (e) =>
        (typeof args.calendar !== 'string' || e.calendar === args.calendar) &&
        (!from || e.start.slice(0, 10) >= from) &&
        (!to || e.start.slice(0, 10) <= to),
    ),
  }
}

/** A note with the session it is about, as `get_notes` lists it; null fields once that session is gone */
function noteRow(plan: Plan, note: SessionNote) {
  const session = sessionOfKey(plan, note.key)
  return {
    key: note.key,
    title: session?.title ?? null,
    calendar: session?.calendar ?? null,
    start: session?.start ?? null,
    updated: note.updated,
    markdown: note.markdown,
  }
}

/** A read's answer, and for a draft what New course would make of it: its text, links, the pace offered and hours. */
function courseRead(plan: Plan, answer: IntakeAnswer, now: number) {
  if (answer.kind !== 'draft') return answer
  const pace = newCoursePace(plan, now)
  const modules = draftText(answer.draft)
  const hours = parseModules(modules).map((module) => ({ module: module.title, hours: moduleHours(module, pace.pace) }))
  return { ...answer, modules, links: draftLinks(answer.draft), pace, hours }
}

/** The value of a call on the plan; its failure is thrown, for the handler to answer as a tool error. */
function unwrap<T>(result: Result<T, PlanFailure>): T {
  if (!result.ok) throw new Error(failureMessage(result.error))
  return result.value
}

/**
 * A Model Context Protocol server for the plan: an assistant reads the plan and its guide, previews an update and
 * applies it. Each tool is one call on `services` made for `actor`; the documents and their rules come from
 * `@lc/plan-domain`. Connect it to a transport to serve it.
 */
// oxlint-disable-next-line typescript/no-deprecated -- the tools are raw JSON Schema, which only Server takes
export function createMcpServer(services: PlanServices, actor: Actor, now: () => number = nowMinsk): Server {
  // oxlint-disable-next-line typescript/no-deprecated -- McpServer takes Zod shapes; the tools here are raw JSON Schema
  const server = new Server(
    { name: 'learning-curve', title: 'Study plan', version: '1.0.0' },
    {
      capabilities: { tools: {}, resources: {}, prompts: {} },
      instructions:
        'A personal study plan. Call get_guide first: it holds the rules of the plan and the format of an update. Read events with get_plan, check a change with preview_update, show the result to the person and store it with apply_update only when they agree.',
    },
  )

  const readPlan = async (): Promise<Plan> => unwrap(await services.plans.read(actor))

  server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: TOOLS }))

  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    const args = params.arguments ?? {}
    try {
      const plan = await readPlan()
      switch (params.name) {
        case 'get_guide':
          return text(planGuide(plan, now()))
        case 'get_plan':
          return json(narrowed(plan, args, now()))
        case 'get_accuracy':
          return typed(accuracyReport(plan, now(), typeof args.calendar === 'string' ? args.calendar : undefined))
        case 'get_history': {
          const view = unwrap(await services.plans.view(actor))
          return typed(historyReport(view.history, view.revision ?? null, parseHistoryQuery(args)))
        }
        case 'get_catch_up':
          return typed(catchUpReport(plan, now()))
        case 'find_free_time':
          return typed(unwrap(await services.busy.freeTime(actor, parseFreeTimeQuery(args))))
        case 'undo_changes':
        case 'redo_changes': {
          const { over, steps } = parseHistoryStep(args)
          const was = unwrap(await services.plans.view(actor))
          const to = historyStepTarget(was.history, params.name === 'undo_changes' ? -steps : steps)
          const view = unwrap(await services.plans.travel(actor, to, over))
          return typed(historyMove(plan, view.plan, view.history, view.revision ?? null, was.history.cursor))
        }
        case 'get_forecast': {
          const calendar = typeof args.calendar === 'string' ? args.calendar : undefined
          return json({
            minWeeks: MIN_WEEKS,
            courses: unwrap(await services.forecast.odds(actor, now(), calendar)),
          })
        }
        case 'read_course': {
          if (typeof args.url !== 'string') return refused('url is required')
          return json(courseRead(plan, unwrap(await services.intake.read(actor, args.url)), now()))
        }
        case 'get_notes': {
          if (typeof args.uid === 'string') return json(unwrap(await services.notes.session(actor, args.uid)))
          const rows = unwrap(await services.notes.list(actor)).notes.map((n) => noteRow(plan, n))
          return json(typeof args.calendar === 'string' ? rows.filter((r) => r.calendar === args.calendar) : rows)
        }
        case 'get_brief':
          return json(
            unwrap(await services.notes.brief(actor, now(), typeof args.uid === 'string' ? args.uid : undefined)),
          )
        case 'get_knowledge': {
          const topics = unwrap(await services.notes.knowledge(actor, now()))
          return json(typeof args.calendar === 'string' ? topics.filter((t) => t.calendar === args.calendar) : topics)
        }
        case 'add_to_note': {
          const line = parseNoteAppend(args)
          const options = { title: line.title, locale: line.locale }
          return json(unwrap(await services.notes.append(actor, line.uid, line.section, line.text, options)))
        }
        case 'preview_update': {
          const update = parseUpdate(args, plan)
          const preview = unwrap(await services.plans.preview(actor, update.changes))
          return typed({ ...reportPreview(preview), revision: preview.revision })
        }
        case 'apply_update': {
          const update = parseUpdate(args, plan)
          const report = reportPreview(unwrap(await services.plans.preview(actor, update.changes)))
          if (!report.ok) return { ...typed(report), isError: true }
          // Read from what was stored: the ids of new events and calendars are given out only then.
          const stored = unwrap(
            await services.plans.apply(actor, update.changes, { source: 'assistant', over: update.revision }),
          )
          return typed({ ...reportPreview(updateOutcome(plan, stored.plan)), applied: update.changes.length })
        }
        case 'rebalance_calendar': {
          const request = parseRebalanceArgs(args, plan)
          const result = unwrap(await services.rebalance.rebalance(actor, plan, request, args.options === true))
          return typed(rebalanceReply(result, request.calendar))
        }
        default:
          return refused(`Unknown tool "${params.name}"`)
      }
    } catch (err) {
      // A message the model can act on: which change is wrong and why.
      return refused(err instanceof Error ? err.message : String(err))
    }
  })

  server.setRequestHandler(ListResourcesRequestSchema, () => ({ resources: RESOURCES }))

  server.setRequestHandler(ReadResourceRequestSchema, async ({ params }) => {
    const known = RESOURCES.find((r) => r.uri === params.uri)
    if (!known) throw new Error(`Unknown resource "${params.uri}"`)
    const plan = await readPlan()
    const bodies: Record<string, () => string> = {
      'plan://guide': () => planGuide(plan, now()),
      'plan://plan': () => JSON.stringify(plan, null, 2),
      'plan://schema/plan': () => JSON.stringify(PLAN_SCHEMA, null, 2),
      'plan://schema/update': () => JSON.stringify(UPDATE_SCHEMA, null, 2),
    }
    const body = bodies[known.uri]
    if (!body) throw new Error(`No text for resource "${known.uri}"`)
    return { contents: [{ uri: known.uri, mimeType: known.mimeType, text: body() }] }
  })

  server.setRequestHandler(ListPromptsRequestSchema, () => ({ prompts: PROMPTS }))

  server.setRequestHandler(GetPromptRequestSchema, async ({ params }) => {
    const prompt = PROMPTS.find((p) => p.name === params.name)
    if (!prompt) throw new Error(`Unknown prompt "${params.name}"`)
    const plan = await readPlan()
    const args = params.arguments ?? {}
    const opening =
      prompt.name === 'review_week'
        ? weekReviewPrompt(plan, now(), args.week)
        : prompt.name === 'catch_up'
          ? catchUpPrompt(plan, now())
          : planBrief(plan, now(), { request: args.request })
    return {
      description: prompt.description,
      messages: [{ role: 'user' as const, content: { type: 'text' as const, text: opening } }],
    }
  })

  return server
}
