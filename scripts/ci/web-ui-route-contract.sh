#!/usr/bin/env bash
# Checks that each request of the Web UI has a route in contracts/naim-contracts.json.
set -euo pipefail

cd "$(dirname -- "${BASH_SOURCE[0]}")/../.."
npm ci --ignore-scripts --no-audit --no-fund
npx vitest run src/contract
