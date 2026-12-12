# Arc から Chrome への移行

Arc の Space とピン留めはマシンごとに違うので、結果は宣言せず、各マシンでこの手順を1回行う。Chrome 自体の用意は README の「Chrome」にある。

**書き出しの期限は 2026-12-22。** 以降は Arc が開けなくなる。全マシンの移行が済んだら、この文書と `mise/tasks/arc/` は消す。

## 1. 書き出す

```bash
mise run arc:export
```

そのマシンの Arc を読み、Space ごとに1つのブックマークファイルを `~/Documents/arc-export` に作る。Arc のデータは変更しない。表示される `[ ]` は、その Space が使っていた Arc のプロファイル名。

ファイルには私的な URL が入るので、リポジトリには置かない。

パスワードは含まれない。Arc に保存したものがあれば、Arc の設定から CSV に書き出して「パスワード」アプリに読み込み、CSV はすぐ消す。

## 2. Chrome に登録する

ログインが違う Space は Chrome のプロファイルを分け、同じログインの Space は1つのプロファイルにまとめる。不要な Space は飛ばす。

Chrome を終了してから、プロファイルごとに実行する。ファイルは並べて渡せる。初回は、ターミナルに Chrome の操作を許可するか macOS が尋ねる。

```bash
mise run arc:bookmark "Profile 1" ~/Documents/arc-export/02-*.html
```

`Profile 1` の部分はプロファイルのディレクトリ名で、`chrome://version` の「プロフィール パス」の末尾に出る。

## 3. 片付ける

数日使って問題なければ、Arc.app と `~/Documents/arc-export` を消す。
