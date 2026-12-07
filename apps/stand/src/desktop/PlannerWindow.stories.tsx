import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, waitFor } from 'storybook/test'

// The page is not a component of this workspace's kit: it is plain HTML owned by apps/desktop, which the stand
// serves as static files (`staticDirs` in .storybook/main.ts) and frames, so no app imports another.
const PAGE = 'desktop-window/index.html'
const PLANNER = encodeURIComponent('http://localhost:3000/')

const meta = {
  title: 'Desktop window/Own page',
  parameters: { layout: 'fullscreen' },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

const page = (name: string, query: string, heading: string): Story => ({
  render: () => (
    // oxlint-disable-next-line react/iframe-missing-sandbox -- the stand's own static page: the test reads its heading, so it keeps its scripts and its origin
    <iframe title={name} src={`${PAGE}?${query}`} className="block h-[420px] w-full border-0" />
  ),
  play: async ({ canvasElement }) => {
    await waitFor(
      async () => {
        const shown = canvasElement.querySelector('iframe')?.contentDocument?.getElementById('title')?.textContent
        await expect(shown).toBe(heading)
      },
      // The frame fetches a page and its script: with every story running at once that takes more than the default second.
      { timeout: 5000 },
    )
  },
})

export const Opening = page('Opening the planner', 'state=opening&lang=en', 'Opening the planner…')

export const NotReachable = page(
  'The planner does not answer',
  `state=down&lang=en&to=${PLANNER}`,
  "Can't reach the planner",
)

export const NotReachableRussian = page(
  'The planner does not answer, in Russian',
  `state=down&lang=ru&to=${PLANNER}`,
  'Планировщик недоступен',
)

export const NotReachableSpanish = page(
  'The planner does not answer, in Spanish',
  `state=down&lang=es&to=${PLANNER}`,
  'No se puede abrir el planificador',
)
