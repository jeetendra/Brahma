#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FILE="$ROOT_DIR/.gitidentity"

if [[ ! -f "$FILE" ]]; then
  echo "Missing $FILE. Please create it with NAME and EMAIL variables." >&2
  exit 1
fi

# shellcheck source=/dev/null
source "$FILE"

if [[ -z "${NAME:-}" || -z "${EMAIL:-}" ]]; then
  echo "NAME or EMAIL not set in $FILE" >&2
  exit 1
fi

# Apply to local repo only
if [[ ! -d "$ROOT_DIR/.git" ]]; then
  echo "Initializing git repo..."
  git init "$ROOT_DIR" >/dev/null
fi

pushd "$ROOT_DIR" >/dev/null

git config user.name "$NAME"
git config user.email "$EMAIL"

echo "Set local git user to: $(git config user.name) <$(git config user.email)>"

popd >/dev/null
