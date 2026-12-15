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

`mise bootstrap` は現行 config に対して宣言的なセットアップを順に流す1コマンドで、この repo では **`[bootstrap.packages]` の GUI アプリ・フォント（brew-cask。アプリは `/Applications`、フォントは `~/Library/Fonts`）**・**`[bootstrap.repos]` の dotfiles リポジトリ自身（`~/dotfiles` を `main` に追従）**・**`[tools]` の CLI ツール**・**`[dotfiles]` のシンボリックリンク／ファイル内ブロック編集**・**`[bootstrap.macos.*]` の macOS 設定と LaunchAgent** を一括適用する。宣言的ステップは収束するため再実行は安全で、状況は `./bin/mise bootstrap status` で確認できる。

- `bin/mise` は初回に mise 本体を `~/.cache/mise` へ取得してから実行する（mise 未導入でも動く）。リポジトリ内で実行するため `mise/conf.d/*.toml` がローカル config として読まれる。埋込版は renovate が `min_version` と lockstep で追従するため floor を下回らない（任意で最新化するなら `./bin/mise self-update`）。
- 適用される dotfiles は `~/.zshrc` や `~/.config/*` など。mise 設定自身もここで張る。`mise/conf.d/*.toml` を `~/.config/mise/conf.d/` へ1ファイルずつ symlink し、`~/.config/mise/config.toml` は作らない（[mise 設定の置き場所](#mise-設定の置き場所)）。以降は新しい対話シェルで `.zshrc` の activate（`~/dotfiles/bin/mise` を絶対パス参照）が mise とツール群を使えるようにする。シェル初期化を経ないスクリプト等からは `~/dotfiles/bin/mise` を絶対パスで呼ぶ。
- `[bootstrap.repos]` を含むため `mise bootstrap` は管理対象リポジトリが clean であることを要求する（ローカル変更があると repos ステップで安全のため停止するので、コミット / stash してから実行する）。Claude Code が書き換える `~/.claude/settings.json` は merge で適用しているので、アプリ側の設定変更では dirty にならない（取り込み方は[更新](#更新)）。

> 個別に実行したいときは `./bin/mise bootstrap dotfiles apply`（dotfiles のみ）／ `./bin/mise install`（tools のみ）／ `./bin/mise bootstrap packages apply`（GUI アプリ・フォントのみ）／ `./bin/mise bootstrap repos apply`（dotfiles リポジトリのみ）も使える。`mise bootstrap <part>` はサブコマンド必須なので `apply`（状況確認なら `status`）まで書く。なお `mise bootstrap` コマンドは、ラッパー `bin/mise` を生成する `mise generate bootstrap`（下記「更新」）とは別物。

### 3. GitHub 認証

`gh auth login` で認証する（git も gh も gh の保存トークンを利用。git の HTTPS 認証は `.gitconfig` の `gh auth git-credential` ヘルパー経由）。

## パッケージ管理

- **mise 本体**: `bin/mise`（`mise generate bootstrap` 出力）で導入し、`mise self-update` で最新化。版数は renovate が `min_version` と埋込版を lockstep で追従（[更新](#更新)参照）
- **CLI ツール**: `mise/conf.d/tools.toml`の`[tools]`（aqua backend。版数を pin し、aqua registry の checksum で検証）で宣言的に管理。renovate が追従
- **GUI アプリ**: `mise/conf.d/bootstrap.toml`の`[bootstrap.packages]`（brew-cask backend）で宣言的に管理。`mise bootstrap`で`/Applications`へ導入（mise 組み込みのインストーラーが Homebrew cask API から直接取得するため brew バイナリは不要）
- **フォント**: `mise/conf.d/bootstrap.toml`の`[bootstrap.packages]`（`brew-cask:font-hack-nerd-font`）で Hack Nerd Font を `~/Library/Fonts` に導入（GUI アプリと同じ brew-cask backend）
- **dotfiles**: `mise/conf.d/dotfiles.toml`の`[dotfiles]`でシンボリックリンク（設定ファイル。アプリ自身が書き換える `~/.claude/settings.json` は merge）とファイル内ブロック編集（`~/.zshrc` のシェル初期化）を宣言的に管理（`mise bootstrap`で適用。`mise bootstrap dotfiles apply`で個別適用も可）
- **npm**: `mise/conf.d/env.toml`の`NPM_CONFIG_REGISTRY`で既定レジストリを [Takumi Guard](https://shisho.dev/docs/t/guard/quickstart/)（悪意あるパッケージのブロックプロキシ）に設定
- **GitHub認証**: `gh auth login`（gh は保存トークン、git は `.gitconfig` の `gh auth git-credential` ヘルパー経由で認証）

### mise 設定の置き場所

mise の設定は目的別に `mise/conf.d/*.toml` へ分け、各マシンの `~/.config/mise/conf.d/` へ1ファイルずつ symlink する。マシン側が自分の設定を `conf.d` に置けば同じ層に並び、重なるキーはファイル名順で後に読まれるほうが勝つ。どちらが勝つかはマシン側がファイル名で決められる。

- global の中では `conf.d/*.toml` を名前順に読み、最後に `config.toml` を読む。後に読んだほうが勝つので、dotfiles は `config.toml` を持たない。持つと、マシン側が `conf.d` に置いた設定を上書きしてしまう。
- 同じ理由で `mise use -g` は使わない。`config.toml` に書き込むので、足したいツールは `mise/conf.d/tools.toml` に書く。
- `conf.d` をディレクトリごと symlink しないのは、マシン側が置いたファイルをこのリポジトリに入れないため。
- tasks の本体は `mise/tasks/` に置き、`mise/conf.d/tasks.toml` で1つずつ宣言する。`task_config.includes` は合算されず後勝ちなので、マシン側が書くと個人の置き場が消えるため。task を足すときは、説明などもこの toml に書く（`file` で指したファイルの `#MISE` ヘッダは読まれない）。
- `~/dotfiles` の中で mise を動かすと、`mise/conf.d/*.toml` は project config としても読まれ、マシン側の global の設定より強くなる。`./bin/mise bootstrap` の間はこの状態になる。

## AI エージェントへの配布物

リポジトリ横断で使う MCP サーバーとスキルは、外から来るものを apm package として取り込み、Claude Code と Codex の両方へ同じ宣言から配る。ほかのリポジトリと同じく、宣言は直下の `apm.yml`、`apm install` の生成物（skill・MCP の定義・lockfile）もコミットする。違うのは、その生成物へ各マシンの user scope を `mise/conf.d/dotfiles.toml` の `[dotfiles]` がつなぐところだけ。

### MCP サーバー

サーバーの定義は、そのサーバーを持つリポジトリが apm package として配り、どれを取るかは `apm.yml` が持つ。**サーバー名も URL も各 package の `mcp.json` が持つ**ので、ここには写さない。

**global に載せるのは wiki だけ**。wiki は [agents/AGENTS.md](agents/AGENTS.md) がセッションを問わず引かせる1次ソースで、リポジトリの外で始めたセッションからも引ける必要がある。

[boykush/adr](https://github.com/boykush/adr) は `boykush` 配下のリポジトリに横断する決定の置き場で、適用範囲も `boykush` 配下と明記している。一方 dotfiles はこのマシンの全セッションに効き、`boykush` 配下以外のリポジトリにも及ぶので、adr を扱うときは**範囲外へ決定を持ち込まないよう注意する**。global に載せていないのはこのためで、`adr` は必要なリポジトリが自分の `apm.yml` で宣言する。

### 外から来る skill

`apm.yml` だけで宣言し、Claude Code の `enabledPlugins`（[claude-code/settings.json](claude-code/settings.json)）には書かない。あれは Claude Code にしか効かず、入っている版もアプリの runtime しか知らないので、宣言からは何が効いているか分からない。

**command は Codex へ届かない**（apm から見て Claude Code は skill も command も native だが、Codex は skill だけ）ので、両方で使うものは skill にする。

Codex にも plugin を marketplace から入れる口が `~/.codex/config.toml` にあり、**そちらの plugin の宣言は dotfiles の管理外**なので、apm で配るものは向こうで無効化する。

クライアントが自分で用意するものは宣言しない。`skill-creator` は、Claude Code には claude.ai のアカウントから同期され、Codex は `~/.codex/skills/.system` に同梱している。

### 自前の skill

`.apm/skills/` に置き、`apm install` が外から来るものと同じ生成先へ配る。使うのはこのマシンの user scope だけなので、plugin にも版の tag にもしない。ほかの repo から引きたくなったら、そのとき plugin にする。

`doc-refactor` がここにあるのは、[agents/AGENTS.md](agents/AGENTS.md) が名指しして従わせる skill で、直す理由が同じところで生まれるため。command ではなく skill にしてあるのは、command が Codex へ届かないため。

### 更新

`.claude/skills`・`.agents/skills`・`.mcp.json`・`.codex/config.toml`・`apm.lock.yaml` は生成物なので、手で直さない。`apm.yml` か `.apm/` を変えたら作り直して、同じコミットに入れる。

```bash
apm install
```

依存の更新 PR では、[renovate-runner](https://github.com/boykush/renovate-runner) の共通の設定が同じコミットで作り直す。

symlink なので、`~/.claude/skills` の側で編集すると、`~/dotfiles` の生成物が変わる。戻すかコミットするまで、`mise bootstrap` は止まる（[main の変更が反映されるまで](#main-の変更が反映されるまで)）。

マージされれば、skill は各マシンが main を取り込んだ時点で、MCP サーバーは続く `[dotfiles]` の適用で効く。skill を増減するときは `[dotfiles]` の行も揃える。MCP サーバーを減らすときは、merge が消えたキーを消さないので、各マシンで `claude mcp remove -s user <name>` と `codex mcp remove <name>` を実行する。

依存は SHA で pin する。ref を省くと apm が `1 dependency unpinned` と警告し、`#main` では Renovate に上げる値が無い。更新の追い方と待機日数も renovate-runner の `config.js` が持つ。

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
- **CLI ツール**: renovate の PR で `[tools]` の版数を追従（lockfile は使わないので PR は `mise/conf.d/tools.toml` の1行差分だけ）。手動なら `mise upgrade`
- **管理対象リポジトリ**: `mise bootstrap` の repos ステップが `~/dotfiles` を `main` へ追従。毎回 `git ls-remote` でローカル HEAD と origin/main を照合し、差分があれば `git fetch` → `checkout main` → `pull --ff-only` で更新する（dirty なら適用前に停止。push 前のローカル commit で diverge していても ff-only が失敗するだけで履歴は書き換えない）
- **アプリが書き換える設定**: `~/.claude/settings.json` は merge なので、Claude Code（CLI / デスクトップアプリ）での設定変更はマシン側のファイルにだけ入る。merge は `missing` なので、マシン側がすでに値を持つキーには触らず、無いキーだけを埋める。全マシンに広げたい変更は `claude-code/settings.json` に書いてコミットする。値を変えたキーは、すでにそのキーを持つマシンには届かないので、そのマシンで該当キーを消してから適用する

### main の変更が反映されるまで

自動では反映されない。取り込みたいマシンで `./bin/mise bootstrap` を流す。流しても、次は別の操作が要る。

- 宣言とぶつかる既存ファイルがあると止まる: 中身を確かめてから `--force-dotfiles` を付けて流し直す（退避せずに置き換える）
- Chrome の見た目: Chrome の起動中に適用された分は終了時に消えるので、[Chrome](#chrome) の手順で適用し直す
- Spaces パネルの `manifest.json` と `background.js`: `chrome://extensions` で再読み込みする

各マシンは `./bin/mise bootstrap` の再実行で main に収束する。bootstrap は dotfiles ステップ直後に config をディスクから再読込するため、repos ステップが pull した変更のうち **symlink 先・copy 元ファイルの中身・`[bootstrap.settings.macos.defaults]`・`[tools]` は同じ run で反映**される。一方、再読込より前に評価される **`[bootstrap.packages]` と `[dotfiles]` のエントリ増減・block 本文は次の run 送り**になる。これらを含む変更を取り込むときは bootstrap を続けて2回流すか、先に `git pull` してから流す（checkout が既に main 先端なら lag は出ない）。収束の機械確認は `./bin/mise bootstrap status --missing`（CI と同じ検証）。

`min_version` の bump（renovate が `bin/mise` 埋込版と lockstep で追従）を bootstrap 自身の pull で取り込んだ回は、config 再読込時の min_version チェックで一度停止するが、次回は pull 済みの新 `bin/mise` が新しい mise を self-install して通る（自己修復）。

## Chrome

本体、見た目の設定（`chrome/preferences.json`）、iCloud パスワードの拡張機能は `mise/conf.d/` で宣言している。見た目の設定は Chrome が終了時に上書きするので、Chrome を終了してから `mise bootstrap dotfiles apply` で適用する。

ログインごとにプロファイルを分け、宣言できない次の作業をプロファイルごとに1回行う。

1. 右上のアイコンからプロファイルを追加し、Google アカウントでログインする
2. `chrome://extensions` で「デベロッパー モード」をオンにし、「パッケージ化されていない拡張機能を読み込む」で `~/dotfiles/chrome/spaces` を選ぶ
3. iCloud パスワードが追加されたと Chrome が知らせたら、有効にする

### Spaces パネル

`chrome/spaces` は、ブックマークバーのフォルダを Arc の Space のように切り替える自作の拡張機能。フォルダ1つが Space 1つになり、フォルダ名の先頭の絵文字（`📚 読書`）がパネル下端の切り替えアイコンになる。絵文字がなければ名前の1文字目を使う。パネルの上でトラックパッドを二本指で左右にスワイプすると、隣の Space に切り替わる。絵文字と名前は、パネル上部の Space 名を押して変えられる。同じ場所で「GitHub の PR を表示」をオンにした Space には、レビュー依頼と自分の PR が並ぶ（GitHub のログインを使うので、トークンは要らない）。中の `Favorites` は上のアイコン列に、`Pinned` は一覧に出る。`Pinned` の中にフォルダを作ると、その名前が見出しになって一覧を分けられる。ピンの追加や並べ替えはブックマークの編集で行う。

パネル右上の 🧹 は Arc の Tidy にあたり、同じ URL のタブを1枚に減らし、ピン以外のタブをサイトごとのタブグループにまとめる（同じ名前のグループがあればそこへ足し、自分でグループに入れたタブには触れない）。閉じたタブは `Command+Shift+T` で戻せる。

Arc の Archive と同じく、しばらく見ていないタブは自動で閉じる（初期値は12時間）。Space のピン、ブックマークにある URL、表示中・Chrome でピン留め・音が出ているタブは残す。閉じたタブはパネル右上の 🗄️ に新しい順に並び、押すと開き直せる。閉じるまでの時間も同じ場所で 12時間・1日・7日・30日から選ぶ。

パネルはページ上の最初の操作で開く（`Control+S` でも開く）。Arc と同じキーで、今のタブの URL をコピーできる（Chrome の DevTools の割り当てより拡張機能が優先されない場合は、`chrome://extensions/shortcuts` でキーを確かめる）。更新を取り込んだら、`chrome://extensions` で拡張機能を再読み込みする。

見た目を変えるときは `mise run chrome:storybook` で、仕様として守りたい見た目を確かめる。模擬データで動くので、ブックマークやタブには触らない。

## macOS 標準のキーボード・日本語入力設定

日本語のライブ変換と、入力ソース切り替え・Spotlight のショートカットは、`mise/conf.d/macos.toml` の macOS の defaults で管理する。
通常の bootstrap に含まれ、設定だけを適用する場合は次を使う。

```bash
./bin/mise bootstrap --only macos-defaults
```

`./bin/mise bootstrap macos defaults apply` は hook を実行しないので、ショートカットがログアウトするまで効かないことがある。

Spotlight のショートカットは1つしか持てないため、Control + Return に割り当てると ⌘Space では開かなくなる。同じキーを使うランチャー（Alfred など）とは併用できない。

Control + Space は「前の入力ソース」なので、英語（ABC 等）と日本語をシステム設定で追加しておく。入力ソースが3つ以上あれば英日専用の切り替えにはならない。
ライブ変換を無効にすると、入力したひらがなを Space で変換する従来方式になる。
入力ソースの追加や辞書・学習データの移植は行わない。

外付けキーボードは、macOS 標準コマンドを使うタスクで適用する。

```bash
./bin/mise run macos:keyboard --dry-run
# 表示した対象と内容を確認して適用
./bin/mise run macos:keyboard
```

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

### LaunchAgent

次の3つは `mise/conf.d/macos.toml` の `[bootstrap.macos.launchd.agents]` で宣言し、`mise bootstrap` が配置と読み込みまで行う。ログの場所も宣言にある。個別の適用と確認は次を使う。

```bash
./bin/mise bootstrap macos launchd-agents apply
./bin/mise bootstrap macos launchd-agents status
```

### ログイン時の再適用

`macos-keyboard` がログインのたびに `mise run macos:keyboard` を1回だけ実行するので、再起動後に手でタスクを流す必要はない（常駐はしない）。

### 外付けキーボード接続時の再適用

hidutil の割り当てはデバイス単位なので、外付けキーボードを抜き差しする・ログイン後に認識し直されると消える。
`macos-keyboard-attach` が launchd の IOKit マッチングで接続を待ち、繋がるたびに `mise run macos:keyboard` を流す。こちらも常駐はせず、接続時だけ起動する。

launchd が起動したプロセスは接続イベントを XPC で受け取らないと、launchd が起動し直し続ける。
シェルからは受け取れないため、受け取りとタスク起動を [macos/bin/keyboard-attach.swift](macos/bin/keyboard-attach.swift) が担う。
`swift` は Command Line Tools に含まれ、`git` を使うために入っている前提。

マッチングの VendorID / ProductID は宣言にも書いている（launchd が JSON を読めないため）。
[macos/external-keyboard.json](macos/external-keyboard.json) の `matching` を変えるときは `launch_events` も揃える。

### hjkl でのカーソル移動

Control（左右・Caps Lock 由来を問わない）を押しながら h / j / k / l で ← ↓ ↑ → を送る。
Shift・Option・Command との組み合わせ（選択・単語移動など）もそのまま効く。
代わりに Ctrl+H（1文字削除）・Ctrl+J・Ctrl+K・Ctrl+L は、どのアプリにも届かなくなる。

`hidutil` はキーの組み合わせを扱えないため、Control + hjkl をホットキーとして登録して矢印キーを送る
[macos/bin/hjkl-arrows.swift](macos/bin/hjkl-arrows.swift) を LaunchAgent `hjkl-arrows` で常駐させる。
初回起動時に `~/.local/bin/hjkl-arrows` へビルドし、以後はソースが変わったときだけビルドし直す。

全キーを横取りする方式（CGEventTap）は Control + Space の入力切り替えを目に見えて遅らせたため使わない。

初回はシステム設定の「プライバシーとセキュリティ」で `hjkl-arrows` に**アクセシビリティ**を許可する。
許可されるまでプロセスは待機する（待機中はログに出る）。許可は動いているプロセスには反映されないため、
許可したら次で再起動する（ログアウト・ログインでもよい）。

```bash
launchctl kickstart -k "gui/$(id -u)/dev.mise.hjkl-arrows"
```

権限はバイナリに付くため、ソースを変えてビルドし直したときは、一覧の `hjkl-arrows` を「−」で消してから追加し直す。
