import { COUNTER, DESK_X_COUNT, ENTRANCE, ROOM, TABLE, deskCenter } from './layout'
import { Batch, boxShape, coneShape, cylinderShape, dodecaShape, sphereShape, torusShape, type Finish } from './mesh-kit'
import { cabin, paintCabinFloor, paintTatami, THEME_ROOM_PARTS, washitsu, type RoomPart } from './theme-rooms'

/**
 * What a theme adds to the room (the appearance palette, or the festival's, chooses it; the phone's
 * web UI has the same file). The forest and sakura studios have rooms of their own
 * (theme-rooms.ts): a log cabin, with vines and wildflowers,
 * mushrooms and ferns, pines and birds at the window and fireflies at night; and a Japanese room,
 * with a flowering branch and a white-eye, wisteria, paper lanterns, petals, a noren at the door,
 * dango and tea on the table. The festivals dress the office: for the Spring Festival, palace
 * lanterns and a row of small ones, firecrackers, Chinese knots, couplets, paper cuts, kumquat trees,
 * plum blossom, a red envelope on every desk, oranges and sweets; for Mid-Autumn, a moon among
 * clouds, paper lanterns with riddles, rabbit lanterns, osmanthus, mooncakes and tea; for Halloween,
 * pumpkins, bats, webs and a spider, ghosts, a black cat on the sill, gravestones, a witch's hat and
 * a cauldron; for Christmas, lights and garland, a tree with tinsel and presents, stockings, a
 * wreath, mistletoe, a snowman, poinsettias, Santa hats on the screens, snow outside and cookies.
 * All of it is merged with the furniture, so a dressed room costs no more draw calls, and none of it
 * moves. Walls: the back wall's face is at z = ROOM.z0, the left wall's at x = ROOM.x0; the camera
 * looks in from the front right, so the dressing goes on those two walls and the open front.
 */
export type Dressing = 'forest' | 'sakura' | 'spring' | 'midautumn' | 'halloween' | 'christmas'

const DRESSINGS = new Set<string>(['forest', 'sakura', 'spring', 'midautumn', 'halloween', 'christmas'])

export function dressingOf(value: string | undefined): Dressing | null {
  return value && DRESSINGS.has(value) ? (value as Dressing) : null
}

type Colours = Partial<Record<
  | 'wall' | 'wallLow' | 'trim' | 'skirt' | 'sky' | 'frame' | 'deskTop' | 'deskFrame' | 'chair' | 'seat' | 'wood' | 'woodLight'
  | 'sofa' | 'cushion' | 'rug' | 'rugEdge' | 'rugLounge' | 'pot' | 'leaf' | 'leafLight' | 'counter' | 'top' | 'lampShade',
  string
>>

/** The room colours each dressing changes, light and dark. */
const COLOURS: Record<Dressing, { light: Colours; dark: Colours }> = {
  forest: {
    light: {
      wall: '#f1f3e6', wallLow: '#a9bf8b', trim: '#8a6a48', skirt: '#e3e0cf', sky: '#bfe1f2', frame: '#7b5b3d',
      deskTop: '#cfa57a', deskFrame: '#73825f', chair: '#3f6a4a', seat: '#d29a3e', wood: '#8a5f3c', woodLight: '#a97a4e',
      sofa: '#3f6e4c', cushion: '#e2a93f', rug: '#dccda4', rugEdge: '#a8743a', rugLounge: '#7d9f62', pot: '#b9643f',
      leaf: '#2f6e3e', leafLight: '#7fb35a', counter: '#7b5b3d', top: '#ece0c4', lampShade: '#ffe6a8',
    },
    dark: {
      wall: '#334038', wallLow: '#3f5643', trim: '#5c4632', skirt: '#2a2620', sky: '#15233c', frame: '#4d3a28',
      deskTop: '#7d5d40', deskFrame: '#2e3a2c', chair: '#2f4d37', seat: '#93692c', wood: '#5a3e28', woodLight: '#6f4e33',
      sofa: '#2f5239', cushion: '#a87a2c', rug: '#4c4532', rugEdge: '#6a5228', rugLounge: '#3f5636', pot: '#8a4a30',
      leaf: '#3f7d4a', leafLight: '#62a05a', counter: '#4d3a28', top: '#6b5c46', lampShade: '#ffd68a',
    },
  },
  sakura: {
    light: {
      wall: '#fcf4ee', wallLow: '#f3c3d2', trim: '#b7845d', skirt: '#efe2d8', sky: '#c4e4fb', frame: '#a9744e',
      deskTop: '#ecd8bc', deskFrame: '#7c86a6', chair: '#3b4c7e', seat: '#5b6fa6', wood: '#a9744e', woodLight: '#c99a70',
      sofa: '#93b36e', cushion: '#f4b3c8', rug: '#f6d5df', rugEdge: '#e58fae', rugLounge: '#dcd2a0', pot: '#34507e',
      leaf: '#f19aba', leafLight: '#8cc06a', counter: '#a9744e', top: '#f8ede4', lampShade: '#ffe2ea',
    },
    dark: {
      wall: '#41363f', wallLow: '#6b4459', trim: '#6e4a34', skirt: '#2c2428', sky: '#1c2452', frame: '#5c3d2b',
      deskTop: '#7d6450', deskFrame: '#3c4260', chair: '#2b3766', seat: '#3d4c80', wood: '#5c3d2b', woodLight: '#6e4a34',
      sofa: '#4f6c3f', cushion: '#a8607f', rug: '#523845', rugEdge: '#8a4f68', rugLounge: '#4c4832', pot: '#2a3a64',
      leaf: '#e08aab', leafLight: '#5f904a', counter: '#5c3d2b', top: '#6e5c50', lampShade: '#ffc8da',
    },
  },
  spring: {
    light: { wallLow: '#c9473c', rugLounge: '#d4473d', cushion: '#e3b24f', rug: '#f0d2c4' },
    dark: { wallLow: '#6e2622', rugLounge: '#7a2a24', cushion: '#a9802f', rug: '#4a2a26' },
  },
  midautumn: {
    light: { sky: '#26315f', wallLow: '#d9d5ea', rugLounge: '#d8d3ea' },
    dark: { sky: '#121a3a', wallLow: '#3b3a56', rugLounge: '#33324c' },
  },
  halloween: {
    light: { sky: '#4a3270', wallLow: '#ddd0e6', rugLounge: '#e7c49a', cushion: '#e8892f' },
    dark: { sky: '#22163a', wallLow: '#3a2d47', rugLounge: '#5a3a24', cushion: '#a85a22' },
  },
  christmas: {
    light: { wallLow: '#3d7553', rugLounge: '#c23b3e', cushion: '#c23b3e', sky: '#d6e4ef' },
    dark: { wallLow: '#24452f', rugLounge: '#6e2426', cushion: '#7c2a2c' },
  },
}

/** The room's palette with the dressing's colours over it. */
export function dressPalette<T extends Record<string, string>>(palette: T, dressing: Dressing | null, dark: boolean): T {
  if (!dressing) return palette
  return { ...palette, ...COLOURS[dressing][dark ? 'dark' : 'light'] } as T
}

const NO_PARTS: ReadonlySet<RoomPart> = new Set()

/** The office pieces a dressing builds with its own models instead (props.ts skips them). */
export function remodelled(dressing: Dressing | null): ReadonlySet<RoomPart> {
  return dressing === 'forest' || dressing === 'sakura' ? THEME_ROOM_PARTS : NO_PARTS
}

/** Paints a theme room's own floor; false where the office floor stays. */
export function paintFloor(context: CanvasRenderingContext2D, dressing: Dressing | null, dark: boolean): boolean {
  if (dressing === 'forest') paintCabinFloor(context, dark)
  else if (dressing === 'sakura') paintTatami(context, dark)
  else return false
  return true
}

/** Night in the window whatever the hour: the festival's moon (drawn here) needs a dark sky. */
export function nightWindow(dressing: Dressing | null): boolean {
  return dressing === 'midautumn' || dressing === 'halloween'
}

/** The same scatter on every build: a number in [0, 1) for each index and salt. */
function jitter(index: number, salt: number): number {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453
  return value - Math.floor(value)
}

const GOLD = '#d9a935'
/** Where a lantern hangs on the back wall, either side of the window. */
const LANTERN_X = [-2.9, 2.9] as const
const TABLE_TOP = 0.636
/** The view through the window is drawn in thin layers just in front of its sky (whose face is at
 * ROOM.z0 + 0.075), behind the glazing bars, and kept inside the panes (x within ±2.15, y from 1.06
 * up), or it would show on the frame around them: hills, then the ground, then trees. */
const VIEW_Z = ROOM.z0 + 0.078
const VIEW_FLOOR = 1.06
/** The top of the window sill. */
const SILL = 0.945

/** A lantern on a bracket from the back wall: a squat palace lantern, or a round paper one. */
function lantern(batch: Batch, x: number, body: string, round: boolean, rings = GOLD, tassel = round ? GOLD : '#c81e1e'): void {
  const z = ROOM.z0 + 0.34
  batch.add(boxShape(0.03, 0.03, 0.36), '#5b4636', { x, y: 2.42, z: ROOM.z0 + 0.18 }, 'satin', false)
  batch.add(cylinderShape(0.006, 0.006, 0.2, 5), '#3b2f26', { x, y: 2.31, z }, 'matte', false)
  if (round) batch.add(sphereShape(0.15, 14, 10), body, { x, y: 2.05, z }, 'glow', false)
  else batch.add(sphereShape(0.17, 14, 10), body, { x, y: 2.03, z, sx: 1.05, sy: 0.82, sz: 1.05 }, 'glow', false)
  for (const y of [2.19, 1.88]) batch.add(cylinderShape(0.07, 0.07, 0.035, 14), rings, { x, y, z }, 'metal', false)
  batch.add(cylinderShape(0.008, 0.03, 0.18, 6), tassel, { x, y: 1.77, z }, 'matte', false)
}

/** Little bulbs in loose swags along the top of the back and left walls. */
function stringLights(batch: Batch, colours: readonly string[]): void {
  let bulb = 0
  const swags = (from: number, to: number, at: (along: number, drop: number) => { x: number; y: number; z: number }): void => {
    const count = Math.max(1, Math.round((to - from) / 1.6))
    const step = (to - from) / count
    for (let swag = 0; swag < count; swag += 1) {
      for (let k = swag === 0 ? 0 : 1; k <= 7; k += 1) {
        const t = k / 7
        batch.add(sphereShape(0.028, 8, 6), colours[bulb % colours.length]!, at(from + (swag + t) * step, Math.sin(t * Math.PI) * 0.16), 'glow', false)
        bulb += 1
      }
    }
  }
  swags(ROOM.x0 + 0.2, ROOM.x1 - 0.2, (x, drop) => ({ x, y: 2.47 - drop, z: ROOM.z0 + 0.06 }))
  swags(ROOM.z0 + 0.3, ROOM.z1 - 0.2, (z, drop) => ({ x: ROOM.x0 + 0.06, y: 2.47 - drop, z }))
}

/** A large moon in the window, with a few darker seas. */
function moon(batch: Batch, face: string, seas: string): void {
  const z = ROOM.z0 + 0.072
  batch.add(cylinderShape(0.26, 0.26, 0.01, 32), face, { x: 1.55, y: 1.9, z, rx: Math.PI / 2 }, 'glow', false)
  for (const [dx, dy, r] of [[-0.08, 0.06, 0.06], [0.09, -0.05, 0.045], [0.02, -0.12, 0.03]] as const) {
    batch.add(cylinderShape(r, r, 0.01, 14), seas, { x: 1.55 + dx, y: 1.9 + dy, z: z + 0.004, rx: Math.PI / 2 }, 'glow', false)
  }
}

/** A plate in the middle of the meeting table. */
function plate(batch: Batch): void {
  batch.add(cylinderShape(0.2, 0.17, 0.02, 24), '#fbfaf6', { x: TABLE.x, y: TABLE_TOP + 0.01, z: TABLE.z }, 'satin', false)
}

/** A small bird standing on something at height y, facing +x (facing 1) or -x (-1). */
function bird(batch: Batch, x: number, y: number, z: number, back: string, breast: string, facing: 1 | -1, eyeRing?: string): void {
  batch.add(sphereShape(0.048, 10, 8), back, { x, y: y + 0.05, z, sx: 1.35, sy: 0.9, sz: 0.9 }, 'satin', false)
  batch.add(sphereShape(0.04, 10, 8), breast, { x: x + facing * 0.018, y: y + 0.04, z: z + 0.012, sx: 1.1 }, 'satin', false)
  batch.add(sphereShape(0.032, 10, 8), back, { x: x + facing * 0.052, y: y + 0.092, z }, 'satin', false)
  batch.add(coneShape(0.009, 0.028, 6), '#3a2f28', { x: x + facing * 0.092, y: y + 0.09, z, rz: -facing * Math.PI / 2 }, 'matte', false)
  batch.add(boxShape(0.07, 0.012, 0.034), back, { x: x - facing * 0.075, y: y + 0.062, z, rz: facing * 0.45 }, 'satin', false)
  if (eyeRing) batch.add(sphereShape(0.011, 8, 6), eyeRing, { x: x + facing * 0.066, y: y + 0.1, z: z + 0.024 }, 'matte', false)
  batch.add(sphereShape(0.006, 6, 4), '#1a1614', { x: x + facing * 0.068, y: y + 0.1, z: z + 0.03 }, 'matte', false)
}

/** Flat ground across the bottom of the panes, for what stands outside. */
function viewGround(batch: Batch, colour: string): void {
  batch.add(boxShape(4.3, 0.07, 0.001), colour, { y: VIEW_FLOOR + 0.035, z: VIEW_Z - 0.0005 }, 'glow', false)
}

/** A hill or mountain behind the ground: a flattened cone standing on it. */
function viewHill(batch: Batch, x: number, halfWidth: number, height: number, colour: string): void {
  batch.add(coneShape(halfWidth, height, 16), colour, { x, y: VIEW_FLOOR + 0.04 + height / 2, z: VIEW_Z - 0.0015, sz: 0.001 / halfWidth }, 'glow', false)
}

const FOREST_GREENS = ['#3f7d4a', '#6aa865', '#4f8a5b', '#86b96f', '#356f42']
/** White, yellow, violet and coral flowers in the vines and the jar. */
const WILDFLOWERS = ['#f6f1e4', '#f2c94c', '#a07ad6', '#e8735a']
const TURNING = ['#e0913a', '#c8553a']

/** A mushroom: a pale stem under a round cap, white spots on the red ones. */
function mushroom(batch: Batch, x: number, z: number, size: number, cap: string, spots: boolean): void {
  batch.add(cylinderShape(size * 0.32, size * 0.42, size * 1.1, 8), '#efe6d2', { x, y: size * 0.55, z }, 'matte', false)
  batch.add(sphereShape(size, 12, 8), cap, { x, y: size * 1.12, z, sy: 0.6 }, 'satin', false)
  if (!spots) return
  for (let spot = 0; spot < 5; spot += 1) {
    const angle = (spot / 5) * Math.PI * 2 + 0.4
    batch.add(sphereShape(size * 0.16, 6, 4), '#fbf6ee', { x: x + Math.cos(angle) * size * 0.62, y: size * 1.36, z: z + Math.sin(angle) * size * 0.62 }, 'matte', false)
  }
  batch.add(sphereShape(size * 0.18, 6, 4), '#fbf6ee', { x, y: size * 1.7, z }, 'matte', false)
}

function forest(batch: Batch, dark: boolean): void {
  // Vines hanging from the top of both walls, a little longer in the corners, with a flower every
  // few leaves and now and then a leaf turning orange.
  let leaf = 0
  const strand = (index: number, length: number, out: { x: number; z: number }, at: (drop: number) => { x: number; y: number; z: number }): void => {
    for (let drop = 0; drop <= length; drop += 0.11) {
      const size = 1.1 - (drop / Math.max(length, 0.01)) * 0.4
      const colour = jitter(leaf, 13) > 0.9 ? TURNING[leaf % 2]! : FOREST_GREENS[leaf % FOREST_GREENS.length]!
      const point = at(drop)
      batch.add(dodecaShape(0.07), colour, { ...point, sx: size, sy: size, sz: size * 0.6, ry: index }, 'matte', false)
      if (leaf % 4 === 2) batch.add(dodecaShape(0.034), WILDFLOWERS[(leaf >> 2) % WILDFLOWERS.length]!, { x: point.x + out.x, y: point.y - 0.03, z: point.z + out.z }, 'matte', false)
      leaf += 1
    }
  }
  // Over the window they hang in front of its frame and stay short; over the bookshelf and the
  // chalkboard they stop above them.
  let index = 0
  for (let x = ROOM.x0 + 0.25; x < ROOM.x1 - 0.1; x += 0.3, index += 1) {
    const overWindow = Math.abs(x) < 2.6
    const length = 0.18 + jitter(index, 1) * (overWindow ? 0.14 : Math.abs(x) > 4.7 ? 0.9 : 0.5)
    const z = ROOM.z0 + (overWindow ? 0.11 : 0.07)
    strand(index, length, { x: 0, z: 0.05 }, (drop) => ({ x: x + Math.sin(drop * 9 + index) * 0.03, y: 2.5 - drop, z }))
  }
  for (let z = ROOM.z0 + 0.4; z < ROOM.z1 - 0.2; z += 0.34, index += 1) {
    const above = (z > -2.1 && z < -0.1) || (z > 0.25 && z < 2.05)
    const length = 0.18 + jitter(index, 1) * (above ? 0.24 : 0.5)
    strand(index, length, { x: 0.05, z: 0 }, (drop) => ({ x: ROOM.x0 + 0.07, y: 2.5 - drop, z: z + Math.sin(drop * 9 + index) * 0.03 }))
  }
  // Ferns at the foot of the walls, mushrooms beside them.
  for (const [x, z] of [[-2.75, ROOM.z0 + 0.28], [2.75, ROOM.z0 + 0.28], [ROOM.x0 + 0.3, 2.12]] as const) {
    for (let k = 0; k < 6; k += 1) {
      const angle = (k / 6) * Math.PI * 2
      batch.add(dodecaShape(0.07), FOREST_GREENS[k % FOREST_GREENS.length]!, { x: x + Math.cos(angle) * 0.13, y: 0.1 + (k % 2) * 0.06, z: z + Math.sin(angle) * 0.1, sx: 1.6, sy: 0.7, sz: 1.2, ry: angle }, 'matte', false)
    }
    batch.add(dodecaShape(0.07), FOREST_GREENS[1]!, { x, y: 0.2, z, sx: 1.3, sy: 1.1, sz: 1.3 }, 'matte', false)
  }
  const red = dark ? '#b8392f' : '#d6453b'
  const brown = dark ? '#7d5230' : '#a0673a'
  for (const [x, z, size, cap, spots] of [
    [-2.42, ROOM.z0 + 0.3, 0.075, red, true], [-2.3, ROOM.z0 + 0.42, 0.05, red, true], [3.05, ROOM.z0 + 0.32, 0.065, brown, false],
    [3.15, ROOM.z0 + 0.22, 0.045, brown, false], [ROOM.x0 + 0.32, 1.85, 0.06, red, true], [5.6, -0.7, 0.07, brown, false],
    [5.5, -0.55, 0.05, red, true], [-1.15, 4.32, 0.05, brown, false],
  ] as const) mushroom(batch, x, z, size, cap, spots)
  // Mossy stones at the front.
  for (const [x, z, s] of [[-1.35, 4.28, 1], [-1.62, 4.36, 0.7]] as const) {
    batch.add(sphereShape(0.13 * s, 10, 8), dark ? '#5d6560' : '#a3aaa2', { x, y: 0.05 * s, z, sy: 0.55 }, 'satin', false)
    batch.add(sphereShape(0.11 * s, 10, 8), dark ? '#3f6a3e' : '#7fae5c', { x: x + 0.01, y: 0.085 * s, z, sx: 0.95, sy: 0.32, sz: 0.9 }, 'matte', false)
  }
  // Wildflowers in a jar on the meeting table.
  batch.add(cylinderShape(0.065, 0.055, 0.15, 14), dark ? '#7fb6d6' : '#cfe8f4', { x: TABLE.x, y: TABLE_TOP + 0.075, z: TABLE.z }, 'glass', false)
  for (let stem = 0; stem < 7; stem += 1) {
    const angle = (stem / 7) * Math.PI * 2
    const lean = 0.18 + jitter(stem, 14) * 0.15
    const height = 0.2 + jitter(stem, 15) * 0.08
    const tipX = TABLE.x + Math.cos(angle) * Math.sin(lean) * height
    const tipZ = TABLE.z + Math.sin(angle) * Math.sin(lean) * height
    batch.add(cylinderShape(0.004, 0.004, height, 4), '#4f8a4a', { x: (TABLE.x + tipX) / 2, y: TABLE_TOP + 0.08 + height / 2, z: (TABLE.z + tipZ) / 2, rx: Math.sin(angle) * lean, rz: -Math.cos(angle) * lean }, 'matte', false)
    batch.add(dodecaShape(0.032), WILDFLOWERS[stem % WILDFLOWERS.length]!, { x: tipX, y: TABLE_TOP + 0.08 + height, z: tipZ }, 'matte', false)
  }
  // Out of the window: pines on a green bank; two birds on the sill.
  viewHill(batch, -1.0, 1.0, 0.3, dark ? '#1f3a35' : '#a9d2c0')
  viewHill(batch, 1.1, 0.95, 0.24, dark ? '#1f3a35' : '#a9d2c0')
  viewGround(batch, dark ? '#1b2e22' : '#8fc07f')
  for (let tree = 0; tree < 11; tree += 1) {
    const x = -1.9 + tree * 0.38 + (jitter(tree, 16) - 0.5) * 0.12
    const height = 0.28 + jitter(tree, 17) * 0.32
    const near = tree % 3 !== 1
    const colour = dark ? (near ? '#1d3627' : '#24402f') : near ? '#4f8f5a' : '#79ad74'
    const radius = height * 0.34
    batch.add(coneShape(radius, height, 6), colour, { x, y: VIEW_FLOOR + 0.05 + height / 2, z: VIEW_Z + (near ? 0.003 : 0.0015), sz: 0.002 / radius }, 'glow', false)
  }
  bird(batch, -0.3, SILL, ROOM.z0 + 0.1, '#3f7fcf', '#f2c84b', 1)
  bird(batch, 0.32, SILL, ROOM.z0 + 0.1, '#8a6a4a', '#e2643a', -1)
  // Fireflies in the room at night.
  if (dark) {
    for (let fly = 0; fly < 20; fly += 1) {
      const x = ROOM.x0 + 0.5 + jitter(fly, 18) * (ROOM.x1 - ROOM.x0 - 1.2)
      const z = ROOM.z0 + 0.4 + jitter(fly, 19) * (ROOM.z1 - ROOM.z0 - 0.9)
      batch.add(sphereShape(0.018, 6, 4), fly % 3 ? '#e8f58a' : '#ffd86b', { x, y: 1.35 + jitter(fly, 20) * 0.95, z }, 'glow', false)
    }
  }
}

const BLOSSOMS = ['#f6b3c8', '#fde3ec', '#ec8fb0', '#f9cddb', '#fff7fa', '#e0789f']
const WISTERIA = ['#c9b2ec', '#a98ad8', '#e2d4f6']
const VERMILION = '#d8423a'

function sakura(batch: Batch, dark: boolean): void {
  // A flowering branch along the top of the window, a few fresh leaves among the flowers.
  const points = [[-2.65, 2.42], [-1.75, 2.35], [-0.85, 2.45], [0.15, 2.37], [1.05, 2.47], [1.95, 2.39], [2.7, 2.45]] as const
  const z = ROOM.z0 + 0.13
  let flower = 0
  const bloom = (x: number, y: number, count: number): void => {
    for (let k = 0; k < count; k += 1) {
      const angle = jitter(flower, 2) * Math.PI * 2
      const reach = 0.04 + jitter(flower, 3) * 0.08
      const at = { x: x + Math.cos(angle) * reach, y: y + Math.sin(angle) * reach, z: z + (jitter(flower, 4) - 0.5) * 0.06 }
      if (flower % 6 === 5) batch.add(dodecaShape(0.05), '#8cc06a', { ...at, sx: 1.3, sy: 0.7, sz: 0.5, rz: angle }, 'matte', false)
      else batch.add(dodecaShape(0.06), BLOSSOMS[flower % BLOSSOMS.length]!, at, 'matte', false)
      flower += 1
    }
  }
  for (let index = 0; index + 1 < points.length; index += 1) {
    const [x0, y0] = points[index]!
    const [x1, y1] = points[index + 1]!
    const length = Math.hypot(x1 - x0, y1 - y0)
    batch.add(cylinderShape(0.02, 0.028, length, 6), '#6b4a3a', { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z, rz: Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2 }, 'matte', false)
    // A twig hanging from each joint, flowers at its end and along the branch.
    const twig = 0.18 + jitter(index, 5) * 0.16
    batch.add(cylinderShape(0.008, 0.012, twig, 5), '#6b4a3a', { x: x0 + 0.04, y: y0 - twig / 2, z, rz: 0.25 }, 'matte', false)
    bloom(x0 + 0.04 - Math.sin(0.25) * twig / 2, y0 - twig, 4)
    bloom(x0, y0, 5)
    bloom((x0 + x1) / 2, (y0 + y1) / 2, 4)
  }
  bloom(points[points.length - 1]![0], points[points.length - 1]![1], 5)
  // A white-eye on the branch.
  bird(batch, 0.42, 2.41, z + 0.02, '#9aa23a', '#d9d27a', -1, '#ffffff')
  // Petals on the floor.
  for (let petal = 0; petal < 64; petal += 1) {
    const x = ROOM.x0 + 0.3 + jitter(petal, 6) * (ROOM.x1 - ROOM.x0 - 0.6)
    const pz = ROOM.z0 + 0.3 + jitter(petal, 7) * (ROOM.z1 - ROOM.z0 - 0.6)
    batch.add(boxShape(0.08, 0.004, 0.055), BLOSSOMS[petal % BLOSSOMS.length]!, { x, y: 0.02, z: pz, ry: jitter(petal, 8) * Math.PI }, 'matte', false)
  }
  // Out of the window: blue hills, a green bank and two cherry trees in flower.
  for (const [x, w, h, far] of [[-0.9, 0.9, 0.36, false], [0.55, 1.1, 0.46, true], [1.7, 0.42, 0.24, false]] as const) {
    viewHill(batch, x, w, h, dark ? (far ? '#262d5c' : '#2c3466') : far ? '#c3cdf0' : '#a9b8e6')
  }
  viewGround(batch, dark ? '#24331f' : '#b5d993')
  for (const [x, s] of [[-1.75, 1], [1.6, 0.8], [-0.15, 0.55]] as const) {
    batch.add(boxShape(0.05 * s, 0.32 * s, 0.001), dark ? '#3a2a24' : '#7a5240', { x, y: VIEW_FLOOR + 0.06 + 0.16 * s, z: VIEW_Z + 0.0015 }, 'glow', false)
    for (const [dx, dy, r, deep] of [[0, 0.42, 0.2, false], [-0.17, 0.34, 0.14, true], [0.18, 0.33, 0.15, true], [0.05, 0.55, 0.13, false]] as const) {
      const colour = dark ? (deep ? '#8f4f6c' : '#b86a8c') : deep ? '#f2a3c0' : '#f8c6d7'
      batch.add(sphereShape(r * s, 12, 8), colour, { x: x + dx * s, y: VIEW_FLOOR + 0.06 + dy * s, z: VIEW_Z + (deep ? 0.003 : 0.004), sz: 0.0015 / (r * s) }, 'glow', false)
    }
  }
  // Wisteria along the top of the left wall, clear of the vase on the bookshelf.
  for (let cz = ROOM.z0 + 0.45, cluster = 0; cz < ROOM.z1 - 0.3; cz += 0.5, cluster += 1) {
    if (Math.abs(cz + 1.65) < 0.3) continue
    const x = ROOM.x0 + 0.1
    for (const side of [-1, 1]) batch.add(dodecaShape(0.05), cluster % 2 ? '#7fae5c' : '#94c06f', { x, y: 2.5, z: cz + side * 0.07, sx: 0.6, sy: 0.6, sz: 1.4 }, 'matte', false)
    const length = 4 + Math.floor(jitter(cluster, 21) * 3)
    for (let k = 0; k < length; k += 1) {
      const size = 0.055 * (1 - k * 0.11)
      batch.add(dodecaShape(size), WISTERIA[(k + cluster) % WISTERIA.length]!, { x: x + (k % 2) * 0.012, y: 2.43 - k * 0.07, z: cz + Math.sin(k * 1.7 + cluster) * 0.015 }, 'matte', false)
    }
  }
  // Paper lanterns either side of the window.
  for (const x of LANTERN_X) {
    lantern(batch, x, '#fff3ea', true, '#2e2622', VERMILION)
    batch.add(cylinderShape(0.152, 0.152, 0.035, 16), VERMILION, { x, y: 2.05, z: ROOM.z0 + 0.34 }, 'satin', false)
  }
  // A noren over the door, on the side seen from outside: three indigo panels with a blossom crest.
  const face = ENTRANCE.x + 0.118
  const span = ENTRANCE.z1 - ENTRANCE.z0 - 0.1
  batch.add(boxShape(0.02, 0.02, span + 0.06), '#7a5240', { x: face, y: 2.155, z: (ENTRANCE.z0 + ENTRANCE.z1) / 2 }, 'satin', false)
  for (let panel = 0; panel < 3; panel += 1) {
    const pz = ENTRANCE.z0 + 0.05 + (span / 3) * (panel + 0.5)
    batch.add(boxShape(0.01, 0.34, span / 3 - 0.03), dark ? '#26386a' : '#2f4a7a', { x: face, y: 1.97, z: pz }, 'matte', false)
  }
  batch.add(cylinderShape(0.07, 0.07, 0.006, 5), '#f4b6c9', { x: face + 0.008, y: 1.95, z: (ENTRANCE.z0 + ENTRANCE.z1) / 2, rz: Math.PI / 2 }, 'matte', false)
  batch.add(cylinderShape(0.022, 0.022, 0.007, 10), '#fbe6a0', { x: face + 0.01, y: 1.95, z: (ENTRANCE.z0 + ENTRANCE.z1) / 2, rz: Math.PI / 2 }, 'matte', false)
  // Dango on a plate and two bowls of matcha on the meeting table.
  plate(batch)
  for (const [dz, turn] of [[-0.04, 0.2], [0.05, -0.15]] as const) {
    batch.add(cylinderShape(0.005, 0.005, 0.26, 5), '#d9b98a', { x: TABLE.x, y: TABLE_TOP + 0.045, z: TABLE.z + dz, rz: Math.PI / 2, ry: turn }, 'matte', false)
    ;['#f4a6c0', '#fbf6ee', '#9cc472'].forEach((colour, ball) => {
      const along = (ball - 1) * 0.07
      batch.add(sphereShape(0.032, 10, 8), colour, { x: TABLE.x + along * Math.cos(turn), y: TABLE_TOP + 0.048, z: TABLE.z + dz - along * Math.sin(turn) }, 'satin', false)
    })
  }
  for (const [dx, dz] of [[-0.42, 0.28], [0.38, -0.32]] as const) {
    batch.add(cylinderShape(0.055, 0.038, 0.06, 16), '#efe6d6', { x: TABLE.x + dx, y: TABLE_TOP + 0.03, z: TABLE.z + dz }, 'satin', false)
    batch.add(cylinderShape(0.048, 0.048, 0.004, 14), '#7fa650', { x: TABLE.x + dx, y: TABLE_TOP + 0.056, z: TABLE.z + dz }, 'matte', false)
  }
}

// ---------------------------------------------------------------------------------------------
// The festivals, in the office's room.

type Vec = readonly [number, number, number]
type Wall = 'back' | 'left'
/** The top of a desk. */
const DESK_TOP = 0.667
const CORD_Y = 2.53

/** A rod from a to b: a twig, a stem, a string. */
function twig(batch: Batch, a: Vec, b: Vec, r0: number, r1: number, colour: string, finish: Finish = 'matte', segments = 5): void {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const dz = b[2] - a[2]
  const length = Math.hypot(dx, dy, dz)
  batch.add(cylinderShape(r1, r0, length, segments), colour, { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, rz: -Math.asin(dx / length), rx: Math.atan2(dz, dy) }, finish, false)
}

/** Each desk's centre, for something put in its far right corner (clear of the screen and mouse). */
function eachDesk(visit: (x: number, z: number, index: number) => void): void {
  for (let index = 0; index < DESK_X_COUNT; index += 1) {
    const { x, z } = deskCenter(index)
    visit(x + 0.42, z + 0.12, index)
  }
}

/** A cord along the top of the back and left walls, and points along it `step` apart where `clear` allows. */
function hangingRow(batch: Batch, step: number, colour: string, visit: (x: number, z: number, wall: Wall, index: number) => void, clear: (along: number, wall: Wall) => boolean): void {
  batch.add(boxShape(ROOM.x1 - ROOM.x0 - 0.1, 0.008, 0.008), colour, { x: 0.05, y: CORD_Y, z: ROOM.z0 + 0.1 }, 'matte', false)
  batch.add(boxShape(0.008, 0.008, ROOM.z1 - ROOM.z0 - 0.1), colour, { x: ROOM.x0 + 0.1, y: CORD_Y, z: 0.05 }, 'matte', false)
  let index = 0
  for (let x = ROOM.x0 + 0.45; x < ROOM.x1 - 0.25; x += step) if (clear(x, 'back')) visit(x, ROOM.z0 + 0.1, 'back', index++)
  for (let z = ROOM.z0 + 0.45; z < ROOM.z1 - 0.25; z += step) if (clear(z, 'left')) visit(ROOM.x0 + 0.1, z, 'left', index++)
}

/** Clear of the big lanterns either side of the window and of the vase on the bookshelf. */
function clearOfLanterns(along: number, wall: Wall): boolean {
  return wall === 'back' ? LANTERN_X.every((x) => Math.abs(along - x) > 0.4) : Math.abs(along + 1.65) > 0.3
}

/** A small lantern hung from the cord: a squat red one or a round paper one, gold rings, a tassel. */
function smallLantern(batch: Batch, x: number, y: number, z: number, body: string, round: boolean, tassel: string): void {
  batch.add(cylinderShape(0.003, 0.003, CORD_Y - y - 0.06, 4), '#3b2f26', { x, y: (CORD_Y + y + 0.06) / 2, z }, 'matte', false)
  if (round) batch.add(sphereShape(0.07, 10, 8), body, { x, y, z }, 'glow', false)
  else batch.add(sphereShape(0.075, 10, 8), body, { x, y, z, sy: 0.82 }, 'glow', false)
  for (const dy of [0.058, -0.058]) batch.add(cylinderShape(0.032, 0.032, 0.014, 10), GOLD, { x, y: y + dy, z }, 'metal', false)
  batch.add(cylinderShape(0.004, 0.016, 0.08, 5), tassel, { x, y: y - 0.105, z }, 'matte', false)
}

/** A vase at height y with branches in flower: plum blossom, or osmanthus with its leaves. */
function flowerVase(batch: Batch, x: number, y: number, z: number, flowers: readonly string[], size: number, leaf: string | null, vase: string, band: string): void {
  batch.add(cylinderShape(0.035, 0.05, 0.15, 14), vase, { x, y: y + 0.075, z }, 'satin')
  batch.add(cylinderShape(0.025, 0.035, 0.04, 12), vase, { x, y: y + 0.17, z }, 'satin', false)
  batch.add(torusShape(0.046, 0.006, Math.PI * 2, 4, 16), band, { x, y: y + 0.1, z, rx: Math.PI / 2 }, 'satin', false)
  const branches: ReadonlyArray<readonly Vec[]> = [
    [[0, 0.17, 0], [-0.1, 0.38, -0.02], [-0.19, 0.5, 0.03]],
    [[0, 0.17, 0], [0.07, 0.36, 0.04], [0.17, 0.45, 0.01]],
    [[0, 0.17, 0], [0.02, 0.44, -0.04], [-0.03, 0.58, -0.02]],
  ]
  let bud = 0
  for (const branch of branches) {
    for (let index = 0; index + 1 < branch.length; index += 1) {
      const a = branch[index]!
      const b = branch[index + 1]!
      twig(batch, [x + a[0], y + a[1], z + a[2]], [x + b[0], y + b[1], z + b[2]], 0.008, 0.005, '#4a3428')
      for (let k = 1; k <= 5; k += 1) {
        const t = k / 5.5
        const side = bud % 2 ? 1 : -1
        const at = { x: x + a[0] + (b[0] - a[0]) * t + side * 0.02, y: y + a[1] + (b[1] - a[1]) * t, z: z + a[2] + (b[2] - a[2]) * t + (jitter(bud, 23) - 0.5) * 0.04 }
        if (leaf && bud % 2 === 0) batch.add(dodecaShape(0.022), leaf, { ...at, x: at.x - side * 0.035, sx: 1.6, sy: 0.6, sz: 0.9, rz: side * 0.5 }, 'matte', false)
        for (let petal = 0; petal < (size < 0.02 ? 3 : 1); petal += 1) {
          batch.add(dodecaShape(size), flowers[(bud + petal) % flowers.length]!, { ...at, x: at.x + petal * 0.012, y: at.y + (petal % 2) * 0.012 }, 'matte', false)
        }
        bud += 1
      }
    }
  }
}

/** A Chinese knot on a wall: a woven diamond of red cord, loops at its corners, a gold bead and tassel. */
function chineseKnot(batch: Batch, wall: Wall, along: number, y: number): void {
  const at = wall === 'back' ? { x: along, y, z: ROOM.z0 + 0.02 } : { x: ROOM.x0 + 0.02, y, z: along, ry: Math.PI / 2 }
  const red = '#d42a1f'
  const c = Math.SQRT1_2
  batch.within(at, () => {
    for (const offset of [-0.105, -0.035, 0.035, 0.105]) {
      batch.add(boxShape(0.018, 0.3, 0.014), red, { x: c * offset, y: c * offset, rz: Math.PI / 4 }, 'satin', false)
      batch.add(boxShape(0.018, 0.3, 0.014), red, { x: c * offset, y: -c * offset, z: 0.012, rz: -Math.PI / 4 }, 'satin', false)
    }
    batch.add(boxShape(0.07, 0.07, 0.014), GOLD, { z: 0.022, rz: Math.PI / 4 }, 'metal', false)
    for (const [dx, dy] of [[0.2, 0], [-0.2, 0], [0, 0.2]] as const) batch.add(torusShape(0.045, 0.009, Math.PI * 2, 4, 14), red, { x: dx, y: dy }, 'satin', false)
    batch.add(boxShape(0.012, 0.3, 0.01), red, { y: 0.38 }, 'matte', false)
    batch.add(sphereShape(0.03, 10, 8), GOLD, { y: -0.21 }, 'metal', false)
    batch.add(cylinderShape(0.012, 0.045, 0.3, 8), red, { y: -0.39 }, 'matte', false)
  })
}

/** Strings of firecrackers down the left wall from the cord: red in pairs, every fifth gold. */
function firecrackers(batch: Batch, z: number, top: number, pairs: number): void {
  const x = ROOM.x0 + 0.06
  batch.add(cylinderShape(0.004, 0.004, CORD_Y - top, 4), '#8a1a14', { x, y: (CORD_Y + top) / 2, z }, 'matte', false)
  batch.add(dodecaShape(0.03), GOLD, { x, y: top, z }, 'satin', false)
  const length = pairs * 0.042
  batch.add(cylinderShape(0.005, 0.005, length, 4), '#8a1a14', { x, y: top - length / 2, z }, 'matte', false)
  for (let pair = 0; pair < pairs; pair += 1) {
    const y = top - 0.045 - pair * 0.042
    for (const side of [-1, 1]) batch.add(cylinderShape(0.013, 0.013, 0.07, 8), pair % 5 === 4 ? GOLD : '#d42a1f', { x, y, z: z + side * 0.032, rx: -side * 1.2 }, 'satin', false)
  }
  batch.add(cylinderShape(0.005, 0.022, 0.1, 6), '#d42a1f', { x, y: top - length - 0.08, z }, 'matte', false)
}

/** A small tree in a pot, fruit or flowers all over its crown: a kumquat with a red ribbon tied round
 * its trunk, or an osmanthus in flower. */
function pottedTree(batch: Batch, x: number, z: number, pot: string, rim: string, dots: readonly string[], size: number, count: number, ribbon: boolean): void {
  batch.add(cylinderShape(0.16, 0.12, 0.25, 16), pot, { x, y: 0.125, z }, 'satin')
  batch.add(torusShape(0.155, 0.012, Math.PI * 2, 4, 20), rim, { x, y: 0.2, z, rx: Math.PI / 2 }, 'metal', false)
  batch.add(cylinderShape(0.145, 0.145, 0.015, 14), '#4a3424', { x, y: 0.245, z }, 'matte', false)
  batch.add(cylinderShape(0.02, 0.028, 0.36, 6), '#5b4636', { x, y: 0.42, z }, 'matte')
  const crown = 0.8
  for (const [dx, dy, dz, r] of [[0, 0, 0, 0.17], [0.12, -0.04, 0.05, 0.12], [-0.11, -0.02, -0.06, 0.12], [0.04, 0.11, -0.05, 0.12], [-0.05, 0.08, 0.09, 0.11], [0.06, -0.1, -0.1, 0.1], [-0.08, -0.09, 0.08, 0.1]] as const) {
    batch.add(dodecaShape(r), dy > 0.05 ? '#3f7d45' : '#2f6b3a', { x: x + dx, y: crown + dy, z: z + dz, ry: dx * 9 }, 'matte')
  }
  for (let dot = 0; dot < count; dot += 1) {
    const angle = jitter(dot, 24) * Math.PI * 2
    const lift = -0.5 + jitter(dot, 25) * 1.2
    const flat = Math.sqrt(1 - lift * lift)
    batch.add(sphereShape(size, 8, 6), dots[dot % dots.length]!, { x: x + Math.cos(angle) * flat * 0.19, y: crown + lift * 0.17, z: z + Math.sin(angle) * flat * 0.19 }, 'satin', false)
  }
  if (!ribbon) return
  batch.add(cylinderShape(0.032, 0.032, 0.03, 10), '#d42a1f', { x, y: 0.5, z }, 'satin', false)
  for (const side of [-1, 1]) {
    batch.add(sphereShape(0.03, 8, 6), '#d42a1f', { x: x + side * 0.04, y: 0.5, z: z + 0.03, sx: 1.4, sy: 0.8, sz: 0.5 }, 'satin', false)
    batch.add(boxShape(0.02, 0.12, 0.006), '#d42a1f', { x: x + side * 0.02, y: 0.43, z: z + 0.035, rz: side * 0.2 }, 'matte', false)
  }
}

function kumquat(batch: Batch, x: number, z: number): void {
  pottedTree(batch, x, z, '#b8232a', GOLD, ['#f39a1e', '#f39a1e', '#f39a1e', '#f39a1e', '#f7b733'], 0.026, 22, true)
}

function spring(batch: Batch): void {
  for (const x of LANTERN_X) lantern(batch, x, '#e3302a', false)
  // Small red lanterns along a cord at the top of both walls.
  hangingRow(batch, 0.75, '#8a1a14', (x, z, _wall, index) => smallLantern(batch, x, 2.38, z, index % 3 === 1 ? '#f0442c' : '#e3302a', false, index % 2 ? GOLD : '#c81e1e'), clearOfLanterns)
  // Firecrackers either side of the board, Chinese knots by the corner and above the sofa.
  firecrackers(batch, 0.1, 2.3, 24)
  firecrackers(batch, 2.12, 2.3, 24)
  chineseKnot(batch, 'left', -3.0, 1.6)
  chineseKnot(batch, 'left', 3.2, 1.75)
  // A red envelope on every desk, kumquat trees at the front, plum blossom on the counter.
  eachDesk((x, z, index) => {
    const turn = 0.3 - index * 0.15
    batch.add(boxShape(0.09, 0.006, 0.15), '#d42a1f', { x, y: DESK_TOP + 0.003, z, ry: turn }, 'matte', false)
    batch.add(boxShape(0.03, 0.004, 0.03), GOLD, { x, y: DESK_TOP + 0.007, z, ry: turn + Math.PI / 4 }, 'metal', false)
  })
  kumquat(batch, 3.0, 4.15)
  kumquat(batch, -3.85, 4.2)
  flowerVase(batch, -2.07, 0.88, (COUNTER.z0 + COUNTER.z1) / 2, ['#d8243a', '#e8506a', '#c41c30', '#f27a8c'], 0.022, null, '#f2efe8', '#2f5f9e')
  // Paper cuts on the window: a red diamond with a gold edge in the middle, flowers in two corners.
  const glass = ROOM.z0 + 0.1
  batch.add(boxShape(0.42, 0.42, 0.01), GOLD, { y: 1.62, z: glass, rz: Math.PI / 4 }, 'matte', false)
  batch.add(boxShape(0.36, 0.36, 0.01), '#c81e1e', { y: 1.62, z: glass + 0.004, rz: Math.PI / 4 }, 'matte', false)
  batch.add(boxShape(0.1, 0.1, 0.01), GOLD, { y: 1.62, z: glass + 0.008, rz: Math.PI / 4 }, 'matte', false)
  for (const x of [-1.65, 1.65]) {
    batch.add(cylinderShape(0.13, 0.13, 0.008, 12), '#c81e1e', { x, y: 1.98, z: glass, rx: Math.PI / 2 }, 'matte', false)
    batch.add(cylinderShape(0.06, 0.06, 0.008, 6), GOLD, { x, y: 1.98, z: glass + 0.004, rx: Math.PI / 2 }, 'matte', false)
  }
  // Couplets down the door frame's posts and a banner along its lintel, on the side seen from outside.
  const face = ENTRANCE.x + 0.118
  for (const z of [ENTRANCE.z0, ENTRANCE.z1]) {
    batch.add(boxShape(0.01, 1.4, 0.09), '#c81e1e', { x: face, y: 1.2, z }, 'matte', false)
    for (let mark = 0; mark < 5; mark += 1) batch.add(boxShape(0.004, 0.05, 0.05), GOLD, { x: face + 0.007, y: 1.7 - mark * 0.25, z }, 'matte', false)
  }
  batch.add(boxShape(0.01, 0.1, ENTRANCE.z1 - ENTRANCE.z0 - 0.1), '#c81e1e', { x: face + 0.012, y: 2.2, z: (ENTRANCE.z0 + ENTRANCE.z1) / 2 }, 'matte', false)
  // Mandarin oranges on the meeting table on a red cloth, and a tray of sweets.
  batch.add(cylinderShape(0.52, 0.52, 0.004, 40), '#c8202a', { x: TABLE.x, y: TABLE_TOP + 0.002, z: TABLE.z }, 'matte', false)
  batch.add(torusShape(0.52, 0.008, Math.PI * 2, 4, 40), GOLD, { x: TABLE.x, y: TABLE_TOP + 0.004, z: TABLE.z, rx: Math.PI / 2, sz: 0.4 }, 'metal', false)
  plate(batch)
  for (const [dx, dz] of [[-0.06, -0.04], [0.06, -0.03], [0, 0.07], [0.01, 0]] as const) {
    batch.add(sphereShape(0.05, 12, 8), '#f08a24', { x: TABLE.x + dx, y: TABLE_TOP + 0.06 + (dx === 0.01 ? 0.06 : 0), z: TABLE.z + dz }, 'satin', false)
  }
  const trayX = TABLE.x - 0.36
  const trayZ = TABLE.z + 0.24
  batch.add(cylinderShape(0.15, 0.13, 0.04, 8), '#b8232a', { x: trayX, y: TABLE_TOP + 0.024, z: trayZ, ry: Math.PI / 8 }, 'satin', false)
  batch.add(torusShape(0.15, 0.008, Math.PI * 2, 4, 8), GOLD, { x: trayX, y: TABLE_TOP + 0.045, z: trayZ, rx: Math.PI / 2 }, 'metal', false)
  const sweets = ['#f6d04d', '#e84a5f', '#5ab0e0', '#7ac74f', '#f39a1e', '#f4f1ea', '#c86bd8', '#e84a5f']
  sweets.forEach((colour, index) => {
    const angle = (index / sweets.length) * Math.PI * 2
    for (const [dx, dz] of [[0, 0], [0.02, 0.015], [-0.015, 0.02]] as const) {
      batch.add(sphereShape(0.016, 8, 6), colour, { x: trayX + Math.cos(angle) * 0.095 + dx, y: TABLE_TOP + 0.05, z: trayZ + Math.sin(angle) * 0.095 + dz }, 'satin', false)
    }
  })
  batch.add(sphereShape(0.03, 10, 8), GOLD, { x: trayX, y: TABLE_TOP + 0.06, z: trayZ, sy: 0.7 }, 'metal', false)
}

/** A rabbit lantern on wheels, its head toward +x (facing 1) or -x (-1), a stick to pull it by. */
function rabbitLantern(batch: Batch, x: number, z: number, facing: 1 | -1): void {
  const white = '#fff4ec'
  const red = '#e8433a'
  for (const dx of [-0.09, 0.09]) for (const dz of [-0.075, 0.075]) batch.add(cylinderShape(0.035, 0.035, 0.02, 10), '#6b4a3a', { x: x + dx, y: 0.035, z: z + dz, rx: Math.PI / 2 }, 'satin', false)
  batch.add(sphereShape(0.13, 14, 10), white, { x, y: 0.19, z, sx: 1.35, sy: 0.9, sz: 0.85 }, 'glow', false)
  for (const dx of [-0.06, 0.06]) batch.add(torusShape(0.107, 0.007, Math.PI * 2, 4, 20), red, { x: x + dx, y: 0.19, z, ry: Math.PI / 2, sy: 1.05 }, 'satin', false)
  batch.add(sphereShape(0.075, 12, 8), white, { x: x + facing * 0.18, y: 0.29, z }, 'glow', false)
  for (const side of [-1, 1]) {
    batch.add(sphereShape(0.025, 8, 6), white, { x: x + facing * 0.16, y: 0.4, z: z + side * 0.03, sy: 3, rz: facing * 0.25 }, 'glow', false)
    batch.add(sphereShape(0.012, 6, 4), '#ffb3c4', { x: x + facing * 0.168, y: 0.4, z: z + side * 0.03, sy: 4.5, sz: 0.6, rz: facing * 0.25 }, 'matte', false)
    batch.add(sphereShape(0.011, 6, 4), red, { x: x + facing * 0.235, y: 0.305, z: z + side * 0.035 }, 'matte', false)
  }
  batch.add(sphereShape(0.01, 6, 4), '#ff8fa8', { x: x + facing * 0.255, y: 0.28, z }, 'matte', false)
  batch.add(sphereShape(0.035, 8, 6), white, { x: x - facing * 0.18, y: 0.22, z }, 'glow', false)
  twig(batch, [x - facing * 0.1, 0.27, z], [x - facing * 0.32, 0.62, z], 0.007, 0.006, '#c9a86a', 'satin')
}

function midautumn(batch: Batch, dark: boolean): void {
  moon(batch, '#fff3c8', '#f0dca0')
  LANTERN_X.forEach((x, index) => lantern(batch, x, index === 0 ? '#ffd27a' : '#ff9f5a', true))
  // Clouds drifting over the moon, hills under it, more stars.
  viewHill(batch, -1.1, 1.1, 0.26, dark ? '#141c3e' : '#1c2550')
  viewHill(batch, 1.0, 0.9, 0.2, dark ? '#18214a' : '#222c5c')
  for (const [x, y, w] of [[1.28, 1.79, 0.24], [1.86, 1.86, 0.15], [-1.3, 2.02, 0.2], [-0.72, 1.96, 0.13], [0.3, 2.08, 0.12]] as const) {
    batch.add(sphereShape(0.1, 12, 6), dark ? '#3e4677' : '#6a72a8', { x, y, z: ROOM.z0 + 0.079, sx: w / 0.1, sy: 0.22, sz: 0.01 }, 'glow', false)
  }
  for (const [x, y] of [[-1.95, 1.62], [-0.95, 1.7], [-0.35, 1.55], [0.7, 1.62], [0.15, 1.85], [2.0, 1.5]] as const) {
    batch.add(boxShape(0.022, 0.022, 0.006), '#ffffff', { x, y, z: ROOM.z0 + 0.08, rz: Math.PI / 4 }, 'glow', false)
  }
  // Round paper lanterns along a cord at the top of both walls, a riddle on a slip under each.
  const bodies = ['#ffd27a', '#ff9f5a', '#ff8a7a', '#ffe7a0']
  const slips = ['#f4a6c0', '#9cd3a0', '#a8c8f0', '#f6e27a']
  hangingRow(batch, 0.75, '#5b4636', (x, z, wall, index) => {
    smallLantern(batch, x, 2.38, z, bodies[index % bodies.length]!, true, '#c81e1e')
    batch.add(wall === 'back' ? boxShape(0.035, 0.13, 0.003) : boxShape(0.003, 0.13, 0.035), slips[index % slips.length]!, { x, y: 2.15, z }, 'matte', false)
  }, clearOfLanterns)
  // Rabbit lanterns on the floor, paper lanterns set down by the door, an osmanthus tree in flower at
  // the front and a branch of it on the counter, a mooncake on every desk.
  rabbitLantern(batch, 2.95, 4.12, -1)
  rabbitLantern(batch, -3.9, 4.18, 1)
  for (const [dx, dz, r, colour] of [[0, 0, 0.12, '#ffd27a'], [0.04, 0.27, 0.09, '#ff9f5a'], [-0.22, 0.14, 0.075, '#ff8a7a']] as const) {
    const lx = 5.55 + dx
    const lz = 2.45 + dz
    batch.add(sphereShape(r, 12, 8), colour, { x: lx, y: r * 0.85 + 0.02, z: lz, sy: 0.85 }, 'glow', false)
    for (const dy of [0.02, r * 1.68]) batch.add(cylinderShape(r * 0.45, r * 0.45, 0.02, 12), GOLD, { x: lx, y: dy, z: lz }, 'metal', false)
    batch.add(torusShape(r * 0.3, 0.004, Math.PI, 4, 10), '#3b2f26', { x: lx, y: r * 1.69 + 0.01, z: lz }, 'matte', false)
  }
  pottedTree(batch, -1.25, 4.2, '#dfe6ea', '#3f6a9a', ['#f2b632', '#f6c95a', '#e89a2a'], 0.013, 90, false)
  flowerVase(batch, -2.07, 0.88, (COUNTER.z0 + COUNTER.z1) / 2, ['#f2b632', '#f6c95a', '#e89a2a'], 0.011, '#3f6a3e', '#e9e2d4', '#8a5a3a')
  eachDesk((x, z) => {
    batch.add(cylinderShape(0.06, 0.05, 0.012, 16), '#fbfaf6', { x, y: DESK_TOP + 0.006, z }, 'satin', false)
    batch.add(cylinderShape(0.04, 0.04, 0.03, 14), '#c98a3e', { x, y: DESK_TOP + 0.027, z }, 'satin', false)
    batch.add(cylinderShape(0.028, 0.028, 0.004, 10), '#a86a2a', { x, y: DESK_TOP + 0.043, z }, 'matte', false)
  })
  // Mooncakes on the meeting table, tea in a clay pot, a pomelo.
  plate(batch)
  for (const [dx, dz] of [[-0.06, -0.05], [0.07, -0.03], [0, 0.07]] as const) {
    batch.add(cylinderShape(0.055, 0.055, 0.035, 16), '#c98a3e', { x: TABLE.x + dx, y: TABLE_TOP + 0.038, z: TABLE.z + dz }, 'satin', false)
    batch.add(cylinderShape(0.04, 0.04, 0.004, 12), '#a86a2a', { x: TABLE.x + dx, y: TABLE_TOP + 0.057, z: TABLE.z + dz }, 'matte', false)
  }
  const potX = TABLE.x - 0.36
  const potZ = TABLE.z + 0.26
  batch.add(sphereShape(0.07, 12, 8), '#7a4a3a', { x: potX, y: TABLE_TOP + 0.056, z: potZ, sy: 0.8 }, 'satin', false)
  batch.add(sphereShape(0.016, 8, 6), '#7a4a3a', { x: potX, y: TABLE_TOP + 0.118, z: potZ }, 'satin', false)
  batch.add(cylinderShape(0.008, 0.014, 0.08, 6), '#7a4a3a', { x: potX - 0.08, y: TABLE_TOP + 0.075, z: potZ, rz: 0.9 }, 'satin', false)
  batch.add(torusShape(0.035, 0.007, Math.PI * 1.2, 4, 10), '#7a4a3a', { x: potX + 0.07, y: TABLE_TOP + 0.06, z: potZ, rz: -Math.PI * 0.6 }, 'satin', false)
  for (const [dx, dz] of [[0.12, 0.06], [0.05, -0.1], [-0.1, -0.08]] as const) {
    batch.add(cylinderShape(0.024, 0.018, 0.032, 10), '#efe6d6', { x: potX + dx, y: TABLE_TOP + 0.016, z: potZ + dz }, 'satin', false)
    batch.add(cylinderShape(0.02, 0.02, 0.003, 10), '#b98a3a', { x: potX + dx, y: TABLE_TOP + 0.03, z: potZ + dz }, 'matte', false)
  }
  batch.add(sphereShape(0.08, 12, 8), '#d8d86a', { x: TABLE.x + 0.38, y: TABLE_TOP + 0.074, z: TABLE.z - 0.3, sy: 0.92 }, 'satin', false)
  batch.add(dodecaShape(0.022), '#4f8a4a', { x: TABLE.x + 0.4, y: TABLE_TOP + 0.155, z: TABLE.z - 0.3, sx: 1.6, sy: 0.5 }, 'matte', false)
}

/** A pumpkin, its face (two eyes and a grin, lit from within) to the front. */
function pumpkin(batch: Batch, x: number, y: number, z: number, size: number): void {
  const middle = y + size * 0.78
  batch.add(sphereShape(size, 14, 10), '#e8771e', { x, y: middle, z, sy: 0.78 }, 'satin')
  for (const angle of [0, Math.PI / 3, (2 * Math.PI) / 3]) {
    batch.add(sphereShape(size * 0.98, 14, 10), '#d8691a', { x, y: middle, z, sx: 0.32, sy: 0.8, ry: angle }, 'satin', false)
  }
  batch.add(cylinderShape(size * 0.12, size * 0.18, size * 0.3, 6), '#4a6b2a', { x, y: middle + size * 0.85, z, rz: 0.2 }, 'matte', false)
  const front = z + size * 0.9
  for (const side of [-1, 1]) batch.add(boxShape(size * 0.2, size * 0.16, 0.01), '#ffd36b', { x: x + side * size * 0.32, y: middle + size * 0.2, z: front, rz: side * 0.4 }, 'glow', false)
  batch.add(boxShape(size * 0.55, size * 0.1, 0.01), '#ffd36b', { x, y: middle - size * 0.22, z: front }, 'glow', false)
}

/** A spider's web in a top corner of a wall: threads fanning from the corner, rings across them. */
function web(batch: Batch, wall: Wall, corner: number, toward: 1 | -1, radius: number, colour: string): void {
  const top = ROOM.height - 0.04
  const out = 0.046
  const point = (angle: number, r: number): readonly [number, number] => [corner + toward * Math.cos(angle) * r, top - Math.sin(angle) * r]
  const thread = (a: readonly [number, number], b: readonly [number, number]): void => {
    const du = b[0] - a[0]
    const dy = b[1] - a[1]
    const length = Math.hypot(du, dy)
    const u = (a[0] + b[0]) / 2
    const y = (a[1] + b[1]) / 2
    if (wall === 'back') batch.add(boxShape(length, 0.005, 0.003), colour, { x: u, y, z: ROOM.z0 + out, rz: Math.atan2(dy, du) }, 'matte', false)
    else batch.add(boxShape(0.003, 0.005, length), colour, { x: ROOM.x0 + out, y, z: u, rx: -Math.atan2(dy, du) }, 'matte', false)
  }
  const spokes = 7
  const angles = Array.from({ length: spokes }, (_, index) => 0.06 + (index / (spokes - 1)) * (Math.PI / 2 - 0.12))
  for (const angle of angles) thread(point(0, 0), point(angle, radius))
  for (const ring of [0.22, 0.42, 0.62, 0.82]) {
    for (let index = 0; index + 1 < spokes; index += 1) {
      thread(point(angles[index]!, radius * ring), point(angles[index + 1]!, radius * (ring + 0.04)))
    }
  }
}

/** A spider hanging on its thread from `top` down to y. */
function spider(batch: Batch, x: number, y: number, z: number, top: number): void {
  const black = '#1a1420'
  batch.add(cylinderShape(0.0025, 0.0025, top - y, 3), '#b8b4c4', { x, y: (top + y) / 2, z }, 'matte', false)
  batch.add(sphereShape(0.03, 8, 6), black, { x, y: y - 0.03, z }, 'satin', false)
  batch.add(sphereShape(0.018, 8, 6), black, { x, y: y - 0.064, z: z + 0.01 }, 'satin', false)
  for (const side of [-1, 1]) {
    for (let leg = 0; leg < 4; leg += 1) batch.add(boxShape(0.07, 0.006, 0.006), black, { x: x + side * 0.045, y: y - 0.02 - leg * 0.01, z, rz: side * (0.6 - leg * 0.35) }, 'matte', false)
  }
}

/** A little ghost floating with its arms out, looking toward the front right; it glows at night. */
function ghost(batch: Batch, x: number, y: number, z: number, size: number, dark: boolean): void {
  const white = dark ? '#dfe3f6' : '#f6f4f0'
  const finish: Finish = dark ? 'glow' : 'satin'
  batch.within({ x, y, z, ry: Math.PI / 4, sx: size, sy: size, sz: size }, () => {
    batch.add(sphereShape(0.09, 14, 10), white, { y: 0.06 }, finish, false)
    batch.add(cylinderShape(0.088, 0.13, 0.2, 14), white, { y: -0.06 }, finish, false)
    for (let hem = 0; hem < 7; hem += 1) {
      const angle = (hem / 7) * Math.PI * 2
      batch.add(sphereShape(0.035, 8, 6), white, { x: Math.cos(angle) * 0.11, y: -0.16, z: Math.sin(angle) * 0.11 }, finish, false)
    }
    for (const side of [-1, 1]) {
      batch.add(sphereShape(0.03, 8, 6), white, { x: side * 0.115, y: -0.01, z: 0.02, sx: 1.7, sy: 0.7, rz: side * 0.4 }, finish, false)
      batch.add(sphereShape(0.016, 8, 6), '#1a1420', { x: side * 0.032, y: 0.08, z: 0.082, sy: 1.5 }, 'matte', false)
    }
    batch.add(sphereShape(0.02, 8, 6), '#1a1420', { y: 0.026, z: 0.085, sx: 0.8, sy: 1.2, sz: 0.5 }, 'matte', false)
  })
}

/** A paper bat stuck flat on a wall. */
function wallBat(batch: Batch, wall: Wall, along: number, y: number, size: number, tilt: number): void {
  const black = '#1a1420'
  const back = wall === 'back'
  const x = back ? along : ROOM.x0 + 0.045
  const z = back ? ROOM.z0 + 0.045 : along
  batch.add(sphereShape(0.026 * size, 8, 6), black, { x, y, z, sx: back ? 1 : 0.3, sy: 1.3, sz: back ? 0.3 : 1 }, 'matte', false)
  for (const side of [-1, 1]) {
    for (const [reach, rise, length, angle] of [[0.05, 0.012, 0.07, 0.45], [0.105, 0.012, 0.06, -0.3]] as const) {
      const turn = side * (angle + tilt)
      if (back) batch.add(boxShape(length * size, 0.028 * size, 0.004), black, { x: x + side * reach * size, y: y + rise * size, z, rz: turn }, 'matte', false)
      else batch.add(boxShape(0.004, 0.028 * size, length * size), black, { x, y: y + rise * size, z: z + side * reach * size, rx: -turn }, 'matte', false)
    }
    batch.add(coneShape(0.008 * size, 0.02 * size, 3), black, back ? { x: x + side * 0.012 * size, y: y + 0.035 * size, z, sz: 0.3 } : { x, y: y + 0.035 * size, z: z + side * 0.012 * size, sx: 0.3 }, 'matte', false)
  }
}

/** A black cat sitting on something at height y, facing the room, its tail round its feet. */
function cat(batch: Batch, x: number, y: number, z: number): void {
  const black = '#1c1820'
  batch.add(sphereShape(0.07, 12, 8), black, { x, y: y + 0.085, z, sx: 0.85, sy: 1.3, sz: 0.85 }, 'satin', false)
  batch.add(sphereShape(0.06, 12, 8), black, { x, y: y + 0.045, z: z + 0.015, sx: 1.15, sy: 0.75 }, 'satin', false)
  batch.add(sphereShape(0.05, 12, 8), black, { x, y: y + 0.2, z: z + 0.02 }, 'satin', false)
  for (const side of [-1, 1]) {
    batch.add(coneShape(0.018, 0.045, 4), black, { x: x + side * 0.028, y: y + 0.25, z: z + 0.015, rz: -side * 0.25 }, 'satin', false)
    batch.add(sphereShape(0.009, 6, 4), '#ffd23a', { x: x + side * 0.019, y: y + 0.21, z: z + 0.064 }, 'glow', false)
  }
  batch.add(torusShape(0.07, 0.011, Math.PI * 1.1, 4, 12), black, { x, y: y + 0.012, z: z + 0.01, rx: Math.PI / 2 }, 'satin', false)
}

/** A rounded gravestone with lines cut in it, grass at its foot. */
function gravestone(batch: Batch, x: number, z: number, turn: number): void {
  batch.within({ x, z, ry: turn }, () => {
    batch.add(boxShape(0.22, 0.2, 0.05, 0.01), '#8e909a', { y: 0.1 }, 'satin')
    batch.add(cylinderShape(0.11, 0.11, 0.05, 16), '#8e909a', { y: 0.2, rx: Math.PI / 2 }, 'satin', false)
    for (const [y, width] of [[0.21, 0.12], [0.16, 0.1], [0.125, 0.07]] as const) batch.add(boxShape(width, 0.014, 0.004), '#4a4c56', { y, z: 0.027 }, 'matte', false)
    for (const dx of [-0.09, -0.03, 0.05, 0.1]) batch.add(dodecaShape(0.025), '#5f8f4a', { x: dx, y: 0.01, z: 0.035, sy: 1.4 }, 'matte', false)
  })
}

function halloween(batch: Batch, dark: boolean): void {
  moon(batch, '#ffb15c', '#f09a40')
  // Bats against the sky.
  for (const [x, y, s] of [[-1.7, 1.95, 1], [-0.45, 2.05, 0.8], [0.6, 1.8, 0.9]] as const) {
    const z = ROOM.z0 + 0.075
    batch.add(sphereShape(0.03 * s, 8, 6), '#1a1420', { x, y, z, sz: 0.4 }, 'matte', false)
    for (const side of [-1, 1]) batch.add(boxShape(0.13 * s, 0.035 * s, 0.006), '#1a1420', { x: x + side * 0.07 * s, y: y + 0.01 * s, z, rz: side * 0.35 }, 'matte', false)
  }
  stringLights(batch, ['#ff8a2a', '#a66bff', '#ffb347'])
  pumpkin(batch, 5.5, 0, 0.3, 0.17)
  pumpkin(batch, 5.55, 0, 2.1, 0.13)
  pumpkin(batch, -4.75, 0, 4.2, 0.15)
  pumpkin(batch, COUNTER.x1 - 0.15, 0.88, (COUNTER.z0 + COUNTER.z1) / 2, 0.08)
  // Webs in two top corners, a spider let down from one; ghosts floating by the walls.
  const thread = dark ? '#d8d4e4' : '#7a7486'
  web(batch, 'back', ROOM.x0, 1, 0.7, thread)
  web(batch, 'left', ROOM.z1, -1, 0.6, thread)
  spider(batch, -5.55, 1.85, ROOM.z0 + 0.07, 2.42)
  ghost(batch, -2.9, 1.95, ROOM.z0 + 0.35, 1, dark)
  ghost(batch, 2.95, 2.05, ROOM.z0 + 0.35, 0.85, dark)
  ghost(batch, ROOM.x0 + 0.4, 1.95, 3.15, 0.9, dark)
  ghost(batch, ROOM.x0 + 0.6, 2.22, -1.2, 0.7, dark)
  // Paper bats on the left wall above the sofa and the board.
  for (const [z, y, size] of [[2.45, 2.22, 0.9], [2.65, 1.95, 1.1], [2.9, 2.18, 0.8], [3.15, 1.86, 1.2], [3.42, 2.12, 0.9], [3.72, 1.92, 1], [3.35, 2.36, 0.7], [0.75, 2.22, 0.8], [1.2, 2.32, 1], [1.62, 2.14, 0.7]] as const) {
    wallBat(batch, 'left', z, y, size, (jitter(Math.round(z * 10), 26) - 0.5) * 0.5)
  }
  // A black cat on the sill, a little pumpkin on every desk, gravestones by the front.
  cat(batch, -1.45, SILL, ROOM.z0 + 0.12)
  eachDesk((x, z) => pumpkin(batch, x, DESK_TOP, z, 0.05))
  gravestone(batch, -1.25, 4.25, -0.2)
  gravestone(batch, -1.6, 4.3, 0.25)
  gravestone(batch, 5.62, 2.55, -0.6)
  // A witch's hat on the bookshelf.
  batch.add(cylinderShape(0.15, 0.15, 0.01, 18), '#2a2230', { x: -5.8, y: 2.005, z: -0.75 }, 'satin', false)
  batch.add(cylinderShape(0.088, 0.09, 0.035, 14), '#7a4ab0', { x: -5.8, y: 2.028, z: -0.75 }, 'satin', false)
  batch.add(coneShape(0.085, 0.28, 12), '#2a2230', { x: -5.79, y: 2.17, z: -0.74, rz: -0.2 }, 'satin', false)
  batch.add(boxShape(0.035, 0.03, 0.006), GOLD, { x: -5.8, y: 2.028, z: -0.66 }, 'metal', false)
  // A cauldron of something green on the meeting table, candles and sweets round it.
  for (let leg = 0; leg < 3; leg += 1) {
    const angle = (leg / 3) * Math.PI * 2
    batch.add(cylinderShape(0.012, 0.016, 0.03, 6), '#2a2630', { x: TABLE.x + Math.cos(angle) * 0.08, y: TABLE_TOP + 0.015, z: TABLE.z + Math.sin(angle) * 0.08 }, 'satin', false)
  }
  batch.add(sphereShape(0.13, 14, 10), '#2a2630', { x: TABLE.x, y: TABLE_TOP + 0.13, z: TABLE.z, sy: 0.85 }, 'satin')
  batch.add(torusShape(0.1, 0.014, Math.PI * 2, 6, 20), '#2a2630', { x: TABLE.x, y: TABLE_TOP + 0.22, z: TABLE.z, rx: Math.PI / 2 }, 'satin', false)
  batch.add(cylinderShape(0.088, 0.088, 0.01, 18), '#7dff6a', { x: TABLE.x, y: TABLE_TOP + 0.212, z: TABLE.z }, 'glow', false)
  for (const [dx, dz, r] of [[0.03, 0.02, 0.02], [-0.04, -0.01, 0.015], [0.01, -0.04, 0.012], [-0.02, 0.045, 0.01]] as const) {
    batch.add(sphereShape(r, 8, 6), '#b8ff9a', { x: TABLE.x + dx, y: TABLE_TOP + 0.22, z: TABLE.z + dz }, 'glow', false)
  }
  for (let candle = 0; candle < 3; candle += 1) {
    const angle = (candle / 3) * Math.PI * 2 + 0.9
    const tall = 0.09 + candle * 0.035
    const cx = TABLE.x + Math.cos(angle) * 0.45
    const cz = TABLE.z + Math.sin(angle) * 0.45
    batch.add(cylinderShape(0.024, 0.026, tall, 10), '#efe6cf', { x: cx, y: TABLE_TOP + tall / 2, z: cz }, 'satin', false)
    batch.add(sphereShape(0.012, 8, 6), '#ffcf6b', { x: cx, y: TABLE_TOP + tall + 0.018, z: cz, sy: 1.6 }, 'glow', false)
  }
  const wrappers = ['#ff8a2a', '#a66bff', '#7ac74f', '#f6d04d', '#e84a5f']
  for (let sweet = 0; sweet < 9; sweet += 1) {
    const angle = (sweet / 9) * Math.PI * 2 + 0.3
    const sx = TABLE.x + Math.cos(angle) * 0.25
    const sz = TABLE.z + Math.sin(angle) * 0.25
    const colour = wrappers[sweet % wrappers.length]!
    batch.add(sphereShape(0.018, 8, 6), colour, { x: sx, y: TABLE_TOP + 0.016, z: sz, sx: 1.3 }, 'satin', false)
    for (const side of [-1, 1]) batch.add(coneShape(0.012, 0.022, 4), colour, { x: sx + side * 0.03 * Math.cos(angle + 1.2), y: TABLE_TOP + 0.016, z: sz + side * 0.03 * Math.sin(angle + 1.2), rz: side * Math.PI / 2, ry: -(angle + 1.2) }, 'satin', false)
  }
}

/** A red bow: two loops, a knot and two tails, lying against a wall. */
function bow(batch: Batch, x: number, y: number, z: number, wall: Wall): void {
  const red = '#c8202a'
  const back = wall === 'back'
  for (const side of [-1, 1]) {
    const loop = back ? { x: x + side * 0.04, z } : { x, z: z + side * 0.04 }
    batch.add(sphereShape(0.03, 8, 6), red, { ...loop, y: y + 0.008, sx: back ? 1.4 : 0.5, sy: 0.8, sz: back ? 0.5 : 1.4 }, 'satin', false)
    const tail = back ? { x: x + side * 0.025, z, rz: side * 0.3 } : { x, z: z + side * 0.025, rx: -side * 0.3 }
    batch.add(back ? boxShape(0.022, 0.09, 0.006) : boxShape(0.006, 0.09, 0.022), red, { ...tail, y: y - 0.05 }, 'matte', false)
  }
  batch.add(sphereShape(0.017, 8, 6), red, { x, y, z }, 'satin', false)
}

/** Fir garland in swags under the lights, a bow where the swags meet and a bauble under each. */
function garland(batch: Batch): void {
  const firs = ['#2f6b45', '#3b7d52', '#285e3c', '#467f4f']
  const run = (wall: Wall, from: number, to: number, at: (along: number, drop: number) => { x: number; y: number; z: number }): void => {
    const count = Math.max(1, Math.round((to - from) / 1.6))
    const step = (to - from) / count
    for (let swag = 0; swag < count; swag += 1) {
      for (let k = 0; k <= 20; k += 1) {
        const t = k / 20
        batch.add(dodecaShape(0.04), firs[(swag * 21 + k) % firs.length]!, { ...at(from + (swag + t) * step, Math.sin(t * Math.PI) * 0.13), ry: k, sx: 1.3, sy: 0.9, sz: 0.9 }, 'matte', false)
      }
      const middle = at(from + (swag + 0.5) * step, 0.13)
      batch.add(cylinderShape(0.002, 0.002, 0.05, 3), GOLD, { ...middle, y: middle.y - 0.045 }, 'matte', false)
      batch.add(sphereShape(0.032, 10, 8), swag % 2 ? GOLD : '#d8232a', { ...middle, y: middle.y - 0.09 }, 'metal', false)
      const start = at(from + swag * step, 0)
      bow(batch, start.x, start.y, start.z + (wall === 'back' ? 0.02 : 0), wall)
    }
    const end = at(to, 0)
    bow(batch, end.x, end.y, end.z, wall)
  }
  run('back', ROOM.x0 + 0.2, ROOM.x1 - 0.2, (x, drop) => ({ x, y: 2.5 - drop, z: ROOM.z0 + 0.045 }))
  run('left', ROOM.z0 + 0.3, ROOM.z1 - 0.2, (z, drop) => ({ x: ROOM.x0 + 0.045, y: 2.5 - drop, z }))
}

/** A Christmas stocking hung on the left wall from `top`, its toe toward the front. */
function stocking(batch: Batch, x: number, top: number, z: number, body: string, trim: string): void {
  batch.add(boxShape(0.035, 0.22, 0.1, 0.015), body, { x, y: top - 0.15, z }, 'matte', false)
  batch.add(boxShape(0.035, 0.08, 0.16, 0.03), body, { x, y: top - 0.25, z: z + 0.035 }, 'matte', false)
  batch.add(boxShape(0.04, 0.065, 0.11, 0.02), trim, { x, y: top - 0.04, z }, 'matte', false)
  batch.add(boxShape(0.038, 0.035, 0.05, 0.012), trim, { x, y: top - 0.26, z: z + 0.095 }, 'matte', false)
  batch.add(torusShape(0.015, 0.003, Math.PI * 2, 4, 8), trim, { x, y: top + 0.008, z, ry: Math.PI / 2 }, 'matte', false)
}

/** A snowman with a hat, a scarf, a carrot nose and twig arms, facing the front. */
function snowman(batch: Batch, x: number, z: number): void {
  const snow = '#f7f9fc'
  const coal = '#22201f'
  batch.add(sphereShape(0.16, 14, 10), snow, { x, y: 0.15, z }, 'satin')
  batch.add(sphereShape(0.12, 14, 10), snow, { x, y: 0.38, z }, 'satin')
  batch.add(sphereShape(0.085, 12, 8), snow, { x, y: 0.55, z }, 'satin')
  batch.add(cylinderShape(0.1, 0.1, 0.012, 16), coal, { x, y: 0.625, z }, 'satin', false)
  batch.add(cylinderShape(0.062, 0.065, 0.11, 14), coal, { x, y: 0.685, z }, 'satin', false)
  batch.add(cylinderShape(0.066, 0.066, 0.025, 14), '#c8202a', { x, y: 0.645, z }, 'satin', false)
  for (const side of [-1, 1]) batch.add(sphereShape(0.012, 6, 4), coal, { x: x + side * 0.03, y: 0.575, z: z + 0.074 }, 'matte', false)
  batch.add(coneShape(0.014, 0.08, 6), '#f08a24', { x, y: 0.55, z: z + 0.12, rx: Math.PI / 2 }, 'satin', false)
  for (const dy of [0.42, 0.37, 0.32]) batch.add(sphereShape(0.012, 6, 4), coal, { x, y: dy, z: z + 0.11 + (0.38 - Math.abs(dy - 0.38)) * 0.02 }, 'matte', false)
  batch.add(torusShape(0.078, 0.022, Math.PI * 2, 6, 16), '#c8202a', { x, y: 0.47, z, rx: Math.PI / 2 }, 'matte', false)
  batch.add(boxShape(0.045, 0.14, 0.02, 0.008), '#c8202a', { x: x + 0.05, y: 0.4, z: z + 0.08, rz: 0.15 }, 'matte', false)
  for (const side of [-1, 1]) {
    twig(batch, [x + side * 0.1, 0.4, z], [x + side * 0.3, 0.52, z], 0.008, 0.005, '#5b4636')
    twig(batch, [x + side * 0.24, 0.485, z], [x + side * 0.27, 0.56, z], 0.005, 0.004, '#5b4636')
  }
}

/** A poinsettia in gold foil standing at height y: red bracts over green leaves. */
function poinsettia(batch: Batch, x: number, y: number, z: number, scale: number): void {
  batch.within({ x, y, z, sx: scale, sy: scale, sz: scale }, () => {
    batch.add(cylinderShape(0.07, 0.055, 0.09, 12), GOLD, { y: 0.045 }, 'metal')
    batch.add(cylinderShape(0.062, 0.062, 0.01, 12), '#4a3424', { y: 0.085 }, 'matte', false)
    for (const [count, reach, rise, size, colour] of [[6, 0.075, 0.1, 1.1, '#2f6b45'], [7, 0.06, 0.125, 1, '#d8232a'], [5, 0.03, 0.145, 0.75, '#e8343a']] as const) {
      for (let leaf = 0; leaf < count; leaf += 1) {
        const angle = (leaf / count) * Math.PI * 2 + rise * 10
        batch.within({ x: Math.cos(angle) * reach, y: rise, z: Math.sin(angle) * reach, ry: -angle }, () => {
          batch.add(sphereShape(0.035, 8, 6), colour, { sx: 1.7 * size, sy: 0.22, sz: 0.75 * size, rz: -0.3 }, 'satin', false)
        })
      }
    }
    for (let dot = 0; dot < 5; dot += 1) batch.add(sphereShape(0.007, 6, 4), '#f2d34a', { x: Math.cos(dot * 1.26) * 0.012, y: 0.158, z: Math.sin(dot * 1.26) * 0.012 }, 'matte', false)
  })
}

/** A Santa hat sitting on the corner of a screen whose top is at y. */
function santaHat(batch: Batch, x: number, y: number, z: number): void {
  batch.within({ x, y: y + 0.015, z, rz: 0.15 }, () => {
    batch.add(torusShape(0.05, 0.018, Math.PI * 2, 6, 14), '#f7f7f7', { rx: Math.PI / 2 }, 'satin', false)
    batch.add(coneShape(0.05, 0.13, 10), '#d42a2a', { x: -0.015, y: 0.065, rz: 0.35 }, 'satin', false)
    batch.add(sphereShape(0.022, 8, 6), '#f7f7f7', { x: -0.04, y: 0.128 }, 'satin', false)
  })
}

/** A gingerbread man lying flat at height y, iced with white dots. */
function gingerbread(batch: Batch, x: number, y: number, z: number, turn: number): void {
  const brown = '#b86b32'
  batch.within({ x, y, z, ry: turn }, () => {
    batch.add(cylinderShape(0.022, 0.022, 0.01, 12), brown, { y: 0.005, z: -0.045 }, 'satin', false)
    batch.add(boxShape(0.04, 0.01, 0.05), brown, { y: 0.005 }, 'satin', false)
    batch.add(boxShape(0.08, 0.01, 0.018), brown, { y: 0.005, z: -0.012 }, 'satin', false)
    for (const side of [-1, 1]) batch.add(boxShape(0.018, 0.01, 0.05), brown, { x: side * 0.016, y: 0.005, z: 0.035, ry: side * 0.35 }, 'satin', false)
    for (const [dx, dz] of [[-0.008, -0.05], [0.008, -0.05], [0, -0.005], [0, 0.012]] as const) batch.add(sphereShape(0.004, 6, 4), '#ffffff', { x: dx, y: 0.011, z: dz }, 'matte', false)
  })
}

function christmas(batch: Batch, dark: boolean): void {
  stringLights(batch, ['#ff4d4d', '#ffd166', '#5ad17a', '#5aa9ff'])
  garland(batch)
  // A tree in the front corner by the fish tank, with a star, baubles and presents under it.
  const tx = 3.45
  const tz = 3.95
  batch.add(cylinderShape(0.07, 0.09, 0.3, 8), '#6b4a3a', { x: tx, y: 0.15, z: tz }, 'matte')
  const tiers = [[0.62, 0.75, 0.62], [0.5, 0.62, 1.05], [0.36, 0.5, 1.42], [0.22, 0.36, 1.72]] as const
  tiers.forEach(([radius, height, y], tier) => batch.add(coneShape(radius, height, 12), tier % 2 ? '#3b7d52' : '#2f6b45', { x: tx, y, z: tz }, 'satin'))
  batch.add(dodecaShape(0.075), '#ffd54a', { x: tx, y: 1.95, z: tz }, 'glow', false)
  const baubles = ['#e53935', '#ffd166', '#5aa9ff', '#f5f5f5']
  let bauble = 0
  tiers.forEach(([radius, height, y]) => {
    for (let k = 0; k < 5; k += 1) {
      const angle = (k / 5) * Math.PI * 2 + jitter(bauble, 9)
      const along = 0.15 + jitter(bauble, 10) * 0.35
      const r = radius * (1 - along) * 0.98 + 0.02
      batch.add(sphereShape(0.032, 8, 6), baubles[bauble % baubles.length]!, { x: tx + Math.cos(angle) * r, y: y - height / 2 + along * height, z: tz + Math.sin(angle) * r }, 'glow', false)
      bauble += 1
    }
  })
  for (const [x, z, w, h, d, box, ribbon] of [
    [tx - 0.5, 4.2, 0.28, 0.22, 0.24, '#c23b3e', '#ffd166'], [tx + 0.45, 4.25, 0.24, 0.18, 0.24, '#2f7d4f', '#f5f5f5'], [tx - 0.05, 4.38, 0.22, 0.14, 0.18, '#ffd166', '#c23b3e'],
  ] as const) {
    batch.add(boxShape(w, h, d, 0.01), box, { x, y: h / 2, z }, 'satin')
    batch.add(boxShape(w + 0.006, h + 0.006, 0.035), ribbon, { x, y: h / 2, z }, 'satin', false)
    batch.add(boxShape(0.035, h + 0.006, d + 0.006), ribbon, { x, y: h / 2, z }, 'satin', false)
  }
  // A wreath on the back wall where the left lantern would be, snow on the window.
  const wreathX = LANTERN_X[0]
  batch.add(torusShape(0.2, 0.06, Math.PI * 2, 8, 24), '#2f6b45', { x: wreathX, y: 1.75, z: ROOM.z0 + 0.08 }, 'matte', false)
  for (let berry = 0; berry < 8; berry += 1) {
    const angle = (berry / 8) * Math.PI * 2
    batch.add(sphereShape(0.025, 8, 6), '#e53935', { x: wreathX + Math.cos(angle) * 0.2, y: 1.75 + Math.sin(angle) * 0.2, z: ROOM.z0 + 0.14 }, 'satin', false)
  }
  for (const side of [-1, 1]) batch.add(boxShape(0.1, 0.06, 0.02), '#c62828', { x: wreathX + side * 0.05, y: 1.53, z: ROOM.z0 + 0.15, rz: side * 0.5 }, 'satin', false)
  const glass = ROOM.z0 + 0.072
  for (const x of [-1.65, -0.55, 0.55, 1.65]) batch.add(boxShape(1.0, 0.07, 0.012), '#ffffff', { x, y: 1.09, z: glass }, 'glow', false)
  for (let flake = 0; flake < 16; flake += 1) {
    batch.add(boxShape(0.022, 0.022, 0.006), '#ffffff', { x: -2.15 + jitter(flake, 11) * 4.3, y: 1.15 + jitter(flake, 12) * 1.0, z: glass + 0.004, rz: Math.PI / 4 }, 'glow', false)
  }
  // Outside: snow on the hills and the ground, firs with snow on their tips.
  viewHill(batch, -1.2, 1.0, 0.24, dark ? '#9fb0c8' : '#e3ebf4')
  viewHill(batch, 0.9, 1.1, 0.3, dark ? '#a9b9d0' : '#edf3f9')
  viewGround(batch, dark ? '#c4d0e2' : '#ffffff')
  for (let fir = 0; fir < 8; fir += 1) {
    const x = -1.85 + fir * 0.52 + (jitter(fir, 27) - 0.5) * 0.14
    const height = 0.26 + jitter(fir, 28) * 0.24
    const radius = height * 0.36
    const base = VIEW_FLOOR + 0.05
    batch.add(coneShape(radius, height, 6), dark ? '#1d3a2c' : '#3f7d55', { x, y: base + height / 2, z: VIEW_Z + 0.003, sz: 0.002 / radius }, 'glow', false)
    batch.add(coneShape(radius * 0.45, height * 0.45, 6), dark ? '#c4d0e2' : '#ffffff', { x, y: base + height * 0.775, z: VIEW_Z + 0.004, sz: 0.002 / radius }, 'glow', false)
  }
  // Tinsel winding down the tree and little lights on it.
  const reach = (y: number): number => Math.max(0, ...tiers.map(([radius, height, middle]) => {
    const along = (y - (middle - height / 2)) / height
    return along >= 0 && along <= 1 ? radius * (1 - along) : 0
  }))
  for (let bead = 0; bead < 90; bead += 1) {
    const t = bead / 90
    const y = 1.86 - t * 1.55
    const angle = t * Math.PI * 2 * 3.5
    const r = reach(y) + 0.012
    batch.add(sphereShape(0.014, 6, 4), GOLD, { x: tx + Math.cos(angle) * r, y, z: tz + Math.sin(angle) * r }, 'metal', false)
  }
  const lights = ['#ff4d4d', '#ffd166', '#5aa9ff', '#ff9ad5', '#ffffff']
  for (let light = 0; light < 34; light += 1) {
    const y = 0.35 + jitter(light, 29) * 1.45
    const angle = jitter(light, 30) * Math.PI * 2
    const r = reach(y) * 0.96
    if (r < 0.04) continue
    batch.add(sphereShape(0.014, 6, 4), lights[light % lights.length]!, { x: tx + Math.cos(angle) * r, y, z: tz + Math.sin(angle) * r }, 'glow', false)
  }
  for (const [x, z, w, h, d, box, ribbon] of [[tx + 0.15, 4.42, 0.16, 0.12, 0.14, '#5aa9ff', '#f5f5f5'], [tx - 0.62, 3.85, 0.18, 0.16, 0.18, '#f5f5f5', '#c23b3e']] as const) {
    batch.add(boxShape(w, h, d, 0.01), box, { x, y: h / 2, z }, 'satin')
    batch.add(boxShape(w + 0.006, h + 0.006, 0.03), ribbon, { x, y: h / 2, z }, 'satin', false)
    batch.add(boxShape(0.03, h + 0.006, d + 0.006), ribbon, { x, y: h / 2, z }, 'satin', false)
  }
  // Stockings on a shelf above the sofa, with a little garland and baubles on it.
  const shelfY = 1.4
  batch.add(boxShape(0.18, 0.05, 1.5, 0.012), '#8a5f3c', { x: ROOM.x0 + 0.09, y: shelfY, z: 3.2 }, 'satin')
  for (let fir = 0; fir < 16; fir += 1) batch.add(dodecaShape(0.035), ['#2f6b45', '#3b7d52'][fir % 2]!, { x: ROOM.x0 + 0.1, y: shelfY + 0.04, z: 2.5 + fir * 0.094, ry: fir, sx: 1.2, sy: 0.8 }, 'matte', false)
  for (const [z, colour] of [[2.75, '#d8232a'], [3.25, GOLD], [3.7, '#d8232a']] as const) batch.add(sphereShape(0.028, 8, 6), colour, { x: ROOM.x0 + 0.14, y: shelfY + 0.07, z }, 'metal', false)
  for (const [index, [body, trim]] of ([['#c62828', '#f7f7f7'], ['#2f7d4f', '#f7f7f7'], ['#f3f1ec', '#c62828'], ['#c62828', GOLD]] as const).entries()) {
    stocking(batch, ROOM.x0 + 0.16, shelfY - 0.025, 2.7 + index * 0.4, body, trim)
  }
  // Mistletoe under the door's lintel.
  const doorZ = (ENTRANCE.z0 + ENTRANCE.z1) / 2
  batch.add(boxShape(0.008, 0.11, 0.02), '#c8202a', { x: ENTRANCE.x + 0.02, y: 2.075, z: doorZ }, 'matte', false)
  for (let leaf = 0; leaf < 7; leaf += 1) {
    const angle = (leaf / 7) * Math.PI * 2
    batch.add(dodecaShape(0.025), leaf % 2 ? '#7fae5c' : '#5f8f4a', { x: ENTRANCE.x + 0.02 + Math.cos(angle) * 0.04, y: 1.98 + Math.sin(angle * 2) * 0.01, z: doorZ + Math.sin(angle) * 0.04, sx: 1.6, sy: 0.6, ry: -angle }, 'matte', false)
  }
  for (let berry = 0; berry < 5; berry += 1) batch.add(sphereShape(0.01, 6, 4), '#f4f4ee', { x: ENTRANCE.x + 0.02 + (berry - 2) * 0.012, y: 1.955, z: doorZ + (berry % 2) * 0.015 }, 'satin', false)
  bow(batch, ENTRANCE.x + 0.02, 2.02, doorZ, 'left')
  // A snowman by the front, poinsettias, a Santa hat on every screen.
  snowman(batch, -1.25, 4.15)
  poinsettia(batch, -2.07, 0.88, (COUNTER.z0 + COUNTER.z1) / 2, 1)
  poinsettia(batch, -3.85, 0, 4.22, 1.9)
  for (let index = 0; index < DESK_X_COUNT; index += 1) {
    const { x, z } = deskCenter(index)
    santaHat(batch, x - 0.22, 1.2, z + 0.2)
  }
  // Gingerbread men and milk on the meeting table, candy canes in a mug.
  plate(batch)
  for (const [dx, dz, turn] of [[-0.06, -0.03, 0.3], [0.06, 0.02, -0.4], [0, 0.07, 1.2]] as const) gingerbread(batch, TABLE.x + dx, TABLE_TOP + 0.02, TABLE.z + dz, turn)
  batch.add(cylinderShape(0.035, 0.032, 0.11, 14), dark ? '#7fb6d6' : '#cfe8f4', { x: TABLE.x + 0.34, y: TABLE_TOP + 0.055, z: TABLE.z - 0.2 }, 'glass', false)
  batch.add(cylinderShape(0.031, 0.029, 0.09, 14), '#fbfaf6', { x: TABLE.x + 0.34, y: TABLE_TOP + 0.047, z: TABLE.z - 0.2 }, 'satin', false)
  const mugX = TABLE.x - 0.38
  const mugZ = TABLE.z + 0.22
  batch.add(cylinderShape(0.045, 0.04, 0.09, 14), '#c62828', { x: mugX, y: TABLE_TOP + 0.045, z: mugZ }, 'satin', false)
  for (const [dx, dz, turn] of [[-0.015, 0, 0], [0.015, 0.01, 2.2], [0, -0.015, 4.1]] as const) {
    for (let band = 0; band < 6; band += 1) batch.add(cylinderShape(0.008, 0.008, 0.025, 6), band % 2 ? '#d42a2a' : '#f7f7f7', { x: mugX + dx, y: TABLE_TOP + 0.075 + band * 0.025, z: mugZ + dz }, 'satin', false)
    batch.within({ x: mugX + dx, y: TABLE_TOP + 0.225, z: mugZ + dz, ry: turn }, () => {
      batch.add(torusShape(0.025, 0.008, Math.PI, 6, 10), '#d42a2a', { x: 0.025 }, 'satin', false)
    })
  }
}

/** Adds the dressing's things to the room's furniture. */
export function dress(batch: Batch, dressing: Dressing | null, dark = false): void {
  if (dressing === 'forest') {
    cabin(batch, dark)
    forest(batch, dark)
  } else if (dressing === 'sakura') {
    washitsu(batch, dark)
    sakura(batch, dark)
  }
  else if (dressing === 'spring') spring(batch)
  else if (dressing === 'midautumn') midautumn(batch, dark)
  else if (dressing === 'halloween') halloween(batch, dark)
  else if (dressing === 'christmas') christmas(batch, dark)
}
