export type Cell = { t: string; fg: string; bg: string }
export declare const C: Record<string, string>
export declare const SPIN: string[]
export declare const DIRS: Record<string, [number, number]>
export declare function mix(a: string, b: string, t: number): string
export declare class Grid {
  constructor(cols: number, rows: number)
  cols: number
  rows: number
  reset(bg?: string): Grid
  put(x: number, y: number, ch: string | null, fg?: string | null, bg?: string | null): void
  text(x: number, y: number, s: string, fg?: string | null, bg?: string | null): void
  runs(): Cell[][]
}
export type GameMeta = { id: string; name: string; live?: boolean; blurb: string; help: string }
export declare const GAMES: GameMeta[]
export type RawKey = string | { key: string; ctrl?: boolean; shift?: boolean; meta?: boolean }
export declare function normKey(raw: RawKey): string | null
export type Game = { id: string; score: number; over: boolean; won: boolean; why: string; hud(): string }
export type Frame = { title: string; grid: Grid; hud: string; help: string; keys: string; banner: { text: string; fg: string } }
export declare class Arcade {
  constructor(opts?: { best?: Record<string, number>; onBest?: (id: string, score: number) => void; pauseWhenDone?: boolean })
  best: Record<string, number>
  view: 'menu' | 'game'
  game: Game | null
  paused: false | 'you' | 'claude'
  claude: 'busy' | 'waiting' | 'idle'
  v: number
  start(id: string): boolean
  menu(): void
  running(): boolean
  isLive(): boolean
  pause(): boolean
  setClaude(status: 'busy' | 'waiting' | 'idle', notify?: boolean): void
  key(raw: RawKey): boolean
  tick(dt: number): boolean
  spinner(): string
  frame(): Frame
}
