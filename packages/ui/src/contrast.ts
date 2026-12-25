/**
 * Colour arithmetic for checks: what a CSS colour paints on an sRGB screen and its WCAG 2 contrast. The derivation of
 * a course colour itself lives in `theme.css`; `deriveMark` repeats its formula so a table or a test can name the
 * colour the stylesheet should produce.
 */

export type Rgb = readonly [number, number, number]
export type Oklch = readonly [number, number, number]

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

function oklabOf([r, g, b]: Rgb): Rgb {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)]
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

/** sRGB components, gamma encoded, not clamped: outside 0–1 the colour is out of the sRGB gamut. */
function srgbOfOklab([L, a, b]: Rgb): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const lin: Rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
  return [
    Math.sign(lin[0]) * toGamma(Math.abs(lin[0])),
    Math.sign(lin[1]) * toGamma(Math.abs(lin[1])),
    Math.sign(lin[2]) * toGamma(Math.abs(lin[2])),
  ]
}

export function oklchOf(rgb: Rgb): Oklch {
  const [L, a, b] = oklabOf(rgb)
  const h = (Math.atan2(b, a) * 180) / Math.PI
  return [L, Math.hypot(a, b), h < 0 ? h + 360 : h]
}

const labOf = ([L, C, H]: Oklch): Rgb => [L, C * Math.cos((H * Math.PI) / 180), C * Math.sin((H * Math.PI) / 180)]

const inGamut = (rgb: Rgb) => rgb.every((c) => c >= -1e-6 && c <= 1 + 1e-6)
const clip = (rgb: Rgb): Rgb => [
  Math.min(1, Math.max(0, rgb[0])),
  Math.min(1, Math.max(0, rgb[1])),
  Math.min(1, Math.max(0, rgb[2])),
]
/** The distance of two colours in OKLab (ΔEOK): about 0.02 is the least a person tells apart side by side. */
export const deltaEOK = (x: Rgb, y: Rgb) => {
  const [a, b] = [oklabOf(x), oklabOf(y)]
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}

/** CSS Color 4 gamut mapping into sRGB: lower the chroma until clipping is no longer noticeable. */
function mapToSrgb(lch: Oklch): Rgb {
  const [L, C, H] = lch
  if (L >= 1) return [1, 1, 1]
  if (L <= 0) return [0, 0, 0]
  const exact = srgbOfOklab(labOf(lch))
  if (inGamut(exact)) return clip(exact)
  const JND = 0.02
  if (deltaEOK(clip(exact), exact) < JND) return clip(exact)
  let [low, high, lowInGamut] = [0, C, true]
  let best = clip(exact)
  while (high - low > 0.0001) {
    const chroma = (low + high) / 2
    const current = srgbOfOklab(labOf([L, chroma, H]))
    if (lowInGamut && inGamut(current)) {
      low = chroma
      continue
    }
    best = clip(current)
    const error = deltaEOK(best, current)
    if (error < JND) {
      if (JND - error < 0.0001) return best
      lowInGamut = false
      low = chroma
    } else high = chroma
  }
  return best
}

/**
 * What a colour paints in sRGB, by both ways a browser may bring it into the gamut: the CSS Color 4 mapping and a
 * plain clip. A check holds only when it holds for both.
 */
export function painted(lch: Oklch): { mapped: Rgb; clipped: Rgb } {
  return { mapped: mapToSrgb(lch), clipped: clip(srgbOfOklab(labOf(lch))) }
}

const luminance = ([r, g, b]: Rgb) => 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)

/** WCAG 2 contrast ratio of two sRGB colours, 1 to 21. */
export function contrast(x: Rgb, y: Rgb): number {
  const [a, b] = [luminance(x), luminance(y)]
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

/** `color-mix(in srgb, x p, y)`. */
export const mix = (x: Rgb, p: number, y: Rgb): Rgb => [
  x[0] * p + y[0] * (1 - p),
  x[1] * p + y[1] * (1 - p),
  x[2] * p + y[2] * (1 - p),
]

export function hexRgb(hex: string): Rgb {
  const digits = /^#?([0-9a-f]{6})$/i.exec(hex.trim())?.[1]
  if (!digits) throw new Error(`Not a #rrggbb colour: ${hex}`)
  const n = Number.parseInt(digits, 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

export const rgbHex = (rgb: Rgb) =>
  `#${rgb
    .map((c) =>
      Math.round(Math.min(1, Math.max(0, c)) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`

const NUMBER = String.raw`(-?[\d.]+(?:e-?\d+)?)(%?)`

/**
 * A colour as `getComputedStyle` writes it: `rgb()`/`rgba()`, `oklch()` or `color(srgb …)`. Returns OKLCH, which the
 * caller paints with `painted`.
 */
export function parseComputed(value: string): Oklch {
  const text = value.trim()
  const rgb = new RegExp(String.raw`^rgba?\(\s*${NUMBER}[\s,]+${NUMBER}[\s,]+${NUMBER}`).exec(text)
  if (rgb) return oklchOf([Number(rgb[1]) / 255, Number(rgb[3]) / 255, Number(rgb[5]) / 255])
  const srgb = new RegExp(String.raw`^color\(srgb\s+${NUMBER}\s+${NUMBER}\s+${NUMBER}`).exec(text)
  if (srgb) return oklchOf([Number(srgb[1]), Number(srgb[3]), Number(srgb[5])])
  const lch = new RegExp(String.raw`^oklch\(\s*${NUMBER}\s+${NUMBER}\s+(-?[\d.]+|none)`).exec(text)
  if (lch) {
    const l = Number(lch[1]) / (lch[2] === '%' ? 100 : 1)
    const c = lch[3] === 'none' ? 0 : Number(lch[3]) / (lch[4] === '%' ? 250 : 1)
    return [l, c, lch[5] === 'none' ? 0 : Number(lch[5])]
  }
  throw new Error(`Cannot read the colour ${value}`)
}

/** The light ceiling and the dark mirror of `theme.css`: the lightness a course mark is drawn at. */
export const MARK_LIGHTNESS = {
  light: (l: number) => Math.min(l, 0.6),
  dark: (l: number) => Math.max(l, 1.085 - 0.75 * l),
} as const

/**
 * The band of hue `theme.css` keeps course marks out of in dark, where the mirror makes deep reds light: `hue` is the
 * OKLCH hue of the dark `--today` (its `--now-hue`), `half` the band's half-width (`--now-hue-band`), and under
 * `greyChroma` a colour reads grey and keeps its hue.
 */
export const NOW_HUE_BAND = { hue: 22.8, half: 30, greyChroma: 0.04 } as const

/** How far a hue lies from the now line's, signed, from -180° to 180°. */
export const offNowHue = (h: number) => ((((h - NOW_HUE_BAND.hue + 180) % 360) + 360) % 360) - 180

/** A hue inside the band turned to its nearer edge, lightness and chroma kept; any other kept as it is. */
function outOfNowHue([l, c, h]: Oklch): Oklch {
  const off = offNowHue(h)
  if (c <= NOW_HUE_BAND.greyChroma || Math.abs(off) >= NOW_HUE_BAND.half) return [l, c, h]
  return [l, c, h + (off >= 0 ? NOW_HUE_BAND.half : -NOW_HUE_BAND.half) - off]
}

/** The colour `theme.css` derives for a course mark from the stored colour, in one theme. */
export function deriveMark(stored: string, theme: 'light' | 'dark'): Oklch {
  const [l, c, h] = oklchOf(hexRgb(stored))
  const mark: Oklch = [MARK_LIGHTNESS[theme](l), c, h]
  return theme === 'dark' ? outOfNowHue(mark) : mark
}

/** The lower contrast of a colour against `against`, over both ways it may be painted. */
export function worstContrast(lch: Oklch, against: Rgb): number {
  const { mapped, clipped } = painted(lch)
  return Math.min(contrast(mapped, against), contrast(clipped, against))
}
