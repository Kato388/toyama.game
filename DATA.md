# 富山駅周辺の地図データ

[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright/ja)
[地図データのライセンスは Open Database License 1.0（ODbL）です。](https://opendatacommons.org/licenses/odbl/1-0/)

[public/toyama.json](public/toyama.json) は、[Overpass API](https://overpass-api.de/) から取得した OpenStreetMap のデータを加工した派生データベースです。地図データを再配布するときは出典とライセンス表示を残してください。

## 収録範囲と精度

富山駅南口付近（北緯 36.701329 度、東経 137.213080 度）を原点とする約 2.2 km 四方を切り出しています。地図の道路中心線を残し、バスの乗降場では道幅を広げています。駅舎や城などは独自モデルに置き換えました。現地の案内や測量には使えません。

- 座標 `p` はメートル単位の `[x, z]` 配列です。地図を駅舎に合わせ、正の x 軸は真東から南へ 26.85 度、正の z 軸は南口から広場に向かう方向です。頂点を簡略化し、小数第 1 位に丸めています。
- `buildings` は建物の外周です。高さ `h` はメートル単位で、OSM の高さを優先し、階数のみのときは 1 階あたり 3.4 m で推計します。どちらもない建物は 0 として描画時に補います。名称があれば `n` に収録します。
- `roads` は主な道路の中心線です。道路種別 `k` は OSM の `highway` タグに対応します。幅 `w` はメートル単位で、幅が不明な道路は車線数や道路種別から推計します。
- `water` は主な水面の外周です。建物と水面の外周には終端の重複頂点や中庭などの内周を含めていません。

## 追加データと独自モデル

| 資料と加工内容 | 参照データ・制作方法 |
| --- | --- |
| 市街地の地形と標高 | [国土地理院の数値標高モデルを加工](docs/TERRAIN.md) |
| 路面電車の経路と電停、バス乗り場 | [富山地方鉄道・富山市の GTFS-JP、CC0](docs/TRANSIT.md) |
| 建物高の推定、地図との対応、検証誤差 | [国土地理院ベクトルタイル提供実験と欧州委員会 GHSL の加工](docs/HEIGHTS.md) |
| 公園・樹林・歩道・駐車場 | [OpenStreetMap の切り出しと地表の整形](docs/LANDUSE.md) |
| 駅南口の商業施設とマルートの売り場 | [駅前の建物と参考資料](docs/LANDMARKS.md) |
| 富山市役所と展望室、タワー111、オーバード・ホール | [市役所と北口の建物と参考資料](docs/CIVIC.md) |
| 富岩運河環水公園と天門橋、カフェ、運河の岸線 | [公園の案内図とモデルの説明](docs/KANSUI.md) |

地図にある建物外周 5,650 件のうち、546 件に高さまたは階数の記録があります。残り 5,104 件は建物種別、面積、地域の平均建物高などを使って高さを補いました。元データと専用モデルの重複を取り除くため、画面に表示する棟数とは異なります。一般の建物の窓や一階の意匠、屋根の形状は描画時に生成します。立山珈琲、まちなか書店、ホテル水鏡は駅南の道路沿いに配置した架空の施設です。

## 任意のデータ更新

通常の実行には取得済みの JSON を使用し、Overpass API への接続はありません。地図を再生成する場合は、リポジトリ直下で Python 3.10 以降と Shapely 2.x を使います。

```sh
python -m pip install 'shapely>=2,<3'
python tools/prepare_map.py ../toyama-overpass.json
```

引数のファイルがあればその内容を読み、なければ最新のデータを取得して保存します。処理が終わると `public/toyama.json` が更新されます。地図は更新されるため、再取得すると形状や件数が変わる場合があります。標高タイルは[地形の再生成手順](docs/TERRAIN.md)に従い更新できます。地図を差し替えたら [建物高](docs/HEIGHTS.md) と [地表データ](docs/LANDUSE.md) も再生成します。専用モデルと運河の岸線は現在の輪郭に合わせているため、建物名や外周の頂点順序が変わった場合は調整が必要です。

## 立山連峰の遠景

[src/tateyama.webp](src/tateyama.webp) は [Copernicus DEM GLO-30](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) の標高データをもとに制作した、富山駅から見た山並みです。[AWS Open Data](https://registry.opendata.aws/copernicus-dem/) の N36E137 と N37E137 の 2 区画を使用しました。方位ごとに手前から約 66 km まで地形をたどり、見える斜面を円筒面に投影しています。ゲーム内で稜線を見やすくするために高さを約 3 倍に強調し、斜面の向きや標高に応じた陰影、積雪、霞を加えました。遠景は駅を基準とした固定の眺望です。

> produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

## 描画素材とライブラリ

- 空と路面は [Poly Haven](https://polyhaven.com/license) の CC0 素材を使っています。空は [Kloofendal 48d Partly Cloudy Puresky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) のトーンマッピング済み画像を縮小しました。路面は [Concrete Tiles 02](https://polyhaven.com/a/concrete_tiles_02) と [Asphalt 02](https://polyhaven.com/a/asphalt_02) の色・法線・粗さの各テクスチャです。
- UIの欧文フォントは [Outfit](https://github.com/google/fonts/tree/main/ofl/outfit) です。[SIL Open Font License 1.1](public/OFL.txt) に従って同梱しています。
- 描画には [Three.js](https://threejs.org/) を使用しています。[MIT License](public/THREE-LICENSE.txt)。
