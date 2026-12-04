import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { BestScores, ClaudeState, GameCmd, GameKeys } from '../types'

const PANE = 'vibe-arcade'
const BEST_KEY = 'best-scores'
const IDS = ['snake', 'blocks', 'bricks', 'mines', 'merge']
const ALIASES: Record<string, string> = {
  menu: 'menu', tetris: 'blocks', 'тетрис': 'blocks', 'змейка': 'snake', breakout: 'bricks', 'арканоид': 'bricks',
  minesweeper: 'mines', 'сапер': 'mines', 'сапёр': 'mines', '2048': 'merge'
}

const cmd = atom({ plugin: 'vibe-arcade', key: 'cmd' } as const, { id: 'menu', n: 0 } as GameCmd)
const keys = atom({ plugin: 'vibe-arcade', key: 'keys' } as const, { n: 0, keys: [] } as GameKeys)
const claude = atom({ plugin: 'vibe-arcade', key: 'claude' } as const, { status: 'idle', n: 0 } as ClaudeState)
const best = atom({ plugin: 'vibe-arcade', key: 'best' } as const, {} as BestScores)

export const register: Register = (on, options) => {
  const pauseWhenDone = options.pauseWhenDone !== false
  const autoOpen = options.autoOpen === true
  let busySince = 0
  let isOpen = false

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'game',
      description: 'Play snake, blocks, bricks, mines or merge while Claude works',
      argumentHint: '[snake|blocks|bricks|mines|merge] [full]'
    })
    const stored = await $.store.get(BEST_KEY)
    if (stored && typeof stored === 'object') {
      await update($, best, b => ({ ...b, ...(stored as BestScores) }))
    }

    return next(e)
  })

  on('command.run', { command: 'game' }, async ($, e) => {
    const words = e.args.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const isFull = words.includes('full')
    const word = words.find(w => w !== 'full')
    const id = !word ? 'menu' : IDS.includes(word) ? word : ALIASES[word]
    if (!id) {
      return { text: `Unknown game "${word}". Pick one of: ${IDS.join(', ')}.` }
    }
    await update($, cmd, c => ({ id, n: c.n + 1 }))
    const opened = await $.ui.open({
      id: PANE,
      title: 'Vibe Arcade',
      focus: true,
      rows: 24,
      columns: 46,
      ...(isFull ? { placement: 'full' as const } : {})
    })
    isOpen = opened.isPlaced
    if (!opened.isPlaced) {
      return { text: 'Vibe Arcade needs a screen that shows panes: the terminal or the desktop app.' }
    }

    return { text: `✻ Vibe Arcade${id === 'menu' ? '' : `: ${id}`} is open. Arrows to play, p to pause, Esc back to the prompt.` }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    if (e.surface === 'mobile' || e.surface === 'vscode') {
      const { Text } = $.ui.resolve(e)

      return <Text dimColor>Vibe Arcade plays in the terminal and in the desktop app.</Text>
    }
    const { Box, Client } = $.ui.resolve(e)
    const props = {
      cmd: await read($, cmd),
      keys: await read($, keys),
      claude: await read($, claude),
      best: await read($, best),
      pauseWhenDone,
      cols: e.props.bodyColumns,
      isWidget: e.props.placement === 'widget',
      isFocused: e.props.isFocused
    }

    return (
      <Box flexDirection="column">
        <Client key="arcade" module="./arcade.ts" props={props} autoFocus />
      </Box>
    )
  })

  // In the terminal a key pressed in the pane reaches this hook first: hand it
  // to the game and keep it, so the arcade plays without a click. The engine
  // waits 50 ms at most before the key goes on to the prompt, so the key is
  // taken at once and handed over without waiting for the write.
  on('ui.key', { component: 'Pane', requestId: PANE }, ($, e, next) => {
    if (e.ctrl || e.meta || e.key === 'escape' || e.key === 'tab') {
      return next(e)
    }
    void update($, keys, k => ({ n: k.n + 1, keys: [...k.keys, { n: k.n + 1, key: e.key }].slice(-8) }))

    return {}
  })

  on('ui.message', async ($, e, next) => {
    const data = e.data as { best?: { id?: unknown; score?: unknown } } | null
    const won = data?.best
    if (won && typeof won.id === 'string' && IDS.includes(won.id) && typeof won.score === 'number') {
      const id = won.id, score = won.score
      const all = await update($, best, b => ({ ...b, [id]: Math.max(b[id] ?? 0, score) }))
      await $.store.set(BEST_KEY, all)
      $.ui.toast(`✻ New best in ${id}: ${score}`)
    }

    return next(e)
  })

  on('ui.close', { id: PANE }, ($, e, next) => {
    isOpen = false

    return next(e)
  })

  on('session.state', async ($, e, next) => {
    const was = (await read($, claude)).status
    if (e.status !== was) {
      const now = await $.clock.now()
      if (e.status === 'busy') busySince = now
      // A short busy spell (a slash command, a quick answer) is no reason to
      // stop the game; a long turn ending, or a question for the person, is.
      const secs = Math.round((now - busySince) / 1000)
      const isWorthTelling = was === 'busy' && (e.status === 'waiting' || secs >= 15)
      await update($, claude, c => ({ status: e.status, n: c.n + 1, notify: isWorthTelling }))
      if (e.status === 'busy' && autoOpen && !isOpen) {
        isOpen = (await $.ui.open({ id: PANE, title: 'Vibe Arcade', rows: 24, columns: 46 })).isPlaced
      }
      if (isWorthTelling && isOpen) {
        $.ui.toast(e.status === 'waiting'
          ? `● Claude needs your answer${pauseWhenDone ? ' · game paused' : ''}`
          : `✻ Claude finished in ${secs}s · back to work!`)
      }
    }

    return next(e)
  })
}
