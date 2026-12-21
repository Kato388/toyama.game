# 富山駅周辺の建物高

[地図データ](../public/toyama.json)の建物外周 5,650 件のうち、546 件は OpenStreetMap に高さまたは階数があります。この値を優先し、残る 5,104 件に対して、建物種別・建築面積・周辺の平均建物高から描画用の高さを推定しました。駅舎などの専用モデルは、個別に設定した形状や高さを使います。

[PLATEAU 公開データカタログ](https://api.plateauview.mlit.go.jp/datacatalog/plateau-datasets)の 2020～2025 年度分を確認したところ、富山市（市区町村コード 16201）の建築物モデルが見つからなかったため、今回の推定には以下のデータを使いました。

## データの出典と加工

- [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright/ja) の建物外周、高さ、階数を使用しました。[推定値の配列](../src/heights.json)は [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) に基づく派生データベースです。
- [国土地理院ベクトルタイル提供実験](https://github.com/gsi-cyberjapan/vector-tile-experiment) の地物データを加工しました。[国土地理院コンテンツ利用規約](https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html)と[地物コード表](https://maps.gsi.go.jp/help/pdf/vector/dataspec.xlsx)を参照してください。
- Pesaresi, Martino & Politis, Panagiotis (2023). [GHS-BUILT-H R2023A – GHS building height, derived from AW3D30, SRTM30, and Sentinel2 composite (2018)](https://doi.org/10.2905/85005901-3A49-48DD-9D19-6261354F56FE). European Commission, Joint Research Centre (JRC). © European Union, 2023. 3 秒角の ANBH（建物が占める部分の平均高さ）を各建物の重心でサンプリングして加工しました。富山駅付近では 1 セルが約 74 m × 92 m です。

## 推定の方法と限界

1. 国土地理院のズームレベル 15 の建物ポリゴンを、地図上の建物と重ね合わせます。同種の重複面積を集計し、最も多く重なる種別が外周面積の 40% 以上を占めれば採用します。無壁舎やタイル境界の余白は集計から外します。
2. 高さか階数のある建物のうち、同じ種別で、面積と周辺の平均高さが似ている上位 20 件を選びます。面積比の自然対数の二乗と、周辺の平均高さの差を 6 m で割った値の二乗を合計し、小さい順に並べます。種別の一致が不十分なときは、高層建物を除いた全種別を候補にします。
3. 選んだ建物高の中央値に 65%、平均値に 35% の重みを付け、小数第 1 位で丸めます。

| 判定 | 推定対象 | 検証対象 | 平均絶対誤差 |
| --- | ---: | ---: | ---: |
| 普通建物（3101） | 3,523 件 | 337 件 | 1.06 m |
| 堅ろう建物（3102） | 1,002 件 | 174 件 | 7.53 m |
| 判定保留 | 579 件 | 33 件 | 3.18 m |

検証は高さか階数がある建物を 1 件ずつ候補から外し、除外した建物の推定値を地図内の高さと比較しました。高層建物（3103）は該当する 2 件に高さの情報があり、検証から除きました。上記の誤差は地図内の情報とのずれです。階数からの換算、建て替え、資料の年代差や外周のずれがあり、現地の実測高との誤差は不明です。特に個性的な高層建物や大きな公共施設には不確かさが残ります。

## 再生成

通常のプレイでは同梱済みの JSON を使用します。地図を更新した場合は、[地図の再生成](../DATA.md)に続いてリポジトリ直下で次を実行してください。

```sh
python -m pip install 'shapely>=2,<3' 'mapbox-vector-tile>=2,<3' 'rasterio>=1.4,<2'
python tools/heights.py ../toyama-height-cache
```

初回は地理院ベクトルタイルと欧州委員会のラスターを約 45 MB 取得します。取得済みのファイルは引数のディレクトリから再利用します。配列の順序は地図の `buildings` と同じで、0 は元の高さを使うという意味です。外周座標のチェックサムか件数が一致しない場合、古い推定値の適用を見送ります。
