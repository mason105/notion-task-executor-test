import { createPtySession } from '../execution/pty';
import { createTerminalSession } from '../execution/terminal';
import { loadConfig, loadProviderEnv } from './config';
import { getProvider } from './providers';
import { AgentOptions, AgentResult, AgentSession, AgentState } from '../types';
import { wrapXtermHtmlDocument } from '../utils/ansi-renderer';

const DEFAULT_COLS = 120;
const DEFAULT_ROWS = 40;
const DEFAULT_SCROLLBACK = 10000;
const WAITING_IDLE_MS = 2000; // 2 seconds - Claude needs time to process and start responding

export async function createAgentSession(options: AgentOptions): Promise<AgentSession> {
  const config = await loadConfig();
  const provider = getProvider(options.provider, config);

  if (!provider) {
    throw new Error(`未知的 provider: ${options.provider}`);
  }
  if (provider.enabled === false) {
    throw new Error(`provider ${options.provider} 已被禁用`);
  }

  const cols = options.cols ?? DEFAULT_COLS;
  const rows = options.rows ?? DEFAULT_ROWS;
  const scrollback = options.scrollback ?? DEFAULT_SCROLLBACK;
  const terminal = createTerminalSession({ cols, rows, scrollback });

  const providerEnv = await loadProviderEnv(provider, config, options.env);
  const args = [
    ...(config.defaults?.common_args ?? []),
    ...(provider.defaultArgs ?? []),
    ...(options.args ?? []),
  ];

  let state: AgentState = 'loading';
  let waitingTimer: NodeJS.Timeout | null = null;

  // Filter out undefined values from environment
  const cleanEnv: Record<string, string> = {};
  const mergedEnv = { ...process.env, ...providerEnv };
  for (const [key, value] of Object.entries(mergedEnv)) {
    if (value !== undefined) {
      cleanEnv[key] = value;
    }
  }

  const pty = createPtySession(provider.command, args, {
    cols,
    rows,
    cwd: options.cwd,
    env: cleanEnv,
  });

  const scheduleWaiting = () => {
    if (waitingTimer) clearTimeout(waitingTimer);
    waitingTimer = setTimeout(() => {
      if (state === 'exited') return;
      state = 'waiting';
      options.onWaiting?.();
    }, WAITING_IDLE_MS);
  };

  pty.onData((data) => {
    terminal.write(data);
    if (state === 'loading') {
      state = 'ready';
      options.onReady?.();
    } else if (state === 'working') {
      // 等待输出稳定后进入 waiting
      scheduleWaiting();
    }
    options.onOutput?.(data);
  });

  pty.onExit((e) => {
    if (waitingTimer) clearTimeout(waitingTimer);
    state = 'exited';
    const result: AgentResult = {
      exitCode: e.exitCode,
      output: terminal.getOutput(),
      rawOutput: terminal.getRawOutput(),
      htmlOutput: wrapXtermHtmlDocument(terminal.getHtmlOutput()),
    };
    options.onExit?.(result);
  });

  const session: AgentSession = {
    send: (input: string) => {
      if (state === 'exited') return;
      state = 'working';
      if (waitingTimer) {
        clearTimeout(waitingTimer);
        waitingTimer = null;
      }
      // Use \r (carriage return) to simulate pressing Enter in PTY
      // Strip any existing line endings and add \r
      const cleanInput = input.replace(/[\r\n]+$/, '');
      pty.write(`${cleanInput}\r`);
    },
    write: (data: string) => {
      if (state === 'exited') return;
      state = 'working';
      if (waitingTimer) {
        clearTimeout(waitingTimer);
        waitingTimer = null;
      }
      // Raw write - no modification
      pty.write(data);
    },
    exit: () => {
      if (state === 'exited') return;
      state = 'exited';
      pty.kill();
    },
    getOutput: () => terminal.getOutput(),
    getRawOutput: () => terminal.getRawOutput(),
    getHtmlOutput: () => wrapXtermHtmlDocument(terminal.getHtmlOutput()),
    get state() {
      return state;
    },
    get pid() {
      return pty.pid;
    },
  };

  return session;
}
