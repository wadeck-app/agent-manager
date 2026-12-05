#!/usr/bin/env bash
# Copies the esbuild bundles, the packaged app-module and the README into the dist package (no native file to copy).
# Run after .ci-templates/scripts/generate-dist-package.sh, from the repository root: bash packages/agent-manager-cli/ci/scripts/copy-bundles.sh
set -euo pipefail

BUNDLE_DIST="packages/agent-manager-cli/dist-bundle"

cp "$BUNDLE_DIST/agent-manager.cjs" packages/agent-manager-cli-dist/agent-manager.cjs
cp "$BUNDLE_DIST/agent-manager-updater.cjs" packages/agent-manager-cli-dist/agent-manager-updater.cjs
cp -r "$BUNDLE_DIST/app-module" packages/agent-manager-cli-dist/app-module
cp packages/agent-manager-cli/README.md packages/agent-manager-cli-dist/README.md
echo "agent-manager bundles copied"
