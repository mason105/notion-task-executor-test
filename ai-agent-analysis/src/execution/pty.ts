import * as ptyModule from 'node-pty';
import type { IPty } from 'node-pty';

// Handle both ESM and CJS module systems
const pty = (ptyModule as any).default || ptyModule;

export interface PtySession {
  pid: number;
  write(data: string): void;
  resize(cols: number, rows: number): void;
  kill(): void;
  onData(handler: (data: string) => void): void;
  onExit(handler: (e: { exitCode: number; signal?: number }) => void): void;
}

interface PtyOptions {
  cols: number;
  rows: number;
  cwd?: string;
  env: Record<string, string>;
}

export function createPtySession(command: string, args: string[], options: PtyOptions): PtySession {
  const instance: IPty = pty.spawn(command, args, {
    name: 'xterm-color',
    cols: options.cols,
    rows: options.rows,
    cwd: options.cwd ?? process.cwd(),
    env: options.env,
  });

  return {
    pid: instance.pid,
    write: (data: string) => instance.write(data),
    resize: (cols: number, rows: number) => instance.resize(cols, rows),
    kill: () => instance.kill(),
    onData: (handler: (data: string) => void) => instance.onData(handler),
    onExit: (handler: (e: { exitCode: number; signal?: number }) => void) => instance.onExit(handler),
  };
}
