# ✻ Vibe Arcade

Five little terminal games to play **while Claude Code works**: snake, falling blocks,
bricks, mines and 2048-style merge. They open in a pane beside the chat, in the
terminal (macOS, Linux, Windows cmd and PowerShell) and in the Claude desktop app. When a
long turn ends or Claude asks you something, the game pauses and tells you: back to work.

**Play it in the browser:** https://prunik-96.github.io/claude-game/

```
✻ Vibe Arcade  5 games for Claude Code
╭────────────────────────────────────────╮
│                                        │
│  ✻ Vibe Arcade                         │
│  something to do while Claude codes    │
│                                        │
│    1  snake                            │
│  ❯ 2  blocks         best 32           │
│    3  bricks                           │
│    4  mines                            │
│    5  merge                            │
│                                        │
│  stack falling blocks, clear lines     │
│                                        │
╰────────────────────────────────────────╯
pick a game
↑↓ choose · enter play · 1-5 quick start
✳ Claude is working… you play
```

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install vibe-arcade --marketplace prunik-96/claude-game
```

Answer `y` to add the marketplace, then pick a scope (user scope = every session).

From a shell:

```
claude plugin install vibe-arcade --marketplace prunik-96/claude-game
```

In the Claude desktop app: click **+** next to the prompt box, then **Plugins**,
**Add marketplace** with `prunik-96/claude-game`, then **Add plugin**. A plugin
installed from the terminal at the user scope shows up in the desktop app's Code tab too.

## Play

| Command | Game |
| --- | --- |
| `/game` | the menu: arrows and Enter, or 1-5 |
| `/game snake` | eat ✻ tokens, don't bite your tail |
| `/game blocks` | falling blocks, clear lines (`/game tetris` works too) |
| `/game bricks` | bounce the ball, break the wall |
| `/game mines` | open the safe cells, flag the hidden ✻ |
| `/game merge` | slide tiles, merge them up to 2048 |
| `/game snake full` | any game on the whole window instead of a side pane |

Keys: arrows (or WASD / hjkl) · Space: drop, launch, open · `f` flag · `p` pause ·
`r` restart · `q` menu · `Esc` back to the prompt (snake, blocks and bricks pause
while you type). In the terminal the pane has the keys as soon as it opens;
`ctrl+x tab` gives them back to it later. In the desktop app, click the board.

Best scores are kept across sessions.

## Options

Set them in the plugin's config menu (`/plugin`):

- **pauseWhenDone** (on): pause the game and tell you when Claude finishes a long
  turn (15 s or more) or needs your answer.
- **autoOpen** (off): open the arcade, without taking the keyboard, every time
  Claude starts working.

## How it is built

- `hooks/games.js`: the five game engines in plain JavaScript. Every game draws
  into a grid of character cells, shared by the plugin and the web page.
- `hooks/register.tsx`: the Claude Code hooks module: the `/game` command, the
  pane, keys, Claude's busy or idle state and best scores.
- `hooks/arcade.ts`: the part that runs in the pane and draws the grid.
- `index.html`: the web version for GitHub Pages.
- `tests/`: `claude plugin test .` runs them; `claude plugin validate .` checks the plugin.

To try a local copy: `claude --plugin-dir ./claude-game`.

## По-русски

Пять мини-игр, чтобы ленивому вайбкодеру было чем заняться, пока Claude пишет код:
змейка, тетрис (blocks), арканоид (bricks), сапёр (mines) и 2048 (merge).
Установка: `/plugin install vibe-arcade --marketplace prunik-96/claude-game`,
затем `/game` (или `/game тетрис`, `/game змейка`, `/game сапёр`). Когда Claude
закончил или задал вопрос, игра встаёт на паузу: пора проверять, что он там накодил.

---

Unofficial fan project, not made by or affiliated with Anthropic. MIT licensed.
