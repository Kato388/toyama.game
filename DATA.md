# 富山駅周辺の地図データ

[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright/ja)
[地図データのライセンスは Open Database License 1.0（ODbL）です。](https://opendatacommons.org/licenses/odbl/1-0/)

[public/toyama.json](public/toyama.json) は、[Overpass API](https://overpass-api.de/) から取得した OpenStreetMap のデータを加工した派生データベースです。地図データを再配布するときは出典とライセンス表示を残してください。

## 収録範囲と精度

富山駅南口付近（北緯 36.701329 度、東経 137.213080 度）を原点とする約 2.2 km 四方を切り出しています。駅前を歩きやすくするため、ゲーム内では一部の建物や道路を独自モデルで置き換えています。現地の案内や測量には使えません。

- 座標 `p` はメートル単位の `[x, z]` 配列です。地図を駅舎に合わせ、正の x 軸は真東から南へ 26.85 度、正の z 軸は南口から広場に向かう方向です。頂点を簡略化し、小数第 1 位に丸めています。
- `buildings` は建物の外周です。高さ `h` はメートル単位で、OSM の高さを優先し、階数のみのときは 1 階あたり 3.4 m で推計します。どちらもない建物は 0 として描画時に補います。名称があれば `n` に収録します。
- `roads` は主な道路の中心線です。道路種別 `k` は OSM の `highway` タグに対応します。幅 `w` はメートル単位で、幅が不明な道路は車線数や道路種別から推計します。
- `water` は主な水面の外周です。建物と水面の外周には終端の重複頂点や中庭などの内周を含めていません。

## 任意のデータ更新

通常の実行には取得済みの JSON を使用し、Overpass API への接続はありません。地図を再生成する場合は、リポジトリ直下で Python 3.10 以降と Shapely 2.x を使います。

```sh
python -m pip install 'shapely>=2,<3'
python tools/prepare_map.py ../toyama-overpass.json
```

引数のファイルがあればその内容を読み、なければ最新のデータを取得して保存します。処理が終わると `public/toyama.json` が更新されます。地図は更新されるため、再取得すると形状や件数が変わる場合があります。

## 立山連峰の遠景

[src/tateyama.webp](src/tateyama.webp) は [Copernicus DEM GLO-30](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) の標高データをもとに制作した、富山駅から見た山並みです。[AWS Open Data](https://registry.opendata.aws/copernicus-dem/) の N36E137 と N37E137 の 2 区画を使用しました。方位ごとに手前から約 66 km まで地形をたどり、見える斜面を円筒面に投影しています。ゲーム内で稜線を見やすくするために高さを約 3 倍に強調し、斜面の向きや標高に応じた陰影、積雪、霞を加えました。遠景は駅を基準とした固定の眺望です。

> produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

## 描画素材とライブラリ

- 空と路面は [Poly Haven](https://polyhaven.com/license) の CC0 素材を使っています。空は [Kloofendal 48d Partly Cloudy Puresky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) のトーンマッピング済み画像を縮小しました。路面は [Concrete Tiles 02](https://polyhaven.com/a/concrete_tiles_02) と [Asphalt 02](https://polyhaven.com/a/asphalt_02) の色・法線・粗さの各テクスチャです。
- UIの欧文フォントは [Outfit](https://github.com/google/fonts/tree/main/ofl/outfit) です。[SIL Open Font License 1.1](public/OFL.txt) に従って同梱しています。
- 描画には [Three.js](https://threejs.org/) を使用しています。[MIT License](public/THREE-LICENSE.txt)。
