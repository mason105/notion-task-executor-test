# AI Agent SDK Analysis (Gemini)

This analysis was generated using Gemini CLI.

## Project Overview

AI Agent SDK is a unified CLI wrapper for interacting with AI coding agents.

## Architecture

```mermaid
graph TB
    subgraph "User Interface"
        CLI[CLI Mode]
        SDK[SDK Mode]
    end

    subgraph "Core Layer"
        Session[AgentSession]
        Config[Configuration]
        Providers[Provider Registry]
    end

    subgraph "Execution Layer"
        PTY[node-pty]
        Terminal[xterm-headless]
        Direct[Direct Spawn]
    end

    CLI --> Direct
    SDK --> Session
    Session --> PTY
    Session --> Terminal
    Session --> Config
    Config --> Providers
    PTY --> Terminal

    Terminal --> |"getOutput()"| TextOutput[Text Output]
    Terminal --> |"getRawOutput()"| RawOutput[Raw ANSI]
    Terminal --> |"getHtmlOutput()"| HTMLOutput[HTML Output]
```

## Key Components

- **CLI Mode**: Direct process spawn with stdio inherit
- **SDK Mode**: PTY + xterm for programmatic control
- **Providers**: Claude, Codex, Gemini, Kimi, GLM, MiniMax, DeepSeek

Generated at: 2026-01-13T07:21:30.000Z
