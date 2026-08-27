#!/bin/bash
# SessionStart hook: prepare the workspace for Claude Code on the web.
# Installs pnpm workspace dependencies so tests and typechecks can run.
set -euo pipefail

# Only run in remote (Claude Code on the web) environments.
if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-$(dirname "$0")/../..}"

# pnpm is the package manager for this workspace (see pnpm-workspace.yaml).
if ! command -v pnpm >/dev/null 2>&1; then
  corepack enable pnpm >/dev/null 2>&1 || true
fi

if ! command -v pnpm >/dev/null 2>&1; then
  echo "pnpm not found and could not be enabled via corepack" >&2
  exit 1
fi

echo "Installing workspace dependencies with pnpm $(pnpm --version)..."
# `install` (not `--frozen-lockfile`) so the cached container layer is reusable
# even when the lockfile drifts.
pnpm install --config.confirmModulesPurge=false

# The tasks read credentials from .env; provide the example defaults so imports
# that validate env vars don't hard-fail during local test runs.
if [ ! -f .env ] && [ -f .env.example ]; then
  cp .env.example .env
  echo "Created .env from .env.example (placeholder values)."
fi

echo "Workspace ready: pnpm test / pnpm typecheck"
