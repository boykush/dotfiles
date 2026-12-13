#!/bin/bash

# UserPromptSubmit hook: この会話に出てきた PR のうち、マージ・クローズされたものを会話に差し込む。
# マージは会話の外で起きるので、Claude が前に見た open のまま扱い続けるのを防ぐ。
# 知らせた PR は会話ごとの記録に残し、二度は引かない。open のものだけを毎回引き直す。

input=$(cat)
session=$(jq -r '.session_id // empty' <<<"$input")
transcript=$(jq -r '.transcript_path // empty' <<<"$input")
[ -n "$session" ] && [ -f "$transcript" ] || exit 0

seen="${TMPDIR:-/tmp}/claude-pr-state/${session}"
mkdir -p "${seen%/*}" && touch "$seen"

check() {
  local url=$1 ref=${1#https://github.com/}
  local owner=${ref%%/*} rest=${ref#*/}
  local repo=${rest%%/*} number=${ref##*/}
  local line
  line=$(gh api "repos/${owner}/${repo}/pulls/${number}" \
    --jq 'if .merged_at then "は \(.merged_at) にマージ済み" elif .state == "closed" then "は未マージのままクローズ済み" else empty end' 2>/dev/null)
  [ -n "$line" ] || return 0
  echo "$url" >>"$SEEN"
  echo "[pr-state] PR ${owner}/${repo}#${number} ${line}。"
}
export -f check
export SEEN=$seen

out=$(grep -oE 'https://github\.com/[A-Za-z0-9._-]+/[A-Za-z0-9._-]+/pull/[0-9]+' "$transcript" |
  sort -u | grep -vxFf "$seen" | xargs -P 8 -I{} bash -c 'check "$1"' _ {})
[ -n "$out" ] || exit 0
echo "$out"
echo "[pr-state] これらの PR のブランチには push を足さない。続きは最新の default branch から切り直す。"
