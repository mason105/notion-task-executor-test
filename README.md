# Notion Task Executor Test

A test repository for validating the Notion Task Executor system - an AI-powered workflow automation platform that integrates Notion task management with autonomous AI agents.

## Overview

This repository serves as a testing environment for the Notion Task Executor, which orchestrates AI-driven development tasks through Notion integration. The system demonstrates automated task execution with complete isolation, tracking, and multi-agent support.

## Features

### AI-Powered Task Execution
- **Multi-Agent Support**: Integrates multiple AI models:
  - Claude (Anthropic)
  - GLM 4.6 (智谱AI)
  - Codex
- **Autonomous Execution**: AI agents read tasks from Notion and execute them independently
- **Intelligent Routing**: Tasks are automatically routed to the most suitable AI agent

### Task Isolation
Each task operates in a completely isolated environment:
- Dedicated working directories (`.ai-task/<task-id>/`)
- Separate Git branches for each task
- Isolated configuration files per agent
- Independent execution logs

### Comprehensive Tracking
- Task metadata and execution history
- Start/end timestamps and duration tracking
- Agent assignment and usage logs
- Response summaries and outcomes
- Execution logs in `.ai-task/<task-id>/task.log`

## Project Structure

```
notion-task-executor-test/
├── .ai-task/                  # AI task execution directory
│   └── <task-id>/            # Isolated task workspace
│       ├── metadata.json     # Task metadata and execution info
│       ├── prompt.md         # Original task description
│       ├── response.md       # Execution results
│       ├── task.log          # Detailed execution log
│       ├── .claude/          # Claude-specific config
│       └── .codex/           # Codex-specific config
├── .gitignore               # Git ignore rules
└── README.md                # This file
```

## How It Works

1. **Task Creation**: Tasks are created in a Notion database with detailed requirements
2. **Task Pickup**: The Notion Task Executor reads pending tasks from the database
3. **Environment Setup**: For each task, the system creates:
   - A dedicated working directory
   - A new Git branch
   - Isolated agent configuration
4. **AI Execution**: The assigned AI agent executes the task autonomously
5. **Result Logging**: Execution results are stored and synced back to Notion
6. **Cleanup**: Completed tasks are archived with full execution history

## Technology Stack

- **Version Control**: Git with branch-per-task isolation
- **AI Models**:
  - Anthropic Claude
  - 智谱AI GLM 4.6
  - OpenAI Codex
- **Task Management**: Notion API integration
- **Configuration**: JSON-based metadata and configuration
- **Automation**: Shell scripts and hooks

## Use Cases

This system is ideal for:
- Automated development tasks
- Code refactoring and optimization
- Documentation generation
- Bug fixing and testing
- Feature implementation
- Code review and analysis

## Status

This is a **test repository** used to validate the Notion Task Executor workflow. It demonstrates the capabilities of AI-driven task automation with Notion integration.

## License

Please refer to the main project repository for licensing information.
