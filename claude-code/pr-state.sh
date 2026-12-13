#!/bin/bash

# UserPromptSubmit hook: 今のブランチの PR がマージ・クローズ済みなら、その事実を会話に差し込む。
# マージは会話の外で起きるので、Claude が前に見た open のまま扱い続けるのを防ぐ。open なら何も出さない。

branch=$(git branch --show-current 2>/dev/null)
[ -n "$branch" ] || exit 0

pr=$(gh api "repos/{owner}/{repo}/pulls?head={owner}:${branch}&state=all&per_page=1" \
  --jq '.[0] | select(.) | [.number, .state, (.merged_at // "")] | @tsv' 2>/dev/null)
[ -n "$pr" ] || exit 0

IFS=$'\t' read -r number state merged_at <<<"$pr"
if [ -n "$merged_at" ]; then
  echo "[pr-state] ブランチ ${branch} の PR #${number} は ${merged_at} にマージ済み。このブランチに push を足さず、続きは最新の default branch から切り直す。"
elif [ "$state" = "closed" ]; then
  echo "[pr-state] ブランチ ${branch} の PR #${number} は未マージのままクローズ済み。"
fi
exit 0
