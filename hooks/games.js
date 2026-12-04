// Vibe Arcade: the five game engines and the arcade shell around them.
// Plain JavaScript with no DOM and no Node, so the same file runs inside the
// Claude Code plugin (a Client surface module) and on the web page.
// Every game draws into a Grid of character cells; each renderer paints it.

export const C = {
  bg: '#1b1a18', panel: '#232120', closed: '#34302d', dot: '#3a3632', line: '#3b3733',
  fg: '#ece8e3', muted: '#8d877f', dim: '#5a5550', ink: '#141312',
  acc: '#d97757', acc2: '#f0a07c', cream: '#fbe3cf', clay: '#8f4a33',
  ok: '#8cc084', err: '#e5675b', blue: '#7fa6d9', purple: '#c39bd3', yellow: '#e5c07b', teal: '#56b6c2'
}

export const SPIN = ['·', '✢', '✳', '✶', '✻', '✽', '✻', '✶', '✳', '✢']

const rnd = n => Math.floor(Math.random() * n)
const pick = a => a[rnd(a.length)]
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16))
export const mix = (a, b, t) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('')

export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' }

/* ---------- a grid of character cells ---------- */
export class Grid {
  constructor(cols, rows) { this.cols = cols; this.rows = rows; this.reset() }
  reset(bg = C.bg) {
    const n = this.cols * this.rows
    this.ch = new Array(n).fill(' '); this.fg = new Array(n).fill(C.fg); this.bg = new Array(n).fill(bg)
    return this
  }
  put(x, y, ch, fg, bg) {
    if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return
    const i = y * this.cols + x
    if (ch != null) this.ch[i] = ch
    if (fg) this.fg[i] = fg
    if (bg) this.bg[i] = bg
  }
  text(x, y, s, fg, bg) { [...String(s)].forEach((c, k) => this.put(x + k, y, c, fg, bg)) }
  fill(x, y, w, h, ch, fg, bg) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put(x + i, y + j, ch, fg, bg) }
  // Two characters make one square game cell.
  cell(x, y, bg, ch = '  ', fg) { this.put(x * 2, y, ch[0], fg, bg); this.put(x * 2 + 1, y, ch[1] ?? ' ', fg, bg) }
  // Each row as runs of text sharing one colour pair: what a renderer paints.
  runs() {
    const out = []
    for (let y = 0; y < this.rows; y++) {
      const row = []
      for (let x = 0; x < this.cols; x++) {
        const i = y * this.cols + x, last = row[row.length - 1]
        if (last && last.fg === this.fg[i] && last.bg === this.bg[i]) last.t += this.ch[i]
        else row.push({ t: this.ch[i], fg: this.fg[i], bg: this.bg[i] })
      }
      out.push(row)
    }
    return out
  }
}

// A centred box over a game: pause, game over, a win.
export function overlay(g, lines, border = C.acc) {
  const w = Math.min(g.cols, Math.max(...lines.map(l => [...l.t].length)) + 4)
  const h = Math.min(g.rows, lines.length + 2)
  const x0 = Math.floor((g.cols - w) / 2), y0 = Math.max(0, Math.floor((g.rows - h) / 2))
  g.fill(x0, y0, w, h, ' ', C.fg, C.ink)
  g.text(x0, y0, '╭' + '─'.repeat(w - 2) + '╮', border)
  g.text(x0, y0 + h - 1, '╰' + '─'.repeat(w - 2) + '╯', border)
  for (let j = 1; j < h - 1; j++) { g.put(x0, y0 + j, '│', border); g.put(x0 + w - 1, y0 + j, '│', border) }
  lines.slice(0, h - 2).forEach((l, j) => {
    const t = [...l.t].slice(0, w - 4).join('')
    g.text(x0 + Math.floor((w - [...t].length) / 2), y0 + 1 + j, t, l.fg || C.fg)
  })
}

/* ---------- snake ---------- */
class Snake {
  constructor() { this.id = 'snake'; this.W = 20; this.H = 13; this.g = new Grid(this.W * 2, this.H); this.reset() }
  reset() {
    const y = Math.floor(this.H / 2)
    this.body = [{ x: 5, y }, { x: 4, y }, { x: 3, y }]
    this.dir = 'right'; this.q = []; this.score = 0; this.over = false; this.won = false; this.why = ''
    this.placeFood()
  }
  placeFood() {
    const free = []
    for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) if (!this.body.some(p => p.x === x && p.y === y)) free.push({ x, y })
    this.food = free.length ? pick(free) : null
    if (!this.food) { this.over = true; this.won = true; this.why = 'ate the whole board' }
  }
  speed() { return Math.max(55, 130 - this.score * 2) }
  key(k) {
    if (!DIRS[k]) return false
    const last = this.q.length ? this.q[this.q.length - 1] : this.dir
    if (k === last || k === OPP[last] || this.q.length >= 3) return false
    this.q.push(k); return true
  }
  tick() {
    if (this.q.length) this.dir = this.q.shift()
    const [dx, dy] = DIRS[this.dir], h = this.body[0], x = h.x + dx, y = h.y + dy
    if (x < 0 || y < 0 || x >= this.W || y >= this.H) { this.over = true; this.why = 'hit the wall'; return }
    const eat = this.food && x === this.food.x && y === this.food.y
    const n = eat ? this.body.length : this.body.length - 1
    for (let i = 0; i < n; i++) if (this.body[i].x === x && this.body[i].y === y) { this.over = true; this.why = 'bit its own tail'; return }
    this.body.unshift({ x, y })
    if (eat) { this.score++; this.placeFood() } else this.body.pop()
  }
  hud() { return `${this.score} tokens · length ${this.body.length}` }
  draw() {
    const g = this.g.reset(C.bg)
    for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) g.put(x * 2, y, '·', C.dot)
    if (this.food) g.cell(this.food.x, this.food.y, null, '✻ ', C.cream)
    const n = this.body.length
    this.body.forEach((p, i) => g.cell(p.x, p.y, i === 0 ? C.acc2 : mix(C.acc, C.clay, n > 1 ? i / (n - 1) * 0.85 : 0)))
    const h = this.body[0]
    g.cell(h.x, h.y, null, this.over ? 'xx' : '••', C.ink)
    return g
  }
}

/* ---------- blocks: a falling-block puzzle ---------- */
const SHAPES = {
  I: { n: 4, cells: [[0, 1], [1, 1], [2, 1], [3, 1]], color: C.acc },
  O: { n: 2, cells: [[0, 0], [1, 0], [0, 1], [1, 1]], color: C.yellow },
  T: { n: 3, cells: [[1, 0], [0, 1], [1, 1], [2, 1]], color: C.purple },
  S: { n: 3, cells: [[1, 0], [2, 0], [0, 1], [1, 1]], color: C.ok },
  Z: { n: 3, cells: [[0, 0], [1, 0], [1, 1], [2, 1]], color: C.blue },
  J: { n: 3, cells: [[0, 0], [0, 1], [1, 1], [2, 1]], color: C.err },
  L: { n: 3, cells: [[2, 0], [0, 1], [1, 1], [2, 1]], color: C.teal }
}
const ROT = {}
for (const [t, s] of Object.entries(SHAPES)) {
  ROT[t] = [s.cells]
  for (let r = 1; r < 4; r++) ROT[t].push(ROT[t][r - 1].map(([x, y]) => [s.n - 1 - y, x]))
}

class Blocks {
  constructor() { this.id = 'blocks'; this.W = 10; this.H = 18; this.g = new Grid(this.W * 2 + 1 + 12, this.H); this.reset() }
  reset() {
    this.board = Array.from({ length: this.H }, () => new Array(this.W).fill(null))
    this.bag = []; this.score = 0; this.lines = 0; this.over = false; this.won = false; this.why = ''
    this.next = this.draw7(); this.spawn()
  }
  draw7() {
    if (!this.bag.length) { this.bag = Object.keys(SHAPES); for (let i = this.bag.length - 1; i > 0; i--) { const j = rnd(i + 1); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]] } }
    return this.bag.pop()
  }
  spawn() {
    const t = this.next; this.next = this.draw7()
    this.p = { t, r: 0, x: t === 'O' ? 4 : 3, y: t === 'I' ? -1 : 0 }
    if (!this.fits(this.p)) { this.over = true; this.why = 'the stack reached the top' }
  }
  cells(p) { return ROT[p.t][p.r].map(([x, y]) => [p.x + x, p.y + y]) }
  fits(p) { return this.cells(p).every(([x, y]) => x >= 0 && x < this.W && y < this.H && (y < 0 || !this.board[y][x])) }
  move(dx, dy) { const p = { ...this.p, x: this.p.x + dx, y: this.p.y + dy }; if (!this.fits(p)) return false; this.p = p; return true }
  rotate(dir) {
    const r = (this.p.r + dir + 4) % 4
    for (const k of [0, -1, 1, -2, 2]) { const p = { ...this.p, r, x: this.p.x + k }; if (this.fits(p)) { this.p = p; return true } }
    return false
  }
  level() { return Math.floor(this.lines / 8) + 1 }
  speed() { return Math.max(90, 650 - (this.level() - 1) * 60) }
  lock() {
    const color = SHAPES[this.p.t].color
    for (const [x, y] of this.cells(this.p)) {
      if (y < 0) { this.over = true; this.why = 'the stack reached the top'; return }
      this.board[y][x] = color
    }
    const kept = this.board.filter(row => row.some(c => !c)), cleared = this.H - kept.length
    if (cleared) {
      this.board = [...Array.from({ length: cleared }, () => new Array(this.W).fill(null)), ...kept]
      this.score += [0, 100, 300, 500, 800][cleared] * this.level(); this.lines += cleared
    }
    this.spawn()
  }
  key(k) {
    if (k === 'left') return this.move(-1, 0)
    if (k === 'right') return this.move(1, 0)
    if (k === 'up') return this.rotate(1)
    if (k === 'alt' || k === 'alt2') return this.rotate(-1)
    if (k === 'down') { if (this.move(0, 1)) this.score += 1; else this.lock(); return true }
    if (k === 'act') { let n = 0; while (this.move(0, 1)) n++; this.score += n * 2; this.lock(); return true }
    return false
  }
  tick() { if (!this.move(0, 1)) this.lock() }
  hud() { return `score ${this.score} · lines ${this.lines} · level ${this.level()}` }
  draw() {
    const g = this.g.reset(C.bg), ox = 0
    for (let y = 0; y < this.H; y++) {
      g.put(this.W * 2, y, '│', C.line)
      for (let x = 0; x < this.W; x++) {
        const c = this.board[y][x]
        if (c) { g.put(ox + x * 2, y, ' ', null, c); g.put(ox + x * 2 + 1, y, ' ', null, c) }
        else g.put(ox + x * 2, y, '·', C.dot)
      }
    }
    if (!this.over) {
      const ghost = { ...this.p }
      while (this.fits({ ...ghost, y: ghost.y + 1 })) ghost.y++
      const color = SHAPES[this.p.t].color
      for (const [x, y] of this.cells(ghost)) if (y >= 0) g.text(ox + x * 2, y, '░░', mix(color, C.bg, 0.45))
      for (const [x, y] of this.cells(this.p)) if (y >= 0) { g.put(ox + x * 2, y, ' ', null, color); g.put(ox + x * 2 + 1, y, ' ', null, color) }
    }
    const sx = this.W * 2 + 3
    g.text(sx, 0, 'next', C.muted)
    for (const [x, y] of ROT[this.next][0]) { g.put(sx + x * 2, 2 + y - (this.next === 'I' ? 1 : 0), ' ', null, SHAPES[this.next].color); g.put(sx + x * 2 + 1, 2 + y - (this.next === 'I' ? 1 : 0), ' ', null, SHAPES[this.next].color) }
    const stat = [['score', this.score], ['lines', this.lines], ['level', this.level()]]
    stat.forEach(([k, v], i) => { g.text(sx, 6 + i * 3, k, C.muted); g.text(sx, 7 + i * 3, String(v), C.fg) })
    return g
  }
}

/* ---------- bricks: bounce a ball, break the wall ---------- */
const BRICK_COLORS = [C.err, C.acc, C.yellow, C.ok, C.blue, C.purple]
class Bricks {
  constructor() { this.id = 'bricks'; this.W = 34; this.H = 16; this.g = new Grid(this.W, this.H); this.reset() }
  reset() { this.score = 0; this.lives = 3; this.over = false; this.won = false; this.why = ''; this.build(1) }
  build(level) {
    this.lvl = level; this.rowsN = Math.min(6, 3 + level)
    this.br = new Map()
    for (let r = 0; r < this.rowsN; r++) for (let c = 0; c < 8; c++) this.br.set(r * 8 + c, BRICK_COLORS[r % BRICK_COLORS.length])
    this.pw = 7; this.px = Math.floor((this.W - this.pw) / 2); this.stick()
  }
  stick() { this.stuck = true; this.bx = this.px + Math.floor(this.pw / 2); this.by = this.H - 2; this.dx = pick([-1, 1]); this.dy = -1 }
  brickAt(x, y) {
    const r = y - 2, c = Math.floor((x - 1) / 4)
    if (x < 1 || r < 0 || r >= this.rowsN || c < 0 || c > 7) return -1
    const id = r * 8 + c
    return this.br.has(id) ? id : -1
  }
  hit(id) { const r = Math.floor(id / 8); this.br.delete(id); this.score += 10 * (this.rowsN - r) }
  speed() { return Math.max(38, 78 - (this.lvl - 1) * 8) }
  key(k) {
    if (k === 'left' || k === 'right') {
      this.px = Math.max(0, Math.min(this.W - this.pw, this.px + (k === 'left' ? -2 : 2)))
      if (this.stuck) this.bx = this.px + Math.floor(this.pw / 2)
      return true
    }
    if ((k === 'act' || k === 'up') && this.stuck) { this.stuck = false; return true }
    return false
  }
  tick() {
    if (this.stuck) return
    if (this.bx + this.dx < 0 || this.bx + this.dx >= this.W) this.dx = -this.dx
    if (this.by + this.dy < 0) this.dy = -this.dy
    let id = this.brickAt(this.bx, this.by + this.dy)
    if (id >= 0) { this.hit(id); this.dy = -this.dy }
    else if ((id = this.brickAt(this.bx + this.dx, this.by)) >= 0) { this.hit(id); this.dx = -this.dx }
    else if ((id = this.brickAt(this.bx + this.dx, this.by + this.dy)) >= 0) { this.hit(id); this.dx = -this.dx; this.dy = -this.dy }
    const nx = this.bx + this.dx, ny = this.by + this.dy
    if (ny === this.H - 1 && this.dy > 0 && nx >= this.px - 1 && nx <= this.px + this.pw) {
      const rel = (nx - this.px) / (this.pw - 1)
      this.dy = -1; if (rel < 0.35) this.dx = -1; else if (rel > 0.65) this.dx = 1
      if (this.bx + this.dx < 0 || this.bx + this.dx >= this.W) this.dx = -this.dx
    } else { this.bx = Math.max(0, Math.min(this.W - 1, nx)); this.by = ny }
    if (this.by >= this.H) {
      this.lives--
      if (this.lives <= 0) { this.over = true; this.why = 'the ball got away'; this.by = this.H - 1 } else this.stick()
      return
    }
    if (!this.br.size) { this.score += 50 * this.lvl; this.build(this.lvl + 1) }
  }
  hud() { return `score ${this.score} · lives ${'●'.repeat(Math.max(0, this.lives))}${'○'.repeat(Math.max(0, 3 - this.lives))} · level ${this.lvl}` }
  draw() {
    const g = this.g.reset(C.bg)
    for (const [id, color] of this.br) { const r = Math.floor(id / 8), c = id % 8; g.fill(1 + c * 4, 2 + r, 3, 1, ' ', null, color) }
    g.fill(this.px, this.H - 1, this.pw, 1, ' ', null, C.acc2)
    if (this.by < this.H) g.put(this.bx, this.by, '●', C.cream)
    if (this.stuck && !this.over) g.text(Math.floor((this.W - 15) / 2), this.H - 4, 'space to launch', C.muted)
    return g
  }
}

/* ---------- mines: open the safe cells ---------- */
const NUM_COLORS = [C.fg, C.blue, C.ok, C.err, C.purple, C.yellow, C.teal, C.fg, C.muted]
class Mines {
  constructor() { this.id = 'mines'; this.W = 12; this.H = 9; this.M = 14; this.g = new Grid(this.W * 3, this.H); this.reset() }
  reset() {
    this.cells = Array.from({ length: this.W * this.H }, () => ({ mine: false, open: false, flag: false, n: 0 }))
    this.cx = Math.floor(this.W / 2); this.cy = Math.floor(this.H / 2)
    this.started = false; this.time = 0; this.score = 0; this.over = false; this.won = false; this.why = ''
  }
  at(x, y) { return x >= 0 && y >= 0 && x < this.W && y < this.H ? this.cells[y * this.W + x] : null }
  around(x, y) { const out = []; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (i || j) { const c = this.at(x + i, y + j); if (c) out.push([x + i, y + j, c]) } return out }
  lay(sx, sy) {
    const spots = []
    for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) if (Math.abs(x - sx) > 1 || Math.abs(y - sy) > 1) spots.push([x, y])
    for (let k = 0; k < this.M && spots.length; k++) { const [x, y] = spots.splice(rnd(spots.length), 1)[0]; this.at(x, y).mine = true }
    for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) this.at(x, y).n = this.around(x, y).filter(([, , c]) => c.mine).length
    this.started = true
  }
  open(x, y) {
    if (!this.started) this.lay(x, y)
    const stack = [[x, y]]
    while (stack.length) {
      const [cx, cy] = stack.pop(), c = this.at(cx, cy)
      if (!c || c.open || c.flag) continue
      c.open = true
      if (c.mine) { this.over = true; this.why = 'opened a hidden ✻'; for (const m of this.cells) if (m.mine) m.open = true; return }
      this.score++
      if (c.n === 0) for (const [nx, ny] of this.around(cx, cy)) stack.push([nx, ny])
    }
    if (this.score === this.W * this.H - this.M) { this.over = true; this.won = true; this.why = 'cleared the field'; this.score += Math.max(0, 300 - this.time) }
  }
  speed() { return this.started && !this.over ? 1000 : 0 }
  tick() { this.time++ }
  key(k) {
    if (DIRS[k]) { this.cx = Math.max(0, Math.min(this.W - 1, this.cx + DIRS[k][0])); this.cy = Math.max(0, Math.min(this.H - 1, this.cy + DIRS[k][1])); return true }
    const c = this.at(this.cx, this.cy)
    if (k === 'alt' || k === 'alt2') { if (!c.open) c.flag = !c.flag; return true }
    if (k === 'act') {
      if (!c.open) this.open(this.cx, this.cy)
      else if (c.n > 0) {
        const near = this.around(this.cx, this.cy)
        if (near.filter(([, , n]) => n.flag).length === c.n) for (const [x, y] of near) { this.open(x, y); if (this.over) break }
      }
      return true
    }
    return false
  }
  hud() { return `✻ ${this.M - this.cells.filter(c => c.flag).length} left · ${this.time}s · opened ${Math.min(this.score, this.W * this.H - this.M)}` }
  draw() {
    const g = this.g.reset(C.bg)
    for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) {
      const c = this.at(x, y), x0 = x * 3
      let t = ' · ', fg = C.dim, bg = C.closed
      if (c.open && c.mine) { t = ' ✻ '; fg = C.err; bg = C.bg }
      else if (c.open) { t = c.n ? ` ${c.n} ` : '   '; fg = NUM_COLORS[c.n]; bg = C.bg }
      else if (c.flag) { t = ' ▲ '; fg = C.acc }
      g.text(x0, y, t, fg, bg)
      if (x === this.cx && y === this.cy && !this.over) { g.put(x0, y, '[', C.cream, mix(bg, C.cream, 0.12)); g.put(x0 + 1, y, null, null, mix(bg, C.cream, 0.12)); g.put(x0 + 2, y, ']', C.cream, mix(bg, C.cream, 0.12)) }
    }
    return g
  }
}

/* ---------- merge: slide and merge the tiles ---------- */
const TILE = { 2: '#efe6dc', 4: '#f3d9c0', 8: '#f0a07c', 16: '#e88a5f', 32: '#d97757', 64: '#c8613f', 128: '#e5c07b', 256: '#d9b15a', 512: '#c9a13f', 1024: '#c39bd3', 2048: '#a77bd0' }
class Merge {
  constructor() { this.id = 'merge'; this.N = 4; this.TW = 6; this.TH = 3; this.g = new Grid(this.N * this.TW + this.N + 1, this.N * this.TH + this.N + 1); this.reset() }
  reset() {
    this.b = new Array(this.N * this.N).fill(0); this.score = 0; this.over = false; this.won = false; this.reached = false; this.why = ''
    this.add(); this.add()
  }
  add() { const e = []; this.b.forEach((v, i) => { if (!v) e.push(i) }); if (e.length) this.b[pick(e)] = Math.random() < 0.9 ? 2 : 4 }
  line(i, k, dir) { // index of the k-th tile of line i, read toward `dir`
    const N = this.N
    if (dir === 'left') return i * N + k
    if (dir === 'right') return i * N + (N - 1 - k)
    if (dir === 'up') return k * N + i
    return (N - 1 - k) * N + i
  }
  slide(dir) {
    let moved = false
    for (let i = 0; i < this.N; i++) {
      const idx = Array.from({ length: this.N }, (_, k) => this.line(i, k, dir))
      const vals = idx.map(j => this.b[j]).filter(Boolean), out = []
      for (let k = 0; k < vals.length; k++) {
        if (vals[k] === vals[k + 1]) { out.push(vals[k] * 2); this.score += vals[k] * 2; if (vals[k] * 2 >= 2048) this.reached = true; k++ }
        else out.push(vals[k])
      }
      idx.forEach((j, k) => { const v = out[k] || 0; if (this.b[j] !== v) moved = true; this.b[j] = v })
    }
    return moved
  }
  canMove() {
    const N = this.N
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const v = this.b[y * N + x]
      if (!v || (x < N - 1 && v === this.b[y * N + x + 1]) || (y < N - 1 && v === this.b[(y + 1) * N + x])) return true
    }
    return false
  }
  speed() { return 0 }
  tick() {}
  key(k) {
    if (!DIRS[k]) return false
    if (!this.slide(k)) return false
    this.add()
    if (this.reached && !this.won) this.won = true
    if (!this.canMove()) { this.over = true; this.why = 'no moves left' }
    return true
  }
  hud() { return `score ${this.score} · top tile ${Math.max(...this.b)}` }
  draw() {
    const g = this.g.reset(C.panel)
    for (let y = 0; y < this.N; y++) for (let x = 0; x < this.N; x++) {
      const v = this.b[y * this.N + x], x0 = 1 + x * (this.TW + 1), y0 = 1 + y * (this.TH + 1)
      const bg = v ? (TILE[v] || C.blue) : C.closed
      g.fill(x0, y0, this.TW, this.TH, ' ', null, bg)
      if (v) { const s = String(v); g.text(x0 + Math.floor((this.TW - s.length) / 2), y0 + 1, s, v <= 8 ? C.ink : '#fff8f0') }
    }
    return g
  }
}

/* ---------- the arcade: menu, pause, scores, Claude's state ---------- */
export const GAMES = [
  { id: 'snake', name: 'snake', live: true, blurb: "eat ✻ tokens, don't bite your tail", help: '←↑↓→ steer', make: () => new Snake() },
  { id: 'blocks', name: 'blocks', live: true, blurb: 'stack falling blocks, clear lines', help: '←→ move  ↑ rotate  ↓ soft  space drop', make: () => new Blocks() },
  { id: 'bricks', name: 'bricks', live: true, blurb: 'bounce the ball, break the wall', help: '←→ paddle  space launch', make: () => new Bricks() },
  { id: 'mines', name: 'mines', blurb: 'open safe cells, flag the hidden ✻', help: '←↑↓→ move  space open  f flag', make: () => new Mines() },
  { id: 'merge', name: 'merge', blurb: 'slide tiles, merge them up to 2048', help: '←↑↓→ slide', make: () => new Merge() }
]

const KEYMAP = {
  up: 'up', down: 'down', left: 'left', right: 'right', arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right', k: 'up', j: 'down', h: 'left', l: 'right',
  ц: 'up', ы: 'down', ф: 'left', в: 'right',
  ' ': 'act', space: 'act', return: 'enter', enter: 'enter', escape: 'esc', esc: 'esc', backspace: 'back', tab: 'tab',
  p: 'pause', з: 'pause', r: 'restart', к: 'restart', q: 'menu', й: 'menu', m: 'menu', ь: 'menu',
  f: 'alt', а: 'alt', x: 'alt', ч: 'alt', z: 'alt2', я: 'alt2'
}
export function normKey(raw) {
  const key = typeof raw === 'string' ? raw : raw && raw.key
  if (!key || (typeof raw === 'object' && (raw.ctrl || raw.meta))) return null
  const k = key.length === 1 ? key.toLowerCase() : key.toLowerCase()
  if (/^[1-9]$/.test(k)) return 'n' + k
  return KEYMAP[k] || null
}

export class Arcade {
  constructor(opts = {}) {
    this.best = { ...(opts.best || {}) }
    this.onBest = opts.onBest || null
    this.pauseWhenDone = opts.pauseWhenDone !== false
    this.view = 'menu'; this.sel = 0; this.game = null; this.paused = false; this.acc = 0
    this.claude = 'idle'; this.note = ''; this.clock = 0; this.v = 0
    this.menuGrid = new Grid(40, 13)
  }
  meta(id = this.game && this.game.id) { return GAMES.find(g => g.id === id) }
  // A game that needs reflexes, so it stops when the person looks away.
  isLive() { return this.running() && !!this.meta().live }
  pause() { if (this.isLive()) { this.paused = 'you'; this.v++; return true } return false }
  start(id) {
    const i = GAMES.findIndex(g => g.id === id)
    if (i < 0) return false
    this.sel = i; this.game = GAMES[i].make(); this.view = 'game'; this.paused = false; this.acc = 0; this.reported = false; this.v++
    return true
  }
  menu() { this.view = 'menu'; this.game = null; this.paused = false; this.v++ }
  running() { return this.view === 'game' && !!this.game && !this.game.over && !this.paused }
  setClaude(status, notify = true) {
    const was = this.claude
    if (status === was) return
    this.claude = status
    if (status === 'busy') this.note = ''
    else if (was === 'busy' && notify) {
      this.note = status === 'waiting' ? 'Claude needs your answer' : 'Claude is done · go review'
      if (this.pauseWhenDone && this.running()) this.paused = 'claude'
    }
    this.v++
  }
  key(raw) {
    const k = normKey(raw)
    if (!k) return false
    this.v++
    if (this.view === 'menu') {
      if (k === 'up' || k === 'left') this.sel = (this.sel + GAMES.length - 1) % GAMES.length
      else if (k === 'down' || k === 'tab' || k === 'right') this.sel = (this.sel + 1) % GAMES.length
      else if (k === 'enter' || k === 'act') this.start(GAMES[this.sel].id)
      else if (k[0] === 'n' && GAMES[+k.slice(1) - 1]) this.start(GAMES[+k.slice(1) - 1].id)
      else { this.v--; return false }
      return true
    }
    const g = this.game
    if (k === 'menu' || k === 'back') { this.menu(); return true }
    if (k === 'restart') { this.start(g.id); return true }
    if (g.over) { if (k === 'enter' || k === 'act') { this.start(g.id); return true } this.v--; return false }
    if (k === 'pause' || k === 'esc') { this.paused = this.paused ? false : 'you'; return true }
    if (this.paused) {
      if (k === 'enter' || k === 'act') { this.paused = false; return true }
      if (!DIRS[k]) { this.v--; return false }
      this.paused = false
    }
    g.key(k === 'enter' ? 'act' : k)
    this.settle()
    return true
  }
  tick(dt) {
    this.clock += dt
    if (!this.running()) return false
    const ms = this.game.speed()
    if (!ms) return false
    this.acc += Math.min(dt, 250)
    let moved = false
    while (this.acc >= ms && this.running()) { this.acc -= ms; this.game.tick(); moved = true }
    if (moved) { this.settle(); this.v++ }
    return moved
  }
  settle() {
    const g = this.game
    if (!g || !g.over || this.reported) return
    this.reported = true
    if (g.score > (this.best[g.id] || 0)) { this.best[g.id] = g.score; g.newBest = true; if (this.onBest) this.onBest(g.id, g.score) }
  }
  spinner() { return SPIN[Math.floor(this.clock / 120) % SPIN.length] }
  banner() {
    if (this.claude === 'busy') return { text: `${this.spinner()} Claude is working… you play`, fg: C.acc }
    if (this.note) return { text: `● ${this.note}`, fg: C.ok }
    return { text: 'Claude is idle · send a prompt, then play while it works', fg: C.dim }
  }
  drawMenu() {
    const g = this.menuGrid.reset(C.bg)
    g.text(2, 1, '✻', C.acc); g.text(4, 1, 'Vibe Arcade', C.fg)
    g.text(2, 2, 'something to do while Claude codes', C.muted)
    GAMES.forEach((m, i) => {
      const on = i === this.sel, y = 4 + i
      g.text(2, y, on ? '❯' : ' ', C.acc)
      g.text(4, y, `${i + 1}  ${m.name}`, on ? C.acc2 : C.fg)
      const best = this.best[m.id]
      if (best) g.text(22, y, `best ${best}`, on ? C.muted : C.dim)
    })
    g.text(2, 10, this.meta(GAMES[this.sel].id).blurb, C.muted)
    return g
  }
  frame() {
    if (this.view === 'menu') return { title: 'Vibe Arcade', grid: this.drawMenu(), hud: 'pick a game', help: '↑↓ choose · enter play · 1-5 quick start', keys: 'esc back to the prompt', banner: this.banner() }
    const g = this.game, m = this.meta(), grid = g.draw()
    if (g.over) {
      overlay(grid, [
        { t: g.won ? `✻ ${g.why}` : `● ${g.why}`, fg: g.won ? C.ok : C.err },
        { t: `score ${g.score}`, fg: C.fg },
        { t: g.newBest ? '✻ new best!' : `best ${this.best[g.id] || 0}`, fg: g.newBest ? C.ok : C.muted },
        { t: 'enter: again · q: menu', fg: C.muted }
      ], g.won ? C.ok : C.err)
    } else if (this.paused) {
      overlay(grid, this.paused === 'claude'
        ? [{ t: `● ${this.note || 'Claude needs you'}`, fg: C.ok }, { t: 'enter to resume', fg: C.muted }]
        : [{ t: '⎿ Interrupted by user', fg: C.err }, { t: 'enter or p to resume', fg: C.muted }])
    } else if (g.won && g.id === 'merge') {
      grid.text(1, 0, ' ✻ 2048! keep going ', C.ink, C.ok)
    }
    return { title: m.name, grid, hud: g.hud(), help: m.help, keys: 'p pause · r restart · q menu · esc prompt', banner: this.banner() }
  }
}
