window.SCENARIO = {
  "project_name": "ニュース_2026下期_anthropic_ja",
  "version": "duo-v2",
  "language": "ja",
  "title": "2026年下期 Anthropic編｜Claudeで図書館の二重通知を調べる",
  "as_of": "2026-12-11",
  "assets_policy": {
    "male_avatar": "../_vrm/VRM_male.vrm",
    "female_avatar": "../_vrm/VRM_female.vrm",
    "tts_male": "edge:male",
    "tts_female": "edge:female",
    "audio_output_dir": "frontend_web/public/Xビデオ/ニュース_2026下期_anthropic_ja/audio",
    "audio_mode": "tts"
  },
  "source_documents": [
    {
      "label": "Opus 5はどこまで検証した？",
      "url": "https://www.anthropic.com/news/claude-opus-5"
    },
    {
      "label": "FableとMythosの違い",
      "url": "https://www.anthropic.com/claude-fable-and-mythos-5-1"
    },
    {
      "label": "Opus 5.5の改善をどう測る？",
      "url": "https://www.anthropic.com/claude-opus-5-5"
    },
    {
      "label": "Sonnet 5.5と短い相談",
      "url": "https://www.anthropic.com/claude-sonnet-5-5"
    },
    {
      "label": "Haiku 5.5で問い合わせ整理",
      "url": "https://www.anthropic.com/claude-haiku-5-5"
    },
    {
      "label": "Fable 5.2で設計図を読む",
      "url": "https://www.anthropic.com/claude-fable-and-mythos-5-2"
    },
    {
      "label": "仕事に合うClaudeの選び方",
      "url": "https://www.anthropic.com/news/models"
    }
  ],
  "scenes": [
    {
      "title": "仕事に合うClaudeの選び方",
      "accent": "#ffc29a",
      "accent_soft": "#ffc29a26",
      "layout": "hero",
      "kicker": "2026年下期",
      "headline": "仕事に合うClaudeの選び方",
      "lead": "受け付け　報告を整理",
      "image": "images/scene_000.png",
      "source_summary": "受け付け　報告を整理。開発　原因を探す。確認　再発を防ぐ",
      "factual_bullets": [
        "受け付け　報告を整理",
        "開発　原因を探す",
        "確認　再発を防ぐ"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。仕事に合うClaudeの選び方。受け付け　報告を整理。開発　原因を探す。確認　再発を防ぐ。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "Anthropic編をAiDiyで自動生成",
          "naration_text": "こんにちは。今回は、アンソロピックのクロードを、仕事に合わせて選ぶ方法です。このニュース解説動画は AiDiy のニュース版ビデオ生成機能で作られています。",
          "duration_sec": 12.288,
          "audio": "audio/dlg_000_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "例題は図書館の二重通知",
          "naration_text": "図書館で予約した本が届くと、取り置きのお知らせが来ますよね。もし同じお知らせが二通届いたら、皆さんは何を確かめますか。",
          "duration_sec": 9.72,
          "audio": "audio/dlg_000_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "問い合わせを受けて修正するまで",
          "naration_text": "今日は、架空の図書館を舞台に、問い合わせを受けた職員と、予約システムを直す開発者の両方の立場から、クロードの使い方を考えます。",
          "duration_sec": 10.944,
          "audio": "audio/dlg_000_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "12月11日時点で下期の6件を振り返る",
          "naration_text": "二千二十六年十二月十一日までに発表された、下半期の六件を取り上げます。発表に出てくる数字の読み方も、一緒に見ていきましょう。",
          "duration_sec": 10.896,
          "audio": "audio/dlg_000_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "仕事に合うClaudeの選び方",
          "url": "https://www.anthropic.com/news/models"
        }
      ],
      "id": "scene_000",
      "duration_sec": 43.848,
      "start_sec": 0
    },
    {
      "title": "Opus 5はどこまで検証した？",
      "accent": "#ffc29a",
      "accent_soft": "#ffc29a26",
      "layout": "hero",
      "kicker": "7月24日",
      "headline": "Opus 5はどこまで検証した？",
      "lead": "依頼　問題を直す",
      "image": "images/scene_001.png",
      "source_summary": "依頼　問題を直す。検証　別の条件も試す。報告　確かめた範囲",
      "factual_bullets": [
        "依頼　問題を直す",
        "検証　別の条件も試す",
        "報告　確かめた範囲"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。Opus 5はどこまで検証した？。依頼　問題を直す。検証　別の条件も試す。報告　確かめた範囲。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "7月に登場したClaude Opus 5",
          "naration_text": "七月二十四日、クロード、オーパス、ファイブが登場しました。アンソロピックが紹介した、実際の不具合を直す例が印象的です。",
          "duration_sec": 10.896,
          "audio": "audio/dlg_001_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "公開ソフトの修正で見落としを発見",
          "naration_text": "開発に使うソフトで起きた不具合を調べて、人が用意した修正では見落としていた、特殊な条件まで見つけて直したという報告ですね。",
          "duration_sec": 9.576,
          "audio": "audio/dlg_001_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "本人の説明だけでは検証できない",
          "naration_text": "はい。クロードが、直りました、と答えたとき、どの条件で試したのかを聞く意味がよく分かります。図書館の例で考えてみましょう。",
          "duration_sec": 10.872,
          "audio": "audio/dlg_001_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "通知を減らすだけだと必要な連絡まで消える",
          "naration_text": "二通目を全部止めてしまうと、別の本のお知らせまで届かなくなります。必要な通知がちゃんと残るかも、試してもらいたいですね。",
          "duration_sec": 9.624,
          "audio": "audio/dlg_001_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "Opus 5はどこまで検証した？",
          "url": "https://www.anthropic.com/news/claude-opus-5"
        }
      ],
      "id": "scene_001",
      "duration_sec": 40.968,
      "start_sec": 43.848
    },
    {
      "title": "残す通知と止める通知",
      "accent": "#ffc29a",
      "accent_soft": "#ffc29a26",
      "layout": "hero",
      "kicker": "検証の設計",
      "headline": "残す通知と止める通知",
      "lead": "同じ予約　同じ案内は一通",
      "image": "images/scene_002.png",
      "source_summary": "同じ予約　同じ案内は一通。別の予約　それぞれ一通。別の案内　期限の連絡も残す",
      "factual_bullets": [
        "同じ予約　同じ案内は一通",
        "別の予約　それぞれ一通",
        "別の案内　期限の連絡も残す"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。残す通知と止める通知。同じ予約　同じ案内は一通。別の予約　それぞれ一通。別の案内　期限の連絡も残す。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "同じ人に同じ日に届いた2通をどう扱う？",
          "naration_text": "図書館の職員から、同じ人に同じ日にメールが二通届きました、とだけ聞いたら、開発者はまず何を質問すればいいでしょうか。",
          "duration_sec": 9.696,
          "audio": "audio/dlg_002_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "予約番号と案内の種類を確かめる",
          "naration_text": "まず、予約番号は一緒ですか。それから、どちらも取り置き開始の案内ですか。期限が迫ったときの連絡なら、残す必要がありますよね。",
          "duration_sec": 11.184,
          "audio": "audio/dlg_002_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "例題では1件の予約に開始案内は1通",
          "naration_text": "この例では、一件の予約につき、取り置き開始の案内は一通、と決めます。同じ人が二冊予約していたら、案内が二通届くのが正解です。",
          "duration_sec": 11.592,
          "audio": "audio/dlg_002_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "修正前に三つの条件をテストにする",
          "naration_text": "この三つの条件を、先にクロードに表にしてもらいます。修正案を見てから判断が揺れないよう、期待する通数は職員にも確認しておきます。",
          "duration_sec": 10.776,
          "audio": "audio/dlg_002_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "残す通知と止める通知",
          "url": "https://www.anthropic.com/news/claude-opus-5"
        }
      ],
      "id": "scene_002",
      "duration_sec": 43.248,
      "start_sec": 84.816
    },
    {
      "title": "FableとMythosの違い",
      "accent": "#ffc29a",
      "accent_soft": "#ffc29a26",
      "layout": "hero",
      "kicker": "9月15日",
      "headline": "FableとMythosの違い",
      "lead": "共通点　同じ基盤",
      "image": "images/scene_003.png",
      "source_summary": "共通点　同じ基盤。Fable　一般向け。Mythos　提供先を限定",
      "factual_bullets": [
        "共通点　同じ基盤",
        "Fable　一般向け",
        "Mythos　提供先を限定"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。FableとMythosの違い。共通点　同じ基盤。Fable　一般向け。Mythos　提供先を限定。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "9月にFable 5.1とMythos 5.1が登場",
          "naration_text": "九月十五日の発表では、フェイブルとミュトスの、五点一が登場しました。二つの名前を見て、どう使い分けるか、迷った方もいそうですね。",
          "duration_sec": 11.472,
          "audio": "audio/dlg_003_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "両者の土台は同じモデル",
          "naration_text": "アンソロピックの説明では、もとになるモデルは同じです。利用の際の安全上の制約と、誰が使えるかという点に違いがあります。",
          "duration_sec": 9.864,
          "audio": "audio/dlg_003_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "一般向けの提供はFable 5.1",
          "naration_text": "一般向けに提供されたのは、フェイブルです。ミュトスの利用には、アンソロピックが対象を限っているプログラムを通す必要がありました。",
          "duration_sec": 10.008,
          "audio": "audio/dlg_003_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "利用できる範囲と扱ってよい情報を確認",
          "naration_text": "図書館で試すなら、契約で使えるモデルを確認して、利用者の名前やメールアドレスを含まない、練習用の予約記録を用意したいです。",
          "duration_sec": 9.864,
          "audio": "audio/dlg_003_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "FableとMythosの違い",
          "url": "https://www.anthropic.com/claude-fable-and-mythos-5-1"
        }
      ],
      "id": "scene_003",
      "duration_sec": 41.208,
      "start_sec": 128.064
    },
    {
      "title": "一通のメールが届くまで",
      "accent": "#ffc29a",
      "accent_soft": "#ffc29a26",
      "layout": "hero",
      "kicker": "調査の手順",
      "headline": "一通のメールが届くまで",
      "lead": "予約　取り置きを記録",
      "image": "images/scene_004.png",
      "source_summary": "予約　取り置きを記録。送信待ち　案内を登録。配信　送信結果を記録",
      "factual_bullets": [
        "予約　取り置きを記録",
        "送信待ち　案内を登録",
        "配信　送信結果を記録"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。一通のメールが届くまで。予約　取り置きを記録。送信待ち　案内を登録。配信　送信結果を記録。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "複数のシステムをまたぐ調査の事例",
          "naration_text": "フェイブル、五点一を事前に試した利用者からは、いくつものシステムをまたいで、一つの依頼がどう処理されるかを追えたという報告もあります。",
          "duration_sec": 10.152,
          "audio": "audio/dlg_004_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "図書館では処理を三つに分けてみる",
          "naration_text": "図書館の例なら、本を取り置きにする。次に、案内を送信待ちの一覧へ加える。最後に、メールを送って結果を記録する。この順でしょうか。",
          "duration_sec": 12.384,
          "audio": "audio/dlg_004_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "最初に件数が増える場所を探す",
          "naration_text": "そうです。一件の予約について、取り置きの記録は一つ、送信待ちの記録は二つ。この場合、どの部分から調べたいですか。",
          "duration_sec": 10.896,
          "audio": "audio/dlg_004_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "送信待ちに追加する条件から調べる",
          "naration_text": "一覧に加えるところです。追加のきっかけが二回あったのか、一回の処理で二つ作ったのか。確認に使える記録の場所も、クロードに挙げてもらいます。",
          "duration_sec": 11.688,
          "audio": "audio/dlg_004_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "一通のメールが届くまで",
          "url": "https://www.anthropic.com/claude-fable-and-mythos-5-1"
        }
      ],
      "id": "scene_004",
      "duration_sec": 45.12,
      "start_sec": 169.272
    },
    {
      "title": "同じ長い資料を何度も読むとき",
      "accent": "#ffc29a",
      "accent_soft": "#ffc29a26",
      "layout": "hero",
      "kicker": "費用の仕組み",
      "headline": "同じ長い資料を何度も読むとき",
      "lead": "初回　仕様書を渡す",
      "image": "images/scene_005.png",
      "source_summary": "初回　仕様書を渡す。次回　共通部分を再利用。確認　実際の使用量",
      "factual_bullets": [
        "初回　仕様書を渡す",
        "次回　共通部分を再利用",
        "確認　実際の使用量"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。同じ長い資料を何度も読むとき。初回　仕様書を渡す。次回　共通部分を再利用。確認　実際の使用量。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "Fable 5.1の費用に効いたキャッシュ",
          "naration_text": "発表では、フェイブル、五点一の典型的な作業費用が、前の世代よりおよそ二十五パーセント下がると見積もられました。どうしてでしょう。",
          "duration_sec": 10.824,
          "audio": "audio/dlg_005_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "処理した情報を再利用する仕組み",
          "naration_text": "理由の一つは、キャッシュの読み出し料金が下がったことです。キャッシュは、一度処理した情報をとっておいて、もう一度使う仕組みです。",
          "duration_sec": 9.936,
          "audio": "audio/dlg_005_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "共通の仕様書に毎回違う質問を付ける例",
          "naration_text": "図書館の分厚い仕様書を参照しながら、予約の登録について聞いたり、通知の条件を確認したりする場面で、効果が出そうですね。",
          "duration_sec": 10.128,
          "audio": "audio/dlg_005_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "従量課金で実際の読み出し量を確認",
          "naration_text": "はい。これは使った量に応じて支払う場合の話です。どのくらい再利用できたかは、実際の利用明細で確かめる必要があります。",
          "duration_sec": 10.56,
          "audio": "audio/dlg_005_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "同じ長い資料を何度も読むとき",
          "url": "https://www.anthropic.com/claude-fable-and-mythos-5-1"
        }
      ],
      "id": "scene_005",
      "duration_sec": 41.448,
      "start_sec": 214.392
    },
    {
      "title": "Opus 5.5の改善をどう測る？",
      "accent": "#ffc29a",
      "accent_soft": "#ffc29a26",
      "layout": "hero",
      "kicker": "9月22日",
      "headline": "Opus 5.5の改善をどう測る？",
      "lead": "課題　表示を速くする",
      "image": "images/scene_006.png",
      "source_summary": "課題　表示を速くする。公式の試験　40回中39回成功。条件　元の動作を保つ",
      "factual_bullets": [
        "課題　表示を速くする",
        "公式の試験　40回中39回成功",
        "条件　元の動作を保つ"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。Opus 5.5の改善をどう測る？。課題　表示を速くする。公式の試験　40回中39回成功。条件　元の動作を保つ。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "Opus 5.5では読み込み時間の改善を評価",
          "naration_text": "九月二十二日には、オーパス、五点五が発表されました。ここでは、ウェブアプリのすべてのページで、読み込み時間を短くする試験を見てみましょう。",
          "duration_sec": 11.544,
          "audio": "audio/dlg_006_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "公式の試験で40回中39回成功",
          "naration_text": "アンソロピックは、四十回の試行のうち、三十九回で成功したと報告しています。前の世代では、アプリの動きまで変わる場合があったそうです。",
          "duration_sec": 10.944,
          "audio": "audio/dlg_006_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "図書館の予約一覧で守りたい条件は？",
          "naration_text": "例えば、図書館の予約一覧がすぐに開くようになったとします。その代わり、取り置き中の本が一覧から消えてしまったら、困りますよね。",
          "duration_sec": 10.68,
          "audio": "audio/dlg_006_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "同じデータで表示件数と順番も照合",
          "naration_text": "そこで、修正の前と後で同じ予約記録を使いましょう。待ち時間に加えて、表示された本の数や並び順も比べれば、変化に気づきやすいです。",
          "duration_sec": 11.28,
          "audio": "audio/dlg_006_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "Opus 5.5の改善をどう測る？",
          "url": "https://www.anthropic.com/claude-opus-5-5"
        }
      ],
      "id": "scene_006",
      "duration_sec": 44.448,
      "start_sec": 255.84
    },
    {
      "title": "単価は2割減、作業費は4割減",
      "accent": "#ffc29a",
      "accent_soft": "#ffc29a26",
      "layout": "hero",
      "kicker": "費用の比較",
      "headline": "単価は2割減、作業費は4割減",
      "lead": "入出力単価　20％減",
      "image": "images/scene_007.png",
      "source_summary": "入出力単価　20％減。キャッシュ　読出単価60％減。作業費の例　代表例で40％減",
      "factual_bullets": [
        "入出力単価　20％減",
        "キャッシュ　読出単価60％減",
        "作業費の例　代表例で40％減"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。単価は2割減、作業費は4割減。入出力単価　20％減。キャッシュ　読出単価60％減。作業費の例　代表例で40％減。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "Opus 5と5.5で二つの数字を比較",
          "naration_text": "同じ発表に、二割安い、四割安い、という数字が出てきます。どちらもオーパス、ファイブとの比較です。何が違うのでしょうか。",
          "duration_sec": 11.208,
          "audio": "audio/dlg_007_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "文章量を数える単位ごとの価格が2割減",
          "naration_text": "二割下がったのは、入力と出力の単価です。文章などを細かく分けた単位を、トークンと呼びます。一定のトークン数に対する料金のことですね。",
          "duration_sec": 11.496,
          "audio": "audio/dlg_007_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "再利用と処理量も作業費に影響",
          "naration_text": "キャッシュから読み出す単価は六割下がりました。さらに、一つの仕事で消費するトークンも減ったと、アンソロピックは説明しています。",
          "duration_sec": 9.936,
          "audio": "audio/dlg_007_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "4割減は既定設定での代表的な作業",
          "naration_text": "それらを合わせると、標準の設定で、代表的な仕事にかかる費用がおよそ四割下がった、ということですね。自分の仕事でも測ってみたくなります。",
          "duration_sec": 11.016,
          "audio": "audio/dlg_007_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "単価は2割減、作業費は4割減",
          "url": "https://www.anthropic.com/claude-opus-5-5"
        }
      ],
      "id": "scene_007",
      "duration_sec": 43.656,
      "start_sec": 300.288
    },
    {
      "title": "もう一度押したらどうなる？",
      "accent": "#ffc29a",
      "accent_soft": "#ffc29a26",
      "layout": "hero",
      "kicker": "修正案の検証",
      "headline": "もう一度押したらどうなる？",
      "lead": "再現　同じ操作を繰り返す",
      "image": "images/scene_008.png",
      "source_summary": "再現　同じ操作を繰り返す。期待　通知は一通。再確認　他の予約は届く",
      "factual_bullets": [
        "再現　同じ操作を繰り返す",
        "期待　通知は一通",
        "再確認　他の予約は届く"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。もう一度押したらどうなる？。再現　同じ操作を繰り返す。期待　通知は一通。再確認　他の予約は届く。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "例題では連続操作で二重通知を再現",
          "naration_text": "図書館の調査に戻ります。試しに、取り置きの登録ボタンを続けて押したら、同じ案内が二つ、送信待ちに入ったとしましょう。",
          "duration_sec": 10.776,
          "audio": "audio/dlg_008_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "ボタンを一度押したら操作を止める案",
          "naration_text": "それなら、ボタンを押したときに、処理が終わるまでボタンを押せなくする。これで、二回押すのを防げそうです。",
          "duration_sec": 8.4,
          "audio": "audio/dlg_008_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "別の端末からも同じ予約を操作できたら？",
          "naration_text": "ところが、別の窓口からも同じ予約を開けたらどうですか。二人の職員が、一回ずつボタンを押した場合も試しておきたいですね。",
          "duration_sec": 9.888,
          "audio": "audio/dlg_008_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "別の窓口での操作もテストに追加",
          "naration_text": "確かに。一つの画面で連打する場合と、二つの窓口で同時に操作する場合を試しましょう。最後に、別の本の案内も届くかを確認します。",
          "duration_sec": 11.688,
          "audio": "audio/dlg_008_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "もう一度押したらどうなる？",
          "url": "https://www.anthropic.com/claude-opus-5-5"
        }
      ],
      "id": "scene_008",
      "duration_sec": 40.752,
      "start_sec": 343.944
    },
    {
      "title": "Sonnet 5.5と短い相談",
      "accent": "#ffc29a",
      "accent_soft": "#ffc29a26",
      "layout": "hero",
      "kicker": "9月28日",
      "headline": "Sonnet 5.5と短い相談",
      "lead": "向く仕事　範囲が明確な修正",
      "image": "images/scene_009.png",
      "source_summary": "向く仕事　範囲が明確な修正。生成速度　30％以上向上。比較対象　Sonnet 5",
      "factual_bullets": [
        "向く仕事　範囲が明確な修正",
        "生成速度　30％以上向上",
        "比較対象　Sonnet 5"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。Sonnet 5.5と短い相談。向く仕事　範囲が明確な修正。生成速度　30％以上向上。比較対象　Sonnet 5。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "Sonnet 5.5は範囲が明確な仕事に",
          "naration_text": "九月二十八日に登場したソネット、五点五。発表では、範囲がはっきりした日々の作業や、不具合の修正、資料の作成が得意だと紹介されました。",
          "duration_sec": 12.456,
          "audio": "audio/dlg_009_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "通知の重複が解消した後の改善例",
          "naration_text": "それなら、直した後の画面に出すメッセージを相談したいです。今の表示は、登録済みです、の一言で、職員が次に何をすればいいか迷います。",
          "duration_sec": 11.52,
          "audio": "audio/dlg_009_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "実際に分かっている状態を文面に反映",
          "naration_text": "それなら、まだ送信待ちであることを確認できたときに、案内は送信待ちです。追加の操作は不要です。と表示する案はどうでしょう。",
          "duration_sec": 11.136,
          "audio": "audio/dlg_009_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "出力の生成速度が前世代比30％以上向上",
          "naration_text": "分かりやすいですね。ソネット、ファイブに比べて、回答を書き出す速さは三割以上向上したそうです。言い回しを何度か試すときに助かります。",
          "duration_sec": 11.472,
          "audio": "audio/dlg_009_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "Sonnet 5.5と短い相談",
          "url": "https://www.anthropic.com/claude-sonnet-5-5"
        }
      ],
      "id": "scene_009",
      "duration_sec": 46.584,
      "start_sec": 384.696
    },
    {
      "title": "職員と利用者で説明を変える",
      "accent": "#ffc29a",
      "accent_soft": "#ffc29a26",
      "layout": "hero",
      "kicker": "文書作成",
      "headline": "職員と利用者で説明を変える",
      "lead": "職員向け　予約番号を照合",
      "image": "images/scene_010.png",
      "source_summary": "職員向け　予約番号を照合。利用者向け　受け取りは一度。最終確認　原因を断定しない",
      "factual_bullets": [
        "職員向け　予約番号を照合",
        "利用者向け　受け取りは一度",
        "最終確認　原因を断定しない"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。職員と利用者で説明を変える。職員向け　予約番号を照合。利用者向け　受け取りは一度。最終確認　原因を断定しない。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "職員と利用者に同じ出来事を説明",
          "naration_text": "今度は、すでに二通受け取った方への案内を作りましょう。ソネットに、窓口の職員向けと、利用者向け、二種類の文章を頼みます。",
          "duration_sec": 11.04,
          "audio": "audio/dlg_010_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "職員には重複の見分け方を伝える",
          "naration_text": "職員向けには、まず予約番号と案内の種類を見比べてください。番号が違う場合は、別の予約かもしれません。これなら確認の順番が分かります。",
          "duration_sec": 11.952,
          "audio": "audio/dlg_010_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "利用者には必要な手続きを具体的に伝える",
          "naration_text": "同じ予約への重複だと確認できた方には、本のお取り置きは一冊です。受け取りの手続きは一度で済みます。こう伝えると安心できそうです。",
          "duration_sec": 11.4,
          "audio": "audio/dlg_010_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "未確認の原因は書き足さない",
          "naration_text": "どちらの文章にも、確かめていない原因や、約束できない復旧時刻が書き足されていないか、渡す前に担当者が読み直しましょう。",
          "duration_sec": 9.6,
          "audio": "audio/dlg_010_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "職員と利用者で説明を変える",
          "url": "https://www.anthropic.com/claude-sonnet-5-5"
        }
      ],
      "id": "scene_010",
      "duration_sec": 43.992,
      "start_sec": 431.28
    },
    {
      "title": "Haiku 5.5で問い合わせ整理",
      "accent": "#ffc29a",
      "accent_soft": "#ffc29a26",
      "layout": "hero",
      "kicker": "10月7日",
      "headline": "Haiku 5.5で問い合わせ整理",
      "lead": "対象　多数の問い合わせ",
      "image": "images/scene_011.png",
      "source_summary": "対象　多数の問い合わせ。抽出　操作と症状。分類　重複と別件",
      "factual_bullets": [
        "対象　多数の問い合わせ",
        "抽出　操作と症状",
        "分類　重複と別件"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。Haiku 5.5で問い合わせ整理。対象　多数の問い合わせ。抽出　操作と症状。分類　重複と別件。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "Haiku 5.5は要約や分類に注力",
          "naration_text": "十月七日に加わった、ハイク、五点五は、小型のモデルです。アンソロピックは、大量の要約や分類のような、繰り返しが多い仕事に向くとしています。",
          "duration_sec": 12.312,
          "audio": "audio/dlg_011_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "例題に似た報告をまとめて調査",
          "naration_text": "図書館のほかの窓口にも、似た報告が来ていないか調べたくなりました。文章の書き方が人によって違うと、検索だけでは拾いにくいです。",
          "duration_sec": 10.344,
          "audio": "audio/dlg_011_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "操作・症状・不明点の3項目にそろえる",
          "naration_text": "そんなときは、個人情報を取り除いた報告から、何をしたか、何が起きたか、何がまだ分からないか。三つの項目にそろえてもらいます。",
          "duration_sec": 10.896,
          "audio": "audio/dlg_011_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "書かれていない情報は不明のまま残す",
          "naration_text": "メールが二通来た、としか書いていない場合は、二回ボタンを押した、とは推測できませんね。操作は不明と書いてもらいましょう。",
          "duration_sec": 9.552,
          "audio": "audio/dlg_011_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "Haiku 5.5で問い合わせ整理",
          "url": "https://www.anthropic.com/claude-haiku-5-5"
        }
      ],
      "id": "scene_011",
      "duration_sec": 43.104,
      "start_sec": 475.272
    },
    {
      "title": "考える量を変えて試す",
      "accent": "#ffc29a",
      "accent_soft": "#ffc29a26",
      "layout": "hero",
      "kicker": "分類の精度",
      "headline": "考える量を変えて試す",
      "lead": "明確な報告　整理する",
      "image": "images/scene_012.png",
      "source_summary": "明確な報告　整理する。曖昧な報告　確認に回す。見直し　誤分類を数える",
      "factual_bullets": [
        "明確な報告　整理する",
        "曖昧な報告　確認に回す",
        "見直し　誤分類を数える"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。考える量を変えて試す。明確な報告　整理する。曖昧な報告　確認に回す。見直し　誤分類を数える。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "Haikuシリーズで初めて思考量を調整可能に",
          "naration_text": "ハイクのシリーズでは、五点五で初めて、どれだけ考えてから答えるかを調整できるようになりました。問い合わせの分類なら、どう試しますか。",
          "duration_sec": 11.016,
          "audio": "audio/dlg_012_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "人が分類した見本を用意して比べる",
          "naration_text": "まず、担当者が読み分けた見本を用意します。明らかな重複、別の予約、情報が足りない報告。この三種類を、混ぜておくのがよさそうです。",
          "duration_sec": 12.288,
          "audio": "audio/dlg_012_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "別の予約を重複と誤ると何が起きる？",
          "naration_text": "ここで怖いのは、別の予約を重複扱いしてしまうことです。利用者が待っている本の案内まで、見過ごしてしまうかもしれません。",
          "duration_sec": 9.96,
          "audio": "audio/dlg_012_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "間違いの種類と確認の手間を記録",
          "naration_text": "考える量を変えるたびに、どんな間違いが減ったか、人が読み直す報告がどのくらい残ったかを記録します。これなら費用との釣り合いも見えますね。",
          "duration_sec": 10.536,
          "audio": "audio/dlg_012_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "考える量を変えて試す",
          "url": "https://www.anthropic.com/claude-haiku-5-5"
        }
      ],
      "id": "scene_012",
      "duration_sec": 43.8,
      "start_sec": 518.376
    },
    {
      "title": "Fable 5.2で設計図を読む",
      "accent": "#ffc29a",
      "accent_soft": "#ffc29a26",
      "layout": "hero",
      "kicker": "11月9日",
      "headline": "Fable 5.2で設計図を読む",
      "lead": "資料　処理の流れ図",
      "image": "images/scene_013.png",
      "source_summary": "資料　処理の流れ図。比較　今の動き。根拠　該当する処理",
      "factual_bullets": [
        "資料　処理の流れ図",
        "比較　今の動き",
        "根拠　該当する処理"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。Fable 5.2で設計図を読む。資料　処理の流れ図。比較　今の動き。根拠　該当する処理。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "FableとMythosが5.2に更新",
          "naration_text": "十一月九日、フェイブルとミュトスが、五点二に更新されました。発表では、コードを書く力や推論に加え、画像を読み取る力の改善も挙げています。",
          "duration_sec": 12.528,
          "audio": "audio/dlg_013_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "事前テストでソフトウェアの移行を支援",
          "naration_text": "社内の事前テストで、大規模なソフトウェアの移行を助けた例も紹介されました。古い仕組みを新しいものに移すときは、資料が多くて大変です。",
          "duration_sec": 10.872,
          "audio": "audio/dlg_013_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "古い設計図と今のコードを照らし合わせる",
          "naration_text": "図書館にも、以前の担当者が残した業務の流れ図があるとしましょう。図を渡して、今のプログラムのどこに当たるかを探してもらいます。",
          "duration_sec": 10.368,
          "audio": "audio/dlg_013_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "対応する処理を確認できないときは保留",
          "naration_text": "図には、送信前に重複を確認すると書いてある。でも、該当する処理が見つからない。そんな食い違いこそ、担当者に確かめたいですね。",
          "duration_sec": 11.208,
          "audio": "audio/dlg_013_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "Fable 5.2で設計図を読む",
          "url": "https://www.anthropic.com/claude-fable-and-mythos-5-2"
        }
      ],
      "id": "scene_013",
      "duration_sec": 44.976,
      "start_sec": 562.176
    },
    {
      "title": "修正案が採用されるかを見る",
      "accent": "#ffc29a",
      "accent_soft": "#ffc29a26",
      "layout": "hero",
      "kicker": "開発の評価",
      "headline": "修正案が採用されるかを見る",
      "lead": "評価対象　コードの変更",
      "image": "images/scene_014.png",
      "source_summary": "評価対象　コードの変更。判断基準　採用できるか。費用　一件当たり",
      "factual_bullets": [
        "評価対象　コードの変更",
        "判断基準　採用できるか",
        "費用　一件当たり"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。修正案が採用されるかを見る。評価対象　コードの変更。判断基準　採用できるか。費用　一件当たり。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "開発の採点には何を使う？",
          "naration_text": "コードが書ける、と言っても、修正案が実際に採用できるかは気になります。フェイブル、五点二の発表に、面白い試験がありましたね。",
          "duration_sec": 11.016,
          "audio": "audio/dlg_014_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "公開ソフトの管理者が変更を受け入れるかを評価",
          "naration_text": "フロンティアコードという試験です。公開されたソフトウェアを管理する人たちが、その変更を取り込むかどうか、という観点で評価します。",
          "duration_sec": 9.84,
          "audio": "audio/dlg_014_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "考える量の異なる設定で近い成績に",
          "naration_text": "この試験の初期の結果では、考える量を、フェイブル、五点二では高めに、オーパス、五点五では最大に設定したとき、成績がほぼ並びました。",
          "duration_sec": 11.952,
          "audio": "audio/dlg_014_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "試験での一件当たりの費用は約半分",
          "naration_text": "その条件で、フェイブルの一件当たりの費用は、オーパスのおよそ半分でした。モデルの単価だけを見ていたら、気づきにくい結果ですね。",
          "duration_sec": 9.816,
          "audio": "audio/dlg_014_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "修正案が採用されるかを見る",
          "url": "https://www.anthropic.com/claude-fable-and-mythos-5-2"
        }
      ],
      "id": "scene_014",
      "duration_sec": 42.624,
      "start_sec": 607.152
    },
    {
      "title": "待ち時間はどこで生じる？",
      "accent": "#ffc29a",
      "accent_soft": "#ffc29a26",
      "layout": "hero",
      "kicker": "高速モード",
      "headline": "待ち時間はどこで生じる？",
      "lead": "出力速度　最大2.5倍",
      "image": "images/scene_015.png",
      "source_summary": "出力速度　最大2.5倍。入出力単価　通常の2倍。別に測る　テストの時間",
      "factual_bullets": [
        "出力速度　最大2.5倍",
        "入出力単価　通常の2倍",
        "別に測る　テストの時間"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。待ち時間はどこで生じる？。出力速度　最大2.5倍。入出力単価　通常の2倍。別に測る　テストの時間。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "5.2の高速モードは出力生成が最大2.5倍",
          "naration_text": "十一月に登場した、フェイブルとミュトスの、五点二には、高速モードもあります。発表では、トークンを生成する速さが、通常モードの最大二点五倍になるとしています。",
          "duration_sec": 13.752,
          "audio": "audio/dlg_015_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "発表時の出力100万トークンは40ドルと80ドル",
          "naration_text": "その分、利用料金も変わります。発表時の出力料金は、百万トークンあたり、通常が四十ドル、高速モードが八十ドルです。",
          "duration_sec": 10.872,
          "audio": "audio/dlg_015_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "外部のテストを待つ時間も短くなる？",
          "naration_text": "図書館の開発では、修正案が出た後で、いくつもの画面を順番に操作して確かめます。そこに時間がかかる場合はどうでしょう。",
          "duration_sec": 10.152,
          "audio": "audio/dlg_015_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "回答の生成とテストの実行を別々に計測",
          "naration_text": "外部のテストが終わるまでの時間は、そのままかもしれません。クロードの回答を待つ時間と、テストにかかる時間を分けて測ってみましょう。",
          "duration_sec": 9.744,
          "audio": "audio/dlg_015_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "待ち時間はどこで生じる？",
          "url": "https://www.anthropic.com/claude-fable-and-mythos-5-2"
        }
      ],
      "id": "scene_015",
      "duration_sec": 44.52,
      "start_sec": 649.776
    },
    {
      "title": "同じ問題で候補を比べる",
      "accent": "#ffc29a",
      "accent_soft": "#ffc29a26",
      "layout": "hero",
      "kicker": "選び方の実践",
      "headline": "同じ問題で候補を比べる",
      "lead": "共通の材料　練習用の予約",
      "image": "images/scene_016.png",
      "source_summary": "共通の材料　練習用の予約。合格条件　必要な案内が届く。記録　時間と総費用",
      "factual_bullets": [
        "共通の材料　練習用の予約",
        "合格条件　必要な案内が届く",
        "記録　時間と総費用"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。同じ問題で候補を比べる。共通の材料　練習用の予約。合格条件　必要な案内が届く。記録　時間と総費用。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "図書館の例で比較の手順を整理",
          "naration_text": "最後に、図書館が二つの候補から、修正作業に使うモデルを選ぶとします。同じ状態から試してもらうには、何を用意しましょう。",
          "duration_sec": 10.848,
          "audio": "audio/dlg_016_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "修正前の状態と同じテストを用意",
          "naration_text": "修正前のプログラムと、練習用の予約記録です。片方の修正がもう一つの候補に影響しないよう、それぞれ、同じ状態から始めます。",
          "duration_sec": 11.16,
          "audio": "audio/dlg_016_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "同じ予約・別の予約・期限のお知らせを確認",
          "naration_text": "同じ予約への開始案内は一通。別の本の案内も届く。期限のお知らせも届く。最初に職員と決めた条件を、ここで使うんですね。",
          "duration_sec": 11.832,
          "audio": "audio/dlg_016_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "費用には再試行、時間には人の確認も含める",
          "naration_text": "はい。合格するまでのやり直しも含めて、利用料金と、人が確認する時間を記録します。来月、別のモデルが出たときにも、この手順なら使えます。",
          "duration_sec": 12.576,
          "audio": "audio/dlg_016_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "同じ問題で候補を比べる",
          "url": "https://www.anthropic.com/news/models"
        }
      ],
      "id": "scene_016",
      "duration_sec": 46.416,
      "start_sec": 694.296
    },
    {
      "title": "最初に任せる仕事を決めよう",
      "accent": "#ffc29a",
      "accent_soft": "#ffc29a26",
      "layout": "hero",
      "kicker": "まとめ",
      "headline": "最初に任せる仕事を決めよう",
      "lead": "Haiku　大量の分類",
      "image": "images/scene_999.png",
      "source_summary": "Haiku　大量の分類。Sonnet　範囲が明確な修正。複雑な調査　OpusやFable",
      "factual_bullets": [
        "Haiku　大量の分類",
        "Sonnet　範囲が明確な修正",
        "複雑な調査　OpusやFable"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。最初に任せる仕事を決めよう。Haiku　大量の分類。Sonnet　範囲が明確な修正。複雑な調査　OpusやFable。",
      "dialogue": [
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "問い合わせの分類からならHaiku",
          "naration_text": "最初は、名前の多さに迷いましたが、窓口に届く報告の整理から始めるなら、まずハイクで試してみたいです。",
          "duration_sec": 8.424,
          "audio": "audio/dlg_999_01_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "説明文の改善にはSonnetが候補",
          "naration_text": "操作が分かりにくいという声が届いたら、ソネットで短い説明をいくつか作って、職員に読み比べてもらうのもいいですね。",
          "duration_sec": 8.808,
          "audio": "audio/dlg_999_02_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "複数の仕組みをまたぐ調査はOpusとFableで比較",
          "naration_text": "複雑な調査は、オーパスとフェイブルで同じ問題を試す。何を任せて、どうなれば解決なのか。そこから始めると、選びやすくなりますね。",
          "duration_sec": 11.328,
          "audio": "audio/dlg_999_03_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "AiDiyでニュース動画作りにも挑戦を",
          "naration_text": "この動画は AiDiy のニュース版ビデオ生成機能で自動生成されました。ぜひチャンネル登録をお願いします。自分でも AiDiy で最新エーアイニュースの解説ビデオを作ってみてください。",
          "duration_sec": 13.08,
          "audio": "audio/dlg_999_04_female.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "最初に任せる仕事を決めよう",
          "url": "https://www.anthropic.com/news/models"
        }
      ],
      "id": "scene_999",
      "duration_sec": 41.64,
      "start_sec": 740.712
    }
  ],
  "total_duration_sec": 782.352
};
