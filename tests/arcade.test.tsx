import { expect, mock, test } from 'claude-code/testing'

const PANE = {
  plugin: 'vibe-arcade',
  component: 'Pane',
  requestId: 'vibe-arcade',
  props: {
    title: 'Vibe Arcade',
    isFocused: true,
    bodyColumns: 46,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 24 },
    view: {}
  }
} as const

const shown = async (ui: { findAll: (q: { type?: string; text?: string | RegExp; in?: string }) => Promise<{ text?: string }[]> }) =>
  (await ui.findAll({ type: 'Text', in: 'arcade' })).map(t => t.text ?? '').join('\n')

test('the menu draws and a game starts from it, on terminal and desktop', async ($, on) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'game' } }))
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect(await shown(ui)).toContain('Vibe Arcade')
    expect(await shown(ui)).toContain('1  snake')
    await ui.key({ key: 'down', in: 'arcade' })
    await ui.key({ key: 'return', in: 'arcade' })
    expect(await shown(ui)).toContain('lines 0')
    await ui.advance(2000)
    expect(await shown(ui)).toContain('level 1')
    await ui.key({ key: 'q', in: 'arcade' })
    expect(await shown(ui)).toContain('pick a game')
    await ui.unmount()
  }
})

test('/game snake opens the pane on snake, and p pauses it', async ($, on) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'game' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const run = (args: string) => $.command.run({ command: 'game', args, origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 120 } })
  const ran = await run('snake')
  expect(ran.text).toContain('snake')

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await shown(ui)).toContain('0 tokens')
  await ui.key({ key: 'p', in: 'arcade' })
  expect(await shown(ui)).toContain('Interrupted by user')
  await ui.key({ key: 'p', in: 'arcade' })
  expect(await shown(ui)).not.toContain('Interrupted by user')
  await ui.unmount()

  const bad = await run('chess')
  expect(bad.text).toContain('Unknown game')
})

test('Claude finishing a long turn pauses the game and says so', async ($, on) => {
  const clock = mock.clock(on)
  on('session.state', (_, e) => ({ status: e.status }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'game' } }))
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.key({ key: '2', in: 'arcade' })
  await $.session.state({ status: 'busy' })
  expect(await shown(ui)).toContain('Claude is working')
  await $.session.state({ status: 'idle' })
  expect(await shown(ui)).not.toContain('go review')
  await $.session.state({ status: 'busy' })
  await clock.advance(20000)
  await $.session.state({ status: 'idle' })
  expect(await shown(ui)).toContain('go review')
  expect(await shown(ui)).toContain('enter to resume')
  await ui.unmount()
})

test('a new best score is kept in the store', async ($, on) => {
  const saved: unknown[] = []
  on('store.set', (_, e) => { saved.push(e.value); return { value: undefined } })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'game' } }))
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.post({ best: { id: 'snake', score: 7 } })
  expect(saved.at(-1)).toEqual({ snake: 7 })
  expect(await shown(ui)).toContain('best 7')
  await ui.unmount()
})

test('Esc to the prompt pauses a game of reflexes, not a puzzle', async ($, on) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'game' } }))
  for (const [id, n, paused] of [['snake', '1', true], ['mines', '4', false]] as const) {
    const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
    await ui.key({ key: n, in: 'arcade' })
    expect(await shown(ui)).toContain(id)
    await ui.redraw({ ...PANE.props, isFocused: false })
    expect((await shown(ui)).includes('Interrupted by user')).toBe(paused)
    await ui.unmount()
  }
})

test('a game of reflexes waits while the window is elsewhere', async ($, on) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'game' } }))
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.key({ key: '3', in: 'arcade' })
  await ui.setWindowFocused(false)
  await ui.advance(100)
  expect(await shown(ui)).toContain('Interrupted by user')
  await ui.unmount()
})
