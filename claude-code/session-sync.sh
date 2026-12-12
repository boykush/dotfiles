#!/bin/bash

# Claude Code の SessionStart hook。元の checkout と worktree を、できるときだけ既定ブランチの最新へ進める
# 最新化は任意なので、進められなければ何もせず、セッションの開始も止めない

# stdout はセッションの文脈に入るので、何も出さない
input=$(cat)
exec >/dev/null 2>&1

cwd=$(jq -r '.cwd // empty' <<<"$input")
cwd=${cwd:-$PWD}

# オフラインや認証待ちでセッションの開始を待たせない
export GIT_TERMINAL_PROMPT=0 GIT_SSH_COMMAND="ssh -o BatchMode=yes -o ConnectTimeout=5"
git -C "$cwd" -c http.lowSpeedLimit=1 -c http.lowSpeedTime=5 fetch --quiet origin

base=$(git -C "$cwd" symbolic-ref -q --short refs/remotes/origin/HEAD || echo origin/main)

# デスクトップアプリは worktree のセッションにも .mcp.json と .claude を元の checkout から読ませるので、両方進める
for dir in "${CLAUDE_PROJECT_DIR:-$cwd}" "$cwd"; do
  case "$(git -C "$dir" branch --show-current)" in
    # ff-only は独自のコミットがあれば進まず、未コミットの変更とぶつかるときも中断して残す
    "${base#origin/}" | claude/*) git -C "$dir" merge --ff-only --quiet "$base" ;;
  esac
done
exit 0
