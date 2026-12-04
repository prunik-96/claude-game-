export type GameCmd = { id: string; n: number }
export type GameKey = { n: number; key: string }
export type GameKeys = { n: number; keys: GameKey[] }
export type ClaudeStatus = 'busy' | 'waiting' | 'idle'
export type ClaudeState = { status: ClaudeStatus; n: number; notify?: boolean }
export type BestScores = Record<string, number>

declare module 'claude-code' {
  interface PluginState {
    'vibe-arcade': {
      cmd: GameCmd
      keys: GameKeys
      claude: ClaudeState
      best: BestScores
    }
  }
}
