window.SCENARIO = {
  "project_name": "AiDiy解説__all_ja",
  "version": "duo-v2",
  "title": "AiDiy 解説｜売上伝票を作ってPDFを照合する",
  "assets_policy": {
    "male_avatar": "../_vrm/VRM_male.vrm",
    "female_avatar": "../_vrm/VRM_female.vrm",
    "tts_male": "edge:male",
    "tts_female": "edge:female",
    "audio_output_dir": "frontend_web/public/Xビデオ/AiDiy解説__all_ja/audio",
    "audio_mode": "tts"
  },
  "scenes": [
    {
      "id": "scene_000",
      "title": "売上伝票の作り方",
      "accent": "#69ddfc",
      "accent_soft": "#69ddfc28",
      "layout": "hero",
      "kicker": "売上伝票の作り方",
      "headline": "商品選びからPDFの照合まで",
      "lead": "売上伝票を作り、PDFの金額まで確認します",
      "image": "images/scene_000.png",
      "source_summary": "売上伝票を作り、PDFの金額まで確認します。説明用の設定はノート10％、お茶8％。手元で計算した数字と照合します",
      "factual_bullets": [
        "売上伝票を作り、PDFの金額まで確認します",
        "説明用の設定はノート10％、お茶8％",
        "手元で計算した数字と照合します"
      ],
      "forbidden_elements": [
        "架空の例を実取引と混同",
        "未保存の変更を発行対象と説明"
      ],
      "image_prompt": "売上伝票の解説図。商品選びからPDFの照合まで。売上伝票を作り、PDFの金額まで確認します。説明用の設定はノート10％、お茶8％。手元で計算した数字と照合します。説明用の架空データ。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "売上伝票を作り、PDFの金額まで確認します",
          "naration_text": "この動画では、AiDiyの売上伝票を、一枚作る流れを見ていきます。最後に確かめたいのは、発行したピーディーエフの金額です。",
          "audio": "audio/dlg_000_01_female.mp3",
          "duration_sec": 10.488
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "税率の違う商品を一緒に売ったら？",
          "naration_text": "一枚の伝票に、税率が違う商品が混ざっていてもいいんでしょうか。",
          "audio": "audio/dlg_000_02_male.mp3",
          "duration_sec": 5.184
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "説明用の設定はノート10％、お茶8％",
          "naration_text": "はい。ここでは、ノートとお茶を一緒に売る例にしましょう。説明用に、ノートの税率を十パーセント、お茶を八パーセントと設定しています。",
          "audio": "audio/dlg_000_03_female.mp3",
          "duration_sec": 11.376
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "手元で計算した数字と照合します",
          "naration_text": "それなら、それぞれの税額を手元でも計算して、最後に、伝票の数字と見比べられますね。",
          "audio": "audio/dlg_000_04_male.mp3",
          "duration_sec": 7.2
        }
      ],
      "duration_sec": 34.248,
      "start_sec": 0
    },
    {
      "title": "練習の準備",
      "accent": "#89deff",
      "accent_soft": "#89deff26",
      "layout": "hero",
      "kicker": "練習の準備",
      "headline": "照合用のメモを用意する",
      "lead": "宛先　青空商店",
      "image": "images/scene_001.png",
      "source_summary": "宛先　青空商店。品目　ノートとお茶。控える値　売上伝票ID",
      "factual_bullets": [
        "宛先　青空商店",
        "品目　ノートとお茶",
        "控える値　売上伝票ID"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。照合用のメモを用意する。宛先　青空商店。品目　ノートとお茶。控える値　売上伝票ID。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "架空の取引先「青空商店」で練習",
          "naration_text": "画面を開く前に、手元に一枚、照合用のメモを用意しましょう。練習には、架空の取引先、青空商店を使います。",
          "duration_sec": 10.824,
          "audio": "audio/dlg_001_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "合計以外に控えるものは？",
          "naration_text": "メモには、何を書いておいたらいいでしょう。最後の合計だけなら、ピーディーエフにも載りますよね。",
          "duration_sec": 7.272,
          "audio": "audio/dlg_001_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "売上日・取引先・数量・単価を記録",
          "naration_text": "売上日、取引先、商品ごとの数量と単価です。あとで伝票番号も書き込めるように、一か所、空けておいてください。",
          "duration_sec": 10.392,
          "audio": "audio/dlg_001_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "別の伝票と取り違えないよう番号でも確認",
          "naration_text": "なるほど。合計が合っていても、別の日の伝票を見ていたら意味がありませんね。番号まで照合する準備をしておきます。",
          "duration_sec": 9.288,
          "audio": "audio/dlg_001_04_male.mp3"
        }
      ],
      "id": "scene_001",
      "duration_sec": 37.776,
      "start_sec": 34.248
    },
    {
      "id": "scene_002",
      "title": "商品の準備",
      "accent": "#69e4bf",
      "accent_soft": "#69e4bf28",
      "kicker": "商品の準備",
      "headline": "M商品で単価と区分を確認",
      "lead": "M商品でノートとお茶を検索",
      "image": "images/scene_002.png",
      "source_summary": "M商品でノートとお茶を検索。ノートは500円、お茶は200円。商品の税率区分と売上日の設定を確認。同名の商品は商品IDで区別",
      "factual_bullets": [
        "M商品でノートとお茶を検索",
        "ノートは500円、お茶は200円",
        "商品の税率区分と売上日の設定を確認",
        "同名の商品は商品IDで区別"
      ],
      "forbidden_elements": [
        "架空の例を実取引と混同",
        "未保存の変更を発行対象と説明"
      ],
      "image_prompt": "売上伝票の解説図。M商品で単価と区分を確認。M商品でノートとお茶を検索。ノートは500円、お茶は200円。商品の税率区分と売上日の設定を確認。同名の商品は商品IDで区別。説明用の架空データ。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "M商品でノートとお茶を検索",
          "naration_text": "最初に、マスタのメニューから、エム商品を開きます。ノートとお茶の二つを、商品一覧から探してください。",
          "audio": "audio/dlg_002_01_female.mp3",
          "duration_sec": 9.144
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "ノートは500円、お茶は200円",
          "naration_text": "ノートは一冊五百円、お茶は一本二百円。売上単価のほかに、何を見ておけばいいですか。",
          "audio": "audio/dlg_002_02_male.mp3",
          "duration_sec": 7.608
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "商品の税率区分と売上日の設定を確認",
          "naration_text": "税率区分です。どの税率を使うかは、商品の区分と、売上の日付に対する税率設定が手掛かりになります。",
          "audio": "audio/dlg_002_03_female.mp3",
          "duration_sec": 9.432
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "同名の商品は商品IDで区別",
          "naration_text": "商品名が似ていても、設定は違うかもしれませんね。商品アイディーも控えておきます。",
          "audio": "audio/dlg_002_04_male.mp3",
          "duration_sec": 6.84
        }
      ],
      "duration_sec": 33.024,
      "start_sec": 72.024
    },
    {
      "title": "単価の境目",
      "accent": "#89deff",
      "accent_soft": "#89deff26",
      "layout": "hero",
      "kicker": "単価の境目",
      "headline": "数量を変えると単価も変わる？",
      "lead": "通常単価　200円",
      "image": "images/scene_003.png",
      "source_summary": "通常単価　200円。入数の例　6本。入数単価　180円",
      "factual_bullets": [
        "通常単価　200円",
        "入数の例　6本",
        "入数単価　180円"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。数量を変えると単価も変わる？。通常単価　200円。入数の例　6本。入数単価　180円。",
      "dialogue": [
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "数量の入力で単価が変わる場合があります",
          "naration_text": "このあと、お茶を三本売る予定ですが、ここで六本に増やしたら、同じ商品でも、単価が変わることがあるんですか。",
          "duration_sec": 8.52,
          "audio": "audio/dlg_003_01_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "例は通常200円、入数6本、入数単価180円",
          "naration_text": "あります。仮に、通常は一本二百円、入数が六本、入数単価が百八十円の商品を考えましょう。",
          "duration_sec": 9.408,
          "audio": "audio/dlg_003_02_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "6本目だけ割り引かれる？",
          "naration_text": "五本なら千円。六本にすると、一番最後の一本だけ、百八十円になるんですか。",
          "duration_sec": 7.248,
          "audio": "audio/dlg_003_03_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "6本全体で1,080円。今回は3本で確認",
          "naration_text": "この画面では、行の単価が切り替わります。六本すべてに百八十円を掛けて、千八十円です。今回の練習では、三本を入力したときに、単価が二百円であることを確かめます。",
          "duration_sec": 15.144,
          "audio": "audio/dlg_003_04_female.mp3"
        }
      ],
      "id": "scene_003",
      "duration_sec": 40.32,
      "start_sec": 105.048
    },
    {
      "id": "scene_004",
      "title": "税率の確認",
      "accent": "#b7b2ff",
      "accent_soft": "#b7b2ff28",
      "kicker": "税率の確認",
      "headline": "区分と設定はどう違う？",
      "lead": "区分ごとに適用日と税率を設定",
      "image": "images/scene_004.png",
      "source_summary": "区分ごとに適用日と税率を設定。例では標準10％、軽減8％。率が違えば区分と日付を見直す",
      "factual_bullets": [
        "区分ごとに適用日と税率を設定",
        "例では標準10％、軽減8％",
        "率が違えば区分と日付を見直す"
      ],
      "forbidden_elements": [
        "架空の例を実取引と混同",
        "未保存の変更を発行対象と説明"
      ],
      "image_prompt": "売上伝票の解説図。区分と設定はどう違う？。区分ごとに適用日と税率を設定。例では標準10％、軽減8％。率が違えば区分と日付を見直す。説明用の架空データ。",
      "dialogue": [
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "M税率区分とM税率設定の違いは？",
          "naration_text": "エム税率区分と、エム税率設定。名前が似ていますが、どちらに何が入っているんですか。",
          "audio": "audio/dlg_004_01_male.mp3",
          "duration_sec": 7.416
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "区分ごとに適用日と税率を設定",
          "naration_text": "区分は、商品を税の扱いごとに分けるためのものです。税率設定では、その区分に、いつから何パーセントを使うかを決めます。",
          "audio": "audio/dlg_004_02_female.mp3",
          "duration_sec": 10.32
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "例では標準10％、軽減8％",
          "naration_text": "この例では、ノートが標準、お茶が軽減という区分で、売上日に当てはまる設定が、十パーセントと八パーセントですね。",
          "audio": "audio/dlg_004_03_male.mp3",
          "duration_sec": 9.024
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "率が違えば区分と日付を見直す",
          "naration_text": "そのとおりです。想定していた率と違う場合は、商品の区分と、設定が適用される日付の両方に戻りましょう。",
          "audio": "audio/dlg_004_04_female.mp3",
          "duration_sec": 9.336
        }
      ],
      "duration_sec": 36.096,
      "start_sec": 145.368
    },
    {
      "title": "適用日を読む",
      "accent": "#89deff",
      "accent_soft": "#89deff26",
      "layout": "hero",
      "kicker": "適用日を読む",
      "headline": "売上日を基準に設定を選ぶ",
      "lead": "仮の売上日　10月15日",
      "image": "images/scene_005.png",
      "source_summary": "仮の売上日　10月15日。有効な設定　10月1日から。将来の設定　11月1日から",
      "factual_bullets": [
        "仮の売上日　10月15日",
        "有効な設定　10月1日から",
        "将来の設定　11月1日から"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。売上日を基準に設定を選ぶ。仮の売上日　10月15日。有効な設定　10月1日から。将来の設定　11月1日から。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "同じ区分に10月と11月の設定がある例",
          "naration_text": "適用日の読み方を、架空の日付で見てみましょう。同じ区分に、十月一日と十一月一日から始まる、有効な設定があるとします。",
          "duration_sec": 11.232,
          "audio": "audio/dlg_005_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "売上は10月15日、入力は11月2日",
          "naration_text": "売上が十月十五日なのに、入力するのが十一月二日になりました。どちらの設定を使えばいいんでしょう。",
          "duration_sec": 8.568,
          "audio": "audio/dlg_005_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "10月15日以前で最新の有効な設定を選択",
          "naration_text": "基準は売上日です。売上日以前に始まった有効な設定から、一番新しいものを選びます。この例なら、十月一日の設定です。",
          "duration_sec": 11.496,
          "audio": "audio/dlg_005_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "入力日ではなく伝票の売上日が基準",
          "naration_text": "十一月の設定は、その売上日から見ると未来なんですね。入力が月をまたいだときに思い出したいです。",
          "duration_sec": 8.28,
          "audio": "audio/dlg_005_04_male.mp3"
        }
      ],
      "id": "scene_005",
      "duration_sec": 39.576,
      "start_sec": 181.464
    },
    {
      "title": "未設定の対応",
      "accent": "#89deff",
      "accent_soft": "#89deff26",
      "layout": "hero",
      "kicker": "未設定の対応",
      "headline": "税率を取得できないとき",
      "lead": "最初　売上日",
      "image": "images/scene_006.png",
      "source_summary": "最初　売上日。次に　区分と有効状態。最後　適用日付",
      "factual_bullets": [
        "最初　売上日",
        "次に　区分と有効状態",
        "最後　適用日付"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。税率を取得できないとき。最初　売上日。次に　区分と有効状態。最後　適用日付。",
      "dialogue": [
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "適用できる設定がなければ0％？",
          "naration_text": "では、売上日より後に始まる設定しかなかったら、税率は自動的にゼロになるんでしょうか。",
          "duration_sec": 6.816,
          "audio": "audio/dlg_006_01_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "課税区分の設定がない場合は計算エラー",
          "naration_text": "課税対象の区分で適用できる設定が見つからない場合、計算時にエラーが返ります。表示された日付と、税率区分の番号を控えてください。",
          "duration_sec": 11.328,
          "audio": "audio/dlg_006_02_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "入力した日付と商品を確認",
          "naration_text": "先に、売上日を打ち間違えていないか、別の商品を選んでいないかを見ます。どちらも正しければどうしますか。",
          "duration_sec": 8.64,
          "audio": "audio/dlg_006_03_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "正しい取引日を維持して担当者に確認",
          "naration_text": "管理担当者に、該当する区分の設定と有効状態を確認してもらいましょう。エラーを消すために日付だけ変えると、元の取引と違ってしまいます。",
          "duration_sec": 11.448,
          "audio": "audio/dlg_006_04_female.mp3"
        }
      ],
      "id": "scene_006",
      "duration_sec": 38.232,
      "start_sec": 221.04
    },
    {
      "id": "scene_007",
      "title": "売上の入力",
      "accent": "#6ddaff",
      "accent_soft": "#6ddaff28",
      "kicker": "売上の入力",
      "headline": "T商品売上で明細を作る",
      "lead": "売上日と取引先を入力する例",
      "image": "images/scene_007.png",
      "source_summary": "売上日と取引先を入力する例。ノートは500円 × 2冊で1,000円。お茶は200円 × 3本で600円。税抜合計は1,600円",
      "factual_bullets": [
        "売上日と取引先を入力する例",
        "ノートは500円 × 2冊で1,000円",
        "お茶は200円 × 3本で600円",
        "税抜合計は1,600円"
      ],
      "forbidden_elements": [
        "架空の例を実取引と混同",
        "未保存の変更を発行対象と説明"
      ],
      "image_prompt": "売上伝票の解説図。T商品売上で明細を作る。売上日と取引先を入力する例。ノートは500円 × 2冊で1,000円。お茶は200円 × 3本で600円。税抜合計は1,600円。説明用の架空データ。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "売上日と取引先を入力する例",
          "naration_text": "次は、ティー商品売上です。新しい伝票を作って、売上日と取引先を入力します。ここでは、青空商店への売上としましょう。",
          "audio": "audio/dlg_007_01_female.mp3",
          "duration_sec": 11.952
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "ノートは500円 × 2冊で1,000円",
          "naration_text": "明細の一行目にはノートを二冊。単価が五百円なので、金額は千円です。",
          "audio": "audio/dlg_007_02_male.mp3",
          "duration_sec": 6.6
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "お茶は200円 × 3本で600円",
          "naration_text": "二行目にはお茶を三本。一本二百円なので、こちらは六百円になります。",
          "audio": "audio/dlg_007_03_female.mp3",
          "duration_sec": 6.456
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "税抜合計は1,600円",
          "naration_text": "二つを足して、税抜きで千六百円ですね。ここで数量を逆にしていないか、明細ごとに見直しておきます。",
          "audio": "audio/dlg_007_04_male.mp3",
          "duration_sec": 8.568
        }
      ],
      "duration_sec": 33.576,
      "start_sec": 259.272
    },
    {
      "title": "金額の入力",
      "accent": "#89deff",
      "accent_soft": "#89deff26",
      "layout": "hero",
      "kicker": "金額の入力",
      "headline": "手で直した金額はどうなる？",
      "lead": "通常計算　500円 × 2冊",
      "image": "images/scene_008.png",
      "source_summary": "通常計算　500円 × 2冊。金額欄　手入力を優先。数量変更　再計算",
      "factual_bullets": [
        "通常計算　500円 × 2冊",
        "金額欄　手入力を優先",
        "数量変更　再計算"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。手で直した金額はどうなる？。通常計算　500円 × 2冊。金額欄　手入力を優先。数量変更　再計算。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "明細金額の手入力に注意",
          "naration_text": "明細の金額と、単価に数量を掛けた結果が違うときは、金額欄を直接入力していないかも確認します。",
          "duration_sec": 8.424,
          "audio": "audio/dlg_008_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "例として金額欄を950円に変更",
          "naration_text": "例えば、ノート二冊の金額を、千円から九百五十円に直したら、どちらを使いますか。",
          "duration_sec": 7.224,
          "audio": "audio/dlg_008_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "数量・単価を変えると手入力が解除される",
          "naration_text": "有効な金額を手で入れたときは、その値が優先されます。その後、売上数量や単価を変更すると、手入力の金額が解除され、計算し直されます。",
          "duration_sec": 12.624,
          "audio": "audio/dlg_008_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "ノート2冊、金額1,000円の例に戻る",
          "naration_text": "変更の順番も大事ですね。ここからは、ノート二冊、単価五百円、金額千円の元の例で続けましょう。",
          "duration_sec": 8.952,
          "audio": "audio/dlg_008_04_male.mp3"
        }
      ],
      "id": "scene_008",
      "duration_sec": 37.224,
      "start_sec": 292.848
    },
    {
      "title": "取引先の設定",
      "accent": "#89deff",
      "accent_soft": "#89deff26",
      "layout": "hero",
      "kicker": "取引先の設定",
      "headline": "同じ商品でも税額が違う理由",
      "lead": "確認画面　M取引先",
      "image": "images/scene_009.png",
      "source_summary": "確認画面　M取引先。設定項目　売上時の非課税。今回の例　通常の課税",
      "factual_bullets": [
        "確認画面　M取引先",
        "設定項目　売上時の非課税",
        "今回の例　通常の課税"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。同じ商品でも税額が違う理由。確認画面　M取引先。設定項目　売上時の非課税。今回の例　通常の課税。",
      "dialogue": [
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "取引先によって税額が変わる？",
          "naration_text": "商品の区分も日付も合っているのに、別の取引先を選ぶと、税額がゼロになることはありますか。",
          "duration_sec": 7.272,
          "audio": "audio/dlg_009_01_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "M取引先の「非課税取引先」で「売上」を確認",
          "naration_text": "新しく売上を登録する場合、取引先の設定も見ます。非課税取引先の欄で、売上にチェックが入っていれば、すべての行が非課税として集計されます。",
          "duration_sec": 12.0,
          "audio": "audio/dlg_009_02_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "売上時と仕入時の設定を区別",
          "naration_text": "取引先の設定は、売上と仕入れで別なんですね。以前に保存した伝票を見直すときはどうでしょう。",
          "duration_sec": 7.872,
          "audio": "audio/dlg_009_03_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "同じ取引先の更新時は保存済みの状態を継承",
          "naration_text": "同じ取引先のまま既存の売上伝票を更新するときは、保存してある非課税の状態を引き継ぎます。今回は、通常の課税で計算する例です。",
          "duration_sec": 11.664,
          "audio": "audio/dlg_009_04_female.mp3"
        }
      ],
      "id": "scene_009",
      "duration_sec": 38.808,
      "start_sec": 330.072
    },
    {
      "id": "scene_010",
      "title": "税額の計算",
      "accent": "#ffcd7b",
      "accent_soft": "#ffcd7b28",
      "kicker": "税額の計算",
      "headline": "税率ごとに分けて足す",
      "lead": "ノート分の税額は100円",
      "image": "images/scene_010.png",
      "source_summary": "ノート分の税額は100円。お茶の分は48円。税額の合計は148円。税込合計は1,748円",
      "factual_bullets": [
        "ノート分の税額は100円",
        "お茶の分は48円",
        "税額の合計は148円",
        "税込合計は1,748円"
      ],
      "forbidden_elements": [
        "架空の例を実取引と混同",
        "未保存の変更を発行対象と説明"
      ],
      "image_prompt": "売上伝票の解説図。税率ごとに分けて足す。ノート分の税額は100円。お茶の分は48円。税額の合計は148円。税込合計は1,748円。説明用の架空データ。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "ノート分の税額は100円",
          "naration_text": "ここからは、電卓でも一緒に試せます。まず、ノートの千円に、十パーセントを掛けます。",
          "audio": "audio/dlg_010_01_female.mp3",
          "duration_sec": 7.704
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "お茶の分は48円",
          "naration_text": "百円ですね。お茶の六百円には、八パーセントを掛けるので、四十八円です。",
          "audio": "audio/dlg_010_02_male.mp3",
          "duration_sec": 6.96
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "税額の合計は148円",
          "naration_text": "二つを足すと、税額の合計は百四十八円。税抜きの千六百円に加えると、いくらですか。",
          "audio": "audio/dlg_010_03_female.mp3",
          "duration_sec": 8.208
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "税込合計は1,748円",
          "naration_text": "千七百四十八円です。税率が違うので、金額を分けてから計算するのが大事ですね。",
          "audio": "audio/dlg_010_04_male.mp3",
          "duration_sec": 7.584
        }
      ],
      "duration_sec": 30.456,
      "start_sec": 368.88
    },
    {
      "title": "端数の例",
      "accent": "#89deff",
      "accent_soft": "#89deff26",
      "layout": "hero",
      "kicker": "端数の例",
      "headline": "四捨五入はいつ行う？",
      "lead": "同じ区分　105円が2行",
      "image": "images/scene_011.png",
      "source_summary": "同じ区分　105円が2行。区分の合計　210円。10％の税　21円",
      "factual_bullets": [
        "同じ区分　105円が2行",
        "区分の合計　210円",
        "10％の税　21円"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。四捨五入はいつ行う？。同じ区分　105円が2行。区分の合計　210円。10％の税　21円。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "説明用の別例。105円が2行、税率10％",
          "naration_text": "では、端数が出る例も一つだけ。アイディの計算方法を確かめるため、同じ税率区分で、百五円の行が二つ、税率は十パーセントとします。",
          "duration_sec": 11.904,
          "audio": "audio/dlg_011_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "先に各行で丸めると22円",
          "naration_text": "一行ずつなら、十円五十銭ずつ。先に四捨五入すると、十一円が二つで、二十二円でしょうか。",
          "duration_sec": 9.0,
          "audio": "audio/dlg_011_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "AiDiyでは区分でまとめてから丸めて21円",
          "naration_text": "このアプリは、同じ区分の金額をまとめてから税率を掛け、最後に円単位で四捨五入します。二百十円の十パーセントですから、二十一円です。",
          "duration_sec": 11.64,
          "audio": "audio/dlg_011_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "1円差なら丸める順番を確認",
          "naration_text": "たった一円の違いでも、丸める順番が原因になるんですね。ここは手計算と比べるときに注意します。",
          "duration_sec": 7.776,
          "audio": "audio/dlg_011_04_male.mp3"
        }
      ],
      "id": "scene_011",
      "duration_sec": 40.32,
      "start_sec": 399.336
    },
    {
      "title": "答え合わせ",
      "accent": "#89deff",
      "accent_soft": "#89deff26",
      "layout": "hero",
      "kicker": "答え合わせ",
      "headline": "合計が12円多い理由を探る",
      "lead": "誤った計算　1,600円 × 10%",
      "image": "images/scene_012.png",
      "source_summary": "誤った計算　1,600円 × 10%。仮の合計　1,760円。差額　12円",
      "factual_bullets": [
        "誤った計算　1,600円 × 10%",
        "仮の合計　1,760円",
        "差額　12円"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。合計が12円多い理由を探る。誤った計算　1,600円 × 10%。仮の合計　1,760円。差額　12円。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "練習問題。結果が1,760円だったら？",
          "naration_text": "元のノートとお茶に戻りましょう。もし手元のメモが、千七百六十円になっていたら、どこが違うと思いますか。",
          "duration_sec": 8.904,
          "audio": "audio/dlg_012_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "税抜1,600円すべてに10％を掛けた値",
          "naration_text": "正解の千七百四十八円より、十二円多いです。税抜き千六百円に、まとめて十パーセントを掛けた金額ですね。",
          "duration_sec": 9.648,
          "audio": "audio/dlg_012_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "お茶の600円に余分な2％を掛けると？",
          "naration_text": "お茶の六百円が、八パーセントのところ、十パーセントになったとしたら、差は何円でしょう。",
          "duration_sec": 7.2,
          "audio": "audio/dlg_012_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "差額12円はお茶600円の2％",
          "naration_text": "六百円の二パーセントで、ちょうど十二円です。差額を手掛かりに、どの行の区分を見直すか見当がつきました。",
          "duration_sec": 8.784,
          "audio": "audio/dlg_012_04_male.mp3"
        }
      ],
      "id": "scene_012",
      "duration_sec": 34.536,
      "start_sec": 439.656
    },
    {
      "id": "scene_013",
      "title": "保存と発行",
      "accent": "#ffb49b",
      "accent_soft": "#ffb49b28",
      "kicker": "保存と発行",
      "headline": "変更したら、発行の前に保存",
      "lead": "保存した伝票で「PDF文書発行」を選ぶ",
      "image": "images/scene_013.png",
      "source_summary": "保存した伝票で「PDF文書発行」を選ぶ。発行対象は保存済みの伝票です。変更時は保存を済ませてから再度依頼",
      "factual_bullets": [
        "保存した伝票で「PDF文書発行」を選ぶ",
        "発行対象は保存済みの伝票です",
        "変更時は保存を済ませてから再度依頼"
      ],
      "forbidden_elements": [
        "架空の例を実取引と混同",
        "未保存の変更を発行対象と説明"
      ],
      "image_prompt": "売上伝票の解説図。変更したら、発行の前に保存。保存した伝票で「PDF文書発行」を選ぶ。発行対象は保存済みの伝票です。変更時は保存を済ませてから再度依頼。説明用の架空データ。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "保存した伝票で「PDF文書発行」を選ぶ",
          "naration_text": "金額が合ったら、伝票を保存します。保存した伝票を編集画面で開いて、ピーディーエフ文書発行を選びます。",
          "audio": "audio/dlg_013_01_female.mp3",
          "duration_sec": 9.336
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "保存し忘れた変更はどうなる？",
          "naration_text": "もし、お茶の数量を直したまま、保存を忘れて発行したらどうなりますか。",
          "audio": "audio/dlg_013_02_male.mp3",
          "duration_sec": 5.784
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "発行対象は保存済みの伝票です",
          "naration_text": "発行に使われるのは、保存済みの内容です。画面で直しただけの値は反映されません。確認のメッセージで、伝票の番号もよく見てください。",
          "audio": "audio/dlg_013_03_female.mp3",
          "duration_sec": 11.832
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "変更時は保存を済ませてから再度依頼",
          "naration_text": "変更が残っていたら、一度取り消して保存し直してから、発行を依頼するんですね。",
          "audio": "audio/dlg_013_04_male.mp3",
          "duration_sec": 6.24
        }
      ],
      "duration_sec": 33.192,
      "start_sec": 474.192
    },
    {
      "title": "発行の入口",
      "accent": "#89deff",
      "accent_soft": "#89deff26",
      "layout": "hero",
      "kicker": "発行の入口",
      "headline": "発行ボタンが見つからない",
      "lead": "新規入力中　まず保存",
      "image": "images/scene_014.png",
      "source_summary": "新規入力中　まず保存。対象　有効な伝票。編集画面　PDF文書発行",
      "factual_bullets": [
        "新規入力中　まず保存",
        "対象　有効な伝票",
        "編集画面　PDF文書発行"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。発行ボタンが見つからない。新規入力中　まず保存。対象　有効な伝票。編集画面　PDF文書発行。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "新規入力中は発行ボタンが表示されません",
          "naration_text": "ボタンの場所も確認しましょう。新しい伝票を入力している途中には、ピーディーエフ文書発行のボタンが出ません。",
          "duration_sec": 8.784,
          "audio": "audio/dlg_014_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "登録後、一覧から対象の伝票を開く",
          "naration_text": "それなら、登録を済ませて、番号が付いた伝票を一覧からもう一度開いてみればいいですね。",
          "duration_sec": 6.888,
          "audio": "audio/dlg_014_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "有効な伝票で番号を確認",
          "naration_text": "はい。発行ボタンが出るのは、番号の付いた有効な伝票です。すぐ近くに、エフ文書発行へ、という別の項目もあります。",
          "duration_sec": 10.68,
          "audio": "audio/dlg_014_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "「PDF文書発行」と「F文書発行へ」を区別",
          "naration_text": "ピーディーエフ文書発行が依頼を出すボタンで、エフ文書発行へ、が処理状況を見るための移動ですね。",
          "duration_sec": 7.248,
          "audio": "audio/dlg_014_04_male.mp3"
        }
      ],
      "id": "scene_014",
      "duration_sec": 33.6,
      "start_sec": 507.384
    },
    {
      "id": "scene_015",
      "title": "処理の確認",
      "accent": "#63e4e2",
      "accent_soft": "#63e4e228",
      "kicker": "処理の確認",
      "headline": "発行依頼の行方を追う",
      "lead": "F文書発行で処理状況を確認",
      "image": "images/scene_015.png",
      "source_summary": "F文書発行で処理状況を確認。同じ利用者・同じ内容なら同じ発行ID",
      "factual_bullets": [
        "F文書発行で処理状況を確認",
        "同じ利用者・同じ内容なら同じ発行ID"
      ],
      "forbidden_elements": [
        "架空の例を実取引と混同",
        "未保存の変更を発行対象と説明"
      ],
      "image_prompt": "売上伝票の解説図。発行依頼の行方を追う。F文書発行で処理状況を確認。同じ利用者・同じ内容なら同じ発行ID。説明用の架空データ。",
      "dialogue": [
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "「依頼を登録」は発行完了？",
          "naration_text": "発行依頼を登録しました、と出ました。もう、ピーディーエフができたということでしょうか。",
          "audio": "audio/dlg_015_01_male.mp3",
          "duration_sec": 6.888
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "F文書発行で処理状況を確認",
          "naration_text": "まだ、依頼を受け付けた段階です。エフ文書発行で、対象の伝票がどこまで処理されたかを確認しましょう。",
          "audio": "audio/dlg_015_02_female.mp3",
          "duration_sec": 8.736
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "同じ内容を再度依頼したら？",
          "naration_text": "待っている間にボタンを何度も押してしまいそうですが、同じ内容を頼んだら、何枚もできるんですか。",
          "audio": "audio/dlg_015_03_male.mp3",
          "duration_sec": 6.912
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "同じ利用者・同じ内容なら同じ発行ID",
          "naration_text": "同じ利用者が同じ内容を再依頼したときは、同じ発行アイディーが返ります。内容を変えて保存した伝票は、別の発行として扱われます。",
          "audio": "audio/dlg_015_04_female.mp3",
          "duration_sec": 11.16
        }
      ],
      "duration_sec": 33.696,
      "start_sec": 540.984
    },
    {
      "title": "発行と印刷",
      "accent": "#89deff",
      "accent_soft": "#89deff26",
      "layout": "hero",
      "kicker": "発行と印刷",
      "headline": "PDFができても紙が出ない？",
      "lead": "F文書発行　PDFを作成",
      "image": "images/scene_016.png",
      "source_summary": "F文書発行　PDFを作成。F文書印刷　印刷の依頼。確認項目　送信先と部数",
      "factual_bullets": [
        "F文書発行　PDFを作成",
        "F文書印刷　印刷の依頼",
        "確認項目　送信先と部数"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。PDFができても紙が出ない？。F文書発行　PDFを作成。F文書印刷　印刷の依頼。確認項目　送信先と部数。",
      "dialogue": [
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "発行済みなのに印刷されないのはなぜ？",
          "naration_text": "発行が完了しても、プリンターから紙が出てきません。処理に失敗したのでしょうか。",
          "duration_sec": 6.576,
          "audio": "audio/dlg_016_01_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "PDF発行と印刷は別の処理",
          "naration_text": "発行は、ピーディーエフを作って保存する処理です。紙に出すには、原本を選び、部数を指定して、別に印刷を依頼します。",
          "duration_sec": 10.488,
          "audio": "audio/dlg_016_02_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "印刷するなら送信先の確認も必要",
          "naration_text": "印刷を依頼するときに、別の場所にあるプリンターを選んでしまわないか、少し心配です。",
          "duration_sec": 6.744,
          "audio": "audio/dlg_016_03_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "今回の練習では印刷は行いません",
          "naration_text": "確認画面には実際の送信先が表示されます。プリンター名と部数を見てから判断してください。今回の練習はピーディーエフの確認までです。",
          "duration_sec": 11.376,
          "audio": "audio/dlg_016_04_female.mp3"
        }
      ],
      "id": "scene_016",
      "duration_sec": 35.184,
      "start_sec": 574.68
    },
    {
      "id": "scene_017",
      "title": "原本の照合",
      "accent": "#a6baff",
      "accent_soft": "#a6baff28",
      "kicker": "原本の照合",
      "headline": "F文書内容からPDFを確認",
      "lead": "F文書内容で「売上伝票」を検索",
      "image": "images/scene_017.png",
      "source_summary": "F文書内容で「売上伝票」を検索。取引先・日付・伝票番号を照合。原本を開き、明細と税額を確認。税抜1,600円 ＋ 税148円 ＝ 1,748円",
      "factual_bullets": [
        "F文書内容で「売上伝票」を検索",
        "取引先・日付・伝票番号を照合",
        "原本を開き、明細と税額を確認",
        "税抜1,600円 ＋ 税148円 ＝ 1,748円"
      ],
      "forbidden_elements": [
        "架空の例を実取引と混同",
        "未保存の変更を発行対象と説明"
      ],
      "image_prompt": "売上伝票の解説図。F文書内容からPDFを確認。F文書内容で「売上伝票」を検索。取引先・日付・伝票番号を照合。原本を開き、明細と税額を確認。税抜1,600円 ＋ 税148円 ＝ 1,748円。説明用の架空データ。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "F文書内容で「売上伝票」を検索",
          "naration_text": "発行が終わったら、エフ文書内容を開いて、文書分類を売上伝票にします。発行を依頼した本人のアカウントで探してください。",
          "audio": "audio/dlg_017_01_female.mp3",
          "duration_sec": 10.272
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "取引先・日付・伝票番号を照合",
          "naration_text": "青空商店と、今回の売上日で絞り込みます。似た金額の伝票があったら、伝票番号でも確かめます。",
          "audio": "audio/dlg_017_02_male.mp3",
          "duration_sec": 8.832
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "原本を開き、明細と税額を確認",
          "naration_text": "見つかった原本をダウンロードして開きましょう。ノートが二冊、お茶が三本。明細の金額と、税額の合計はいくらですか。",
          "audio": "audio/dlg_017_03_female.mp3",
          "duration_sec": 10.32
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "税抜1,600円 ＋ 税148円 ＝ 1,748円",
          "naration_text": "明細の合計が千六百円、税額が百四十八円、税込みで千七百四十八円。最初に計算した数字と一致しました。",
          "audio": "audio/dlg_017_04_male.mp3",
          "duration_sec": 10.368
        }
      ],
      "duration_sec": 39.792,
      "start_sec": 609.864
    },
    {
      "title": "原本と改訂",
      "accent": "#89deff",
      "accent_soft": "#89deff26",
      "layout": "hero",
      "kicker": "原本と改訂",
      "headline": "前の版を探すには？",
      "lead": "一覧　最新版を表示",
      "image": "images/scene_018.png",
      "source_summary": "一覧　最新版を表示。改訂履歴　登録日時。原本　対象の版を開く",
      "factual_bullets": [
        "一覧　最新版を表示",
        "改訂履歴　登録日時",
        "原本　対象の版を開く"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。前の版を探すには？。一覧　最新版を表示。改訂履歴　登録日時。原本　対象の版を開く。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "文書一覧に表示されるのは最新版",
          "naration_text": "ここで、後日、前の版を見せてほしい、と頼まれたとします。一覧に一件しか見えないときは、改訂履歴も確認します。",
          "duration_sec": 10.296,
          "audio": "audio/dlg_018_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "伝票番号だけでまとまる？",
          "naration_text": "同じ伝票番号なら、金額が変わっても、いつも一つの履歴にまとまるんでしょうか。",
          "duration_sec": 6.192,
          "audio": "audio/dlg_018_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "同じ文書かどうかは金額なども含めて判定",
          "naration_text": "番号のほかに、登録者、分類、日付、取引先、金額も一致することが条件です。金額が変わると、別の文書として見つかることがあります。",
          "duration_sec": 12.48,
          "audio": "audio/dlg_018_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "金額が異なるときは条件を緩めて再検索",
          "naration_text": "なるほど。改訂履歴に無ければ、金額の絞り込みを外して探し、日付と伝票番号を確かめるんですね。",
          "duration_sec": 8.472,
          "audio": "audio/dlg_018_04_male.mp3"
        }
      ],
      "id": "scene_018",
      "duration_sec": 37.44,
      "start_sec": 649.656
    },
    {
      "title": "応用問題",
      "accent": "#89deff",
      "accent_soft": "#89deff26",
      "layout": "hero",
      "kicker": "応用問題",
      "headline": "お茶を1本追加したら？",
      "lead": "変更前　お茶は3本",
      "image": "images/scene_019.png",
      "source_summary": "変更前　お茶は3本。変更後　4本 × 200円。増加分　本体と税の合計",
      "factual_bullets": [
        "変更前　お茶は3本",
        "変更後　4本 × 200円",
        "増加分　本体と税の合計"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。お茶を1本追加したら？。変更前　お茶は3本。変更後　4本 × 200円。増加分　本体と税の合計。",
      "dialogue": [
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "お茶を4本にすると税込でいくら？",
          "naration_text": "最後に一問です。お茶だけ、三本から四本に増やします。単価は二百円のままなら、税込みの合計はいくらになりますか。",
          "duration_sec": 10.152,
          "audio": "audio/dlg_019_01_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "ノート1,000円とお茶800円で税抜1,800円",
          "naration_text": "一度、動画を止めて考えてみてください。ノートは千円のまま。お茶の分は八百円ですから、税抜きは千八百円です。",
          "duration_sec": 10.152,
          "audio": "audio/dlg_019_02_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "税額は100円と64円、合計164円",
          "naration_text": "ノートの税額は百円、お茶は八百円の八パーセントで、六十四円。合わせて百六十四円ですね。",
          "duration_sec": 8.4,
          "audio": "audio/dlg_019_03_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "答えは税込1,964円。元の伝票から216円増",
          "naration_text": "正解は千九百六十四円です。元の金額から二百十六円増えました。お茶一本分に、その税額十六円を加えた金額とも一致します。",
          "duration_sec": 12.024,
          "audio": "audio/dlg_019_04_female.mp3"
        }
      ],
      "id": "scene_019",
      "duration_sec": 40.728,
      "start_sec": 687.096
    },
    {
      "id": "scene_999",
      "title": "振り返り",
      "accent": "#75efce",
      "accent_soft": "#75efce28",
      "layout": "hero",
      "kicker": "振り返り",
      "headline": "金額が合わないときは？",
      "lead": "金額が違ったときの確認順",
      "image": "images/scene_999.png",
      "source_summary": "金額が違ったときの確認順。明細、税率区分、適用日を確認。保存内容と発行した伝票番号を照合。次は練習用データで数量を変えてみましょう",
      "factual_bullets": [
        "金額が違ったときの確認順",
        "明細、税率区分、適用日を確認",
        "保存内容と発行した伝票番号を照合",
        "次は練習用データで数量を変えてみましょう"
      ],
      "forbidden_elements": [
        "架空の例を実取引と混同",
        "未保存の変更を発行対象と説明"
      ],
      "image_prompt": "売上伝票の解説図。金額が合わないときは？。金額が違ったときの確認順。明細、税率区分、適用日を確認。保存内容と発行した伝票番号を照合。次は練習用データで数量を変えてみましょう。説明用の架空データ。",
      "dialogue": [
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "金額が違ったときの確認順",
          "naration_text": "一枚の伝票を作って、発行後の金額まで確認できました。もし数字が違っていたら、どこに戻ればいいでしょうか。",
          "audio": "audio/dlg_999_01_male.mp3",
          "duration_sec": 8.952
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "明細、税率区分、適用日を確認",
          "naration_text": "まず、商品の単価と数量を見直します。税額が違うなら、商品の区分と、売上日に当てはまる設定です。",
          "audio": "audio/dlg_999_02_female.mp3",
          "duration_sec": 9.456
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "保存内容と発行した伝票番号を照合",
          "naration_text": "画面とピーディーエフだけが違っていたら、最後に保存した内容と、発行した伝票の番号を比べるんですね。",
          "audio": "audio/dlg_999_03_male.mp3",
          "duration_sec": 7.728
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "次は練習用データで数量を変えてみましょう",
          "naration_text": "はい。ご視聴ありがとうございました。次はぜひ、練習用のデータで数量を一つ変えて、合計がどう動くか、試してみてください。",
          "audio": "audio/dlg_999_04_female.mp3",
          "duration_sec": 11.088
        }
      ],
      "duration_sec": 37.224,
      "start_sec": 727.824
    }
  ],
  "total_duration_sec": 765.048,
  "language": "ja",
  "source_documents": [
    "AGENTS.md",
    "backend_server/AGENTS.md",
    "backend_tools/AGENTS.md",
    "_AIDIY/knowledge/共通,文書ファイリング.md",
    "frontend_web/src/components/Tトラン/T商品売上/T商品売上編集.vue",
    "backend_server/apps_crud/T商品売上.py",
    "backend_server/apps_crud/伝票税額.py"
  ],
  "target": "T商品売上とF文書発行を初めて使う方"
};
