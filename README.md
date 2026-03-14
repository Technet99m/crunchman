# CrunchMan

**Local-first AI-powered data query workbench.**

Describe your data sources, ask questions in plain English, get results. No SQL expertise required. No data leaves your machine.

```
┌─────────────────────────────────────────────────┐
│  1. Connect a data source (CSV, API, database)  │
│  2. Ask a question in plain language            │
│  3. AI writes the code                          │
│  4. Code runs locally — results displayed       │
└─────────────────────────────────────────────────┘
```

> **Example:** "Show me the top 10 customers by total order value this year" — CrunchMan generates a TypeScript snippet that joins your CSV and PostgreSQL data, runs it locally, and shows the results as a table.

## Features

- **Multi-source queries** — CSV files, HTTP GET APIs, PostgreSQL / MySQL / SQLite databases
- **AI chat panel** — iterate on queries conversationally; the full module is regenerated on each turn
- **Generated code always visible** — inspect what will run before it runs
- **Sandboxed execution** — generated code cannot write files, spawn shells, or hit undeclared hosts
- **Local storage** — projects and query history stored in `~/.crunchman/`, nothing sent to the cloud (except the AI prompt)
- **Multi-provider** — Google Gemini (default), Anthropic Claude; switchable per project

## Requirements

- [Bun](https://bun.sh) >= 1.1
- A Google Gemini or Anthropic API key

## Getting Started

```bash
# Clone
git clone https://github.com/technet99m/crunchman.git
cd crunchman

# Install dependencies
bun install

# Configure AI provider
cp .env.example .env
# Edit .env and add your API key (GOOGLE_GENERATIVE_AI_API_KEY or ANTHROPIC_API_KEY)

# Start CLI server + web app
bun run dev:cli   # in one terminal — starts the local API server at :3001
bun run dev       # in another   — starts the web UI at :5173
```

Open `http://localhost:5173` in your browser.

### .env reference

```env
# Google Gemini (default model: gemini-2.5-flash)
GOOGLE_GENERATIVE_AI_API_KEY=your_key_here

# Anthropic Claude (optional)
ANTHROPIC_API_KEY=your_key_here
```

## Project Structure

```
crunchman/
  apps/
    cli/          # Bun + Hono API server — AI orchestration, code execution
    web/          # React 19 + Vite + TanStack Router frontend
  packages/
    core/         # Shared Zod types (Project, DataSource, SavedQuery, Result)
```

Local data is stored at:

```
~/.crunchman/
  index.json
  projects/
    <id>/
      index.json
      sources/<id>.json
      queries/<id>.json
```

## How It Works

1. You define data sources and give each a name.
2. CrunchMan samples each source to infer its schema (columns, types, sample rows).
3. When you write a query, the CLI builds a prompt: system preamble + schema context + your message.
4. The AI returns a complete TypeScript module with a `run()` export.
5. The CLI executes the module in a sandboxed Bun subprocess and streams the result back.
6. The web app shows the result table and keeps the full conversation for follow-up questions.

## Security

- AI-generated code is validated before execution: mutation SQL (`INSERT`, `UPDATE`, `DELETE`, `DROP`, ...), shell calls (`exec`, `spawn`), and file writes are blocked.
- The executor runs in a child process with no access beyond the declared data sources.
- API keys are loaded from environment variables and never written to project files.

## Tech Stack

| Layer | Choice |
|---|---|
| Runtime | Bun |
| Backend | Hono |
| Frontend | React 19, Vite, TanStack Router |
| UI | shadcn/ui, Tailwind CSS 4 |
| AI | Vercel AI SDK (`@ai-sdk/google`, `@ai-sdk/anthropic`) |
| Types | Zod |

## License

MIT — see [LICENSE](./LICENSE).
