# 余韻

ピアノ曲と映像をブラウザの中で自動生成する静的サイト。ビルドも外部ライブラリも不要です。

- `js/composer2.js` 番号（seed）から作曲。拍子6種・調と旋法・和音進行・曲の構成・伴奏の型・長さ（60〜240秒）を毎回組み立てる
- `js/composer.js` 番号 999999 までの曲の作曲（共有済みのアドレスの曲を変えないために残している）と共通部品
- `js/piano.js` ピアノの音を倍音合成で生成
- `js/visual.js` 鳴った音を円・線・音程名・等高線で描画（網・膜）
- `js/motion.js` モーショングラフィックス風の描画（流体・立体・図形・追跡3種）
- `js/app.js` 再生・録画・操作

「この曲を録画」は、再生中のどこで押しても曲の最初から録画し直します。動画の左下にはこのサイトのアドレスが入ります。

映像と色は、初期設定では曲ごとにランダムに変わります。操作欄で好きなものに固定できます。

`#1234` のように URL へ番号を付けると、同じ曲を開けます（ランダムの映像と色も同じになります）。
キー: Space 再生/一時停止、N 次の曲、V 映像、T 音色、C 色

GitHub Pages では、リポジトリの Settings → Pages で `main` ブランチのルートを公開元に選びます。

## 音源のクレジット

音色「実録音グランド」は次の録音を使っています（`samples/salamander.js`）。ほかの音色はすべて計算で合成しています。

- [Salamander Grand Piano](https://archive.org/details/SalamanderGrandPianoV3) / Alexander Holm
- ライセンス: [Creative Commons Attribution 3.0](https://creativecommons.org/licenses/by/3.0/)
- [Tonejs/audio](https://github.com/Tonejs/audio) の MP3 版を使用。演奏時に音量・音程・音質を加工し、残響を加えています。
- この音色で録画すると、動画の左下にクレジットが入ります。

## 権利について

このリポジトリのコードには、オープンソースライセンスを付けていません。閲覧は自由ですが、複製・改変・再配布の許可はしていません。

`samples/` の録音素材だけは別で、上記のとおり Alexander Holm 氏の作品として CC BY 3.0 で提供されています。
