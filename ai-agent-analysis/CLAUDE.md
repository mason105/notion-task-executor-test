# AI Agent SDK - Development Notes

## Project Overview

This is a unified CLI wrapper and SDK for interacting with AI coding agents (Claude, Codex, Gemini, Kimi, etc.) via PTY (pseudo-terminal).

## Architecture

### Two Modes

1. **CLI Mode** (`src/cli.ts` → `direct.ts`)
   - Direct process spawn with `stdio: 'inherit'`
   - User interacts directly with the agent

2. **SDK Mode** (`src/core/session.ts`)
   - Uses `node-pty` for pseudo-terminal
   - Uses `@xterm/headless` for terminal emulation
   - Captures and processes all terminal output

### Key Components

```
src/
├── core/
│   ├── session.ts      # AgentSession - PTY + xterm integration
│   ├── config.ts       # Configuration loading
│   └── providers.ts    # Provider definitions
├── execution/
│   ├── pty.ts          # node-pty wrapper
│   └── terminal.ts     # xterm-headless + SerializeAddon
├── utils/
│   └── ansi-renderer.ts # ANSI to HTML conversion
└── types.ts            # TypeScript interfaces
```

## Important Technical Details

### PTY Input for Ink TUI

Claude CLI uses Ink (React-based TUI). To submit prompts programmatically:

```typescript
// Write text, then send carriage return
session.write('your prompt');
session.write('\r');  // NOT \n
```

### Output Formats

| Method | Description |
|--------|-------------|
| `getOutput()` | Clean text from xterm buffer (cursor movements processed) |
| `getRawOutput()` | Raw ANSI sequences (complete history) |
| `getHtmlOutput()` | HTML via @xterm/addon-serialize (final state with colors) |

### Why SerializeAddon for HTML?

Using `ansi_up` on `rawOutput` produces duplicates because raw output contains all screen refreshes. `SerializeAddon` serializes the xterm buffer which already processed cursor movements.

### Session Lifecycle States

```
loading → ready → working → waiting → exited
           ↑__________|
```

- `ready`: First output received
- `working`: User sent input
- `waiting`: No output for 2 seconds (WAITING_IDLE_MS)

### Interactive Mode vs -p Mode

| Mode | Args | Output |
|------|------|--------|
| `-p` mode | `['-p', 'prompt']` | Minimal, just final result |
| Interactive | `['--dangerously-skip-permissions']` | Full TUI with tool calls |

## Testing

### E2E Test Files

- `test-e2e-html.mjs` - Full test with HTML output and Gist creation
- `test-e2e-interactive.mjs` - Interactive mode test
- `test-e2e-pr.mjs` - PR creation test

### Run E2E Tests

```bash
# Interactive mode with HTML output
node test-e2e-html.mjs

# Unit tests
npm test
```

## Configuration

Config file: `~/.config/ai-agent/config.yaml`

```yaml
providers:
  claude:
    command: claude
    defaultArgs: []
    env:
      ANTHROPIC_API_KEY: ${ANTHROPIC_API_KEY}
```

## Future Development Notes

1. **Multi-turn Conversations**: Current SDK exits after first response. For multi-turn, listen to `onWaiting` and send next prompt.

2. **Timeout Handling**: `WAITING_IDLE_MS` (2000ms) may need adjustment for slow responses.

3. **Error Detection**: Consider adding output pattern matching to detect errors vs success.

4. **Provider-specific Handling**: Different providers may need different input handling (not all use Ink).

5. **HTML Preview in PR**: GitHub doesn't render HTML in PR descriptions. Use `htmlpreview.github.io` for preview links:
   ```
   https://htmlpreview.github.io/?https://gist.githubusercontent.com/USER/GIST_ID/raw/FILE.html
   ```
