# QtRayMarching — SINGULARITY / 特異点

星雲に浮かぶ機械遺跡に進入し、回転するリングに囲まれた特異点を抜けて結晶の迷宮へ。72秒で一周するリアルタイム・レイマーチングデモです。形状、星空、光の粒子をすべて GLSL で生成します。

![遺跡、導管、特異点、フラクタル空間の描画例](docs/singularity.jpg)

## 起動

Qt Creator で `QtRayMarching.pro` を開いて実行します。C++17、Qt Widgets、Qt OpenGL、デスクトップ版 OpenGL 4.0 Core 以上が必要です。Qt 6 では OpenGL Widgets も使用します。

Linux で Qt 6 を使ってビルドする場合は、プロジェクトの直下で以下を実行します。

```sh
mkdir -p build/release
cd build/release
qmake6 ../../QtRayMarching.pro
make -j4
./QtRayMarching
```

## 操作

| キー | 操作 |
| --- | --- |
| Space | 一時停止・再開 |
| ← / → | 5秒戻る・進む |
| 1 / Home | 機械遺跡への接近（0秒） |
| 2 | 導管の飛行（16秒） |
| 3 | 特異点の周回（32秒） |
| 4 | フラクタル空間（45秒） |
| F11 | 全画面表示の切り替え |
| Esc | 全画面を解除。ウィンドウ表示では終了 |

## 描画

- `shaders/station.frag` で機械構造を距離関数で組み立て、発光する降着円盤を合成します。
- `shaders/infinity.frag` で空間の反転と回転を繰り返し、万華鏡状の結晶を描きます。
- `GLWidget.cpp` がシーンを半精度浮動小数点のバッファに描き、`downsample.frag` と `compose.frag` でブルーム、放射状のブラー、トーンマッピングを適用します。
- 内部解像度の上限は 1920×1080 です。GPU の描画時間に応じて解像度を調整し、ウィンドウのピクセル数に合わせて出力します。
