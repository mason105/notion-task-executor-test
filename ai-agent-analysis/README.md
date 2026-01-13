# AI Agent - Unified CLI Wrapper & SDK

A unified command-line interface and SDK for interacting with multiple AI coding agents (Claude, Codex, Gemini, Kimi, GLM, MiniMax, DeepSeek) via PTY (pseudo-terminal) with xterm emulation.

## Key Features

- **Dual Mode Operation**: CLI mode for interactive use, SDK mode for programmatic control
- **Multi-Provider Support**: Unified interface for Claude, Codex, Gemini, Kimi, GLM, MiniMax, and DeepSeek
- **PTY + xterm Integration**: Accurate terminal output capture using node-pty and xterm-headless
- **Multiple Output Formats**: Raw ANSI, clean text, and styled HTML output
- **Flexible Configuration**: TOML-based config with per-provider environment variables
- **Session Lifecycle Management**: State machine with hooks for ready, output, waiting, and exit events

## Architecture Overview

### Project Structure

```
ai-agent-analysis/
├── package.json                 # Project metadata and dependencies
├── CLAUDE.md                    # Architecture documentation
└── src/
    ├── index.ts                 # Public API exports
    ├── cli.ts                   # CLI entry point and command handlers
    ├── types.ts                 # Core TypeScript interfaces
    ├── core/
    │   ├── session.ts           # AgentSession - main SDK abstraction
    │   ├── config.ts            # Configuration loading/parsing
    │   └── providers.ts         # Provider definitions and registry
    └── execution/
        ├── direct.ts            # CLI mode - direct process spawn
        ├── pty.ts               # PTY wrapper around node-pty
        └── terminal.ts          # xterm headless + SerializeAddon
```

### Component Relationships

```mermaid
flowchart TB
    subgraph "Entry Points"
        CLI[cli.ts<br/>Command Parser]
        SDK[index.ts<br/>Public API]
    end

    subgraph "Core Layer"
        Session[session.ts<br/>AgentSession]
        Config[config.ts<br/>Configuration]
        Providers[providers.ts<br/>Provider Registry]
    end

    subgraph "Execution Layer"
        Direct[direct.ts<br/>CLI Mode]
        PTY[pty.ts<br/>PTY Wrapper]
        Terminal[terminal.ts<br/>xterm Emulator]
    end

    subgraph "External"
        NodePTY[node-pty]
        XtermHeadless[@xterm/headless]
        Serialize[@xterm/addon-serialize]
        Agent[AI Agent Process]
    end

    CLI --> Direct
    CLI --> Config
    CLI --> Providers

    SDK --> Session
    Session --> Config
    Session --> Providers
    Session --> PTY
    Session --> Terminal

    Direct --> Agent
    PTY --> NodePTY
    PTY --> Agent
    Terminal --> XtermHeadless
    Terminal --> Serialize

    NodePTY -.-> Agent
```

## CLI Mode vs SDK Mode

### CLI Mode (Interactive)

CLI mode spawns the agent process directly with inherited stdio, allowing users to interact with the agent's TUI (Text User Interface) directly.

```
ai-agent [provider] [args...]
```

**Execution Flow:**
```mermaid
sequenceDiagram
    participant User
    participant CLI as cli.ts
    participant Direct as direct.ts
    participant Agent as AI Agent

    User->>CLI: ai-agent claude --prompt "hello"
    CLI->>CLI: parseArgs()
    CLI->>Direct: runDirect(providerId, args)
    Direct->>Agent: spawn(command, { stdio: 'inherit' })
    Agent-->>User: Direct TUI interaction
    Agent->>Direct: Process exit
    Direct->>CLI: Exit code
```

**Characteristics:**
- Direct child process spawn with inherited stdio
- User interacts directly with agent TUI
- No terminal emulation or output capture
- Best for interactive sessions

### SDK Mode (Programmatic)

SDK mode provides full programmatic control with PTY-based output capture and terminal emulation.

```typescript
import { createAgentSession } from 'ai-agent';

const session = await createAgentSession({
  provider: 'claude',
  args: ['--dangerously-skip-permissions'],
  onReady: () => console.log('Agent ready'),
  onOutput: (data) => process.stdout.write(data),
  onWaiting: () => console.log('Waiting for response...'),
  onExit: (result) => {
    console.log('Clean output:', result.output);
    console.log('HTML output:', result.htmlOutput);
  }
});

session.send('Write a hello world function');
```

**Execution Flow:**
```mermaid
sequenceDiagram
    participant App as Application
    participant Session as AgentSession
    participant PTY as pty.ts
    participant Term as terminal.ts
    participant Agent as AI Agent

    App->>Session: createAgentSession(options)
    Session->>PTY: createPtySession()
    Session->>Term: createTerminalSession()
    Session-->>App: AgentSession instance

    App->>Session: session.send('prompt')
    Session->>PTY: write('prompt\r')
    PTY->>Agent: Input via PTY
    Agent->>PTY: Output via PTY
    PTY->>Term: terminal.write(data)
    Term->>Session: onOutput hook
    Session->>App: onOutput callback

    Note over Session: 2000ms idle
    Session->>App: onWaiting callback

    App->>Session: session.getOutput()
    Session->>Term: Read xterm buffer
    Term-->>App: Clean text output
```

## PTY + xterm Integration

The PTY + xterm combination ensures accurate terminal output capture:

### PTY Layer (node-pty)

```typescript
interface PtySession {
  pid: number;
  write(data: string): void;
  resize(cols: number, rows: number): void;
  kill(): void;
  onData(handler: (data: string) => void): void;
  onExit(handler: (e: { exitCode: number }) => void): void;
}
```

- Default terminal type: `xterm-color`
- Default dimensions: 120 columns × 40 rows
- Scrollback buffer: 10,000 lines

### Terminal Emulation (xterm-headless)

The xterm-headless package provides accurate terminal emulation:

- **Cursor movement handling**: Properly processes ANSI escape sequences
- **Screen buffer management**: Handles clears, overwrites, and scrolling
- **SerializeAddon**: Converts terminal buffer to styled HTML

```mermaid
flowchart LR
    subgraph "Data Flow"
        Raw[Raw ANSI Data] --> PTY[PTY Session]
        PTY --> Buffer[xterm Buffer]
        Buffer --> Text[Clean Text<br/>getOutput]
        Buffer --> HTML[Styled HTML<br/>getHtmlOutput]
    end

    subgraph "Parallel Storage"
        Raw --> RawStore[Raw Storage<br/>getRawOutput]
    end
```

## Provider Configuration System

### Configuration File

Location: `~/.config/ai-agent/config.toml`

```toml
[defaults]
provider = "claude"
timeout_ms = 300000
common_args = []

[providers.claude]
enabled = true
command = "claude"
default_args = ["--dangerously-skip-permissions"]

[providers.kimi]
enabled = true
command = "claude"
env_file = "kimi.env"

[providers.glm]
command = "claude"
env_file = "glm.env"

[aliases]
fast = { provider = "kimi", args = ["--model", "moonshot-v1-8k"] }
```

### Built-in Providers

| Provider | Command | Environment File |
|----------|---------|------------------|
| Claude   | `claude` | - |
| Codex    | `codex`  | - |
| Gemini   | `gemini` | - |
| Kimi K2  | `claude` | `kimi.env` |
| GLM 4.6  | `claude` | `glm.env` |
| MiniMax  | `claude` | `minimax.env` |
| DeepSeek | `claude` | `deepseek.env` |

### Environment Variable Cascade

```mermaid
flowchart TD
    A[Process Environment] --> B[Provider ENV File]
    B --> C[Extra ENV from options]
    C --> D[Final Child Process ENV]

    style D fill:#90EE90
```

## Output Formats

The SDK provides three output formats:

| Method | Description | Use Case |
|--------|-------------|----------|
| `getOutput()` | Clean text from xterm buffer | Display, logging |
| `getRawOutput()` | Complete ANSI sequence history | Debugging, replay |
| `getHtmlOutput()` | Styled HTML via SerializeAddon | Web rendering |

### AgentResult Interface

```typescript
interface AgentResult {
  exitCode: number;
  output: string;      // Clean text (cursor movements processed)
  rawOutput: string;   // Raw ANSI sequences (complete history)
  htmlOutput?: string; // HTML with styled ANSI colors
}
```

### Why SerializeAddon for HTML?

- Raw output contains all screen refreshes and overlapping writes
- SerializeAddon serializes the **final** xterm buffer state
- Avoids duplicates from terminal redraws
- Provides proper styling from ANSI color codes

## Session State Machine

```mermaid
stateDiagram-v2
    [*] --> loading: createAgentSession()
    loading --> ready: First output received
    ready --> working: User sends input
    working --> waiting: 2000ms idle
    waiting --> working: New output
    waiting --> exited: Process terminates
    working --> exited: Process terminates
    ready --> exited: Process terminates
```

| State | Description |
|-------|-------------|
| `loading` | Initial state, process starting |
| `ready` | First output received from agent |
| `working` | User sent input, awaiting response |
| `waiting` | No output for 2000ms (idle) |
| `exited` | Process terminated |

## Dependencies

```json
{
  "@xterm/addon-serialize": "^0.14.0",
  "@xterm/headless": "^6.0.0",
  "ansi_up": "^6.0.6",
  "node-pty": "^1.0.0",
  "toml": "^3.0.0"
}
```

## Usage Examples

### CLI Commands

```bash
# List available providers
ai-agent list

# Run Claude with custom args
ai-agent claude --dangerously-skip-permissions

# Generate provider config template
ai-agent config kimi

# Use an alias
ai-agent fast
```

### SDK Usage

```typescript
import { createAgentSession } from 'ai-agent';

async function runAgent() {
  const session = await createAgentSession({
    provider: 'claude',
    args: ['--dangerously-skip-permissions'],
    hooks: {
      onReady: () => console.log('Ready'),
      onOutput: (data) => process.stdout.write(data),
      onWaiting: () => console.log('Response complete'),
      onExit: (result) => {
        console.log('Exit code:', result.exitCode);
        console.log('Output:', result.output);
      }
    }
  });

  // Send input (use \r for Enter, not \n)
  session.send('Write a hello world function');

  // Later: get current output
  const output = session.getOutput();
  const html = session.getHtmlOutput();
}
```

## License

MIT
