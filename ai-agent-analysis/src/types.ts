export type AgentState = 'loading' | 'ready' | 'working' | 'waiting' | 'exited';

export type OutputFormat = 'raw' | 'text' | 'html';

export interface AgentResult {
  exitCode: number;
  /** Processed output from xterm buffer (handles cursor movements, clear screen, etc.) */
  output: string;
  /** Raw output with ANSI sequences preserved (complete history) */
  rawOutput: string;
  /** HTML formatted output with ANSI codes converted to styled HTML */
  htmlOutput?: string;
}

export interface AgentHooks {
  onReady?: () => void;
  onOutput?: (data: string) => void;
  onWaiting?: () => void;
  onExit?: (result: AgentResult) => void;
}

export interface AgentOptions extends AgentHooks {
  provider: string;
  args?: string[];
  cwd?: string;
  env?: Record<string, string>;
  cols?: number;
  rows?: number;
  scrollback?: number;
  outputFormat?: OutputFormat;
}

export interface AgentSession {
  send(input: string): void;
  /** Write raw data to PTY without modification */
  write(data: string): void;
  exit(): void;
  /** Get processed output from xterm buffer */
  getOutput(): string;
  /** Get raw output with ANSI sequences (complete history) */
  getRawOutput(): string;
  /** Get HTML formatted output with ANSI codes converted to styled HTML */
  getHtmlOutput(): string;
  readonly state: AgentState;
  readonly pid: number;
}
