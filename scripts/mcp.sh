#!/bin/sh
# Starts the MCP server for `.mcp.json`. An assistant opened outside a terminal does not have nvm's PATH, so without
# pnpm there the default Node of nvm is taken. stdout carries the protocol: nothing else may print to it.
cd "$(dirname "$0")/.." || exit 1
if ! command -v pnpm >/dev/null 2>&1; then
  nvm="${NVM_DIR:-$HOME/.nvm}/nvm.sh"
  # shellcheck source=/dev/null
  [ -s "$nvm" ] && . "$nvm" >/dev/null 2>&1
fi
exec pnpm --silent run mcp
