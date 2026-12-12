import { BOARD, COOLER, COUNTER, DESK_SIZE, DESK_X_COUNT, PLANTS, ROOM, SEAT_Z, SOFA, SOFA_PLACES, TABLE, TABLE_PLACES, deskCenter } from './layout'
import { Batch, boxShape, capsuleShape, coneShape, cylinderShape, dodecaShape, sphereShape, torusShape, type Finish } from './mesh-kit'

/**
 * The forest and sakura studios' own rooms, built in place of the office's walls and furniture.
 * The forest studio is a log cabin: log walls with chinking, moss and ivy, and a plank floor,
 * trestle desks with painted spindle chairs, a tree-slice table with stump stools on a braided rug,
 * a log sofa by a wood stove and a woodpile, a dresser with an enamel kettle and a French press, a
 * water barrel, a chalkboard in a frame of branches, and a birch, a fern, a mossy stump and a young
 * pine; trailing plants hang from the beam over the window, from a shelf above the sofa and over the
 * bookshelf, every desk has a plant, herbs grow on the sill and grass along the foot of the walls.
 * The sakura studio is a Japanese room: tatami, posts and rails with shoji between them, a lattice
 * transom over the window and an alcove with a hanging scroll and an ikebana, light wooden desks
 * with lattice fronts and cushioned chairs, a round table on a rush mat with barrel stools, a
 * tea-house bench in red felt under a parasol, a paper floor lantern, a tea cabinet with an iron
 * kettle, a water jar, a washi board, bamboo, a cherry tree and an ikebana by the front.
 * Both keep the office's floor plan (layout.ts), so every seat, place and path stays where it was;
 * props.ts skips the office pieces they replace. Seat heights match the office's, for the poses.
 */

export type RoomPart = 'walls' | 'picture' | 'desks' | 'board' | 'table' | 'lounge' | 'counter' | 'cooler' | 'plants'

/** What a theme room builds itself. */
export const THEME_ROOM_PARTS: ReadonlySet<RoomPart> = new Set<RoomPart>(['walls', 'picture', 'desks', 'board', 'table', 'lounge', 'counter', 'cooler', 'plants'])

const HALF_PI = Math.PI / 2
const TAU = Math.PI * 2
/** The top of a desk and of the meeting table (props.ts). */
const DESK_TOP = 0.667
const TABLE_TOP = 0.636
/** How much darker a room's colours are in the dark theme. */
const DIM = 0.5

type Vec = readonly [number, number, number]
type Palette = Record<string, string | readonly string[]>

function dim(hex: string): string {
  const value = Number.parseInt(hex.slice(1), 16)
  const channel = (shift: number): number => Math.round(((value >> shift) & 255) * DIM)
  return `#${((channel(16) << 16) | (channel(8) << 8) | channel(0)).toString(16).padStart(6, '0')}`
}

function shade<T extends Palette>(palette: T, dark: boolean): T {
  if (!dark) return palette
  return Object.fromEntries(Object.entries(palette).map(([key, value]) => [key, typeof value === 'string' ? dim(value) : value.map(dim)])) as T
}

/** The same scatter on every build: a number in [0, 1) for each index and salt. */
function jitter(index: number, salt: number): number {
  const value = Math.sin(index * 91.7 + salt * 57.3) * 43758.5453
  return value - Math.floor(value)
}

/** A rod from a to b (a branch, a stem, a trunk), r0 thick at a and r1 at b. */
function rod(batch: Batch, a: Vec, b: Vec, r0: number, r1: number, colour: string, finish: Finish = 'matte', shadow = true, segments = 8): void {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const dz = b[2] - a[2]
  const length = Math.hypot(dx, dy, dz)
  batch.add(
    cylinderShape(r1, r0, length, segments),
    colour,
    { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, rz: -Math.asin(dx / length), rx: Math.atan2(dz, dy) },
    finish,
    shadow,
  )
}

/** A log or a bar lying along x or z, from `from` to `to`, its middle at height y and `at` across. */
function lying(batch: Batch, axis: 'x' | 'z', from: number, to: number, y: number, at: number, r: number, colour: string, finish: Finish = 'matte', shadow = false, segments = 10): void {
  const middle = (from + to) / 2
  const shape = cylinderShape(r, r, to - from, segments)
  if (axis === 'x') batch.add(shape, colour, { x: middle, y, z: at, rz: HALF_PI }, finish, shadow)
  else batch.add(shape, colour, { x: at, y, z: middle, rx: HALF_PI }, finish, shadow)
}

/** A flat ring lying on something at height y. */
function ring(batch: Batch, x: number, y: number, z: number, radius: number, tube: number, colour: string, finish: Finish = 'matte', flat = 0.3): void {
  batch.add(torusShape(radius, tube, TAU, 4, Math.max(16, Math.round(radius * 60))), colour, { x, y, z, rx: HALF_PI, sz: flat }, finish, false)
}

// ---------------------------------------------------------------------------------------------
// The forest cabin.

const CABIN = {
  logs: ['#a8744a', '#96663f', '#b4825a'] as readonly string[],
  chink: '#efe4cc', end: '#e4c08e', endRing: '#b88a58',
  slab: '#bf8c5a', slabDark: '#8a5e3c', bezel: '#6b4a32', keyWood: '#d4b083', keys: '#f3ead8',
  paint: '#4f7a55', paintAlt: '#6f8f4a', seatWood: '#c99a66',
  pads: ['#7d9f62', '#a8c66c', '#d9a23e', '#5f8f52', '#c9b458'] as readonly string[],
  bark: '#5e4430', slice: '#ddb47c', sliceRing: '#b58652',
  rug: ['#e6e3c0', '#7d9f62', '#4f8a55', '#a8c66c', '#d9a23e', '#5f8f52', '#c9c46a', '#3f6a3e'] as readonly string[],
  wool: ['#4f7a55', '#a8c66c', '#2f5e3e', '#d9a23e', '#7d9f62'] as readonly string[], woolBase: '#e6e8cc',
  seat: '#557d4c', back: '#8fb35a', back2: '#d9a23e', blanket: '#2f5e3e', blanketLine: '#1e2a22', blanketGold: '#e2b45a',
  iron: '#2e2c2d', enamel: '#3f8a62', enamelRed: '#c0503a', white: '#f4f1ea', glass: '#cfe8f4', steel: '#b9bfc8', coffee: '#4a2e1c',
  barrel: '#a8743f', hoop: '#3a3634', birch: '#efebe2', birchMark: '#2e2a26',
  needle: '#2f5e3e', needleLight: '#4f8a55', leaf: '#8cc06a', leafDeep: '#4f8a4a', leafGold: '#d9c04a', moss: '#6f9a4a', terracotta: '#b9643f',
  slate: '#2c4537', chalk: '#efeadf', chalkYellow: '#f2d36b', chalkPink: '#f2a7b8', notebook: '#3f6a4a', pencil: '#e8b83a', stone: '#9aa09a',
  paddles: ['#3f8a8a', '#5f8f52'] as readonly string[], oar: '#c99a66', stripe: '#f2e6c8', cap: '#d6453b',
  ivy: ['#3f7d4a', '#4f8a3f', '#2f6a3e', '#6aa055', '#5a9a4a'] as readonly string[],
  pothos: ['#5f9a3a', '#8cbf4a', '#4a8a3a', '#a8cf5a', '#6fae48'] as readonly string[],
  mosses: ['#6f9a4a', '#5a8a3f', '#8fb35a', '#4f7a3a'] as readonly string[],
  grass: ['#6f9a4a', '#8fb35a', '#5a8a3f', '#a3c46a'] as readonly string[],
  vine: '#4a5a32', cord: '#d8c8a4', soil: '#4a3424', succulent: '#8fb59a', potGlaze: '#4f7a62', potWhite: '#ece6da', rock: '#9aa39a',
}
type Cabin = typeof CABIN

/** Light that is lit whatever the theme: a flame, the stove's fire. */
const FLAME = '#ffcf6b'
const FIRE = '#ff8a2a'

const LOG_R = 0.1
const LOG_STEP = 0.22
const LOG_ROWS = 12
/** The back window's frame (props.ts): logs stop either side of it. */
const WINDOW_HALF = 2.36
const WINDOW_LOW = 0.9
const WINDOW_HIGH = 2.34

/** The cut end of a log: pale end grain with a ring, facing +x or +z. */
function endGrain(batch: Batch, axis: 'x' | 'z', x: number, y: number, z: number, r: number, k: Cabin): void {
  if (axis === 'x') {
    batch.add(cylinderShape(r * 0.93, r * 0.93, 0.01, 10), k.end, { x, y, z, rz: HALF_PI }, 'matte', false)
    batch.add(torusShape(r * 0.5, r * 0.06, TAU, 3, 14), k.endRing, { x: x + 0.006, y, z, ry: HALF_PI }, 'matte', false)
  } else {
    batch.add(cylinderShape(r * 0.93, r * 0.93, 0.01, 10), k.end, { x, y, z, rx: HALF_PI }, 'matte', false)
    batch.add(torusShape(r * 0.5, r * 0.06, TAU, 3, 14), k.endRing, { x, y, z: z + 0.006 }, 'matte', false)
  }
}

/** Log walls: rows of logs with pale chinking between, their ends showing at the open sides. */
function logWalls(batch: Batch, k: Cabin): void {
  const back = ROOM.z0 - 0.07
  const left = ROOM.x0 - 0.07
  const xEnd = ROOM.x1 + 0.22
  const zEnd = ROOM.z1 + 0.22
  batch.add(boxShape(xEnd - ROOM.x0 + 0.1, ROOM.height, 0.1), k.chink, { x: (ROOM.x0 - 0.1 + xEnd) / 2, y: ROOM.height / 2, z: ROOM.z0 - 0.11 })
  batch.add(boxShape(0.1, ROOM.height, zEnd - ROOM.z0 + 0.1), k.chink, { x: ROOM.x0 - 0.11, y: ROOM.height / 2, z: (ROOM.z0 - 0.1 + zEnd) / 2 })
  const around = (low: number, high: number, from: number, to: number): Array<[number, number]> =>
    high > WINDOW_LOW && low < WINDOW_HIGH ? [[from, -WINDOW_HALF], [WINDOW_HALF, to]] : [[from, to]]
  for (let row = 0; row < LOG_ROWS; row += 1) {
    const y = LOG_R + 0.01 + row * LOG_STEP
    for (const [x0, x1] of around(y - LOG_R, y + LOG_R, ROOM.x0 - 0.1, xEnd)) lying(batch, 'x', x0, x1, y, back, LOG_R, k.logs[row % k.logs.length]!)
    lying(batch, 'z', ROOM.z0 - 0.1, zEnd, y, left, LOG_R, k.logs[(row + 1) % k.logs.length]!)
    endGrain(batch, 'x', xEnd + 0.003, y, back, LOG_R, k)
    endGrain(batch, 'z', left, y, zEnd + 0.003, LOG_R, k)
    if (row === LOG_ROWS - 1) break
    const gap = y + LOG_STEP / 2
    for (const [x0, x1] of around(gap, gap, ROOM.x0, xEnd - 0.02)) batch.add(boxShape(x1 - x0, 0.05, 0.05), k.chink, { x: (x0 + x1) / 2, y: gap, z: ROOM.z0 - 0.04 }, 'matte', false)
    batch.add(boxShape(0.05, 0.05, zEnd - 0.02 - ROOM.z0), k.chink, { x: ROOM.x0 - 0.04, y: gap, z: (ROOM.z0 + zEnd - 0.02) / 2 }, 'matte', false)
  }
  // A squared header beam over the window.
  batch.add(boxShape(2 * WINDOW_HALF + 0.3, 0.12, 0.14, 0.02), k.slabDark, { y: 2.37, z: ROOM.z0 }, 'satin', false)
}

/** A hurricane lantern standing at (x, y, z): a tin base, a glass globe round a flame, a bail. */
function hurricane(batch: Batch, x: number, y: number, z: number, k: Cabin, scale = 1): void {
  batch.within({ x, y, z, sx: scale, sy: scale, sz: scale }, () => {
    batch.add(cylinderShape(0.07, 0.075, 0.05, 14), k.iron, { y: 0.025 }, 'metal')
    batch.add(sphereShape(0.065, 14, 10), k.glass, { y: 0.12, sy: 1.25 }, 'glass', false)
    batch.add(sphereShape(0.022, 8, 6), FLAME, { y: 0.11, sy: 1.6 }, 'glow', false)
    batch.add(cylinderShape(0.05, 0.065, 0.04, 14), k.iron, { y: 0.215 }, 'metal', false)
    for (const side of [-1, 1]) batch.add(cylinderShape(0.004, 0.004, 0.2, 4), k.iron, { x: side * 0.068, y: 0.13 }, 'metal', false)
    batch.add(torusShape(0.07, 0.005, Math.PI, 4, 12), k.iron, { y: 0.235 }, 'metal', false)
  })
}

/** A kettle at (x, y, z), its spout to -x and its handle across. */
function kettle(batch: Batch, x: number, y: number, z: number, body: string, trim: string): void {
  batch.within({ x, y, z }, () => {
    batch.add(cylinderShape(0.07, 0.09, 0.11, 16), body, { y: 0.055 }, 'satin')
    batch.add(sphereShape(0.07, 14, 8), body, { y: 0.11, sy: 0.45 }, 'satin', false)
    batch.add(sphereShape(0.016, 8, 6), trim, { y: 0.15 }, 'satin', false)
    batch.add(cylinderShape(0.01, 0.016, 0.11, 8), body, { x: -0.1, y: 0.09, rz: 0.9 }, 'satin', false)
    batch.add(torusShape(0.06, 0.008, Math.PI, 6, 12), trim, { y: 0.13, ry: HALF_PI }, 'satin', false)
  })
}

/** An enamel mug standing at height y, its handle to +x. */
function mug(batch: Batch, x: number, y: number, z: number, body: string, rim: string): void {
  batch.add(cylinderShape(0.042, 0.038, 0.085, 14), body, { x, y: y + 0.0425, z }, 'satin', false)
  batch.add(torusShape(0.041, 0.005, TAU, 4, 16), rim, { x, y: y + 0.085, z, rx: HALF_PI }, 'satin', false)
  batch.add(torusShape(0.026, 0.006, TAU, 4, 12), body, { x: x + 0.045, y: y + 0.045, z }, 'satin', false)
}

/** A fern: fronds arching out from (x, y, z). */
function fern(batch: Batch, x: number, y: number, z: number, size: number, count: number, greens: readonly string[]): void {
  for (let frond = 0; frond < count; frond += 1) {
    const angle = (frond / count) * TAU + jitter(frond, 3) * 0.4
    batch.within({ x, y, z, ry: angle }, () => {
      batch.add(dodecaShape(0.06 * size), greens[frond % greens.length]!, { x: 0.13 * size, y: 0.07 * size, sx: 2.6, sy: 0.35, sz: 0.9, rz: 0.55 }, 'matte', false)
      batch.add(dodecaShape(0.05 * size), greens[(frond + 1) % greens.length]!, { x: 0.3 * size, y: 0.1 * size, sx: 2.2, sy: 0.3, sz: 0.75, rz: -0.25 }, 'matte', false)
    })
  }
}

/** A toadstool on something at height y. */
function toadstool(batch: Batch, x: number, y: number, z: number, size: number, cap: string, spot: string): void {
  batch.add(cylinderShape(size * 0.3, size * 0.4, size, 8), '#efe6d2', { x, y: y + size / 2, z }, 'matte', false)
  batch.add(sphereShape(size, 12, 8), cap, { x, y: y + size, z, sy: 0.6 }, 'satin', false)
  for (let dot = 0; dot < 4; dot += 1) {
    const angle = (dot / 4) * TAU + 0.5
    batch.add(sphereShape(size * 0.15, 6, 4), spot, { x: x + Math.cos(angle) * size * 0.6, y: y + size * 1.25, z: z + Math.sin(angle) * size * 0.6 }, 'matte', false)
  }
}

/** A half barrel for a planter, with two hoops and soil. */
function planter(batch: Batch, x: number, z: number, radius: number, height: number, k: Cabin): void {
  batch.add(cylinderShape(radius, radius * 0.86, height, 16), k.barrel, { x, y: height / 2, z }, 'satin')
  for (const y of [height * 0.22, height * 0.8]) ring(batch, x, y, z, radius * (0.89 + (y / height) * 0.11) + 0.004, 0.012, k.hoop, 'metal', 1)
  batch.add(cylinderShape(radius - 0.02, radius - 0.02, 0.02, 14), '#4a3424', { x, y: height - 0.02, z }, 'matte', false)
}

/** Two crossed canoe paddles where the office has its picture. */
function paddles(batch: Batch, k: Cabin): void {
  const z = ROOM.z0 + 0.075
  for (const [index, side] of ([-1, 1] as const).entries()) {
    batch.within({ x: -4.05, y: 1.6, z: z + index * 0.012, rz: side * 0.62 }, () => {
      batch.add(cylinderShape(0.016, 0.016, 0.8, 8), k.oar, { y: 0.1 }, 'satin', false)
      batch.add(boxShape(0.1, 0.03, 0.03, 0.012), k.oar, { y: 0.51 }, 'satin', false)
      batch.add(sphereShape(0.13, 14, 10), k.paddles[index]!, { y: -0.42, sx: 0.62, sy: 1.6, sz: 0.12 }, 'satin', false)
      batch.add(boxShape(0.15, 0.03, 0.01), k.stripe, { y: -0.27, z: 0.012 }, 'matte', false)
    })
  }
  for (const side of [-1, 1]) batch.add(cylinderShape(0.012, 0.012, 0.09, 6), k.iron, { x: -4.05 + side * 0.24, y: 1.92, z: ROOM.z0 + 0.06, rx: HALF_PI }, 'metal', false)
}

/** A painted spindle-back chair with a cushion, for a desk. */
function cabinChair(batch: Batch, x: number, index: number, k: Cabin): void {
  const z = SEAT_Z
  const paint = index % 2 ? k.paintAlt : k.paint
  batch.add(boxShape(0.46, 0.045, 0.44, 0.02), k.seatWood, { x, y: 0.28, z }, 'satin')
  batch.add(boxShape(0.4, 0.028, 0.38, 0.014), k.pads[index % k.pads.length]!, { x, y: 0.3165, z: z + 0.01 }, 'matte')
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) batch.add(cylinderShape(0.02, 0.024, 0.27, 8), paint, { x: x + sx * 0.19, y: 0.135, z: z + sz * 0.17, rx: -sz * 0.06, rz: sx * 0.06 }, 'satin')
    batch.add(cylinderShape(0.018, 0.02, 0.6, 8), paint, { x: x + sx * 0.19, y: 0.6, z: z - 0.2, rx: -0.08 }, 'satin')
  }
  for (const sz of [-1, 1]) lying(batch, 'x', x - 0.19, x + 0.19, 0.1, z + sz * 0.17, 0.012, paint, 'satin', false, 6)
  for (const sx of [-0.12, -0.04, 0.04, 0.12]) batch.add(cylinderShape(0.01, 0.01, 0.5, 6), paint, { x: x + sx, y: 0.56, z: z - 0.205, rx: -0.08 }, 'satin', false)
  batch.add(boxShape(0.46, 0.08, 0.04, 0.02), paint, { x, y: 0.86, z: z - 0.225, rx: -0.08 }, 'satin')
}

/** Trestle desks of thick planks, wooden-cased screens, and a few things of each one's own. */
function cabinDesks(batch: Batch, k: Cabin): void {
  for (let index = 0; index < DESK_X_COUNT; index += 1) {
    const { x, z } = deskCenter(index)
    const width = DESK_SIZE.width + (index === 0 ? 0.2 : 0)
    const depth = DESK_SIZE.depth
    batch.add(boxShape(width, 0.06, depth, 0.02), k.slab, { x, y: DESK_TOP - 0.03, z }, 'satin')
    batch.add(boxShape(width - 0.02, 0.004, 0.008), k.slabDark, { x, y: DESK_TOP + 0.001, z }, 'matte', false)
    for (const side of [-1, 1]) {
      const legX = x + side * (width / 2 - 0.13)
      for (const lean of [-1, 1]) batch.add(boxShape(0.05, 0.8, 0.07, 0.015), k.slabDark, { x: legX, y: 0.305, z, rx: lean * 0.74 })
      batch.add(boxShape(0.07, 0.05, depth - 0.08, 0.015), k.slabDark, { x: legX, y: 0.582, z }, 'satin', false)
      batch.add(boxShape(0.07, 0.04, depth - 0.04, 0.015), k.slabDark, { x: legX, y: 0.02, z }, 'satin', false)
    }
    batch.add(boxShape(width - 0.3, 0.05, 0.05), k.slabDark, { x, y: 0.3, z: z + 0.16 }, 'satin', false)
    // The screen faces the seat; its wooden case faces the viewer.
    batch.add(boxShape(0.22, 0.014, 0.14, 0.006), k.bezel, { x, y: DESK_TOP + 0.007, z: z + 0.2 }, 'satin')
    batch.add(boxShape(0.05, 0.16, 0.03), k.bezel, { x, y: 0.76, z: z + 0.22 }, 'satin')
    batch.add(boxShape(0.66, 0.42, 0.035, 0.012), k.bezel, { x, y: 1.0, z: z + 0.2 }, 'satin')
    batch.add(boxShape(0.38, 0.018, 0.13, 0.006), k.keyWood, { x, y: DESK_TOP + 0.009, z: z - 0.12 }, 'satin')
    batch.add(boxShape(0.34, 0.006, 0.1), k.keys, { x, y: DESK_TOP + 0.02, z: z - 0.12 }, 'matte', false)
    batch.add(boxShape(0.06, 0.024, 0.09, 0.011), k.keyWood, { x: x + 0.29, y: DESK_TOP + 0.012, z: z - 0.12 }, 'satin', false)
    const item = index % 3
    if (index === 0) hurricane(batch, x - 0.55, DESK_TOP, z + 0.12, k)
    else if (item === 0) {
      mug(batch, x - 0.38, DESK_TOP, z - 0.05, k.white, k.enamel)
      batch.add(dodecaShape(0.03), '#7a5232', { x: x - 0.5, y: DESK_TOP + 0.03, z: z + 0.1, sy: 1.4 }, 'matte', false)
    } else if (item === 1) {
      batch.add(cylinderShape(0.06, 0.045, 0.09, 12), k.terracotta, { x: x - 0.4, y: DESK_TOP + 0.045, z: z + 0.05 }, 'matte', false)
      fern(batch, x - 0.4, DESK_TOP + 0.09, z + 0.05, 0.45, 7, [k.leafDeep, k.leaf])
    } else {
      batch.add(boxShape(0.16, 0.014, 0.22, 0.004), k.notebook, { x: x - 0.36, y: DESK_TOP + 0.007, z: z - 0.05, ry: 0.2 }, 'matte', false)
      batch.add(boxShape(0.15, 0.004, 0.21), k.keys, { x: x - 0.355, y: DESK_TOP + 0.016, z: z - 0.05, ry: 0.2 }, 'matte', false)
      batch.add(cylinderShape(0.005, 0.005, 0.15, 6), k.pencil, { x: x - 0.3, y: DESK_TOP + 0.024, z: z - 0.06, rz: HALF_PI, ry: 0.5 }, 'satin', false)
      batch.add(sphereShape(0.035, 8, 6), k.stone, { x: x - 0.52, y: DESK_TOP + 0.015, z: z + 0.12, sy: 0.5 }, 'satin', false)
    }
    cabinChair(batch, x, index, k)
  }
}

/** A tree-slice table on a stump with roots, stump stools, on a braided rug. */
function cabinTable(batch: Batch, k: Cabin): void {
  batch.add(cylinderShape(1.32, 1.32, 0.012, 48), k.rug[0]!, { x: TABLE.x, y: 0.006, z: TABLE.z }, 'matte', false)
  for (let band = 0; band < 8; band += 1) ring(batch, TABLE.x, 0.014, TABLE.z, 1.26 - band * 0.15, 0.03, k.rug[1 + (band % (k.rug.length - 1))]!, 'matte', 0.35)
  batch.add(cylinderShape(0.8, 0.8, 0.07, 48), k.slice, { x: TABLE.x, y: TABLE_TOP - 0.035, z: TABLE.z }, 'satin')
  batch.add(torusShape(0.81, 0.04, TAU, 6, 48), k.bark, { x: TABLE.x, y: TABLE_TOP - 0.036, z: TABLE.z, rx: HALF_PI, sz: 0.95 }, 'matte')
  for (const radius of [0.14, 0.27, 0.4, 0.52, 0.63, 0.72]) ring(batch, TABLE.x, TABLE_TOP + 0.001, TABLE.z, radius, 0.005, k.sliceRing)
  batch.add(boxShape(0.3, 0.003, 0.008), k.sliceRing, { x: TABLE.x + 0.55, y: TABLE_TOP + 0.002, z: TABLE.z + 0.1, ry: 0.4 }, 'matte', false)
  batch.add(cylinderShape(0.24, 0.3, 0.56, 14), k.bark, { x: TABLE.x, y: 0.29, z: TABLE.z }, 'matte')
  for (let root = 0; root < 5; root += 1) {
    const angle = (root / 5) * TAU + 0.3
    batch.within({ x: TABLE.x + Math.cos(angle) * 0.34, y: 0.07, z: TABLE.z + Math.sin(angle) * 0.34, ry: -angle }, () => {
      batch.add(capsuleShape(0.07, 0.22, 8), k.bark, { rz: HALF_PI - 0.35, sz: 0.8 }, 'matte')
    })
  }
  for (const [index, place] of TABLE_PLACES.entries()) {
    batch.add(cylinderShape(0.18, 0.21, 0.31, 12), k.bark, { x: place.x, y: 0.155, z: place.z, ry: index }, 'matte')
    batch.add(cylinderShape(0.175, 0.175, 0.014, 14), k.slice, { x: place.x, y: 0.315, z: place.z }, 'satin', false)
    for (const radius of [0.06, 0.12]) ring(batch, place.x, 0.322, place.z, radius, 0.004, k.sliceRing)
  }
}

/** A striped wool rug, a log sofa with a plaid blanket, the wood stove and a woodpile. */
function cabinLounge(batch: Batch, k: Cabin): void {
  const { x0, x1, z0, z1 } = SOFA
  const sofaX = (x0 + x1) / 2
  const sofaZ = (z0 + z1) / 2
  const length = z1 - z0
  const depth = x1 - x0
  batch.add(boxShape(1.9, 0.012, 2.5, 0.004), k.woolBase, { x: -4.6, y: 0.007, z: sofaZ }, 'matte', false)
  for (let stripe = 0; stripe < 9; stripe += 1) {
    batch.add(boxShape(1.78, 0.004, stripe % 3 === 1 ? 0.1 : 0.05), k.wool[stripe % k.wool.length]!, { x: -4.6, y: 0.0145, z: sofaZ - 1.1 + stripe * 0.275 }, 'matte', false)
  }
  for (let tassel = 0; tassel < 22; tassel += 1) batch.add(boxShape(0.06, 0.004, 0.014), k.woolBase, { x: -3.62, y: 0.006, z: sofaZ - 1.18 + tassel * 0.112 }, 'matte', false)
  // The frame: rails on the floor, posts at the corners, arms and a back of logs.
  lying(batch, 'z', z0, z1, 0.12, x1 - 0.07, 0.07, k.logs[0]!, 'matte', true)
  lying(batch, 'z', z0, z1, 0.12, x0 + 0.07, 0.07, k.logs[1]!, 'matte', true)
  batch.add(boxShape(depth - 0.04, 0.05, length - 0.12, 0.015), k.slabDark, { x: sofaX, y: 0.2, z: sofaZ }, 'satin')
  for (const z of [z0 + 0.06, z1 - 0.06]) {
    batch.add(cylinderShape(0.055, 0.06, 0.56, 10), k.logs[2]!, { x: x1 - 0.07, y: 0.28, z })
    batch.add(cylinderShape(0.055, 0.06, 0.86, 10), k.logs[2]!, { x: x0 + 0.07, y: 0.43, z })
    lying(batch, 'x', x0 + 0.02, x1 + 0.02, 0.55, z, 0.055, k.logs[0]!, 'matte', true)
    endGrain(batch, 'x', x1 + 0.023, 0.55, z, 0.055, k)
  }
  for (const [index, y] of [0.5, 0.79].entries()) lying(batch, 'z', z0 + 0.02, z1 - 0.02, y, x0 + 0.07, 0.055, k.logs[index]!, 'matte', true)
  for (const [index, z] of [sofaZ - length / 4 + 0.03, sofaZ + length / 4 - 0.03].entries()) {
    batch.add(boxShape(depth - 0.2, 0.11, length / 2 - 0.14, 0.045), k.seat, { x: sofaX + 0.05, y: 0.28, z })
    batch.add(boxShape(0.14, 0.36, length / 2 - 0.17, 0.06), index ? k.back2 : k.back, { x: x0 + 0.21, y: 0.53, z, rz: -0.18 })
  }
  // A plaid blanket folded over the front arm.
  batch.within({ x: sofaX + 0.02, y: 0.615, z: z1 - 0.06 }, () => {
    batch.add(boxShape(depth + 0.04, 0.02, 0.2, 0.008), k.blanket, {}, 'matte', false)
    batch.add(boxShape(depth + 0.04, 0.32, 0.02, 0.008), k.blanket, { y: -0.16, z: 0.1 }, 'matte', false)
    for (const along of [-0.22, 0, 0.22]) {
      batch.add(boxShape(0.035, 0.004, 0.2), k.blanketLine, { x: along, y: 0.011 }, 'matte', false)
      batch.add(boxShape(0.035, 0.32, 0.004), k.blanketLine, { x: along, y: -0.16, z: 0.111 }, 'matte', false)
    }
    for (const y of [-0.06, -0.2]) batch.add(boxShape(depth + 0.04, 0.03, 0.004), k.blanketLine, { y, z: 0.112 }, 'matte', false)
    batch.add(boxShape(depth + 0.04, 0.008, 0.004), k.blanketGold, { y: -0.13, z: 0.113 }, 'matte', false)
  })
  // The wood stove in the corner, its fire showing, the flue up the wall, a kettle on top.
  const stove = { x: -5.64, z: 4.3 }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) batch.add(cylinderShape(0.015, 0.02, 0.1, 6), k.iron, { x: stove.x + sx * 0.14, y: 0.05, z: stove.z + sz * 0.13 }, 'metal', false)
  batch.add(boxShape(0.36, 0.4, 0.34, 0.025), k.iron, { x: stove.x, y: 0.3, z: stove.z }, 'metal')
  batch.add(boxShape(0.4, 0.03, 0.38, 0.01), k.iron, { x: stove.x, y: 0.515, z: stove.z }, 'metal')
  batch.add(boxShape(0.012, 0.17, 0.22, 0.004), '#4a4644', { x: stove.x + 0.182, y: 0.3, z: stove.z }, 'metal', false)
  batch.add(boxShape(0.01, 0.12, 0.16), FIRE, { x: stove.x + 0.188, y: 0.3, z: stove.z }, 'glow', false)
  for (const dz of [-0.05, 0, 0.05]) batch.add(boxShape(0.008, 0.12, 0.01), k.iron, { x: stove.x + 0.194, y: 0.3, z: stove.z + dz }, 'metal', false)
  batch.add(cylinderShape(0.055, 0.055, 2.08, 12), k.iron, { x: stove.x - 0.05, y: 1.57, z: stove.z }, 'metal')
  ring(batch, stove.x - 0.05, 1.4, stove.z, 0.062, 0.012, k.iron, 'metal', 1)
  kettle(batch, stove.x + 0.07, 0.53, stove.z, k.enamelRed, k.iron)
  // Split logs stacked by the stove.
  const pile: ReadonlyArray<readonly [number, number]> = [[4.23, 0.05], [4.33, 0.05], [4.43, 0.05], [4.28, 0.135], [4.38, 0.135], [4.33, 0.22]]
  for (const [index, [z, y]] of pile.entries()) {
    lying(batch, 'x', -5.31, -4.93, y, z, 0.048, k.logs[index % k.logs.length]!, 'matte', true, 8)
    batch.add(cylinderShape(0.044, 0.044, 0.006, 8), k.end, { x: -4.928, y, z, rz: HALF_PI }, 'matte', false)
  }
}

/** A dresser of planks with a butcher-block top: a kettle, a French press, mugs and beans. */
function cabinCounter(batch: Batch, k: Cabin): void {
  const x = (COUNTER.x0 + COUNTER.x1) / 2
  const z = (COUNTER.z0 + COUNTER.z1) / 2
  const width = COUNTER.x1 - COUNTER.x0
  const depth = COUNTER.z1 - COUNTER.z0
  const face = COUNTER.z0
  batch.add(boxShape(width, 0.82, depth, 0.02), k.slabDark, { x, y: 0.41, z })
  for (let plank = 1; plank < 10; plank += 1) batch.add(boxShape(0.006, 0.72, 0.004), k.bark, { x: COUNTER.x0 + plank * 0.14, y: 0.42, z: face - 0.002 }, 'matte', false)
  for (const side of [-1, 1]) {
    const dx = side * (width / 4)
    for (const y of [0.2, 0.64]) batch.add(boxShape(width / 2 - 0.08, 0.05, 0.012), k.slab, { x: x + dx, y, z: face - 0.006 }, 'satin', false)
    batch.add(boxShape(0.025, 0.09, 0.02), k.iron, { x: x - side * 0.06, y: 0.42, z: face - 0.014 }, 'metal', false)
  }
  batch.add(boxShape(width + 0.06, 0.06, depth + 0.06, 0.015), k.slab, { x, y: 0.85, z }, 'satin')
  for (let strip = 0; strip < 6; strip += 1) batch.add(boxShape(width + 0.05, 0.002, 0.004), k.slabDark, { x, y: 0.881, z: face - 0.02 + strip * 0.1 }, 'matte', false)
  const top = 0.88
  kettle(batch, x - 0.42, top, z, k.enamel, k.white)
  // The French press: glass with coffee in it, a steel lid, plunger and handle.
  const press = x - 0.12
  batch.add(cylinderShape(0.05, 0.05, 0.012, 16), k.steel, { x: press, y: top + 0.006, z }, 'metal', false)
  batch.add(cylinderShape(0.045, 0.045, 0.17, 16), k.glass, { x: press, y: top + 0.095, z }, 'glass', false)
  batch.add(cylinderShape(0.04, 0.04, 0.1, 14), k.coffee, { x: press, y: top + 0.062, z }, 'matte', false)
  batch.add(cylinderShape(0.05, 0.05, 0.015, 16), k.steel, { x: press, y: top + 0.187, z }, 'metal', false)
  batch.add(cylinderShape(0.006, 0.006, 0.06, 6), k.steel, { x: press, y: top + 0.225, z }, 'metal', false)
  batch.add(sphereShape(0.013, 8, 6), k.iron, { x: press, y: top + 0.258, z }, 'satin', false)
  batch.add(boxShape(0.015, 0.12, 0.02, 0.006), k.iron, { x: press + 0.06, y: top + 0.1, z }, 'satin', false)
  mug(batch, x + 0.12, top, z - 0.06, k.white, k.enamel)
  // A pot of herbs.
  batch.add(cylinderShape(0.05, 0.04, 0.08, 12), k.terracotta, { x: x + 0.27, y: top + 0.04, z: z + 0.02 }, 'matte', false)
  for (let leaf = 0; leaf < 8; leaf += 1) {
    const angle = (leaf / 8) * TAU
    const reach = leaf % 2 ? 0.035 : 0.015
    batch.add(dodecaShape(0.03), leaf % 3 ? k.leaf : k.leafDeep, { x: x + 0.27 + Math.cos(angle) * reach, y: top + 0.1 + jitter(leaf, 61) * 0.05, z: z + 0.02 + Math.sin(angle) * reach }, 'matte', false)
  }
  batch.add(cylinderShape(0.05, 0.05, 0.14, 14), k.glass, { x: x + 0.45, y: top + 0.07, z: z + 0.05 }, 'glass', false)
  batch.add(cylinderShape(0.045, 0.045, 0.1, 12), '#5a3420', { x: x + 0.45, y: top + 0.05, z: z + 0.05 }, 'matte', false)
  batch.add(cylinderShape(0.053, 0.053, 0.03, 14), k.slab, { x: x + 0.45, y: top + 0.155, z: z + 0.05 }, 'satin', false)
}

/** A water barrel on a stand, its tap toward whoever comes for water, a cup on the lid. */
function waterBarrel(batch: Batch, k: Cabin): void {
  const { x, z } = COOLER
  batch.add(boxShape(0.42, 0.24, 0.42, 0.02), k.slabDark, { x, y: 0.12, z }, 'satin')
  batch.add(cylinderShape(0.2, 0.17, 0.3, 16), k.barrel, { x, y: 0.39, z }, 'satin')
  batch.add(cylinderShape(0.17, 0.2, 0.3, 16), k.barrel, { x, y: 0.69, z }, 'satin')
  for (let stave = 0; stave < 12; stave += 1) {
    const angle = (stave / 12) * TAU
    for (const [y, lean] of [[0.39, -1], [0.69, 1]] as const) {
      batch.add(boxShape(0.004, 0.3, 0.006), k.bark, { x: x + Math.cos(angle) * 0.186, y, z: z + Math.sin(angle) * 0.186, ry: -angle, rz: lean * 0.1 }, 'matte', false)
    }
  }
  for (const [y, radius] of [[0.29, 0.18], [0.54, 0.205], [0.79, 0.18]] as const) ring(batch, x, y, z, radius, 0.012, k.hoop, 'metal', 1)
  batch.add(cylinderShape(0.172, 0.172, 0.02, 18), k.slab, { x, y: 0.85, z }, 'satin', false)
  batch.add(cylinderShape(0.014, 0.014, 0.08, 8), '#c99a3a', { x: x - 0.22, y: 0.36, z, rz: HALF_PI }, 'metal', false)
  batch.add(cylinderShape(0.01, 0.01, 0.04, 8), '#c99a3a', { x: x - 0.25, y: 0.335, z }, 'metal', false)
  batch.add(boxShape(0.012, 0.04, 0.012), '#c99a3a', { x: x - 0.235, y: 0.39, z }, 'metal', false)
  mug(batch, x + 0.05, 0.86, z - 0.04, k.white, k.enamel)
}

/** A birch, a fern in a bucket, a mossy stump with toadstools, and a young pine. */
function cabinPlants(batch: Batch, k: Cabin): void {
  const [birch, bucket, stump, pine] = PLANTS
  if (birch) {
    const { x, z } = birch
    planter(batch, x, z, 0.22, 0.3, k)
    rod(batch, [x, 0.28, z], [x + 0.05, 2.15, z + 0.03], 0.05, 0.03, k.birch, 'satin', true, 10)
    for (let mark = 0; mark < 10; mark += 1) {
      const t = 0.08 + mark * 0.09
      const angle = jitter(mark, 1) * Math.PI + 0.2
      const radius = 0.05 - t * 0.02
      batch.add(sphereShape(0.02, 6, 4), k.birchMark, { x: x + t * 0.05 + Math.cos(angle) * radius, y: 0.28 + t * 1.87, z: z + t * 0.03 + Math.sin(angle) * radius, ry: -angle, sx: 0.5, sy: 0.35, sz: 1.4 }, 'matte', false)
    }
    for (const [y, angle, reach] of [[1.35, 0.6, 0.35], [1.62, 2.6, 0.3], [1.86, 4.4, 0.28]] as const) {
      rod(batch, [x + 0.03, y, z + 0.02], [x + Math.cos(angle) * reach, y + 0.26, z + Math.sin(angle) * reach], 0.016, 0.008, k.birch, 'satin', false, 6)
    }
    for (let cluster = 0; cluster < 12; cluster += 1) {
      const angle = jitter(cluster, 2) * TAU
      const reach = 0.08 + jitter(cluster, 3) * 0.26
      const colour = [k.leaf, k.leafDeep, k.leafGold, k.leaf][cluster % 4]!
      batch.add(dodecaShape(0.12 + jitter(cluster, 4) * 0.07), colour, { x: x + 0.04 + Math.cos(angle) * reach, y: 1.62 + jitter(cluster, 5) * 0.75, z: z + 0.03 + Math.sin(angle) * reach, ry: angle }, 'matte')
    }
  }
  if (bucket) {
    const { x, z } = bucket
    planter(batch, x, z, 0.2, 0.3, k)
    fern(batch, x, 0.3, z, 1, 9, [k.leafDeep, k.leaf, k.needleLight])
    batch.add(dodecaShape(0.08), k.leafDeep, { x, y: 0.38, z, sy: 0.8 }, 'matte', false)
  }
  if (stump) {
    const { x, z } = stump
    batch.add(cylinderShape(0.21, 0.24, 0.34, 12), k.bark, { x, y: 0.17, z }, 'matte')
    batch.add(sphereShape(0.2, 12, 8), k.moss, { x, y: 0.345, z, sy: 0.32 }, 'matte', false)
    fern(batch, x - 0.05, 0.37, z - 0.03, 0.55, 6, [k.leafDeep, k.leaf])
    toadstool(batch, x + 0.1, 0.36, z + 0.06, 0.05, k.cap, k.white)
    toadstool(batch, x + 0.02, 0.37, z + 0.12, 0.035, k.cap, k.white)
    toadstool(batch, x - 0.12, 0.36, z + 0.08, 0.04, '#a0673a', '#d9b98a')
  }
  if (pine) {
    const { x, z } = pine
    planter(batch, x, z, 0.2, 0.28, k)
    batch.add(cylinderShape(0.025, 0.035, 0.6, 8), '#5b4636', { x, y: 0.58, z }, 'matte')
    const tiers = [[0.27, 0.5, 0.72], [0.22, 0.45, 1.0], [0.16, 0.4, 1.27], [0.1, 0.3, 1.5]] as const
    tiers.forEach(([radius, height, y], tier) => batch.add(coneShape(radius, height, 9), tier % 2 ? k.needleLight : k.needle, { x, y, z, ry: tier }, 'satin'))
  }
}

/** A chalkboard in a frame of branches, chalk and a duster on its ledge, a sketch in the corner. */
function chalkboard(batch: Batch, k: Cabin): void {
  const z = (BOARD.z0 + BOARD.z1) / 2
  const width = BOARD.z1 - BOARD.z0
  const face = BOARD.x + 0.0365
  batch.add(boxShape(0.03, 1.06, width + 0.06), k.slabDark, { x: BOARD.x + 0.005, y: 1.45, z }, 'satin', false)
  batch.add(boxShape(0.02, 1.0, width), k.slate, { x: BOARD.x + 0.025, y: 1.45, z }, 'matte', false)
  for (const y of [1.97, 0.935]) lying(batch, 'z', BOARD.z0 - 0.1, BOARD.z1 + 0.1, y, BOARD.x + 0.03, 0.028, k.bark, 'matte', false, 8)
  for (const end of [BOARD.z0 - 0.04, BOARD.z1 + 0.04]) batch.add(cylinderShape(0.028, 0.03, 1.16, 8), k.bark, { x: BOARD.x + 0.03, y: 1.45, z: end }, 'matte', false)
  batch.add(boxShape(0.09, 0.025, width, 0.008), k.slab, { x: BOARD.x + 0.075, y: 0.905, z }, 'satin', false)
  for (const [dz, colour] of [[-0.42, k.chalk], [-0.33, k.chalkYellow], [-0.27, k.chalkPink]] as const) {
    batch.add(cylinderShape(0.008, 0.008, 0.07, 6), colour, { x: BOARD.x + 0.08, y: 0.926, z: z + dz, rx: HALF_PI }, 'matte', false)
  }
  batch.add(boxShape(0.05, 0.025, 0.12, 0.008), '#8a8f94', { x: BOARD.x + 0.08, y: 0.93, z: z + 0.38 }, 'matte', false)
  batch.add(boxShape(0.05, 0.02, 0.12, 0.008), k.slab, { x: BOARD.x + 0.08, y: 0.95, z: z + 0.38 }, 'satin', false)
  // A sketch of hills and a sun in the top corner toward the room.
  for (const [dz, dy, tilt] of [[0.42, 1.86, 0.7], [0.5, 1.86, -0.7], [0.56, 1.84, 0.7], [0.62, 1.84, -0.7]] as const) {
    batch.add(boxShape(0.002, 0.004, 0.11), k.chalk, { x: face, y: dy, z: z + dz, rx: tilt }, 'matte', false)
  }
  batch.add(torusShape(0.035, 0.003, TAU, 3, 16), k.chalkYellow, { x: face, y: 1.9, z: z + 0.66, ry: HALF_PI }, 'matte', false)
  for (const [dy, span] of [[1.78, 0.3], [1.74, 0.22]] as const) batch.add(boxShape(0.002, 0.004, span), k.chalk, { x: face, y: dy, z: z - 0.6 + span / 2 }, 'matte', false)
}

// The cabin's greenery: moss and ivy on the logs, trailing plants hung up and on shelves, a plant
// on every desk, herbs on the sill, grass and moss along the foot of the walls.

type Wall = 'back' | 'left'

/** A point `out` from a wall's face: along x on the back wall, along z on the left wall. */
function onWall(wall: Wall, along: number, y: number, out: number): Vec {
  return wall === 'back' ? [along, y, ROOM.z0 + out] : [ROOM.x0 + out, y, along]
}

/** A leaf lying flat against a wall, turned by `turn` in the wall's plane. */
function wallLeaf(batch: Batch, wall: Wall, along: number, y: number, out: number, size: number, colour: string, turn: number): void {
  const [x, , z] = onWall(wall, along, y, out)
  if (wall === 'back') batch.add(dodecaShape(0.04), colour, { x, y, z, sx: 1.3 * size, sy: 0.9 * size, sz: 0.4 * size, rz: turn }, 'matte', false)
  else batch.add(dodecaShape(0.04), colour, { x, y, z, sx: 0.4 * size, sy: 0.9 * size, sz: 1.3 * size, rx: turn }, 'matte', false)
}

/** Ivy climbing a wall through (along, height) points: a wandering stem with leaves either side. */
function ivy(batch: Batch, wall: Wall, points: ReadonlyArray<readonly [number, number]>, k: Cabin, seed: number, out = 0.045): void {
  let leaf = seed * 37
  for (let index = 0; index + 1 < points.length; index += 1) {
    const [u0, y0] = points[index]!
    const [u1, y1] = points[index + 1]!
    const length = Math.hypot(u1 - u0, y1 - y0)
    const normalU = -(y1 - y0) / length
    const normalY = (u1 - u0) / length
    const steps = Math.max(2, Math.round(length / 0.075))
    let last = onWall(wall, u0, y0, out)
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps
      const sway = Math.sin((leaf + step) * 0.9) * 0.025
      const u = u0 + (u1 - u0) * t + normalU * sway
      const y = y0 + (y1 - y0) * t + normalY * sway
      const next = onWall(wall, u, y, out)
      rod(batch, last, next, 0.007, 0.006, k.vine, 'matte', false, 4)
      last = next
      const reach = (leaf % 2 ? 1 : -1) * (0.035 + jitter(leaf, 7) * 0.025)
      wallLeaf(batch, wall, u + normalU * reach, y + normalY * reach, out + 0.005, 0.8 + jitter(leaf, 8) * 0.6, k.ivy[leaf % k.ivy.length]!, jitter(leaf, 9) * TAU)
      leaf += 1
    }
  }
}

/** Moss on the lowest logs, thicker toward the back corner, and now and then in a chink higher up. */
function mossyLogs(batch: Batch, k: Cabin): void {
  let patch = 0
  for (const wall of ['back', 'left'] as const) {
    const corner = wall === 'back' ? ROOM.x0 : ROOM.z0
    const end = wall === 'back' ? ROOM.x1 + 0.1 : ROOM.z1 + 0.1
    for (let along = corner + 0.1, spot = 0; along < end; along += 0.17, spot += 1) {
      const near = Math.max(0, 1 - (along - corner) / 1.6)
      for (let row = 0; row < 8; row += 1) {
        if (wall === 'back' && row >= 4 && Math.abs(along) < WINDOW_HALF + 0.05) continue
        const chance = (row === 0 ? 0.6 : row === 1 ? 0.28 : 0.03) + near * Math.max(0, 0.75 - row * 0.09)
        if (jitter(spot * 8 + row + (wall === 'back' ? 0 : 4000), 22) >= chance) continue
        // A cushion of one to three lumps sitting on the log's upper face.
        const lumps = 1 + Math.floor(jitter(patch, 23) * 2.6)
        for (let lump = 0; lump < lumps; lump += 1) {
          const size = (0.6 + jitter(patch, 21) * 0.6) * (lump ? 0.7 : 1)
          const y = LOG_R + 0.01 + row * LOG_STEP + 0.065 + (lump ? 0.012 : 0)
          const [x, , z] = onWall(wall, along + (lump === 1 ? 0.07 : lump === 2 ? -0.06 : 0), y, -0.01)
          const scale = wall === 'back' ? { sx: 1.25 * size, sy: 0.6 * size, sz: 0.85 * size } : { sx: 0.85 * size, sy: 0.6 * size, sz: 1.25 * size }
          batch.add(sphereShape(0.075, 7, 5), k.mosses[(patch + lump) % k.mosses.length]!, { x, y, z, ...scale }, 'matte', false)
        }
        patch += 1
      }
    }
  }
}

/** One trailing strand hanging from (x, y, z): leaves down a stem, smaller toward its tip. */
function strand(batch: Batch, x: number, y: number, z: number, length: number, leaves: readonly string[], seed: number): void {
  for (let drop = 0, leaf = 0; drop <= length; drop += 0.055, leaf += 1) {
    const size = 1 - (drop / length) * 0.4
    const sway = Math.sin(drop * 8 + seed * 1.7) * 0.018
    batch.add(dodecaShape(0.03), leaves[(seed + leaf) % leaves.length]!, { x: x + sway, y: y - drop, z: z + sway * 0.6, sx: 1.25 * size, sy: 0.85 * size, sz: 0.85 * size, ry: seed + leaf }, 'matte', false)
  }
}

/** Strands of a trailing plant hanging from points along an edge from a to b. */
function trailing(batch: Batch, a: Vec, b: Vec, count: number, length: number, leaves: readonly string[], seed: number): void {
  for (let index = 0; index < count; index += 1) {
    const t = count === 1 ? 0.5 : index / (count - 1)
    const reach = length * (0.45 + jitter(seed + index, 5) * 0.55)
    strand(batch, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, reach, leaves, seed + index * 7)
  }
}

/** A pot standing at height y with a crown of leaves over its rim and strands hanging over its edge. */
function trailingPot(batch: Batch, x: number, y: number, z: number, radius: number, height: number, pot: string, length: number, k: Cabin, seed: number, strands = 6): void {
  batch.add(cylinderShape(radius, radius * 0.75, height, 14), pot, { x, y: y + height / 2, z }, 'satin')
  batch.add(cylinderShape(radius * 0.9, radius * 0.9, 0.01, 12), k.soil, { x, y: y + height - 0.008, z }, 'matte', false)
  for (let leaf = 0; leaf < 8; leaf += 1) {
    const angle = (leaf / 8) * TAU + jitter(seed + leaf, 6)
    const reach = radius * (0.3 + jitter(seed + leaf, 7) * 0.6)
    batch.add(dodecaShape(0.04), k.pothos[(seed + leaf) % k.pothos.length]!, { x: x + Math.cos(angle) * reach, y: y + height + 0.02 + jitter(seed + leaf, 8) * 0.04, z: z + Math.sin(angle) * reach, sx: 1.3, sy: 0.7, sz: 1, ry: angle }, 'matte', false)
  }
  for (let index = 0; index < strands; index += 1) {
    const angle = (index / strands) * TAU + 0.4
    const reach = length * (0.5 + jitter(seed + index, 9) * 0.5)
    strand(batch, x + Math.cos(angle) * (radius + 0.015), y + height, z + Math.sin(angle) * (radius + 0.015), reach, k.pothos, seed + index * 5)
  }
}

/** A planter hung on three cords from a ring at (x, top, z), `drop` below it. */
function hangingPlanter(batch: Batch, x: number, top: number, z: number, drop: number, length: number, pot: string, k: Cabin, seed: number): void {
  const rim = top - drop
  for (let cord = 0; cord < 3; cord += 1) {
    const angle = (cord / 3) * TAU + 0.5
    rod(batch, [x, top, z], [x + Math.cos(angle) * 0.095, rim, z + Math.sin(angle) * 0.095], 0.004, 0.004, k.cord, 'matte', false, 4)
  }
  batch.add(torusShape(0.018, 0.004, TAU, 4, 10), k.iron, { x, y: top + 0.016, z }, 'metal', false)
  trailingPot(batch, x, rim - 0.12, z, 0.1, 0.12, pot, length, k, seed)
}

/** A tuft of grass: five blades leaning out. */
function tuft(batch: Batch, x: number, z: number, size: number, k: Cabin, seed: number): void {
  for (let blade = 0; blade < 5; blade += 1) {
    const angle = (blade / 5) * TAU + jitter(seed + blade, 51)
    const tall = size * (0.8 + jitter(seed + blade, 52) * 0.6)
    batch.add(coneShape(0.012, 0.1, 3), k.grass[(seed + blade) % k.grass.length]!, {
      x: x + Math.cos(angle) * 0.02 * size, y: 0.045 * tall, z: z + Math.sin(angle) * 0.02 * size,
      sx: size, sy: tall, sz: size, rx: Math.sin(angle) * 0.35, rz: -Math.cos(angle) * 0.35,
    }, 'matte', false)
  }
}

/** A low cushion of moss on whatever is at height y. */
function mossPatch(batch: Batch, x: number, y: number, z: number, size: number, colour: string, turn = 0): void {
  batch.add(sphereShape(0.08, 7, 5), colour, { x, y, z, sx: 1.6 * size, sy: 0.25 * size, sz: 1.1 * size, ry: turn }, 'matte', false)
}

/** A small plant for a desk's far corner, a different one on each desk. */
function deskPlant(batch: Batch, x: number, z: number, kind: number, k: Cabin): void {
  const y = DESK_TOP
  if (kind === 0) {
    // A moss garden under a glass dome, a toadstool in it.
    batch.add(cylinderShape(0.06, 0.065, 0.016, 14), k.slab, { x, y: y + 0.008, z }, 'satin', false)
    batch.add(sphereShape(0.05, 8, 5), k.moss, { x, y: y + 0.02, z, sy: 0.4 }, 'matte', false)
    fern(batch, x - 0.01, y + 0.03, z, 0.2, 5, [k.leafDeep, k.leaf])
    toadstool(batch, x + 0.025, y + 0.03, z + 0.015, 0.014, k.cap, k.white)
    batch.add(sphereShape(0.058, 12, 8), k.glass, { x, y: y + 0.07, z, sy: 1.15 }, 'glass', false)
  } else if (kind === 1) {
    // A rosette succulent in a clay pot.
    batch.add(cylinderShape(0.045, 0.035, 0.06, 12), k.terracotta, { x, y: y + 0.03, z }, 'matte', false)
    batch.add(sphereShape(0.018, 8, 5), k.succulent, { x, y: y + 0.075, z }, 'matte', false)
    for (let petal = 0; petal < 8; petal += 1) {
      batch.within({ x, y: y + 0.065, z, ry: (petal / 8) * TAU }, () => {
        batch.add(coneShape(0.014, 0.05, 5), petal % 2 ? k.succulent : k.leaf, { x: 0.022, y: 0.008, rz: -1.05 }, 'matte', false)
      })
    }
  } else if (kind === 2) {
    // A moss ball tied with twine, a fern growing out of it, on a wooden dish.
    batch.add(cylinderShape(0.055, 0.045, 0.014, 14), k.slabDark, { x, y: y + 0.007, z }, 'satin', false)
    batch.add(sphereShape(0.045, 10, 7), k.moss, { x, y: y + 0.058, z }, 'matte', false)
    ring(batch, x, y + 0.058, z, 0.046, 0.003, k.cord, 'matte', 1)
    fern(batch, x, y + 0.095, z, 0.3, 6, [k.leafDeep, k.leaf, k.needleLight])
  } else if (kind === 3) {
    // A cactus with an arm and a flower.
    batch.add(cylinderShape(0.04, 0.032, 0.055, 12), k.potWhite, { x, y: y + 0.0275, z }, 'satin', false)
    batch.add(capsuleShape(0.024, 0.07, 8), k.needleLight, { x, y: y + 0.11, z }, 'matte', false)
    batch.add(capsuleShape(0.012, 0.03, 6), k.needleLight, { x: x + 0.03, y: y + 0.12, z, rz: -0.5 }, 'matte', false)
    batch.add(dodecaShape(0.014), k.chalkPink, { x, y: y + 0.17, z }, 'matte', false)
  } else {
    // Herbs in an old tin.
    batch.add(cylinderShape(0.042, 0.042, 0.07, 12), k.steel, { x, y: y + 0.035, z }, 'metal', false)
    for (let leaf = 0; leaf < 7; leaf += 1) {
      const angle = (leaf / 7) * TAU
      batch.add(dodecaShape(0.026), k.grass[leaf % k.grass.length]!, { x: x + Math.cos(angle) * 0.022, y: y + 0.09 + jitter(leaf, 62) * 0.04, z: z + Math.sin(angle) * 0.022 }, 'matte', false)
    }
  }
}

/** A plant with big leaves on long stems, in a half barrel. */
function bigLeaves(batch: Batch, x: number, z: number, k: Cabin): void {
  planter(batch, x, z, 0.21, 0.3, k)
  for (let leaf = 0; leaf < 9; leaf += 1) {
    const angle = (leaf / 9) * TAU + jitter(leaf, 71) * 0.5
    const reach = 0.12 + jitter(leaf, 72) * 0.22
    const height = 0.55 + jitter(leaf, 73) * 0.6
    const tip: Vec = [x + Math.cos(angle) * reach, height, z + Math.sin(angle) * reach]
    rod(batch, [x, 0.29, z], tip, 0.011, 0.008, k.leafDeep, 'matte', false, 5)
    batch.within({ x: tip[0], y: tip[1], z: tip[2], ry: -angle }, () => {
      batch.add(sphereShape(0.16, 10, 6), leaf % 3 ? k.leafDeep : k.needleLight, { x: 0.12, y: -0.05, sy: 0.1, sz: 0.75, rz: -0.45 }, 'satin')
      batch.add(boxShape(0.26, 0.012, 0.008), k.leaf, { x: 0.12, y: -0.04, rz: -0.45 }, 'matte', false)
    })
  }
}

/** A shelf of plants on the left wall above the sofa. */
function plantShelf(batch: Batch, k: Cabin): void {
  const x = ROOM.x0 + 0.15
  const y = 1.42
  const z0 = 2.45
  const z1 = 3.95
  batch.add(boxShape(0.26, 0.045, z1 - z0, 0.012), k.slab, { x, y, z: (z0 + z1) / 2 }, 'satin')
  for (const z of [z0 + 0.15, z1 - 0.15]) {
    batch.add(boxShape(0.03, 0.16, 0.025), k.iron, { x: ROOM.x0 + 0.045, y: y - 0.1, z }, 'metal', false)
    batch.add(boxShape(0.2, 0.02, 0.025), k.iron, { x: ROOM.x0 + 0.12, y: y - 0.1, z, rz: 0.7 }, 'metal', false)
  }
  const top = y + 0.0225
  trailingPot(batch, x + 0.02, top, 2.62, 0.07, 0.1, k.potGlaze, 0.55, k, 11, 5)
  // A snake plant.
  batch.add(cylinderShape(0.06, 0.05, 0.11, 12), k.potWhite, { x, y: top + 0.055, z: 2.97 }, 'satin')
  for (let blade = 0; blade < 7; blade += 1) {
    const tall = 0.22 + jitter(blade, 31) * 0.14
    batch.within({ x, y: top + 0.1, z: 2.97, ry: (blade / 7) * TAU }, () => {
      batch.add(boxShape(0.008, tall, 0.035), blade % 2 ? k.leafDeep : k.needleLight, { x: 0.02, y: tall / 2, rz: -0.12 }, 'matte', false)
    })
  }
  // Succulents in a shallow bowl.
  batch.add(cylinderShape(0.1, 0.07, 0.05, 14), k.terracotta, { x, y: top + 0.025, z: 3.3 }, 'matte')
  for (const [dx, dz, size] of [[-0.03, -0.03, 1], [0.035, 0.01, 0.8], [-0.02, 0.045, 0.7]] as const) {
    for (let petal = 0; petal < 7; petal += 1) {
      batch.within({ x: x + dx, y: top + 0.055, z: 3.3 + dz, ry: (petal / 7) * TAU, sx: size, sy: size, sz: size }, () => {
        batch.add(coneShape(0.014, 0.05, 5), petal % 2 ? k.succulent : k.leaf, { x: 0.02, y: 0.008, rz: -1.05 }, 'matte', false)
      })
    }
  }
  // A fern in a tin, and a second trailing pot.
  batch.add(cylinderShape(0.055, 0.055, 0.09, 12), k.steel, { x, y: top + 0.045, z: 3.62 }, 'metal')
  fern(batch, x, top + 0.09, 3.62, 0.5, 7, [k.leafDeep, k.leaf, k.needleLight])
  trailingPot(batch, x + 0.02, top, 3.87, 0.06, 0.09, k.terracotta, 0.45, k, 23, 4)
}

/** Everything green in the cabin beyond the plants in the office's places. */
function cabinGreens(batch: Batch, k: Cabin): void {
  mossyLogs(batch, k)
  // Ivy up both sides of the window and along the log above it, up the left wall near the corner,
  // and up the back wall beside the pine.
  for (const side of [-1, 1]) {
    ivy(batch, 'back', [[side * 2.62, 0.02], [side * 2.5, 0.8], [side * 2.46, 1.6], [side * 2.5, 2.2], [side * 2.3, 2.48], [side * 1.5, 2.5], [side * 0.8, 2.47]], k, side > 0 ? 1 : 2)
  }
  ivy(batch, 'left', [[-3.3, 0.02], [-3.1, 0.9], [-3.3, 1.7], [-3.0, 2.5]], k, 3)
  ivy(batch, 'left', [[-3.1, 0.9], [-2.6, 1.4], [-2.25, 2.1]], k, 4)
  ivy(batch, 'back', [[4.25, 0.02], [4.15, 1.0], [4.3, 1.8], [4.1, 2.5]], k, 5)
  // Trailing plants hung from the beam over the window, one between the bookshelf and the board.
  for (const side of [-1, 1]) {
    const x = side * 2.12
    batch.add(boxShape(0.02, 0.02, 0.17), k.iron, { x, y: 2.37, z: ROOM.z0 + 0.15 }, 'metal', false)
    hangingPlanter(batch, x, 2.34, ROOM.z0 + 0.225, 0.3, 0.6, side > 0 ? k.potWhite : k.terracotta, k, side > 0 ? 31 : 37)
  }
  batch.add(boxShape(0.21, 0.02, 0.02), k.iron, { x: ROOM.x0 + 0.135, y: 2.2, z: 0.1 }, 'metal', false)
  hangingPlanter(batch, ROOM.x0 + 0.23, 2.18, 0.1, 0.28, 0.5, k.potGlaze, k, 41)
  plantShelf(batch, k)
  // Pothos on top of the bookshelf and of the server rack, trailing over their fronts.
  trailingPot(batch, -5.84, 1.98, -0.8, 0.08, 0.11, k.potWhite, 0, k, 47, 0)
  trailing(batch, [-5.585, 1.99, -1.15], [-5.585, 1.99, -0.42], 5, 0.6, k.pothos, 51)
  trailingPot(batch, 5.62, 2.0, -3.62, 0.09, 0.11, k.terracotta, 0, k, 53, 0)
  trailing(batch, [5.3, 2.0, -3.285], [5.85, 2.0, -3.285], 5, 0.75, k.pothos, 57)
  trailing(batch, [5.235, 2.0, -4.2], [5.235, 2.0, -3.4], 5, 0.6, k.pothos, 61)
  // A plant on every desk, herbs along the window sill.
  for (let index = 0; index < DESK_X_COUNT; index += 1) {
    const { x, z } = deskCenter(index)
    deskPlant(batch, x + 0.45, z + 0.15, index, k)
  }
  const sill = 0.945
  for (const [index, cx] of [-1.62, 1.62].entries()) {
    const z = ROOM.z0 + 0.125
    batch.add(boxShape(0.6, 0.08, 0.085, 0.01), k.slab, { x: cx, y: sill + 0.04, z }, 'satin', false)
    batch.add(boxShape(0.56, 0.01, 0.065), k.soil, { x: cx, y: sill + 0.076, z }, 'matte', false)
    for (let herb = 0; herb < 9; herb += 1) {
      const seed = index * 20 + herb
      const x = cx - 0.24 + herb * 0.06
      const tall = 0.03 + jitter(seed, 41) * 0.05
      batch.add(dodecaShape(0.03), k.grass[seed % k.grass.length]!, { x, y: sill + 0.09 + tall, z: z + (jitter(seed, 42) - 0.5) * 0.03, sy: 1.3 }, 'matte', false)
      if (herb % 3 === 1) batch.add(dodecaShape(0.012), index ? '#b9a0e0' : '#f6f1e4', { x, y: sill + 0.135 + tall, z }, 'matte', false)
    }
  }
  // Grass and moss along the foot of the walls.
  let seed = 0
  const spot = (x: number, z: number): void => {
    const size = 0.7 + jitter(seed, 53) * 0.7
    if (seed % 3 === 2) mossPatch(batch, x, 0.004, z, size, k.mosses[seed % k.mosses.length]!, seed)
    else tuft(batch, x, z, size, k, seed)
    seed += 1
  }
  for (let x = -4.25; x < 4.25; x += 0.36) spot(x + (jitter(seed, 54) - 0.5) * 0.2, ROOM.z0 + 0.12 + jitter(seed, 55) * 0.1)
  for (const [from, to] of [[-3.9, -2.1], [-0.15, 2.2]] as const) {
    for (let z = from; z < to; z += 0.36) spot(ROOM.x0 + 0.12 + jitter(seed, 55) * 0.1, z + (jitter(seed, 54) - 0.5) * 0.2)
  }
  // A mossy rock with a fern at the front beside the fish tank, a big-leaved plant beyond it, a fern
  // at the foot of the water barrel, grass along the open edges.
  batch.add(sphereShape(0.15, 10, 7), k.rock, { x: 2.68, y: 0.06, z: 4.22, sx: 1.2, sy: 0.6 }, 'satin')
  mossPatch(batch, 2.67, 0.12, 4.22, 1.15, k.moss)
  fern(batch, 2.88, 0.02, 4.32, 0.7, 8, [k.leafDeep, k.leaf, k.needleLight])
  tuft(batch, 2.48, 4.32, 1.2, k, 90)
  bigLeaves(batch, 3.5, 4.12, k)
  fern(batch, 5.38, 0.02, 3.64, 0.6, 7, [k.leafDeep, k.leaf])
  for (let x = 4.0; x < 5.1; x += 0.3) spot(x + (jitter(seed, 54) - 0.5) * 0.12, 4.36)
  for (const [from, to] of [[-1.6, 0.35], [2.05, 2.9]] as const) {
    for (let z = from; z < to; z += 0.32) spot(5.82, z + (jitter(seed, 54) - 0.5) * 0.12)
  }
  // Moss on the woodpile and on the roots of the table's stump.
  mossPatch(batch, -5.1, 0.262, 4.33, 1.1, k.moss)
  mossPatch(batch, -5.25, 0.18, 4.2, 0.7, k.mosses[1]!)
  for (let root = 0; root < 5; root += 1) {
    const angle = (root / 5) * TAU + 0.3
    mossPatch(batch, TABLE.x + Math.cos(angle) * 0.4, 0.12, TABLE.z + Math.sin(angle) * 0.4, 0.6, k.mosses[root % k.mosses.length]!, -angle)
  }
}

/** The forest studio's room: everything the office's room has, made for a cabin in the woods. */
export function cabin(batch: Batch, dark: boolean): void {
  const k = shade(CABIN, dark)
  logWalls(batch, k)
  // Two hurricane lanterns on iron hooks either side of the window.
  for (const x of [-2.9, 2.9]) {
    batch.add(boxShape(0.03, 0.08, 0.012), k.iron, { x, y: 2.1, z: ROOM.z0 + 0.04 }, 'metal', false)
    batch.add(boxShape(0.025, 0.025, 0.18), k.iron, { x, y: 2.12, z: ROOM.z0 + 0.13 }, 'metal', false)
    batch.add(cylinderShape(0.004, 0.004, 0.08, 4), k.iron, { x, y: 2.07, z: ROOM.z0 + 0.21 }, 'metal', false)
    hurricane(batch, x, 1.66, ROOM.z0 + 0.21, k, 1.3)
  }
  paddles(batch, k)
  cabinDesks(batch, k)
  chalkboard(batch, k)
  cabinTable(batch, k)
  cabinLounge(batch, k)
  cabinCounter(batch, k)
  waterBarrel(batch, k)
  cabinPlants(batch, k)
  cabinGreens(batch, k)
}

/** Wide planks of differing lengths and tones, with grain, knots and nails; tiles seamlessly. */
export function paintCabinFloor(context: CanvasRenderingContext2D, dark: boolean): void {
  const tones = dark ? ['#5a4330', '#634a35', '#4f3a29', '#6a4f38', '#574032'] : ['#b8875a', '#c69566', '#ab7a4e', '#cf9f6e', '#b48354']
  context.fillStyle = dark ? '#2a1f16' : '#6e4a2c'
  context.fillRect(0, 0, 512, 512)
  const courses = [[192, 128, 192], [256, 256], [160, 192, 160], [128, 224, 160], [224, 160, 128], [96, 256, 160]]
  for (let row = 0; row < 16; row += 1) {
    const top = row * 32
    let x = (row * 173) % 512
    courses[(row * 5) % courses.length]!.forEach((length, plank) => {
      const tone = tones[(row * 3 + plank * 2) % tones.length]!
      for (const left of [x, x - 512]) {
        context.fillStyle = tone
        context.fillRect(left + 1, top + 1, length - 2, 30)
        context.fillStyle = dark ? 'rgba(0,0,0,0.14)' : 'rgba(90,50,20,0.16)'
        for (let line = 0; line < 3; line += 1) context.fillRect(left + 8, top + 7 + line * 8 + ((plank + line + row) % 3), length - 16, 1)
        context.fillStyle = dark ? 'rgba(255,255,255,0.04)' : 'rgba(255,240,210,0.18)'
        context.fillRect(left + 4, top + 3, length - 8, 2)
        if ((row + plank * 3) % 4 === 1) {
          context.fillStyle = dark ? 'rgba(20,12,6,0.5)' : 'rgba(80,45,20,0.45)'
          context.beginPath()
          context.ellipse(left + length * 0.35 + ((row * 17) % 40), top + 16, 6, 3.5, 0, 0, TAU)
          context.fill()
        }
        context.fillStyle = dark ? 'rgba(10,10,10,0.6)' : 'rgba(40,30,25,0.55)'
        for (const end of [6, length - 8]) for (const y of [8, 22]) context.fillRect(left + end, top + y, 2, 2)
      }
      x += length
    })
  }
}

// ---------------------------------------------------------------------------------------------
// The sakura room.

const WASHITSU = {
  post: '#9c6b45', rail: '#8a5a3a', plaster: '#efe2c8', alcove: '#e4d2ae', paper: '#fbf7ee', lattice: '#a87a52',
  hinoki: '#ecd6ac', hinokiEdge: '#5a3b2a', leg: '#7a5236', chairWood: '#c9a072', bezel: '#efe9df', keys: '#f1ece4', keyPlate: '#c9c2b6',
  zabuton: ['#34477a', '#f4b3c8', '#93b36e', '#e58fae', '#5b6fa6'] as readonly string[], tuft: '#fbe6a0',
  rush: '#ddd3a0', rushLine: '#c2b67c', indigo: '#2f4a7a', pink: '#f4b3c8', deepPink: '#e58fae', matcha: '#93b36e', vermilion: '#d8423a',
  felt: '#c8323a', black: '#2a2224', gold: '#d9a935', cherry: '#c88d64', barrelWood: '#c4925e', engawa: '#b98a5e', engawaLine: '#8a6040',
  bamboo: '#8fb35a', bambooNode: '#6f8f42', bambooLeaf: '#5f9a44', pebbles: '#e8e2d6', ceramic: '#f1e9da', celadon: '#a9c9b0', iron: '#3a3432',
  pole: '#d9c38a', stone: '#9a958a', mount: '#7d8f86', scroll: '#f5eddb', ink: '#2a2624', trunk: '#6b4a3a', iris: '#7a5ec4',
  blossoms: ['#f6b3c8', '#fde3ec', '#ec8fb0', '#f9cddb', '#e0789f'] as readonly string[], pine: '#3f6a3e',
}
type Washitsu = typeof WASHITSU

/** A paper lantern's light, lit whatever the theme. */
const PAPER_LIGHT = '#fff1d8'

const SHOJI_LOW = 0.06
const SHOJI_HIGH = 1.86

/**
 * A shoji: a wooden frame with a kick panel, paper and a lattice of thin bars, `width` wide, in a
 * frame whose x runs along the wall and whose z points into the room from the wall's face.
 */
function shoji(batch: Batch, width: number, w: Washitsu): void {
  const kick = 0.22
  const top = SHOJI_HIGH - 0.035
  const bottom = SHOJI_LOW + kick + 0.045
  batch.add(boxShape(width - 0.06, top - bottom + 0.02, 0.01), w.paper, { y: (top + bottom) / 2, z: 0.02 }, 'matte', false)
  batch.add(boxShape(width - 0.06, kick, 0.02), w.lattice, { y: SHOJI_LOW + 0.03 + kick / 2, z: 0.02 }, 'satin', false)
  for (const side of [-1, 1]) batch.add(boxShape(0.035, SHOJI_HIGH - SHOJI_LOW, 0.035), w.lattice, { x: side * (width / 2 - 0.0175), y: (SHOJI_LOW + SHOJI_HIGH) / 2, z: 0.025 }, 'satin', false)
  for (const y of [SHOJI_LOW + 0.0175, SHOJI_LOW + kick + 0.03, SHOJI_HIGH - 0.0175]) batch.add(boxShape(width, 0.035, 0.035), w.lattice, { y, z: 0.025 }, 'satin', false)
  for (let column = 1; column < 3; column += 1) batch.add(boxShape(0.012, top - bottom, 0.012), w.lattice, { x: -width / 2 + (width * column) / 3, y: (top + bottom) / 2, z: 0.03 }, 'matte', false)
  for (let row = 1; row < 6; row += 1) batch.add(boxShape(width - 0.07, 0.012, 0.012), w.lattice, { y: bottom + ((top - bottom) * row) / 6, z: 0.03 }, 'matte', false)
}

/** Shoji filling a stretch of wall between two posts, as many as fit about 0.8 m wide each. */
function shojiRun(batch: Batch, from: number, to: number, place: (along: number) => { x: number; z: number; ry: number }, w: Washitsu): void {
  const count = Math.max(1, Math.round((to - from) / 0.8))
  const width = (to - from) / count
  for (let panel = 0; panel < count; panel += 1) {
    const at = place(from + width * (panel + 0.5))
    batch.within({ x: at.x, z: at.z, ry: at.ry }, () => shoji(batch, width, w))
  }
}

/** Plaster walls with posts, rails and shoji, a lattice transom over the window, an alcove. */
function washitsuWalls(batch: Batch, w: Washitsu): void {
  const xEnd = ROOM.x1 + 0.06
  const zEnd = ROOM.z1 + 0.06
  batch.add(boxShape(xEnd - ROOM.x0 + 0.2, ROOM.height, 0.12), w.plaster, { x: (ROOM.x0 - 0.2 + xEnd) / 2, y: ROOM.height / 2, z: ROOM.z0 - 0.06 })
  batch.add(boxShape(0.12, ROOM.height, zEnd - ROOM.z0 + 0.2), w.plaster, { x: ROOM.x0 - 0.06, y: ROOM.height / 2, z: (ROOM.z0 - 0.2 + zEnd) / 2 })
  // Posts: on the back wall either side of the window and the alcove, on the left wall by the shelf and the board.
  const backPosts = [ROOM.x0 + 0.05, -4.75, -2.5, 2.5, 4.4, ROOM.x1 - 0.05]
  const leftPosts = [-2.1, -0.1, 2.2, ROOM.z1 - 0.05]
  for (const x of backPosts) batch.add(boxShape(0.1, ROOM.height, 0.07), w.post, { x, y: ROOM.height / 2, z: ROOM.z0 + 0.035 }, 'satin')
  for (const z of leftPosts) batch.add(boxShape(0.07, ROOM.height, 0.1), w.post, { x: ROOM.x0 + 0.035, y: ROOM.height / 2, z }, 'satin')
  // The alcove's own post is a natural trunk.
  batch.add(cylinderShape(0.05, 0.056, ROOM.height, 12), w.trunk, { x: -3.35, y: ROOM.height / 2, z: ROOM.z0 + 0.05 }, 'satin')
  // Rails: a sill at the floor, a head rail over the shoji (not across the window), one along the top.
  const backRail = (y: number, h: number, depth: number, spans: ReadonlyArray<readonly [number, number]>): void => {
    for (const [x0, x1] of spans) batch.add(boxShape(x1 - x0, h, depth), w.rail, { x: (x0 + x1) / 2, y, z: ROOM.z0 + depth / 2 }, 'satin', false)
  }
  backRail(0.025, 0.05, 0.06, [[ROOM.x0, xEnd]])
  backRail(1.895, 0.07, 0.05, [[ROOM.x0, -4.8], [-3.3, -2.45], [2.45, xEnd]])
  backRail(2.57, 0.06, 0.05, [[ROOM.x0, xEnd]])
  for (const [y, h] of [[0.025, 0.05], [1.895, 0.07], [2.57, 0.06]] as const) batch.add(boxShape(0.05, h, zEnd - ROOM.z0), w.rail, { x: ROOM.x0 + 0.025, y, z: (ROOM.z0 + zEnd) / 2 }, 'satin', false)
  // Shoji on the back wall beside the alcove and the window, and all along the left wall.
  const back = (along: number) => ({ x: along, z: ROOM.z0, ry: 0 })
  const left = (along: number) => ({ x: ROOM.x0, z: along, ry: HALF_PI })
  for (const [from, to] of [[ROOM.x0 + 0.1, -4.8], [-3.3, -2.55], [2.55, 4.35], [4.45, ROOM.x1 - 0.1]] as const) shojiRun(batch, from, to, back, w)
  for (const [from, to] of [[ROOM.z0 + 0.1, -2.15], [-2.05, -0.15], [-0.05, 2.15], [2.25, ROOM.z1 - 0.1]] as const) shojiRun(batch, from, to, left, w)
  // The transom over the window: a frame of two rails with upright slats.
  for (const y of [2.335, 2.525]) batch.add(boxShape(4.7, 0.03, 0.04), w.rail, { y, z: ROOM.z0 + 0.03 }, 'satin', false)
  for (let slat = 0; slat <= 30; slat += 1) batch.add(boxShape(0.014, 0.17, 0.02), w.lattice, { x: -2.3 + slat * (4.6 / 30), y: 2.43, z: ROOM.z0 + 0.03 }, 'matte', false)
  // A wooden veranda strip along the open front and right edges.
  for (const [x, z, width, depth] of [[0, ROOM.z1 - 0.16, ROOM.x1 - ROOM.x0, 0.32], [ROOM.x1 - 0.16, -0.16, 0.32, ROOM.z1 - ROOM.z0 - 0.32]] as const) {
    batch.add(boxShape(width, 0.008, depth), w.engawa, { x, y: 0.004, z }, 'satin', false)
    const lines = 3
    for (let line = 1; line <= lines; line += 1) {
      const offset = -0.16 + (0.32 * line) / (lines + 1)
      if (width > depth) batch.add(boxShape(width, 0.002, 0.004), w.engawaLine, { x, y: 0.0085, z: z + offset }, 'matte', false)
      else batch.add(boxShape(0.004, 0.002, depth), w.engawaLine, { x: x + offset, y: 0.0085, z }, 'matte', false)
    }
  }
  batch.add(boxShape(ROOM.x1 - ROOM.x0 - 0.32, 0.012, 0.03), w.hinokiEdge, { x: -0.16, y: 0.006, z: ROOM.z1 - 0.335 }, 'satin', false)
  batch.add(boxShape(0.03, 0.012, ROOM.z1 - ROOM.z0 - 0.32), w.hinokiEdge, { x: ROOM.x1 - 0.335, y: 0.006, z: -0.16 }, 'satin', false)
}

/** The alcove where the office has its picture: a darker wall, a lintel, a scroll and an ikebana. */
function alcove(batch: Batch, w: Washitsu): void {
  const x = -4.05
  batch.add(boxShape(1.3, 2.12, 0.01), w.alcove, { x, y: 1.16, z: ROOM.z0 + 0.006 }, 'matte', false)
  batch.add(boxShape(1.4, 0.08, 0.06), w.post, { x, y: 2.22, z: ROOM.z0 + 0.03 }, 'satin', false)
  // The hanging scroll: a cord, the top rod, the mount, the painting, the weighted bottom rod.
  batch.add(cylinderShape(0.003, 0.003, 0.08, 4), w.ink, { x, y: 2.13, z: ROOM.z0 + 0.016 }, 'matte', false)
  lying(batch, 'x', x - 0.25, x + 0.25, 2.08, ROOM.z0 + 0.02, 0.012, w.leg, 'satin', false, 8)
  batch.add(boxShape(0.44, 1.05, 0.006), w.mount, { x, y: 1.55, z: ROOM.z0 + 0.016 }, 'matte', false)
  batch.add(boxShape(0.34, 0.8, 0.006), w.scroll, { x, y: 1.56, z: ROOM.z0 + 0.02 }, 'matte', false)
  const paint = ROOM.z0 + 0.024
  for (const [dx, dy, length, tilt] of [[0.03, 1.5, 0.5, 0.35], [-0.06, 1.68, 0.22, -0.7], [0.08, 1.36, 0.18, 1.0], [-0.02, 1.78, 0.16, 0.2]] as const) {
    batch.add(boxShape(0.012, length, 0.002), w.ink, { x: x + dx, y: dy, z: paint, rz: tilt }, 'matte', false)
  }
  for (let bloom = 0; bloom < 9; bloom += 1) {
    batch.add(cylinderShape(0.014, 0.014, 0.002, 5), w.blossoms[bloom % w.blossoms.length]!, { x: x - 0.1 + jitter(bloom, 7) * 0.22, y: 1.4 + jitter(bloom, 8) * 0.45, z: paint + 0.001, rx: HALF_PI }, 'matte', false)
  }
  batch.add(boxShape(0.03, 0.03, 0.002), w.vermilion, { x: x + 0.12, y: 1.26, z: paint }, 'matte', false)
  lying(batch, 'x', x - 0.25, x + 0.25, 1.02, ROOM.z0 + 0.022, 0.016, w.black, 'satin', false, 8)
  for (const side of [-1, 1]) batch.add(cylinderShape(0.02, 0.02, 0.02, 8), w.gold, { x: x + side * 0.26, y: 1.02, z: ROOM.z0 + 0.022, rz: HALF_PI }, 'metal', false)
  // An ikebana on a board under it: a branch in blossom and an iris in a celadon vase.
  batch.add(boxShape(0.5, 0.02, 0.3, 0.006), w.leg, { x, y: 0.01, z: ROOM.z0 + 0.22 }, 'satin', false)
  batch.add(cylinderShape(0.07, 0.085, 0.22, 16), w.celadon, { x, y: 0.13, z: ROOM.z0 + 0.22 }, 'satin')
  ikebana(batch, x, 0.24, ROOM.z0 + 0.22, 0.8, w)
}

/** A branch in blossom, an iris and two leaves rising from (x, y, z). */
function ikebana(batch: Batch, x: number, y: number, z: number, size: number, w: Washitsu): void {
  const branch: Vec[] = [[x, y, z], [x - 0.08 * size, y + 0.4 * size, z - 0.02], [x - 0.22 * size, y + 0.62 * size, z + 0.03]]
  for (let index = 0; index + 1 < branch.length; index += 1) rod(batch, branch[index]!, branch[index + 1]!, 0.012 * size, 0.008 * size, w.trunk, 'matte', false, 6)
  rod(batch, [x, y, z], [x + 0.16 * size, y + 0.24 * size, z + 0.04], 0.009 * size, 0.006 * size, w.trunk, 'matte', false, 6)
  let bloom = 0
  for (const [a, b] of [[branch[0]!, branch[1]!], [branch[1]!, branch[2]!]] as const) {
    for (let k = 1; k <= 4; k += 1) {
      const t = k / 4.5
      const at: Vec = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
      batch.add(dodecaShape(0.035 * size), w.blossoms[bloom % w.blossoms.length]!, { x: at[0] + (jitter(bloom, 9) - 0.5) * 0.06, y: at[1], z: at[2] + (jitter(bloom, 10) - 0.5) * 0.06 }, 'matte', false)
      bloom += 1
    }
  }
  batch.add(dodecaShape(0.035 * size), w.blossoms[2]!, { x: x + 0.16 * size, y: y + 0.25 * size, z: z + 0.04 }, 'matte', false)
  rod(batch, [x + 0.03, y, z + 0.02], [x + 0.05, y + 0.3 * size, z + 0.03], 0.005, 0.004, w.bambooLeaf, 'matte', false, 5)
  for (let petal = 0; petal < 3; petal += 1) {
    const angle = (petal / 3) * TAU
    batch.add(dodecaShape(0.022 * size), w.iris, { x: x + 0.05 + Math.cos(angle) * 0.02, y: y + 0.32 * size, z: z + 0.03 + Math.sin(angle) * 0.02, sy: 1.4 }, 'matte', false)
  }
  for (const [dx, tilt] of [[0.01, 0.12], [0.06, -0.18]] as const) batch.add(boxShape(0.012, 0.32 * size, 0.026), w.bambooLeaf, { x: x + dx, y: y + 0.15 * size, z: z - 0.02, rz: tilt }, 'matte', false)
}

/** A small paper lantern standing at height y: legs, a lit paper box, rims. */
function andon(batch: Batch, x: number, y: number, z: number, size: number, w: Washitsu): void {
  batch.within({ x, y, z, sx: size, sy: size, sz: size }, () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) batch.add(boxShape(0.025, 0.72, 0.025), w.leg, { x: sx * 0.12, y: 0.36, z: sz * 0.12 }, 'satin', false)
    batch.add(boxShape(0.22, 0.46, 0.22), PAPER_LIGHT, { y: 0.45 }, 'glow', false)
    for (const y of [0.22, 0.45, 0.68]) {
      for (const side of [-1, 1]) {
        batch.add(boxShape(0.25, 0.018, 0.018), w.leg, { y, z: side * 0.115 }, 'satin', false)
        batch.add(boxShape(0.018, 0.018, 0.25), w.leg, { x: side * 0.115, y }, 'satin', false)
      }
    }
  })
}

/** A wooden chair with a curved top rail and a cushion, for a desk. */
function washitsuChair(batch: Batch, x: number, index: number, w: Washitsu): void {
  const z = SEAT_Z
  batch.add(boxShape(0.46, 0.045, 0.44, 0.015), w.chairWood, { x, y: 0.28, z }, 'satin')
  batch.add(boxShape(0.42, 0.03, 0.42, 0.015), w.zabuton[index % w.zabuton.length]!, { x, y: 0.3175, z: z + 0.01 }, 'matte')
  batch.add(sphereShape(0.012, 6, 4), w.tuft, { x, y: 0.334, z: z + 0.01 }, 'matte', false)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) batch.add(boxShape(0.04, 0.26, 0.04), w.chairWood, { x: x + sx * 0.19, y: 0.13, z: z + sz * 0.17 }, 'satin')
    batch.add(boxShape(0.02, 0.02, 0.34), w.chairWood, { x: x + sx * 0.19, y: 0.08, z }, 'satin', false)
    batch.add(boxShape(0.04, 0.6, 0.04), w.chairWood, { x: x + sx * 0.2, y: 0.6, z: z - 0.2, rx: -0.06 }, 'satin')
  }
  batch.add(boxShape(0.12, 0.46, 0.016), w.chairWood, { x, y: 0.6, z: z - 0.215, rx: -0.06 }, 'satin', false)
  batch.add(cylinderShape(0.025, 0.025, 0.004, 5), w.deepPink, { x, y: 0.7, z: z - 0.205, rx: HALF_PI - 0.06 }, 'matte', false)
  // The curved top rail: an arc of a circle bowing back, its ends on the two posts.
  const radius = 0.5
  const half = Math.asin(0.2 / radius)
  batch.within({ x, y: 0.86, z: z - 0.214 + radius * Math.cos(half) }, () => {
    batch.add(torusShape(radius, 0.022, half * 2, 6, 12), w.chairWood, { rz: HALF_PI - half, rx: -HALF_PI }, 'satin')
  })
}

/** Light wooden desks with lattice fronts, pale screens, and a few things of each one's own. */
function washitsuDesks(batch: Batch, w: Washitsu): void {
  for (let index = 0; index < DESK_X_COUNT; index += 1) {
    const { x, z } = deskCenter(index)
    const width = DESK_SIZE.width + (index === 0 ? 0.2 : 0)
    const depth = DESK_SIZE.depth
    batch.add(boxShape(width, 0.04, depth, 0.012), w.hinoki, { x, y: DESK_TOP - 0.02, z }, 'satin')
    batch.add(boxShape(width - 0.04, 0.03, depth - 0.04), w.hinokiEdge, { x, y: DESK_TOP - 0.055, z }, 'satin', false)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) batch.add(boxShape(0.05, 0.6, 0.05), w.leg, { x: x + sx * (width / 2 - 0.07), y: 0.3, z: z + sz * (depth / 2 - 0.07) }, 'satin')
      batch.add(boxShape(0.03, 0.03, depth - 0.14), w.leg, { x: x + sx * (width / 2 - 0.07), y: 0.12, z }, 'satin', false)
    }
    // The lattice front, toward the room.
    const front = z + depth / 2 - 0.07
    const panel = width - 0.19
    batch.add(boxShape(panel, 0.22, 0.008), w.paper, { x, y: 0.46, z: front }, 'matte', false)
    for (let bar = 0; bar <= 6; bar += 1) batch.add(boxShape(0.012, 0.22, 0.014), w.leg, { x: x - panel / 2 + (panel * bar) / 6, y: 0.46, z: front + 0.006 }, 'matte', false)
    for (const y of [0.355, 0.46, 0.565]) batch.add(boxShape(panel, 0.012, 0.014), w.leg, { x, y, z: front + 0.006 }, 'matte', false)
    // A pale screen on a wooden stand, a pale keyboard.
    batch.add(boxShape(0.22, 0.014, 0.14, 0.006), w.chairWood, { x, y: DESK_TOP + 0.007, z: z + 0.2 }, 'satin')
    batch.add(boxShape(0.04, 0.16, 0.03), w.chairWood, { x, y: 0.76, z: z + 0.22 }, 'satin')
    batch.add(boxShape(0.64, 0.4, 0.035, 0.014), w.bezel, { x, y: 1.0, z: z + 0.2 }, 'satin')
    batch.add(boxShape(0.38, 0.018, 0.13, 0.006), w.keys, { x, y: DESK_TOP + 0.009, z: z - 0.12 }, 'satin')
    batch.add(boxShape(0.34, 0.006, 0.1), w.keyPlate, { x, y: DESK_TOP + 0.02, z: z - 0.12 }, 'matte', false)
    batch.add(boxShape(0.06, 0.024, 0.09, 0.011), w.keys, { x: x + 0.29, y: DESK_TOP + 0.012, z: z - 0.12 }, 'satin', false)
    const item = index % 3
    if (index === 0) andon(batch, x - 0.55, DESK_TOP, z + 0.12, 0.42, w)
    else if (item === 0) {
      batch.add(cylinderShape(0.06, 0.06, 0.01, 16), w.leg, { x: x - 0.38, y: DESK_TOP + 0.005, z: z - 0.05 }, 'satin', false)
      batch.add(cylinderShape(0.035, 0.03, 0.08, 14), w.celadon, { x: x - 0.38, y: DESK_TOP + 0.05, z: z - 0.05 }, 'satin', false)
    } else if (item === 1) {
      batch.add(boxShape(0.18, 0.05, 0.11, 0.01), w.indigo, { x: x - 0.4, y: DESK_TOP + 0.025, z: z + 0.05 }, 'satin', false)
      rod(batch, [x - 0.42, DESK_TOP + 0.05, z + 0.05], [x - 0.36, DESK_TOP + 0.13, z + 0.04], 0.012, 0.008, w.trunk, 'matte', false, 6)
      rod(batch, [x - 0.36, DESK_TOP + 0.13, z + 0.04], [x - 0.45, DESK_TOP + 0.18, z + 0.06], 0.008, 0.006, w.trunk, 'matte', false, 6)
      for (const [dx, dy, r] of [[-0.45, 0.19, 0.045], [-0.35, 0.15, 0.04], [-0.41, 0.23, 0.035]] as const) {
        batch.add(dodecaShape(r), w.pine, { x: x + dx, y: DESK_TOP + dy, z: z + 0.05, sy: 0.45 }, 'matte', false)
      }
    } else {
      batch.add(boxShape(0.2, 0.002, 0.28), w.scroll, { x: x - 0.36, y: DESK_TOP + 0.001, z: z - 0.05, ry: 0.15 }, 'matte', false)
      for (const [dz, length] of [[-0.06, 0.12], [0.02, 0.16], [0.08, 0.08]] as const) {
        batch.add(boxShape(0.012, 0.002, length), w.ink, { x: x - 0.36 + dz * 0.4, y: DESK_TOP + 0.0025, z: z - 0.05 + dz, ry: 0.15 }, 'matte', false)
      }
      batch.add(boxShape(0.08, 0.02, 0.13, 0.006), w.black, { x: x - 0.54, y: DESK_TOP + 0.01, z: z + 0.08 }, 'satin', false)
      batch.add(cylinderShape(0.005, 0.005, 0.16, 6), w.pole, { x: x - 0.22, y: DESK_TOP + 0.008, z: z + 0.1, rz: HALF_PI, ry: 0.4 }, 'satin', false)
    }
    washitsuChair(batch, x, index, w)
  }
}

/** A round cherry table with a black lacquer edge on a rush mat, barrel stools with cushions. */
function washitsuTable(batch: Batch, w: Washitsu): void {
  batch.add(cylinderShape(1.3, 1.3, 0.01, 48), w.rush, { x: TABLE.x, y: 0.005, z: TABLE.z }, 'matte', false)
  for (let line = 0; line < 8; line += 1) ring(batch, TABLE.x, 0.0105, TABLE.z, 0.25 + line * 0.12, 0.003, w.rushLine, 'matte', 0.4)
  ring(batch, TABLE.x, 0.011, TABLE.z, 1.25, 0.035, w.indigo)
  ring(batch, TABLE.x, 0.012, TABLE.z, 1.16, 0.012, w.pink)
  batch.add(cylinderShape(0.82, 0.82, 0.04, 48), w.cherry, { x: TABLE.x, y: TABLE_TOP - 0.02, z: TABLE.z }, 'satin')
  batch.add(torusShape(0.82, 0.022, TAU, 8, 48), w.black, { x: TABLE.x, y: TABLE_TOP - 0.02, z: TABLE.z, rx: HALF_PI }, 'satin')
  ring(batch, TABLE.x, TABLE_TOP + 0.001, TABLE.z, 0.7, 0.004, w.gold, 'metal', 0.4)
  ring(batch, TABLE.x, TABLE_TOP - 0.07, TABLE.z, 0.5, 0.03, w.black, 'satin', 1)
  for (let leg = 0; leg < 4; leg += 1) {
    const angle = (leg / 4) * TAU + Math.PI / 4
    batch.within({ x: TABLE.x + Math.cos(angle) * 0.52, y: 0.3, z: TABLE.z + Math.sin(angle) * 0.52, ry: -angle }, () => {
      batch.add(boxShape(0.05, 0.6, 0.05, 0.01), w.black, { rz: 0.1 }, 'satin')
    })
  }
  for (const [index, place] of TABLE_PLACES.entries()) {
    const angle = Math.atan2(place.z - TABLE.z, place.x - TABLE.x)
    batch.add(cylinderShape(0.17, 0.17, 0.27, 16), w.barrelWood, { x: place.x, y: 0.135, z: place.z }, 'satin')
    for (const y of [0.03, 0.24]) ring(batch, place.x, y, place.z, 0.172, 0.01, w.black, 'satin', 1)
    batch.add(boxShape(0.38, 0.05, 0.38, 0.022), w.zabuton[index % w.zabuton.length]!, { x: place.x, y: 0.295, z: place.z, ry: -angle }, 'matte')
    batch.add(sphereShape(0.012, 6, 4), w.tuft, { x: place.x, y: 0.321, z: place.z }, 'matte', false)
  }
}

/** A tea-house bench in red felt with two cushions, a red parasol over its end, a floor lantern. */
function washitsuLounge(batch: Batch, w: Washitsu): void {
  const { x0, x1, z0, z1 } = SOFA
  const x = (x0 + x1) / 2
  const z = (z0 + z1) / 2
  const depth = x1 - x0
  const length = z1 - z0
  for (const lx of [x0 + 0.07, x1 - 0.07]) for (const lz of [z0 + 0.08, z1 - 0.08]) batch.add(boxShape(0.05, 0.27, 0.05), w.leg, { x: lx, y: 0.135, z: lz }, 'satin')
  for (const lz of [z0 + 0.08, z1 - 0.08]) batch.add(boxShape(depth - 0.14, 0.03, 0.03), w.leg, { x, y: 0.08, z: lz }, 'satin', false)
  batch.add(boxShape(depth, 0.035, length, 0.012), w.chairWood, { x, y: 0.287, z }, 'satin')
  batch.add(boxShape(depth + 0.02, 0.012, length + 0.02), w.felt, { x, y: 0.31, z }, 'matte')
  batch.add(boxShape(0.012, 0.15, length + 0.02), w.felt, { x: x1 + 0.016, y: 0.24, z }, 'matte', false)
  for (const end of [z0 - 0.016, z1 + 0.016]) batch.add(boxShape(depth + 0.02, 0.15, 0.012), w.felt, { x, y: 0.24, z: end }, 'matte', false)
  for (const [index, place] of SOFA_PLACES.entries()) {
    batch.add(boxShape(0.42, 0.03, 0.42, 0.015), index ? w.pink : w.matcha, { x: x1 - 0.25, y: 0.331, z: place.z }, 'matte')
    batch.add(sphereShape(0.012, 6, 4), w.tuft, { x: x1 - 0.25, y: 0.347, z: place.z }, 'matte', false)
  }
  // The parasol, on a stone foot past the bench's front end.
  const pole = { x: -5.4, z: 4.3 }
  const canopy = { radius: 0.58, height: 0.2, base: 1.96 }
  batch.add(boxShape(0.18, 0.1, 0.18, 0.02), w.stone, { x: pole.x, y: 0.05, z: pole.z }, 'matte')
  batch.add(cylinderShape(0.016, 0.016, 2.1, 8), w.pole, { x: pole.x, y: 1.1, z: pole.z }, 'satin')
  batch.add(coneShape(canopy.radius, canopy.height, 24), w.vermilion, { x: pole.x, y: canopy.base + canopy.height / 2, z: pole.z }, 'satin')
  ring(batch, pole.x, canopy.base, pole.z, canopy.radius, 0.008, w.black, 'satin', 1)
  ring(batch, pole.x, canopy.base + canopy.height * (1 - 0.3 / canopy.radius) + 0.004, pole.z, 0.3, 0.01, '#fbf3ea', 'matte', 1)
  const rib = Math.hypot(canopy.radius, canopy.height)
  const slope = Math.atan2(canopy.height, canopy.radius)
  for (let k = 0; k < 16; k += 1) {
    const angle = (k / 16) * TAU
    batch.within({ x: pole.x, z: pole.z, ry: -angle }, () => {
      batch.add(boxShape(rib, 0.006, 0.006), '#8a2a22', { x: canopy.radius / 2, y: canopy.base + canopy.height / 2 + 0.004, rz: -slope }, 'matte', false)
    })
  }
  batch.add(sphereShape(0.03, 10, 8), w.black, { x: pole.x, y: canopy.base + canopy.height + 0.01, z: pole.z }, 'satin', false)
  andon(batch, -5.64, 0, 2.1, 1, w)
}

/** A tea cabinet of drawers and paper doors: an iron kettle, a tea caddy, a whisk, cups, sweets. */
function teaCabinet(batch: Batch, w: Washitsu): void {
  const x = (COUNTER.x0 + COUNTER.x1) / 2
  const z = (COUNTER.z0 + COUNTER.z1) / 2
  const width = COUNTER.x1 - COUNTER.x0
  const depth = COUNTER.z1 - COUNTER.z0
  const face = COUNTER.z0 - 0.004
  batch.add(boxShape(width, 0.82, depth, 0.012), w.leg, { x, y: 0.41, z })
  for (let column = 0; column < 3; column += 1) {
    const dx = (column - 1) * (width / 3)
    batch.add(boxShape(width / 3 - 0.04, 0.17, 0.012), w.chairWood, { x: x + dx, y: 0.7, z: face }, 'satin', false)
    batch.add(boxShape(0.1, 0.016, 0.016), w.iron, { x: x + dx, y: 0.7, z: face - 0.01 }, 'metal', false)
  }
  for (const side of [-1, 1]) {
    const dx = side * (width / 4)
    const door = width / 2 - 0.04
    batch.add(boxShape(door, 0.5, 0.01), w.paper, { x: x + dx, y: 0.33, z: face }, 'matte', false)
    for (const y of [0.085, 0.33, 0.575]) batch.add(boxShape(door, 0.016, 0.014), w.chairWood, { x: x + dx, y, z: face - 0.006 }, 'satin', false)
    for (let bar = 0; bar <= 4; bar += 1) batch.add(boxShape(0.014, 0.5, 0.014), w.chairWood, { x: x + dx - door / 2 + (door * bar) / 4, y: 0.33, z: face - 0.006 }, 'satin', false)
    batch.add(cylinderShape(0.016, 0.016, 0.006, 10), w.black, { x: x + dx - side * (door / 2 - 0.06), y: 0.33, z: face - 0.014, rx: HALF_PI }, 'satin', false)
  }
  batch.add(boxShape(width + 0.06, 0.04, depth + 0.06, 0.012), w.hinoki, { x, y: 0.84, z }, 'satin')
  const top = 0.86
  // The iron kettle on its trivet.
  const kx = x - 0.42
  ring(batch, kx, top + 0.01, z, 0.07, 0.008, w.iron, 'metal', 1)
  batch.add(sphereShape(0.1, 16, 10), w.iron, { x: kx, y: top + 0.09, z, sy: 0.8 }, 'metal')
  batch.add(cylinderShape(0.04, 0.045, 0.02, 14), w.iron, { x: kx, y: top + 0.17, z }, 'metal', false)
  batch.add(sphereShape(0.014, 8, 6), w.iron, { x: kx, y: top + 0.188, z }, 'metal', false)
  batch.add(cylinderShape(0.011, 0.018, 0.09, 8), w.iron, { x: kx - 0.11, y: top + 0.11, z, rz: 0.9 }, 'metal', false)
  batch.add(torusShape(0.085, 0.008, Math.PI, 6, 14), w.iron, { x: kx, y: top + 0.13, z, ry: HALF_PI }, 'metal', false)
  // A lacquer tea caddy, a whisk on its stand, two cups, sweets on a plate.
  batch.add(cylinderShape(0.04, 0.04, 0.06, 16), w.black, { x: x - 0.17, y: top + 0.03, z: z - 0.04 }, 'satin', false)
  batch.add(sphereShape(0.04, 14, 8), w.black, { x: x - 0.17, y: top + 0.06, z: z - 0.04, sy: 0.35 }, 'satin', false)
  ring(batch, x - 0.17, top + 0.04, z - 0.04, 0.041, 0.003, w.gold, 'metal', 1)
  batch.add(cylinderShape(0.012, 0.012, 0.045, 8), w.pole, { x: x - 0.05, y: top + 0.0225, z: z + 0.08 }, 'satin', false)
  batch.add(cylinderShape(0.03, 0.012, 0.055, 12), w.pole, { x: x - 0.05, y: top + 0.072, z: z + 0.08 }, 'matte', false)
  for (const [dx, colour] of [[0.1, w.celadon], [0.22, w.pink]] as const) batch.add(cylinderShape(0.035, 0.03, 0.08, 14), colour, { x: x + dx, y: top + 0.04, z: z - 0.05 }, 'satin', false)
  batch.add(cylinderShape(0.11, 0.09, 0.015, 20), w.ceramic, { x: x + 0.43, y: top + 0.008, z: z + 0.02 }, 'satin', false)
  for (const [dx, dz, colour] of [[-0.04, -0.02, w.pink], [0.04, -0.01, '#fbf6ee'], [0, 0.05, w.deepPink]] as const) {
    batch.add(sphereShape(0.032, 10, 8), colour, { x: x + 0.43 + dx, y: top + 0.04, z: z + 0.02 + dz, sy: 0.8 }, 'satin', false)
  }
}

/** A glazed water jar on a stand, a lacquer lid and a bamboo ladle on it. */
function waterJar(batch: Batch, w: Washitsu): void {
  const { x, z } = COOLER
  batch.add(boxShape(0.42, 0.18, 0.42, 0.015), w.leg, { x, y: 0.09, z }, 'satin')
  batch.add(sphereShape(0.2, 18, 12), w.indigo, { x, y: 0.41, z, sy: 1.15 }, 'satin')
  ring(batch, x, 0.43, z, 0.2, 0.012, w.ceramic, 'satin', 1)
  ring(batch, x, 0.33, z, 0.19, 0.006, w.ceramic, 'satin', 1)
  batch.add(cylinderShape(0.13, 0.15, 0.08, 18), w.indigo, { x, y: 0.66, z }, 'satin', false)
  batch.add(cylinderShape(0.16, 0.16, 0.02, 20), w.black, { x, y: 0.705, z }, 'satin', false)
  ring(batch, x, 0.718, z, 0.03, 0.006, w.gold, 'metal', 1)
  batch.add(cylinderShape(0.007, 0.007, 0.4, 6), w.pole, { x: x + 0.02, y: 0.725, z: z + 0.05, rz: HALF_PI, ry: 0.15 }, 'satin', false)
  batch.add(cylinderShape(0.035, 0.035, 0.05, 12), w.pole, { x: x - 0.2, y: 0.74, z: z + 0.08 }, 'satin', false)
}

/** Bamboo in a square planter with pebbles; the second one shorter. */
function bamboo(batch: Batch, x: number, z: number, tall: boolean, w: Washitsu): void {
  batch.add(boxShape(0.42, 0.3, 0.42, 0.015), w.leg, { x, y: 0.15, z }, 'satin')
  batch.add(boxShape(0.44, 0.03, 0.44, 0.01), w.black, { x, y: 0.3, z }, 'satin', false)
  batch.add(boxShape(0.37, 0.012, 0.37), w.pebbles, { x, y: 0.31, z }, 'matte', false)
  const culms = [[-0.08, -0.06], [0.07, -0.09], [0.1, 0.06], [-0.05, 0.09], [0.0, 0.0]] as const
  culms.forEach(([dx, dz], index) => {
    const height = (tall ? 1.9 : 1.3) + jitter(index, 11) * 0.45
    const lean = (jitter(index, 12) - 0.5) * 0.08
    const base: Vec = [x + dx, 0.31, z + dz]
    const tip: Vec = [x + dx + lean * height, 0.31 + height, z + dz + lean * 0.5 * height]
    rod(batch, base, tip, 0.024, 0.018, w.bamboo, 'satin', true, 8)
    for (let node = 0.32; node < height - 0.05; node += 0.32) {
      const t = node / height
      ring(batch, base[0] + (tip[0] - base[0]) * t, base[1] + node, base[2] + (tip[2] - base[2]) * t, 0.022, 0.005, w.bambooNode, 'satin', 1)
    }
    for (let spray = 0; spray < 5; spray += 1) {
      const t = 0.62 + spray * 0.08
      const angle = jitter(index * 5 + spray, 13) * TAU
      batch.add(dodecaShape(0.05), w.bambooLeaf, { x: base[0] + (tip[0] - base[0]) * t + Math.cos(angle) * 0.09, y: base[1] + height * t, z: base[2] + (tip[2] - base[2]) * t + Math.sin(angle) * 0.09, ry: -angle, sx: 2.6, sy: 0.25, sz: 0.7, rz: -0.3 }, 'matte', false)
    }
  })
}

/** Bamboo in the back corners, a cherry tree in a glazed pot, an ikebana on a stand by the front. */
function washitsuPlants(batch: Batch, w: Washitsu): void {
  const [back, front, low, corner] = PLANTS
  if (back) bamboo(batch, back.x, back.z, true, w)
  if (corner) bamboo(batch, corner.x, corner.z, false, w)
  if (front) {
    const { x, z } = front
    batch.add(cylinderShape(0.22, 0.17, 0.34, 18), w.indigo, { x, y: 0.17, z }, 'satin')
    ring(batch, x, 0.34, z, 0.215, 0.018, w.ceramic, 'satin', 1)
    batch.add(cylinderShape(0.2, 0.2, 0.02, 16), '#4a3424', { x, y: 0.32, z }, 'matte', false)
    const trunk: Vec[] = [[x, 0.32, z], [x - 0.06, 0.85, z + 0.02], [x + 0.05, 1.22, z - 0.02]]
    rod(batch, trunk[0]!, trunk[1]!, 0.05, 0.035, w.trunk, 'matte', true, 8)
    rod(batch, trunk[1]!, trunk[2]!, 0.035, 0.025, w.trunk, 'matte', true, 8)
    for (const [angle, reach] of [[0.4, 0.32], [2.4, 0.3], [4.3, 0.28]] as const) {
      rod(batch, [x - 0.02, 1.0, z], [x + Math.cos(angle) * reach, 1.25, z + Math.sin(angle) * reach], 0.016, 0.008, w.trunk, 'matte', false, 6)
    }
    for (let bloom = 0; bloom < 18; bloom += 1) {
      const angle = jitter(bloom, 14) * TAU
      const reach = jitter(bloom, 15) * 0.3
      batch.add(dodecaShape(0.08 + jitter(bloom, 16) * 0.05), w.blossoms[bloom % w.blossoms.length]!, { x: x + Math.cos(angle) * reach, y: 1.16 + jitter(bloom, 17) * 0.32, z: z + Math.sin(angle) * reach, ry: angle }, 'matte')
    }
  }
  if (low) {
    const { x, z } = low
    batch.add(boxShape(0.46, 0.1, 0.32, 0.015), w.black, { x, y: 0.05, z }, 'satin')
    batch.add(cylinderShape(0.17, 0.14, 0.07, 20), w.celadon, { x, y: 0.135, z }, 'satin')
    batch.add(cylinderShape(0.155, 0.155, 0.004, 18), '#9fc6d6', { x, y: 0.166, z }, 'glass', false)
    ikebana(batch, x, 0.17, z, 1.1, w)
  }
}

/** A washi board in a wooden frame, calligraphy and a seal in a corner, brushes on its ledge. */
function washiBoard(batch: Batch, w: Washitsu): void {
  const z = (BOARD.z0 + BOARD.z1) / 2
  const width = BOARD.z1 - BOARD.z0
  const face = BOARD.x + 0.0365
  batch.add(boxShape(0.03, 1.06, width + 0.06), w.post, { x: BOARD.x + 0.005, y: 1.45, z }, 'satin', false)
  batch.add(boxShape(0.02, 1.0, width), w.paper, { x: BOARD.x + 0.025, y: 1.45, z }, 'matte', false)
  for (const y of [1.97, 0.93]) batch.add(boxShape(0.045, 0.04, width + 0.08), w.post, { x: BOARD.x + 0.035, y, z }, 'satin', false)
  for (const end of [BOARD.z0 - 0.02, BOARD.z1 + 0.02]) batch.add(boxShape(0.045, 1.08, 0.04), w.post, { x: BOARD.x + 0.035, y: 1.45, z: end }, 'satin', false)
  for (const [dz, dy, length, tilt] of [[0.62, 1.84, 0.12, 0.1], [0.58, 1.8, 0.08, 1.2], [0.66, 1.76, 0.1, -0.5], [0.5, 1.83, 0.14, 0.05], [0.47, 1.78, 0.07, 1.3]] as const) {
    batch.add(boxShape(0.002, length, 0.014), w.ink, { x: face, y: dy, z: z + dz, rx: tilt }, 'matte', false)
  }
  batch.add(boxShape(0.002, 0.04, 0.04), w.vermilion, { x: face, y: 1.66, z: z + 0.6 }, 'matte', false)
  batch.add(boxShape(0.08, 0.025, width, 0.008), w.post, { x: BOARD.x + 0.075, y: 0.905, z }, 'satin', false)
  for (const dz of [-0.4, -0.3]) {
    batch.add(cylinderShape(0.006, 0.006, 0.14, 6), w.pole, { x: BOARD.x + 0.08, y: 0.925, z: z + dz, rx: HALF_PI }, 'satin', false)
    batch.add(coneShape(0.008, 0.03, 6), w.ink, { x: BOARD.x + 0.08, y: 0.925, z: z + dz - 0.085, rx: -HALF_PI }, 'matte', false)
  }
  batch.add(boxShape(0.06, 0.02, 0.1, 0.006), w.black, { x: BOARD.x + 0.08, y: 0.928, z: z + 0.35 }, 'satin', false)
}

/** The sakura studio's room: everything the office's room has, made for a Japanese room. */
export function washitsu(batch: Batch, dark: boolean): void {
  const w = shade(WASHITSU, dark)
  washitsuWalls(batch, w)
  alcove(batch, w)
  washitsuDesks(batch, w)
  washiBoard(batch, w)
  washitsuTable(batch, w)
  washitsuLounge(batch, w)
  teaCabinet(batch, w)
  waterJar(batch, w)
  washitsuPlants(batch, w)
}

/**
 * Tatami laid in pairs that turn at right angles, block by block, so the cloth edges along each
 * mat's long sides never run on in a line; neighbouring mats differ a little in tone, as their
 * weave catches the light. 512 px is about 4 m, so a mat is 2 m by 1 m. Tiles seamlessly.
 */
export function paintTatami(context: CanvasRenderingContext2D, dark: boolean): void {
  const tones = dark ? ['#5e5a3a', '#56522f'] : ['#d8d09a', '#ccc387']
  context.fillStyle = dark ? '#2a281a' : '#8a8050'
  context.fillRect(0, 0, 512, 512)
  const mat = (left: number, top: number, width: number, height: number, tone: number): void => {
    const across = width > height
    context.fillStyle = tones[tone]!
    context.fillRect(left + 1, top + 1, width - 2, height - 2)
    const along = across ? height : width
    for (let step = 10; step < along - 10; step += 4) {
      context.fillStyle = step % 12 === 2 ? (dark ? 'rgba(255,255,255,0.035)' : 'rgba(255,255,230,0.22)') : dark ? 'rgba(0,0,0,0.12)' : 'rgba(110,100,40,0.13)'
      if (across) context.fillRect(left + 2, top + step, width - 4, 1)
      else context.fillRect(left + step, top + 2, 1, height - 4)
    }
    // The cloth edges along the two long sides.
    for (const edge of [1, along - 8]) {
      context.fillStyle = dark ? '#1e2338' : '#34416a'
      if (across) context.fillRect(left + 1, top + edge, width - 2, 7)
      else context.fillRect(left + edge, top + 1, 7, height - 2)
      context.fillStyle = dark ? '#3a4466' : '#7484b0'
      if (across) context.fillRect(left + 1, top + edge + 3, width - 2, 1)
      else context.fillRect(left + edge + 3, top + 1, 1, height - 2)
    }
  }
  for (let row = 0; row < 2; row += 1) {
    for (let column = 0; column < 2; column += 1) {
      const left = column * 256
      const top = row * 256
      if ((row + column) % 2 === 0) {
        mat(left, top, 256, 128, 0)
        mat(left, top + 128, 256, 128, 1)
      } else {
        mat(left, top, 128, 256, 1)
        mat(left + 128, top, 128, 256, 0)
      }
    }
  }
}
