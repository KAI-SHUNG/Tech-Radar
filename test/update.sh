#!/usr/bin/env bash
# Offline Git fixtures only. Never start systemd or touch the caller's service.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
export HOME="$tmp/home" GIT_CONFIG_NOSYSTEM=1
mkdir -p "$HOME/.config/tech-radar"
echo fixture > "$HOME/.config/tech-radar/service.env"
export GIT_AUTHOR_NAME=Fixture GIT_AUTHOR_EMAIL=test@example.org
export GIT_COMMITTER_NAME=Fixture GIT_COMMITTER_EMAIL=test@example.org
git init -q -b release "$tmp/source"
cd "$tmp/source"
cp "$root/update.sh" .
mkdir deploy
echo 'echo one >> "$HOME/activated"' > deploy/activate.sh
git add .
git commit -qm first
git clone -q --origin upstream "$tmp/source" "$tmp/live"
echo 'echo two >> "$HOME/activated"' > deploy/activate.sh
git commit -qam second
cd "$tmp/live"
bash update.sh
test "$(cat "$HOME/activated")" = two
test "$(git rev-parse HEAD)" = "$(git -C "$tmp/source" rev-parse HEAD)"
reject() {
  if bash update.sh; then echo 'Unexpected activation' >&2; exit 1; fi
  test "$(cat "$HOME/activated")" = two
}
echo modified >> deploy/activate.sh
reject
git restore deploy/activate.sh
git branch --unset-upstream
reject
git -C "$tmp/source" bundle create "$tmp/release.bundle" HEAD
bash update.sh ../release.bundle
test "$(wc -l < "$HOME/activated")" -eq 2
echo two > "$HOME/activated"
git branch -q --set-upstream-to=upstream/release
git commit -qm local --allow-empty
reject
git -C "$tmp/source" commit -qm divergence --allow-empty
reject
echo 'Git update checks passed'
