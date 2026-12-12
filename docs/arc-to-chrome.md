# Arc から Chrome への移行

Arc の Space・ピン留めタブ・アカウントはマシンごとに違うので、結果は宣言せず、各マシンでこの手順を1回行う。

**期限は 2026-12-22。** 以降は Arc が開けなくなる。全マシンの移行が済んだら、この文書と `mise/tasks/arc/` は消す。

## 1. 書き出す

```bash
mise run arc:export
```

そのマシンの Arc を読み、Space ごとに1つのブックマークファイルを `~/Documents/arc-export` に作る。Arc のデータは変更しない。表示される `[ ]` は、その Space が使っていた Arc のプロファイル名。

ファイルには私的な URL が入るので、リポジトリには置かない。

パスワードは含まれない。Arc に保存したものがあれば、Arc の設定から CSV に書き出して「パスワード」アプリに読み込み、CSV はすぐ消す。

## 2. Chrome を用意する

`mise bootstrap packages apply` で入る。すでに入っているマシンでは `chrome://settings/help` で最新か確かめる。縦タブは 2026年4月より前の版には無い。

更新できないときは、アプリの所有者を見る。

```bash
ls -ld "/Applications/Google Chrome.app"
```

今のユーザーでなければ自動更新が書き込めない。Chrome を終了してアプリをゴミ箱に移し、`mise bootstrap packages apply brew-cask:google-chrome` で入れ直す（プロファイルは `~/Library` にあるので残る）。

## 3. Space ごとのプロファイルに移す

ログインが違う Space は Chrome のプロファイルを分け、同じログインの Space は1つのプロファイルにまとめる。不要な Space は飛ばす。

1. Chrome の右上のアイコンから、足りないプロファイルを追加する
2. `chrome://version` の「プロフィール パス」の末尾で、プロファイルのディレクトリ名（`Default`、`Profile 1` など）を確かめる
3. Chrome を終了し、Space をそのプロファイルのブックマークバーに登録する。ファイルは並べて渡せる。初回は、ターミナルに Chrome の操作を許可するか macOS が尋ねる

   ```bash
   mise run arc:bookmark "Profile 1" ~/Documents/arc-export/02-*.html
   ```

4. Space を切り替えるパネルを入れる（README の「Chrome の Spaces パネル」）
5. その Space で使っていた Google アカウントでログインする
6. iCloud パスワードの拡張機能が追加されたと Chrome が知らせたら、有効にする

切り替えは `Cmd+Shift+M`、開いているウィンドウ同士なら `` Cmd+` ``。

## 4. 確かめて片付ける

- 各プロファイルで、主なサイトへのログインとパスワードの入力ができる
- 既定のブラウザを Chrome にした（`chrome://settings/defaultBrowser`）
- 数日使って問題なければ、Arc.app と `~/Documents/arc-export` を消す
