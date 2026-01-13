import { Terminal } from '@xterm/headless';
import { SerializeAddon } from '@xterm/addon-serialize';

interface TerminalOptions {
  cols: number;
  rows: number;
  scrollback: number;
}

export interface TerminalSession {
  write(data: string): void;
  resize(cols: number, rows: number): void;
  getOutput(): string;
  getRawOutput(): string;
  getHtmlOutput(): string;
}

/**
 * Read text content from xterm buffer
 * Handles cursor movements, clear screen, etc. correctly
 */
function readBufferText(term: Terminal): string {
  const buffer = term.buffer.active;
  const lines: string[] = [];

  for (let i = 0; i < buffer.length; i++) {
    const line = buffer.getLine(i);
    if (line) {
      // translateToString(true) trims trailing whitespace
      lines.push(line.translateToString(true));
    }
  }

  // Join lines and trim trailing empty lines
  let result = lines.join('\n');
  result = result.replace(/\s+$/, '');

  return result;
}

export function createTerminalSession(options: TerminalOptions): TerminalSession {
  const term = new Terminal({
    cols: options.cols,
    rows: options.rows,
    scrollback: options.scrollback,
    convertEol: true,
    allowProposedApi: true,  // Required for buffer.getLine() API
  });

  // Load the SerializeAddon for HTML output
  const serializeAddon = new SerializeAddon();
  term.loadAddon(serializeAddon);

  let rawBuffer = '';
  let cachedOutput = '';
  let outputDirty = true;

  return {
    write: (data: string) => {
      rawBuffer += data;
      outputDirty = true;

      // Synchronous write - xterm processes data immediately
      term.write(data);
    },
    resize: (cols: number, rows: number) => {
      term.resize(cols, rows);
      outputDirty = true;
    },
    /**
     * 获取清理后的输出
     * 通过读取 xterm 的 buffer 获取正确处理了所有 ANSI 序列后的纯文本
     * 包括光标移动、清屏、覆盖行等操作
     */
    getOutput: () => {
      if (outputDirty) {
        try {
          cachedOutput = readBufferText(term);
          outputDirty = false;
        } catch (err) {
          // Fallback: if xterm buffer read fails, return raw buffer
          // This can happen due to xterm-headless bugs in some Node.js versions
          console.warn('Terminal.getOutput(): xterm buffer read failed:', (err as Error).message);
          cachedOutput = rawBuffer;
        }
      }
      return cachedOutput;
    },
    /**
     * 获取原始输出（包含 ANSI 控制字符）
     */
    getRawOutput: () => rawBuffer,
    /**
     * 获取 HTML 格式的输出
     * 使用 SerializeAddon 将 xterm 的 buffer 转换为 HTML
     * 这样可以正确处理光标移动、清屏等控制序列，避免重复内容
     */
    getHtmlOutput: () => {
      try {
        return serializeAddon.serializeAsHTML();
      } catch (err) {
        // Fallback: if serialization fails, return empty string
        console.warn('Terminal.getHtmlOutput(): serialization failed:', (err as Error).message);
        return '';
      }
    },
  };
}
