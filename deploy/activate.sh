#!/usr/bin/env bash
# Internal entry point. update.sh keeps the update lock open across exec.
set -euo pipefail
base=${1:?run update.sh}
config=${2:?run update.sh}
unit="$HOME/.config/systemd/user/tech-radar.service"
mkdir -p "$base/releases" "$base/.data" "$(dirname "$unit")"
revision=$(git rev-parse --verify HEAD)
node_bin="$base/runtime/bin/node"
if [[ ! -x "$node_bin" ]]; then node_bin=$(command -v node); fi
node_bin=$(realpath "$node_bin")
export PATH="$(dirname "$node_bin"):$PATH"
"$node_bin" -e 'const [a,b]=process.versions.node.split(".").map(Number); if(a<24||a===24&&b<12)throw Error("Node >=24.12 required")'
stage=$(mktemp -d "$base/releases/$revision.XXXXXXXX")
git archive "$revision" src docs/examples deploy package.json package-lock.json | tar -x -C "$stage"
ln -s "$node_bin" "$stage/node"
check() {
  env -i "$stage/node" --env-file="$config" "$stage/deploy/check.mjs" "$@"
}
check --validate
(cd "$stage" && npm ci --ignore-scripts --omit=dev --no-audit --no-fund)
previous=$(readlink "$base/current" || true)
switch_release() {
  local target=$1
  ln -s "$target" "$stage/next"
  mv -Tf "$stage/next" "$base/current"
  install -m 600 "$target/deploy/tech-radar.service" "$unit"
  systemctl --user daemon-reload
}
rollback() {
  trap - ERR INT TERM
  echo 'Health check or activation failed' >&2
  if [[ -n "$previous" ]]; then
    switch_release "$previous"
    systemctl --user restart tech-radar.service
    echo "Restored $previous" >&2
  else
    systemctl --user disable --now tech-radar.service || true
    if [[ $(readlink "$base/current") == "$stage" ]]; then unlink "$base/current"; fi
  fi
  exit 1
}
trap rollback ERR INT TERM
switch_release "$stage"
systemctl --user enable tech-radar.service
systemctl --user restart tech-radar.service
for attempt in {1..20}; do
  if systemctl --user is-active --quiet tech-radar.service && check 2>"$stage/check.log"; then
    trap - ERR INT TERM
    echo "Healthy $revision"
    exit 0
  fi
  sleep 1
done
cat "$stage/check.log" >&2
rollback
