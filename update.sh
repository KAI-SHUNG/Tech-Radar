#!/usr/bin/env bash
# Run as the deployment user in the Linux checkout.
set -euo pipefail
umask 077
bundle=
case "$#" in
  0) ;;
  1) bundle=$(realpath -e -- "$1") ;;
  *) echo 'Usage: ./update.sh [release.bundle]' >&2; exit 2 ;;
esac
cd -- "$(dirname -- "$0")"
base="$HOME/.local/share/tech-radar"
config="$HOME/.config/tech-radar/service.env"
mkdir -p "$base"
exec 9>"$base/update.lock"
flock -n 9 || { echo 'Another update is active' >&2; exit 1; }
[[ -s "$config" ]] || { echo "Configure $config first (deploy/service.env.example)" >&2; exit 1; }
git diff --quiet && git diff --cached --quiet || { echo 'Commit tracked changes first' >&2; exit 1; }
export GIT_TERMINAL_PROMPT=0
if [[ -n "$bundle" ]]; then
  git bundle verify "$bundle"
  git fetch --no-tags "$bundle" HEAD
else
  branch=$(git symbolic-ref --quiet --short HEAD) || { echo 'Check out a tracking branch first' >&2; exit 1; }
  remote=$(git config --get "branch.$branch.remote" || true)
  ref=$(git config --get "branch.$branch.merge" || true)
  if [[ -z "$remote" || "$remote" == . || "$ref" != refs/heads/* ]]; then
    echo "Set the upstream for $branch or specify a release bundle" >&2
    exit 1
  fi
  echo "Fetching $remote/${ref#refs/heads/}"
  git fetch --no-tags "$remote" "$ref"
fi
target=$(git rev-parse --verify 'FETCH_HEAD^{commit}')
git merge-base --is-ancestor HEAD "$target" || { echo 'Local history is ahead or diverged. Update cancelled.' >&2; exit 1; }
git merge --ff-only "$target"
# Use the activation logic from the fetched revision, including on this update.
exec bash deploy/activate.sh "$base" "$config"
