#!/usr/bin/env bash
# Serve a clean Mintlify export with HTTP compression for Lighthouse.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/../.."
for tool in mint unzip serve; do
  command -v "$tool" >/dev/null || { echo "Missing command: $tool" >&2; exit 1; }
done

workdir="$(mktemp -d "${TMPDIR:-/tmp}/docs-lighthouse.XXXXXXXX")"
trap 'rm -rf -- "$workdir"' EXIT
mint export --no-telemetry --output "$workdir/docs.zip"
unzip -q "$workdir/docs.zip" -d "$workdir/site"
serve --no-clipboard --no-request-logging --no-port-switching \
  --listen tcp://127.0.0.1:3948 "$workdir/site"
