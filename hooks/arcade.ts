import type { ClientModule, ClientSurface, RenderElement } from 'claude-code'

import { Arcade, C, normKey } from './games.js'
import type { RawKey } from './games.js'

type Props = {
  cmd: { id: string; n: number }
  keys: { n: number; keys: { n: number; key: string }[] }
  claude: { status: 'busy' | 'waiting' | 'idle'; n: number; notify?: boolean }
  best: Record<string, number>
  pauseWhenDone: boolean
  cols?: number
  isWidget?: boolean
  isFocused?: boolean
}
type Local = { v: number }
type Ctx = { a: Arcade; seen: { cmd: number; key: number; claude: number }; spin: string; isFocused?: boolean }

// One arcade per drawn instance, kept while the Client stays mounted.
const ctxs = new WeakMap<object, Ctx>()

function setup(props: Props, s: ClientSurface<Local>): Ctx {
  const a = new Arcade({
    best: props.best,
    pauseWhenDone: props.pauseWhenDone,
    onBest: (id, score) => s.post({ best: { id, score } })
  })
  if (props.cmd.id !== 'menu') a.start(props.cmd.id)
  a.setClaude(props.claude.status)
  const ctx: Ctx = { a, seen: { cmd: props.cmd.n, key: props.keys.n, claude: props.claude.n }, spin: '', isFocused: props.isFocused }
  const redraw = () => s.setState({ v: (s.state?.v ?? 0) + 1 })
  s.every(50, () => {
    if (!s.isWindowFocused && a.pause()) {
      redraw()
      return
    }
    const moved = a.tick(50)
    const spin = a.claude === 'busy' ? a.spinner() : ''
    if (moved || spin !== ctx.spin) {
      ctx.spin = spin
      redraw()
    }
  })
  s.onKey(k => {
    if (a.key(k as RawKey)) redraw()
  })
  return ctx
}

const ArcadeClient: ClientModule<Props, Local> = (props, s): RenderElement => {
  const { Box, Text } = s.elements
  let ctx = ctxs.get(s)
  if (!ctx) {
    ctx = setup(props, s)
    ctxs.set(s, ctx)
  }
  const a = ctx.a

  // What the hooks module handed over since the last draw.
  if (props.cmd.n !== ctx.seen.cmd) {
    ctx.seen.cmd = props.cmd.n
    if (props.cmd.id === 'menu') a.menu()
    else a.start(props.cmd.id)
  }
  for (const k of props.keys.keys) {
    if (k.n > ctx.seen.key) {
      ctx.seen.key = k.n
      if (normKey(k.key)) a.key(k.key)
    }
  }
  if (props.claude.n !== ctx.seen.claude) {
    ctx.seen.claude = props.claude.n
    a.setClaude(props.claude.status, props.claude.notify === true)
  }
  // Esc back to the prompt takes the keyboard away: a game of reflexes waits.
  if (props.isFocused !== ctx.isFocused) {
    if (ctx.isFocused && props.isFocused === false) a.pause()
    ctx.isFocused = props.isFocused
  }
  for (const [id, score] of Object.entries(props.best)) a.best[id] = Math.max(a.best[id] ?? 0, score)

  const f = a.frame()
  const banner = h(Text, { color: f.banner.fg, wrap: 'truncate-end' }, f.banner.text)
  const bestNow = a.game ? a.best[a.game.id] : undefined

  if (props.isWidget) {
    return h(Box, { flexDirection: 'column' },
      h(Text, { wrap: 'truncate-end' }, h(Text, { color: C.acc }, '✻ '), h(Text, { weight: 'bold' }, f.title), h(Text, { dimColor: true }, `  ${a.game ? f.hud : 'pick a game'}`)),
      banner) as RenderElement
  }

  const need = f.grid.cols + 2
  const rows = f.grid.runs().map(row =>
    h(Text, { wrap: 'clip' }, ...row.map(run => h(Text, { color: run.fg, backgroundColor: run.bg }, run.t))))

  return h(Box, { flexDirection: 'column' },
    h(Text, { wrap: 'truncate-end' },
      h(Text, { color: C.acc }, '✻ '),
      h(Text, { weight: 'bold' }, f.title),
      h(Text, { dimColor: true }, a.game ? (bestNow ? `  best ${bestNow}` : '') : '  5 games for Claude Code')),
    h(Box, { flexDirection: 'column', borderStyle: 'round', borderColor: C.line, width: need }, ...rows),
    h(Text, { wrap: 'truncate-end' }, f.hud),
    h(Text, { dimColor: true, wrap: 'truncate-end' }, f.help),
    h(Text, { dimColor: true, wrap: 'truncate-end' }, f.keys),
    banner,
    props.cols !== undefined && props.cols < need
      ? h(Text, { color: C.err, wrap: 'truncate-end' }, `widen the pane to ${need} columns to see the whole board`)
      : null) as RenderElement
}

export default ArcadeClient
