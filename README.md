# dotfiles

miseを中心とした開発環境の設定ファイル群です。

## セットアップ

新環境に mise を事前インストールする必要はない。リポジトリ同梱の `bin/mise`（`mise generate bootstrap` の出力＝自己インストールラッパー）が mise 本体を取得して実行する。

### 1. リポジトリ取得

```bash
git clone git@github.com:boykush/dotfiles.git ~/dotfiles
cd ~/dotfiles
```

### 2. マシンのセットアップ（GUI アプリ・フォント + CLI ツール + dotfiles を一括）

```bash
./bin/mise bootstrap
```

`mise bootstrap` は現行 config に対して宣言的なセットアップを順に流す1コマンドで、この repo では **`[bootstrap.packages]` の GUI アプリ・フォント（brew-cask。アプリは `/Applications`、フォントは `~/Library/Fonts`）**・**`[bootstrap.repos]` の dotfiles リポジトリ自身（`~/dotfiles` を `main` に追従）**・**`[tools]` の CLI ツール**・**`[dotfiles]` のシンボリックリンク／ファイル内ブロック編集**を一括適用する（他の `[bootstrap.*]` は未定義なので no-op）。宣言的ステップは収束するため再実行は安全で、状況は `./bin/mise bootstrap status` で確認できる。

- `bin/mise` は初回に mise 本体を `~/.cache/mise` へ取得してから実行する（mise 未導入でも動く）。リポジトリ内で実行するため `mise/config.toml` がローカル config として読まれる。埋込版は renovate が `min_version` と lockstep で追従するため floor を下回らない（任意で最新化するなら `./bin/mise self-update`）。
- 適用される dotfiles は `~/.zshrc` や `~/.config/*` など。mise 設定自身の `~/.config/mise` -> `~/dotfiles/mise` もここで張る。以降は新しい対話シェルで `.zshrc` の activate（`~/dotfiles/bin/mise` を絶対パス参照）が mise とツール群を使えるようにする。シェル初期化を経ないスクリプト等からは `~/dotfiles/bin/mise` を絶対パスで呼ぶ。
- `[bootstrap.repos]` を含むため `mise bootstrap` は管理対象リポジトリが clean であることを要求する（ローカル変更があると repos ステップで安全のため停止するので、コミット / stash してから実行する）。Claude Code が書き換える `~/.claude/settings.json` は merge で適用しているので、アプリ側の設定変更では dirty にならない（取り込み方は[更新](#更新)）。

> 個別に実行したいときは `./bin/mise bootstrap dotfiles apply`（dotfiles のみ）／ `./bin/mise install`（tools のみ）／ `./bin/mise bootstrap packages apply`（GUI アプリ・フォントのみ）／ `./bin/mise bootstrap repos apply`（dotfiles リポジトリのみ）も使える。`mise bootstrap <part>` はサブコマンド必須なので `apply`（状況確認なら `status`）まで書く。なお `mise bootstrap` コマンドは、ラッパー `bin/mise` を生成する `mise generate bootstrap`（下記「更新」）とは別物。

### 3. GitHub 認証

`gh auth login` で認証する（git も gh も gh の保存トークンを利用。git の HTTPS 認証は `.gitconfig` の `gh auth git-credential` ヘルパー経由）。

## パッケージ管理

- **mise 本体**: `bin/mise`（`mise generate bootstrap` 出力）で導入し、`mise self-update` で最新化。版数は renovate が `min_version` と埋込版を lockstep で追従（[更新](#更新)参照）
- **CLI ツール**: `mise/config.toml`の`[tools]`（aqua backend。版数を pin し、aqua registry の checksum で検証）で宣言的に管理。renovate が追従
- **GUI アプリ**: `mise/config.toml`の`[bootstrap.packages]`（brew-cask backend）で宣言的に管理。`mise bootstrap`で`/Applications`へ導入（mise 組み込みのインストーラーが Homebrew cask API から直接取得するため brew バイナリは不要）
- **フォント**: `mise/config.toml`の`[bootstrap.packages]`（`brew-cask:font-hack-nerd-font`）で Hack Nerd Font を `~/Library/Fonts` に導入（GUI アプリと同じ brew-cask backend）
- **dotfiles**: `mise/config.toml`の`[dotfiles]`でシンボリックリンク（設定ファイル。アプリ自身が書き換える `~/.claude/settings.json` は merge）とファイル内ブロック編集（`~/.zshrc` のシェル初期化）を宣言的に管理（`mise bootstrap`で適用。`mise bootstrap dotfiles apply`で個別適用も可）
- **npm**: `mise/config.toml`の`NPM_CONFIG_REGISTRY`で既定レジストリを [Takumi Guard](https://shisho.dev/docs/t/guard/quickstart/)（悪意あるパッケージのブロックプロキシ）に設定
- **GitHub認証**: `gh auth login`（gh は保存トークン、git は `.gitconfig` の `gh auth git-credential` ヘルパー経由で認証）

## AI エージェントへの配布物

リポジトリ横断で使う MCP サーバーとスキルは apm package として配る。dotfiles が持つのは「このマシンの user scope へ何を展開するか」の宣言（`apm/apm.yml`）だけで、Claude Code と Codex の両方へ同じ宣言から展開する。

### MCP サーバー

サーバーの定義は、そのサーバーを持つリポジトリが apm package として配り、どれを取るかは `apm/apm.yml` が持つ。**サーバー名も URL も各 package の `mcp.json` が持つ**ので、ここには写さない。

**global に載せるのは wiki だけ**。wiki は [agents/AGENTS.md](agents/AGENTS.md) がセッションを問わず引かせる1次ソースで、リポジトリの外で始めたセッションからも引ける必要がある。

[boykush/adr](https://github.com/boykush/adr) は `boykush` 配下のリポジトリに横断する決定の置き場で、適用範囲も `boykush` 配下と明記している。一方 dotfiles はこのマシンの全セッションに効き、`boykush` 配下以外のリポジトリにも及ぶので、adr を扱うときは**範囲外へ決定を持ち込まないよう注意する**。global に載せていないのはこのためで、`adr` は必要なリポジトリが自分の `apm.yml` で宣言する。

### プラグイン

外から来る plugin は apm だけで宣言し、Claude Code の `enabledPlugins`（[claude-code/settings.json](claude-code/settings.json)）には書かない。あれは Claude Code にしか効かず、入っている版もアプリの runtime しか知らないので、宣言からは何が効いているか分からない。

展開先は skill が `~/.claude/skills/<name>` と `~/.agents/skills/<name>`（Codex の user scope は `$HOME/.agents/skills`）、command が `~/.claude/commands/<name>.md`。**command は Codex へ届かない**（apm から見て Claude Code は skill も command も native だが、Codex は skill だけ）。

Codex にも同じ plugin を marketplace から入れる口が `~/.codex/config.toml` にあり、**このファイルは dotfiles の管理外**なので、apm で配るものは向こうで無効化する。二重に有効だと同じ `~/.agents/skills/<name>` をプラグインと apm が取り合う。

クライアントが自分で同梱するものは宣言しない。Claude Code はバイナリに `anthropic-skills`（docx / pdf / pptx / xlsx / claude-api ほか）を、Codex は `~/.codex/skills/.system`（skill-creator / skill-installer / plugin-creator / openai-docs / imagegen）を持つ。Codex では system の `skill-creator` と apm の `skill-creator` が同名で並ぶが、Codex は同名を統合せず両方見せる仕様で、プラグイン経由だった移行前と同じ状態になる。

### 自前の skill

`.apm/skills/` に置き、[apm/apm.yml](apm/apm.yml) が `~/dotfiles/...` の path で引く。使うのはこのマシンの user scope だけなので、plugin にも版の tag にもしない。ほかの repo から引きたくなったら、そのとき plugin にする。

`doc-refactor` がここにあるのは、[agents/AGENTS.md](agents/AGENTS.md) が名指しして従わせる skill で、直す理由が同じところで生まれるため。command ではなく skill にしてあるのは、command が Codex へ届かないため。

### 適用

```bash
mise run apm:apply
```

`apm install -g` が走り、MCP サーバーは Claude Code が `~/.claude.json`・Codex が `~/.codex/config.toml`、skill は `~/.claude/skills` と `~/.agents/skills`、command は `~/.claude/commands` に入る。どれもアプリ状態なので dotfiles では管理せず、apm に書かせる。`~/.apm/apm.lock.yaml` も同様にマシン側に残す（symlink 越しでも apm が書けることは確認済みなので、pin をマシン間で共有したくなったら `[dotfiles]` に足せる）。

`~/.apm` 自体を symlink にすると apm が `Refusing symlinked lifecycle lock path` で起動を拒否するため、張るのは `~/.apm/apm.yml` だけ。

依存は SHA で pin する。ref を省くと apm が `1 dependency unpinned` と警告し、`#main` では Renovate に上げる値が無い。main の HEAD への追従は [renovate-runner](https://github.com/boykush/renovate-runner) の `config.js` にあるグローバルな customManager（`github-digest` datasource）が digest 更新として運ぶ。第三者の package には commit date が releaseTimestamp として付くので、グローバルの `minimumReleaseAge` がそのまま効く。PR がマージされても手元の展開は動かないので、`mise run apm:apply` を回して初めて新しい commit の定義になる。

### project scope との関係

リポジトリ側が自分の `apm.yml` で package を宣言すれば、`apm install` が project scope の `.mcp.json`（Claude Code）と `.codex/config.toml`（Codex）を生成する。同名サーバーが両方にあるときは **cwd に近い project scope が勝つ**ので、wiki を宣言したリポジトリでは package 側の定義が効き、global の写しが古くても shadow はしない。

project scope の `.mcp.json` 由来のサーバーは repo ごとに承認プロンプトが出る。`claude-code/settings.json` の `enabledMcpjsonServers` で事前承認しているのは `scraps` だけなので、`adr` を宣言したリポジトリでは初回に1度承認する（`enableAllProjectMcpServers` は clone してきた repo の `.mcp.json` まで無条件に通すので使わない）。事前承認はサーバー名でのマッチなので、増やすほど clone してきた repo の同名・別 URL を通す口が広がる。

### remote サーバーの実体

`scraps` は wiki の内容を焼いた image、`adr` は決定を焼いた image で、どちらも各アプリ repo の CI が GHCR へ push し、manifest は [boykush/infrastructure-as-code](https://github.com/boykush/infrastructure-as-code) が持つ。したがって MCP から引ける内容は **main に push 済みのもの**で、手元の未 push な編集は含まれない。

ローカルで scraps を動かす経路は持たない。stdio サーバーの task、それに読ませる wiki の複製（`~/dotfiles/wiki`）、`[tools]` の scraps 本体を置かず、参照先を remote に保つ。繋がらないときは公開サイト <https://boykush.github.io/wiki/> を見る。

エージェントがいつ wiki を引くかは [agents/AGENTS.md](agents/AGENTS.md) の「私のナレッジ（Scraps wiki）を引く」に書いてある。

### MCP 呼び出しに trace ID を載せる

Claude Code の tracing を有効にして、HTTP の MCP ツール呼び出しに W3C の `traceparent` ヘッダを載せる。remote サーバー側のスパンをプロンプト単位の1トレースにまとめるためのもので、**クライアントのスパンはどこにも届けない**。届いたヘッダをサーバーがどう読むかは [boykush/infrastructure-as-code](https://github.com/boykush/infrastructure-as-code) が持つ。

設定は [claude-code/settings.json](claude-code/settings.json) の `env` にある。Claude Code は traces の exporter が無いと ID も載せないので、宛先だけ置いている。宛先は誰も listen していないローカルのポートで、export は接続拒否で即座に失敗し、スパンは捨てられる。OTLP 標準の 4318 を避けたのは、別件でローカルに立てた collector がこのスパンを受け取らないようにするため。実際の送り先ができたら、変えるのはこの URL だけ。

metrics と logs の exporter は置かない（未設定なら無効のまま）。`OTEL_LOG_*` も置かないので、スパンにプロンプト本文・ツール引数・Bash コマンドの全文は入らない。それでもツール名やアカウントの識別子は入るので、そのポートを listen するものを立てれば、それを受け取ることになる。

user scope の設定なので、このマシンの全セッションに効く。`boykush` 配下以外のリポジトリでも、セッションが繋ぐ HTTP の MCP サーバーすべてに ID が届く（ID は乱数で、内容を含まない）。project / local settings からは tracing を有効にできないので、対象を `boykush` 配下に絞る書き方は無い。止めることはできて、ID を載せたくないリポジトリでは、その repo の `.claude/settings.local.json` の `env` で `OTEL_TRACES_EXPORTER` を `none` にする（どの scope が何を上書きできるかは Claude Code の [settings reference](https://code.claude.com/docs/en/settings-reference#variables-claude-code-ignores-in-env) が持つ）。

tracing を有効にすると、ID を載せる以外の挙動も変わる（Bash の子プロセスに `TRACEPARENT` が入る、など）。一覧は Claude Code の [Monitoring](https://code.claude.com/docs/en/monitoring-usage#traces-beta) が持つ。

Codex にはまだ入れていない。`~/.codex/config.toml` の `[otel]` に同じ宛先を置けば ID は載るが、呼び出し元の trace context を MCP リクエストに載せる変更（[openai/codex#47212](https://github.com/openai/codex/pull/47212)）が入ったのは 0.157.0 で、それ未満では MCP 接続ごとの1トレースになり、プロンプト単位にまとまらない。

## 更新

- **mise 本体**: renovate が `min_version` と `bin/mise` の埋込版を lockstep で追従（minimum release age 付き、同じ depName なので1 PR で一括）。日常で最新にしたいときは `mise self-update`。`bin/mise` を綺麗に作り直したいときだけ手動再生成する: `mise generate bootstrap -w bin/mise`（checksum baseline も最新化される）
- **CLI ツール**: renovate の PR で `[tools]` の版数を追従（lockfile は使わないので PR は config.toml の1行差分だけ）。手動なら `mise upgrade`
- **管理対象リポジトリ**: `mise bootstrap` の repos ステップが `~/dotfiles` を `main` へ追従。毎回 `git ls-remote` でローカル HEAD と origin/main を照合し、差分があれば `git fetch` → `checkout main` → `pull --ff-only` で更新する（dirty なら適用前に停止。push 前のローカル commit で diverge していても ff-only が失敗するだけで履歴は書き換えない）
- **アプリが書き換える設定**: `~/.claude/settings.json` は merge なので、Claude Code（CLI / デスクトップアプリ）での設定変更はマシン側のファイルにだけ入る。宣言したキーは次の適用で宣言内容に戻り、宣言していないキーは残る。全マシンに広げたい変更は `claude-code/settings.json` に書いてコミットする

### main の変更が反映されるまで

LaunchAgent の [macos/bin/dotfiles-sync](macos/bin/dotfiles-sync) が定期的に main を取り込み、新しいコミットがあれば適用する。間隔は `mise/config.toml` の `[bootstrap.macos.launchd.agents.dotfiles-sync]` が持つ。`~/dotfiles` が main 以外のブランチにいるか、未コミットの変更があるときは何もしない。失敗すると通知を出す。ログは `~/Library/Logs/dotfiles-sync.log`。

次は自動では反映されない。

- `[bootstrap.packages]` と LaunchAgent の変更: `./bin/mise bootstrap` を手で実行する
- Chrome の見た目: Chrome の起動中に適用された分は終了時に消えるので、[Chrome](#chrome) の手順で適用し直す
- Spaces パネルの `manifest.json` と `background.js`: `chrome://extensions` で再読み込みする

手で流す場合、各マシンは `./bin/mise bootstrap` の再実行で main に収束する。bootstrap は dotfiles ステップ直後に config をディスクから再読込するため、repos ステップが pull した変更のうち **symlink 先・copy 元ファイルの中身・`[bootstrap.macos.defaults]`・`[tools]` は同じ run で反映**される。一方、再読込より前に評価される **`[bootstrap.packages]` と `[dotfiles]` のエントリ増減・block 本文は次の run 送り**になる。これらを含む変更を取り込むときは bootstrap を続けて2回流すか、先に `git pull` してから流す（checkout が既に main 先端なら lag は出ない）。収束の機械確認は `./bin/mise bootstrap status --missing`（CI と同じ検証）。

`min_version` の bump（renovate が `bin/mise` 埋込版と lockstep で追従）を bootstrap 自身の pull で取り込んだ回は、config 再読込時の min_version チェックで一度停止するが、次回は pull 済みの新 `bin/mise` が新しい mise を self-install して通る（自己修復）。

## Chrome

本体、見た目の設定（`chrome/preferences.json`）、iCloud パスワードの拡張機能は `mise/config.toml` で宣言している。見た目の設定は Chrome が終了時に上書きするので、Chrome を終了してから `mise bootstrap dotfiles apply` で適用する。

ログインごとにプロファイルを分け、宣言できない次の作業をプロファイルごとに1回行う。

1. 右上のアイコンからプロファイルを追加し、Google アカウントでログインする
2. `chrome://extensions` で「デベロッパー モード」をオンにし、「パッケージ化されていない拡張機能を読み込む」で `~/dotfiles/chrome/spaces` を選ぶ
3. iCloud パスワードが追加されたと Chrome が知らせたら、有効にする

### Spaces パネル

`chrome/spaces` は、ブックマークバーのフォルダを Arc の Space のように切り替える自作の拡張機能。フォルダ1つが Space 1つになり、フォルダ名の先頭の絵文字（`💼 仕事`）がパネル下端の切り替えアイコンになる。絵文字がなければ名前の1文字目を使う。絵文字と名前は、パネル上部の Space 名を押して変えられる。同じ場所で「GitHub の PR を表示」をオンにした Space には、レビュー依頼と自分の PR が並ぶ（GitHub のログインを使うので、トークンは要らない）。中の `Favorites` は上のアイコン列に、`Pinned` は一覧に出るので、ピンの追加や並べ替えはブックマークの編集で行う。

パネルはページ上の最初の操作で開く（`Control+S` でも開く）。更新を取り込んだら、`chrome://extensions` で拡張機能を再読み込みする。

## macOS 標準のキーボード・日本語入力設定

日本語のライブ変換は `mise/config.toml` の `[bootstrap.macos.defaults]` で管理する。
通常の bootstrap に含まれ、設定だけを適用する場合は次を使う。

```bash
./bin/mise bootstrap macos defaults apply
```

入力ソース切り替え・Spotlight のショートカット・外付けキーボードは、macOS 標準コマンドを使う任意のタスクで適用する。

```bash
./bin/mise run macos:input-source --dry-run
./bin/mise run macos:spotlight --dry-run
./bin/mise run macos:keyboard --dry-run
# 表示した対象と内容を確認して適用
./bin/mise run macos:input-source
./bin/mise run macos:spotlight
./bin/mise run macos:keyboard
```

`macos:spotlight` は Control + Return を「Spotlight 検索を表示」に割り当てる。
Spotlight のショートカットは1つしか持てないため、⌘Space では開かなくなる。他のショートカットは維持する。
適用時にショートカット設定を読み直すので、ログアウトは不要。

`macos:input-source` は Control + Space を「前の入力ソース」に割り当てる。
他のショートカットは維持する。英語（ABC 等）と日本語をシステム設定で追加しておき、
適用後はログアウト・ログインして反映する。入力ソースが3つ以上あれば英日専用の切り替えにはならない。
ライブ変換を無効にすると、入力したひらがなを Space で変換する従来方式になる。
入力ソースの追加や辞書・学習データの移植は行わない。

`macos:keyboard` は2段階で適用する。

- **全キーボード共通**: [macos/common-keyboard.json](macos/common-keyboard.json)（Caps Lock → Control）。
  `--matching` なしで設定し、内蔵キーボードを含むすべてのキーボードに効く。
- **特定の外付けキーボード**: [macos/external-keyboard.json](macos/external-keyboard.json)。
  VendorID / ProductID とキーボードの Usage が一致するデバイスの UserKeyMapping を置き換える。
  デバイス単位の設定は共通設定より優先されるため、共通の割り当てもこちらに含める。
  接続されていなければスキップし、その旨を表示する。

同じ値を再適用できるが、別途設定した UserKeyMapping との自動マージは行わない。Karabiner を終了してから実行する。
再起動・再接続でマッピングが失われるため、その後はタスクを再実行する（常駐処理は追加しない）。
実際のキー操作は対象キーボードで確認する。

参考: [Apple の修飾キー設定](https://support.apple.com/ja-jp/guide/mac-help/mchlp1011/mac)、
[hidutil の仕様と再起動時の制限](https://developer.apple.com/library/archive/technotes/tn2450/)、
[日本語入力のライブ変換](https://support.apple.com/ja-jp/guide/japanese-input-method/jpim10265/mac)。

### ログイン時の再適用

`mise bootstrap` の dotfiles ステップが LaunchAgent
[macos/launchagents/com.github.boykush.dotfiles.macos-keyboard.plist](macos/launchagents/com.github.boykush.dotfiles.macos-keyboard.plist)
を `~/Library/LaunchAgents` に copy で置く。ログインのたびに `mise run macos:keyboard` を1回だけ実行するので、
再起動後に手でタスクを流す必要はない（常駐はしない）。ログは `/tmp/com.github.boykush.dotfiles.macos-keyboard.log`。
ログアウトせずに今すぐ読み込むなら次を使う。

```bash
launchctl bootstrap "gui/$(id -u)" ~/Library/LaunchAgents/com.github.boykush.dotfiles.macos-keyboard.plist
```

### 外付けキーボード接続時の再適用

hidutil の割り当てはデバイス単位なので、外付けキーボードを抜き差しする・ログイン後に認識し直されると消える。
LaunchAgent [macos/launchagents/com.github.boykush.dotfiles.macos-keyboard-attach.plist](macos/launchagents/com.github.boykush.dotfiles.macos-keyboard-attach.plist)
が launchd の IOKit マッチング（`LaunchEvents` の `com.apple.iokit.matching`）で接続を待ち、繋がるたびに
`mise run macos:keyboard` を流す。こちらも常駐はせず、接続時だけ起動する。ログは `/tmp/com.github.boykush.dotfiles.macos-keyboard-attach.log`。

launchd が起動したプロセスは接続イベントを XPC で受け取らないと、launchd が起動し直し続ける。
シェルからは受け取れないため、受け取りとタスク起動を [macos/bin/keyboard-attach.swift](macos/bin/keyboard-attach.swift) が担う。
`swift` は Command Line Tools に含まれ、`git` を使うために入っている前提。

マッチングの VendorID / ProductID は plist に直書きしている（launchd が plist 以外を読めないため）。
[macos/external-keyboard.json](macos/external-keyboard.json) の `matching` を変えるときは plist も揃える。

### hjkl でのカーソル移動

Control（左右・Caps Lock 由来を問わない）を押しながら h / j / k / l で ← ↓ ↑ → を送る。
Shift・Option・Command との組み合わせ（選択・単語移動など）もそのまま効く。
代わりに Ctrl+H（1文字削除）・Ctrl+J・Ctrl+K・Ctrl+L は、どのアプリにも届かなくなる。

`hidutil` はキーの組み合わせを扱えないため、Control + hjkl をホットキーとして登録して矢印キーを送る
[macos/bin/hjkl-arrows.swift](macos/bin/hjkl-arrows.swift) を LaunchAgent
[macos/launchagents/com.github.boykush.dotfiles.hjkl-arrows.plist](macos/launchagents/com.github.boykush.dotfiles.hjkl-arrows.plist)
で常駐させる。初回起動時に `~/.local/bin/hjkl-arrows` へビルドし、以後はソースが変わったときだけビルドし直す。
ログは `/tmp/com.github.boykush.dotfiles.hjkl-arrows.log`。

全キーを横取りする方式（CGEventTap）は Control + Space の入力切り替えを目に見えて遅らせたため使わない。

初回はシステム設定の「プライバシーとセキュリティ」で `hjkl-arrows` に**アクセシビリティ**を許可する。
許可されるまでプロセスは待機する（待機中はログに出る）。許可は動いているプロセスには反映されないため、
許可したら次で再起動する（ログアウト・ログインでもよい）。

```bash
launchctl kickstart -k "gui/$(id -u)/com.github.boykush.dotfiles.hjkl-arrows"
```

権限はバイナリに付くため、ソースを変えてビルドし直したときは、一覧の `hjkl-arrows` を「−」で消してから追加し直す。
