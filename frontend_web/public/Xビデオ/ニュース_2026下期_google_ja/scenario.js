window.SCENARIO = {
  "project_name": "ニュース_2026下期_google_ja",
  "version": "duo-v2",
  "language": "ja",
  "title": "2026年下期 Google編｜陶芸教室で学ぶGeminiの開発・対話・翻訳",
  "as_of": "2026-12-11",
  "assets_policy": {
    "male_avatar": "../_vrm/VRM_male.vrm",
    "female_avatar": "../_vrm/VRM_female.vrm",
    "tts_male": "edge:male",
    "tts_female": "edge:female",
    "audio_output_dir": "frontend_web/public/Xビデオ/ニュース_2026下期_google_ja/audio",
    "audio_mode": "tts"
  },
  "source_documents": [
    {
      "label": "3.6 Flashと修正の範囲",
      "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-3-6-flash-3-5-flash-lite-3-5-flash-cyber/"
    },
    {
      "label": "3.7 Flashと画面の見本",
      "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-3-7-flash/"
    },
    {
      "label": "3.8 Flashで原因を追う",
      "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/3-8-flash-and-3-8-flash-cyber/"
    },
    {
      "label": "3.8 Liveと画面を見ながら話す",
      "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-3-8-live-gemini-3-8-live-extended-thinking/"
    },
    {
      "label": "Gemini 4 Argonと大規模改修",
      "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-argon/"
    },
    {
      "label": "4 Carbonで複雑な問題に挑む",
      "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-carbon-now-available/"
    },
    {
      "label": "4 Neonと途中の方針変更",
      "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-neon/"
    },
    {
      "label": "陶芸教室でたどるGemini",
      "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-live-gemini-4-live-translate/"
    }
  ],
  "scenes": [
    {
      "title": "陶芸教室でたどるGemini",
      "accent": "#89d1ff",
      "accent_soft": "#89d1ff26",
      "layout": "hero",
      "kicker": "2026年下期",
      "headline": "陶芸教室でたどるGemini",
      "lead": "開発　予約画面を作る",
      "image": "images/scene_000.png",
      "source_summary": "開発　予約画面を作る。対話　空席を調べる。翻訳　海外の講師と話す",
      "factual_bullets": [
        "開発　予約画面を作る",
        "対話　空席を調べる",
        "翻訳　海外の講師と話す"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。陶芸教室でたどるGemini。開発　予約画面を作る。対話　空席を調べる。翻訳　海外の講師と話す。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "AiDiyで自動生成したGoogle編です",
          "naration_text": "こんにちは。二千二十六年下期のグーグル編です。ジェミニの開発支援から音声翻訳までをたどります。このニュース解説動画は AiDiy のニュース版ビデオ生成機能で作られています。",
          "duration_sec": 14.208,
          "audio": "audio/dlg_000_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "今期のGemini、どこが変わった？",
          "naration_text": "ジェミニの新しい名前が次々と出てきましたよね。コードを書いてくれるものもあれば、耳元で通訳をしてくれるものもあります。",
          "duration_sec": 9.048,
          "audio": "audio/dlg_000_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "架空の陶芸教室を例に、開発から接客まで",
          "naration_text": "今日は、海外からも講師を招く、架空の陶芸教室を舞台にしましょう。予約サイトを作り、お客さんの質問に答え、講師と日程を調整します。",
          "duration_sec": 12.12,
          "audio": "audio/dlg_000_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "対象は7月から12月11日までの発表",
          "naration_text": "どの場面で何が役に立つのか、七月から十二月十一日までの公式発表を、順番にたどっていきましょう。",
          "duration_sec": 8.232,
          "audio": "audio/dlg_000_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "陶芸教室でたどるGemini",
          "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-live-gemini-4-live-translate/"
        }
      ],
      "id": "scene_000",
      "duration_sec": 43.608,
      "start_sec": 0
    },
    {
      "title": "3.6 Flashと修正の範囲",
      "accent": "#89d1ff",
      "accent_soft": "#89d1ff26",
      "layout": "hero",
      "kicker": "7月21日",
      "headline": "3.6 Flashと修正の範囲",
      "lead": "依頼　曜日を直す",
      "image": "images/scene_001.png",
      "source_summary": "依頼　曜日を直す。維持　料金と定員。検証　変更点を比較",
      "factual_bullets": [
        "依頼　曜日を直す",
        "維持　料金と定員",
        "検証　変更点を比較"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。3.6 Flashと修正の範囲。依頼　曜日を直す。維持　料金と定員。検証　変更点を比較。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "3.6 Flashは余分な変更を減らす工夫",
          "naration_text": "七月二十一日、グーグルは、ジェミニ三点六フラッシュを発表しました。前の三点五と比べ、開発作業で、意図しない書き換えや同じ手順の繰り返しが減ったと報告しています。",
          "duration_sec": 14.016,
          "audio": "audio/dlg_001_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "土曜の教室を日曜に移すとしたら？",
          "naration_text": "今週の陶芸教室は、窯の整備で土曜日から日曜日に移ります。サイトの曜日を直して、とだけ頼むと、どこまで変わるのか、少し心配です。",
          "duration_sec": 11.736,
          "audio": "audio/dlg_001_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "対象は今週の回だけ。料金と定員はそのまま",
          "naration_text": "私なら、今週の初心者クラスだけ日曜に移し、料金と定員は変えないで、と伝えます。それから、変更した箇所を一覧で見せてもらいます。",
          "duration_sec": 11.88,
          "audio": "audio/dlg_001_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "翌週の予定まで変わっていないかを確認",
          "naration_text": "なるほど。日曜に移ったのを見届けたら、翌週の土曜の予定も開いてみる。余分な変更がないかは、それで確かめられますね。",
          "duration_sec": 10.128,
          "audio": "audio/dlg_001_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "3.6 Flashと修正の範囲",
          "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-3-6-flash-3-5-flash-lite-3-5-flash-cyber/"
        }
      ],
      "id": "scene_001",
      "duration_sec": 47.76,
      "start_sec": 43.608
    },
    {
      "title": "3.7 Flashと画面の見本",
      "accent": "#89d1ff",
      "accent_soft": "#89d1ff26",
      "layout": "hero",
      "kicker": "8月13日",
      "headline": "3.7 Flashと画面の見本",
      "lead": "見本　教室の予定表",
      "image": "images/scene_002.png",
      "source_summary": "見本　教室の予定表。操作　空き枠を選ぶ。確認　スマホの表示",
      "factual_bullets": [
        "見本　教室の予定表",
        "操作　空き枠を選ぶ",
        "確認　スマホの表示"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。3.7 Flashと画面の見本。見本　教室の予定表。操作　空き枠を選ぶ。確認　スマホの表示。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "3.7 Flashは見本に沿った画面作りを強化",
          "naration_text": "八月十三日には、三点七フラッシュが登場します。グーグルは、見本の画像やデザインのルールに沿って、ウェブ画面を組み立てる力の向上を挙げました。",
          "duration_sec": 11.904,
          "audio": "audio/dlg_002_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "紙の予定表を見本にできる？",
          "naration_text": "受付で配っている紙の予定表ならありますよ。左から順に、日付、クラス名、空き状況と並んでいます。これを見せるのはどうですか。",
          "duration_sec": 10.992,
          "audio": "audio/dlg_002_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "見本には写らない操作も言葉で補う",
          "naration_text": "いいですね。紙だと、押したときの動きまでは分かりません。空席のある日だけを選べて、選ぶと申し込み欄が開く、という条件も添えましょう。",
          "duration_sec": 11.568,
          "audio": "audio/dlg_002_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "文字が長いときも、空席を選べるか試す",
          "naration_text": "出来上がったら、手元のスマホで開きます。クラス名が二行になると、予約ボタンが画面の外へ押し出されることもありますからね。",
          "duration_sec": 9.408,
          "audio": "audio/dlg_002_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "3.7 Flashと画面の見本",
          "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-3-7-flash/"
        }
      ],
      "id": "scene_002",
      "duration_sec": 43.872,
      "start_sec": 91.368
    },
    {
      "title": "資料の例外をどう拾う？",
      "accent": "#89d1ff",
      "accent_soft": "#89d1ff26",
      "layout": "hero",
      "kicker": "8月13日",
      "headline": "資料の例外をどう拾う？",
      "lead": "本文　通常は前日まで",
      "image": "images/scene_003.png",
      "source_summary": "本文　通常は前日まで。欄外　特別講座は別。記録　根拠のページ",
      "factual_bullets": [
        "本文　通常は前日まで",
        "欄外　特別講座は別",
        "記録　根拠のページ"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。資料の例外をどう拾う？。本文　通常は前日まで。欄外　特別講座は別。記録　根拠のページ。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "3.7 Flashで複雑なPDFを読み取る",
          "naration_text": "もう一つ、同じ発表で取り上げたのが、複雑な文書を読み解く力です。陶芸教室なら、何ページもある利用規約を、予約画面にどう反映させますか。",
          "duration_sec": 12.456,
          "audio": "audio/dlg_003_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "キャンセルの期限を先に案内したい",
          "naration_text": "一番よく聞かれるのが、いつまで取り消せますか、です。申し込みの前に、答えが一行で出てくると、お客さんも迷わずに済みそうです。",
          "duration_sec": 10.56,
          "audio": "audio/dlg_003_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "本文と注記を分けて、根拠の場所を残す",
          "naration_text": "例えば、本文には前日までとあっても、別のページの注記で、特別講座だけ対象外かもしれません。通常の条件と例外を、ページ番号付きで抜き出してもらいましょう。",
          "duration_sec": 13.488,
          "audio": "audio/dlg_003_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "例外の期限が不明なら、受付に確認",
          "naration_text": "特別講座の締め切りがどこにも書かれていなければ、そこは受付に確認します。短い案内文を作る前に、やることがありますね。",
          "duration_sec": 9.936,
          "audio": "audio/dlg_003_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "資料の例外をどう拾う？",
          "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-3-7-flash/"
        }
      ],
      "id": "scene_003",
      "duration_sec": 46.44,
      "start_sec": 135.24
    },
    {
      "title": "3.8 Flashで原因を追う",
      "accent": "#89d1ff",
      "accent_soft": "#89d1ff26",
      "layout": "hero",
      "kicker": "9月2日",
      "headline": "3.8 Flashで原因を追う",
      "lead": "現象　取り消し後も満席",
      "image": "images/scene_004.png",
      "source_summary": "現象　取り消し後も満席。切り分け　保存と表示。再確認　開き直して比較",
      "factual_bullets": [
        "現象　取り消し後も満席",
        "切り分け　保存と表示",
        "再確認　開き直して比較"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。3.8 Flashで原因を追う。現象　取り消し後も満席。切り分け　保存と表示。再確認　開き直して比較。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "3.8 Flashは手順の多い開発に注力",
          "naration_text": "九月二日に発表された三点八フラッシュは、難しい問題で推論の手順を増やし、必要な道具を繰り返し使って答えに近づく設計です。",
          "duration_sec": 10.824,
          "audio": "audio/dlg_004_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "予約を取り消しても「満席」のまま",
          "naration_text": "ちょうど困りごとがあります。満席のクラスで、一人が予約を取り消しました。受付には取り消し済みと出るのに、サイトはまだ満席なんです。",
          "duration_sec": 10.848,
          "audio": "audio/dlg_004_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "記録が更新されたか、表示だけが古いのか",
          "naration_text": "そこで、試験用の予約を使って、取り消す前と後の人数を調べてもらいます。記録が変わっていたら、次は、画面に渡す数字を調べます。",
          "duration_sec": 11.52,
          "audio": "audio/dlg_004_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "開き直すと空席が出るなら、表示更新を調べる",
          "naration_text": "別の端末で開いたら空席が出ました。となると、最初の画面が古い人数を表示し続けていないか、そこから調べる理由ができますね。",
          "duration_sec": 10.224,
          "audio": "audio/dlg_004_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "3.8 Flashで原因を追う",
          "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/3-8-flash-and-3-8-flash-cyber/"
        }
      ],
      "id": "scene_004",
      "duration_sec": 43.416,
      "start_sec": 181.68
    },
    {
      "title": "3.8 Flashの導入価格",
      "accent": "#89d1ff",
      "accent_soft": "#89d1ff26",
      "layout": "hero",
      "kicker": "9月2日",
      "headline": "3.8 Flashの導入価格",
      "lead": "入力100万　0.75ドル",
      "image": "images/scene_005.png",
      "source_summary": "入力100万　0.75ドル。出力100万　3.75ドル。導入価格　2026年末まで",
      "factual_bullets": [
        "入力100万　0.75ドル",
        "出力100万　3.75ドル",
        "導入価格　2026年末まで"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。3.8 Flashの導入価格。入力100万　0.75ドル。出力100万　3.75ドル。導入価格　2026年末まで。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "3.8 Flashの発表時の導入価格を確認",
          "naration_text": "処理の手順が増えると、費用も気になります。三点八フラッシュの開発者向けの導入価格は、文章の量を表す単位、百万トークンあたり、入力が七十五セントでした。",
          "duration_sec": 13.536,
          "audio": "audio/dlg_005_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "出力の単価は入力の5倍",
          "naration_text": "出力は同じ量で、三ドル七十五セント。こちらは入力の五倍ですね。長い調査報告書を毎回書いてもらうと、どうなるでしょう。",
          "duration_sec": 10.656,
          "audio": "audio/dlg_005_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "入力1万と出力2千なら、単純計算で1.5セント",
          "naration_text": "一万トークンを読み込み、出力が二千トークンなら、入力と出力の費用は同じです。単純計算で、合わせて一点五セント。実際には、考える途中の処理量にも注意が要ります。",
          "duration_sec": 14.64,
          "audio": "audio/dlg_005_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "発表時の導入価格は2026年末まで",
          "naration_text": "紹介した単価は、発表では二千二十六年末までのものです。使うときの料金を調べて、原因が分かるまでに何度試したかも数えておきましょう。",
          "duration_sec": 11.232,
          "audio": "audio/dlg_005_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "3.8 Flashの導入価格",
          "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/3-8-flash-and-3-8-flash-cyber/"
        }
      ],
      "id": "scene_005",
      "duration_sec": 50.064,
      "start_sec": 225.096
    },
    {
      "title": "3.8 Liveと画面を見ながら話す",
      "accent": "#89d1ff",
      "accent_soft": "#89d1ff26",
      "layout": "hero",
      "kicker": "9月15日",
      "headline": "3.8 Liveと画面を見ながら話す",
      "lead": "画面　日付を選択",
      "image": "images/scene_006.png",
      "source_summary": "画面　日付を選択。質問　予約できない。手掛かり　画面の変化",
      "factual_bullets": [
        "画面　日付を選択",
        "質問　予約できない",
        "手掛かり　画面の変化"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。3.8 Liveと画面を見ながら話す。画面　日付を選択。質問　予約できない。手掛かり　画面の変化。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "3.8 Liveは映像を見ながら会話できる",
          "naration_text": "九月十五日、今度は音声対話の、三点八ライブです。画面やカメラからの映像を、ほぼリアルタイムで会話に取り込めるのが特徴です。",
          "duration_sec": 11.112,
          "audio": "audio/dlg_006_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "「ここが押せない」をどう説明する？",
          "naration_text": "電話で操作を案内していると、ここの青いところが押せません、と言われることがあります。同じような色のボタンが並ぶ画面だと、困るんですよね。",
          "duration_sec": 10.416,
          "audio": "audio/dlg_006_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "個人情報のない見本で操作を再現",
          "naration_text": "そんなときは、名前や連絡先の出ていない練習画面で、同じ操作を再現します。日付を選んだ瞬間、どの欄が変わるか、一緒に見てもらうんです。",
          "duration_sec": 12.072,
          "audio": "audio/dlg_006_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "画面の情報と本人の言葉を組み合わせる",
          "naration_text": "選んだ日を見ると、確かに空席がある。でも、人数の欄は空っぽです。そこで、何人で参加しますか、と次の質問を絞り込めますね。",
          "duration_sec": 11.592,
          "audio": "audio/dlg_006_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "3.8 Liveと画面を見ながら話す",
          "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-3-8-live-gemini-3-8-live-extended-thinking/"
        }
      ],
      "id": "scene_006",
      "duration_sec": 45.192,
      "start_sec": 275.16
    },
    {
      "title": "調べながら会話を続ける",
      "accent": "#89d1ff",
      "accent_soft": "#89d1ff26",
      "layout": "hero",
      "kicker": "9月15日",
      "headline": "調べながら会話を続ける",
      "lead": "条件　親子で2席",
      "image": "images/scene_007.png",
      "source_summary": "条件　親子で2席。照会　空席と対象年齢。返答　候補日を提案",
      "factual_bullets": [
        "条件　親子で2席",
        "照会　空席と対象年齢",
        "返答　候補日を提案"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。調べながら会話を続ける。条件　親子で2席。照会　空席と対象年齢。返答　候補日を提案。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "複数の条件を扱うExtended Thinking",
          "naration_text": "同時に発表された、ライブ、エクステンデッド、シンキングは、込み入った依頼を考えながら話せる版です。公式の実演にも、複数の手順が必要な予約が登場します。",
          "duration_sec": 13.488,
          "audio": "audio/dlg_007_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "親子で2席。子どもは8歳で参加できる？",
          "naration_text": "では、土曜の午後に親子二人で参加したい、子どもは八歳です、と聞いてみます。空きが二席あっても、年齢制限があるかもしれません。",
          "duration_sec": 10.584,
          "audio": "audio/dlg_007_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "空席を照会する間に、別の希望も聞く",
          "naration_text": "空席を調べる機能とつないだ場合、照会を待つ間に、午後なら何時まで参加できますか、と聞き取りを進める使い方が考えられます。",
          "duration_sec": 10.488,
          "audio": "audio/dlg_007_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "提案しただけか、予約済みかを伝え分ける",
          "naration_text": "候補が出たら、親子で参加できる日と時刻を読み上げて、予約はまだ確定していません、と伝えてほしいですね。",
          "duration_sec": 8.112,
          "audio": "audio/dlg_007_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "調べながら会話を続ける",
          "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-3-8-live-gemini-3-8-live-extended-thinking/"
        }
      ],
      "id": "scene_007",
      "duration_sec": 42.672,
      "start_sec": 320.352
    },
    {
      "title": "Gemini 4 Argonと大規模改修",
      "accent": "#89d1ff",
      "accent_soft": "#89d1ff26",
      "layout": "hero",
      "kicker": "10月13日",
      "headline": "Gemini 4 Argonと大規模改修",
      "lead": "実例　Chrome",
      "image": "images/scene_008.png",
      "source_summary": "実例　Chrome。対象　数百のファイル。手順　小さく分ける",
      "factual_bullets": [
        "実例　Chrome",
        "対象　数百のファイル",
        "手順　小さく分ける"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。Gemini 4 Argonと大規模改修。実例　Chrome。対象　数百のファイル。手順　小さく分ける。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "10月、Gemini 4 Argonの提供が拡大",
          "naration_text": "十月十三日には、ジェミニ、フォー、アルゴンの提供拡大が発表されました。ここで、実際にグーグル社内で使われた例を一つ見ましょう。",
          "duration_sec": 11.352,
          "audio": "audio/dlg_008_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "ブラウザのChromeも開発に活用",
          "naration_text": "いつも使っているブラウザの、クロームですね。長く開発しているソフトは、いろんな機能が複雑につながっていそうです。",
          "duration_sec": 8.856,
          "audio": "audio/dlg_008_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "ページを扱う処理を他の機能から分離",
          "naration_text": "取り組んだのは、ウェブページを扱う基本の処理を、ほかの機能から切り離す作業です。変更は数百のファイルに及び、小さく分けて進めたそうです。",
          "duration_sec": 11.568,
          "audio": "audio/dlg_008_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "教室なら、空席の計算を表示から切り離す",
          "naration_text": "教室なら、画面ごとに書いていた空席の計算を、一か所にまとめるようなものですね。どの画面を開いても、同じ人数を表示したいです。",
          "duration_sec": 10.632,
          "audio": "audio/dlg_008_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "Gemini 4 Argonと大規模改修",
          "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-argon/"
        }
      ],
      "id": "scene_008",
      "duration_sec": 42.408,
      "start_sec": 363.024
    },
    {
      "title": "4 Carbonで複雑な問題に挑む",
      "accent": "#89d1ff",
      "accent_soft": "#89d1ff26",
      "layout": "hero",
      "kicker": "11月10日",
      "headline": "4 Carbonで複雑な問題に挑む",
      "lead": "条件　最後の1席",
      "image": "images/scene_009.png",
      "source_summary": "条件　最後の1席。操作　同時申し込み。期待　確定は1人",
      "factual_bullets": [
        "条件　最後の1席",
        "操作　同時申し込み",
        "期待　確定は1人"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。4 Carbonで複雑な問題に挑む。条件　最後の1席。操作　同時申し込み。期待　確定は1人。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "4 Carbonは複雑な調査や開発を想定",
          "naration_text": "十一月十日、ジェミニ、フォー、カーボンの提供対象が広がりました。グーグルは、特に難しい開発や、原因を何段階も掘り下げる調査を、得意な仕事に挙げています。",
          "duration_sec": 13.776,
          "audio": "audio/dlg_009_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "最後の1席を同時に申し込むと？",
          "naration_text": "もう一つ、予約で厄介なのが、最後の一席です。二人がそれぞれ、空席がある画面を見て、同時に申し込むとどうなるでしょう。",
          "duration_sec": 10.344,
          "audio": "audio/dlg_009_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "一件ずつでは見つからない問題を再現する",
          "naration_text": "一人ずつ試すと、先に申し込んだ人だけが予約できて、問題には気づけません。二人の操作が重なる条件を、試験用の環境で再現してもらいましょう。",
          "duration_sec": 12.144,
          "audio": "audio/dlg_009_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "確定人数と、もう一人への案内まで確かめる",
          "naration_text": "最後に、確定したのは一人か、もう一人には満席と伝わったか、両方を確かめます。画面の表示と、受付に残る記録も見比べたいですね。",
          "duration_sec": 11.472,
          "audio": "audio/dlg_009_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "4 Carbonで複雑な問題に挑む",
          "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-carbon-now-available/"
        }
      ],
      "id": "scene_009",
      "duration_sec": 47.736,
      "start_sec": 405.432
    },
    {
      "title": "AIに作業を分担させる",
      "accent": "#89d1ff",
      "accent_soft": "#89d1ff26",
      "layout": "hero",
      "kicker": "11月10日",
      "headline": "AIに作業を分担させる",
      "lead": "設計担当　定員の条件",
      "image": "images/scene_010.png",
      "source_summary": "設計担当　定員の条件。修正担当　予約処理。検証担当　テストを実行",
      "factual_bullets": [
        "設計担当　定員の条件",
        "修正担当　予約処理",
        "検証担当　テストを実行"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。AIに作業を分担させる。設計担当　定員の条件。修正担当　予約処理。検証担当　テストを実行。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "Antigravityで複数のAIをまとめる試み",
          "naration_text": "同じ日に、開発環境のグーグル、アンチグラビティでは、スウォームという機能の試験提供も紹介されました。一つの依頼に、複数のエーアイが分担して取り組みます。",
          "duration_sec": 12.504,
          "audio": "audio/dlg_010_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "どんな役割を分けるといい？",
          "naration_text": "さっきの二重予約の例なら、一人がプログラムを直している間、もう一人には、どんな仕事を頼むといいですか。",
          "duration_sec": 7.992,
          "audio": "audio/dlg_010_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "担当を分けても、合格の条件は共有する",
          "naration_text": "一人には、定員を超えないか調べる試験を作ってもらえます。カーボンには、全体の設計や変更の点検を任せる組み合わせが紹介されました。",
          "duration_sec": 11.016,
          "audio": "audio/dlg_010_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "直す前と後で同じテストを試す",
          "naration_text": "試験の担当には、修正前にちゃんと失敗することも確認してもらいましょう。直す前から合格する試験だと、効き目が分かりません。",
          "duration_sec": 9.864,
          "audio": "audio/dlg_010_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "AIに作業を分担させる",
          "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-carbon-now-available/"
        }
      ],
      "id": "scene_010",
      "duration_sec": 41.376,
      "start_sec": 453.168
    },
    {
      "title": "4 Neonと途中の方針変更",
      "accent": "#89d1ff",
      "accent_soft": "#89d1ff26",
      "layout": "hero",
      "kicker": "11月18日",
      "headline": "4 Neonと途中の方針変更",
      "lead": "当初　空席順に表示",
      "image": "images/scene_011.png",
      "source_summary": "当初　空席順に表示。変更　日付順を維持。追加　満席を薄く表示",
      "factual_bullets": [
        "当初　空席順に表示",
        "変更　日付順を維持",
        "追加　満席を薄く表示"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。4 Neonと途中の方針変更。当初　空席順に表示。変更　日付順を維持。追加　満席を薄く表示。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "4 Neonは作業中の指示変更にも注目",
          "naration_text": "十一月十八日に発表された、ジェミニ、フォー、ネオン。仕事を終える速さとともに、作業の途中で、人が指示を変えたときの対応力が紹介されました。",
          "duration_sec": 12.912,
          "audio": "audio/dlg_011_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "最初の要望は「空席の多い順に」",
          "naration_text": "受付からは、空いているクラスを勧めたいから、空席の多い順に並べてほしい、という依頼が来ました。ひとまず、それで作り始めます。",
          "duration_sec": 10.632,
          "audio": "audio/dlg_011_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "日付順に戻して、満席の行を薄くする",
          "naration_text": "ところが、日付から探せないと困る、という声が届きます。そこで、日付順のまま、満席の行を薄い色にして、と途中で頼み直しました。",
          "duration_sec": 11.808,
          "audio": "audio/dlg_011_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "新しい指示に加え、古い条件の解除も確認",
          "naration_text": "色が変わっても、空席の多い順のままでは困ります。前の指示を取り消せたかが、一目で分かる例ですね。",
          "duration_sec": 8.4,
          "audio": "audio/dlg_011_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "4 Neonと途中の方針変更",
          "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-neon/"
        }
      ],
      "id": "scene_011",
      "duration_sec": 43.752,
      "start_sec": 494.544
    },
    {
      "title": "表と録音を見比べる",
      "accent": "#89d1ff",
      "accent_soft": "#89d1ff26",
      "layout": "hero",
      "kicker": "11月18日",
      "headline": "表と録音を見比べる",
      "lead": "表　講座の定員",
      "image": "images/scene_012.png",
      "source_summary": "表　講座の定員。録音　補助の先生が参加。出力　日別の確認表",
      "factual_bullets": [
        "表　講座の定員",
        "録音　補助の先生が参加",
        "出力　日別の確認表"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。表と録音を見比べる。表　講座の定員。録音　補助の先生が参加。出力　日別の確認表。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "Neonは表・音声・動画を一緒に扱える",
          "naration_text": "ネオンは、表計算のファイル、文書、音声、動画などを、まとめて扱えます。発表時に、一度に扱える情報量は百万トークンと案内されました。",
          "duration_sec": 12.816,
          "audio": "audio/dlg_012_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "補助の先生が増えても、表の定員はそのまま",
          "naration_text": "講師との打ち合わせの録音に、来月の特別講座は補助の先生も来ます、と残っています。予約表の定員は、変わっていません。",
          "duration_sec": 10.176,
          "audio": "audio/dlg_012_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "事実と推測を分け、日付別に並べる",
          "naration_text": "日付別に、表にある定員と、録音で話した内容を並べてもらいましょう。先生が増えることから、定員を増やしていいかどうかまでは決まりません。",
          "duration_sec": 11.496,
          "audio": "audio/dlg_012_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "表の行と録音の時刻があれば確かめやすい",
          "naration_text": "元の表の行と、録音の何分あたりかも載せてもらうと、本人に聞き返す前に、その部分だけを確認できますね。",
          "duration_sec": 8.52,
          "audio": "audio/dlg_012_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "表と録音を見比べる",
          "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-neon/"
        }
      ],
      "id": "scene_012",
      "duration_sec": 43.008,
      "start_sec": 538.296
    },
    {
      "title": "4 Liveの返事が始まるまで",
      "accent": "#89d1ff",
      "accent_soft": "#89d1ff26",
      "layout": "hero",
      "kicker": "12月2日",
      "headline": "4 Liveの返事が始まるまで",
      "lead": "3.8 Live　1秒超",
      "image": "images/scene_013.png",
      "source_summary": "3.8 Live　1秒超。4 Live　0.39秒。測定対象　最初の音声",
      "factual_bullets": [
        "3.8 Live　1秒超",
        "4 Live　0.39秒",
        "測定対象　最初の音声"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。4 Liveの返事が始まるまで。3.8 Live　1秒超。4 Live　0.39秒。測定対象　最初の音声。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "4 Liveは最初の声が出るまで0.39秒と発表",
          "naration_text": "十二月二日に発表された、ジェミニ、フォー、ライブ。グーグルの測定では、最初の声が出るまでの時間が、前の三点八ライブの一秒超から、れいてんさんきゅう秒に短くなりました。",
          "duration_sec": 14.352,
          "audio": "audio/dlg_013_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "空席の確認も0.39秒で終わる？",
          "naration_text": "一秒もかからずに、返事が始まるんですか。では、来週の空席を調べるのも、それだけの時間で終わるのでしょうか。",
          "duration_sec": 9.096,
          "audio": "audio/dlg_013_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "返事の開始と、検索の終了は別の時刻",
          "naration_text": "ここで測ったのは、最初の音声までです。例えば、来週ですね、とすぐに応じてから、裏で予約表を調べ、空席のある日を答える流れです。",
          "duration_sec": 12.192,
          "audio": "audio/dlg_013_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "電話口では沈黙の長さも大切",
          "naration_text": "電話をかけた側は、何秒も無言だと、もう一度質問してしまいます。最初のひと言が早いと、聞き取ってもらえたことが分かりますね。",
          "duration_sec": 10.056,
          "audio": "audio/dlg_013_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "4 Liveの返事が始まるまで",
          "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-live-gemini-4-live-translate/"
        }
      ],
      "id": "scene_013",
      "duration_sec": 45.696,
      "start_sec": 581.304
    },
    {
      "title": "画面が変わるとAIから一言",
      "accent": "#89d1ff",
      "accent_soft": "#89d1ff26",
      "layout": "hero",
      "kicker": "12月2日",
      "headline": "画面が変わるとAIから一言",
      "lead": "観察　画面を共有",
      "image": "images/scene_014.png",
      "source_summary": "観察　画面を共有。通知　満席への変化。評価　不要な声かけ",
      "factual_bullets": [
        "観察　画面を共有",
        "通知　満席への変化",
        "評価　不要な声かけ"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。画面が変わるとAIから一言。観察　画面を共有。通知　満席への変化。評価　不要な声かけ。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "画面の変化に応じてAIから話しかける機能",
          "naration_text": "フォー、ライブには、カメラや共有画面の様子が変わったときに、ジェミニの側から声をかける機能もあります。開発者向けに、試験提供が案内されました。",
          "duration_sec": 11.832,
          "audio": "audio/dlg_014_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "申し込み中に空席がなくなったら？",
          "naration_text": "例えば、クラスを選んでいる間に、残り一席が満席に変わったら、声で教えてもらえると助かります。",
          "duration_sec": 7.776,
          "audio": "audio/dlg_014_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "どの変化を伝えるか、試験の条件を決める",
          "naration_text": "もし教室向けに試作するなら、満席になったときは知らせる。日付の上を指でなぞっただけなら、静かにしている。この二つを試したいですね。",
          "duration_sec": 11.448,
          "audio": "audio/dlg_014_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "必要な通知と不要な通知を両方数える",
          "naration_text": "気づいてほしい変化を何回拾えたか。関係ないときに何回話し始めたか。両方を見て初めて、使い心地が分かりそうです。",
          "duration_sec": 10.296,
          "audio": "audio/dlg_014_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "画面が変わるとAIから一言",
          "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-live-gemini-4-live-translate/"
        }
      ],
      "id": "scene_014",
      "duration_sec": 41.352,
      "start_sec": 627.0
    },
    {
      "title": "音声翻訳が始まるまで",
      "accent": "#89d1ff",
      "accent_soft": "#89d1ff26",
      "layout": "hero",
      "kicker": "12月2日",
      "headline": "音声翻訳が始まるまで",
      "lead": "対応言語　70超",
      "image": "images/scene_015.png",
      "source_summary": "対応言語　70超。従来　3秒超。新版　2秒未満",
      "factual_bullets": [
        "対応言語　70超",
        "従来　3秒超",
        "新版　2秒未満"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。音声翻訳が始まるまで。対応言語　70超。従来　3秒超。新版　2秒未満。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "Live Translateは70を超える言語に対応",
          "naration_text": "もう一つの発表は、ジェミニ、フォー、ライブ、トランスレートです。七十を超える言語に対応する音声翻訳です。海外の講師との打ち合わせを想像してみてください。",
          "duration_sec": 13.512,
          "audio": "audio/dlg_015_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "翻訳が始まるまでの間が気になる",
          "naration_text": "こちらが話し終わっても、なかなか訳が聞こえないと、向こうの返事を待つべきか、続きを話していいか、迷いますよね。",
          "duration_sec": 8.688,
          "audio": "audio/dlg_015_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "翻訳開始までの時間は3秒超から2秒未満に",
          "naration_text": "グーグルの発表では、訳が流れ始めるまでの待ち時間が、従来の三秒超から二秒未満になりました。最初にどれだけ待つかを表す数字です。",
          "duration_sec": 11.136,
          "audio": "audio/dlg_015_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "話の途中で遅れが広がらないかも確認",
          "naration_text": "話し始めが速くても、長い説明の途中で、だんだん訳が遅れてくる場合もあります。通して聞くときの差も知りたいです。",
          "duration_sec": 9.432,
          "audio": "audio/dlg_015_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "音声翻訳が始まるまで",
          "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-live-gemini-4-live-translate/"
        }
      ],
      "id": "scene_015",
      "duration_sec": 42.768,
      "start_sec": 668.352
    },
    {
      "title": "「15日」と「15人」を訳し分ける",
      "accent": "#89d1ff",
      "accent_soft": "#89d1ff26",
      "layout": "hero",
      "kicker": "12月2日",
      "headline": "「15日」と「15人」を訳し分ける",
      "lead": "講座の日　15日",
      "image": "images/scene_016.png",
      "source_summary": "講座の日　15日。参加人数　上限15人。送る記録　現地と日本の時刻",
      "factual_bullets": [
        "講座の日　15日",
        "参加人数　上限15人",
        "送る記録　現地と日本の時刻"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。「15日」と「15人」を訳し分ける。講座の日　15日。参加人数　上限15人。送る記録　現地と日本の時刻。",
      "dialogue": [
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "Googleの比較は12言語ペア、1,500区間",
          "naration_text": "そこでグーグルは、十二の言語の組み合わせから、千五百の音声区間を使った比較を公表しました。訳の正確さや、声の自然さ、話の途中の遅れも測っています。",
          "duration_sec": 13.368,
          "audio": "audio/dlg_016_01_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "教室の例では「15日」と「15人」に注意",
          "naration_text": "陶芸教室だと、十五日の講座は、十五人までです、と同じ数字が続きます。こういうときに、日付と人数がきちんと伝わるか試したいです。",
          "duration_sec": 11.664,
          "audio": "audio/dlg_016_02_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "スピーカーから流れる訳の拾い直しも軽減",
          "naration_text": "対面で使う場合には、スピーカーから出た訳を、マイクが拾ってもう一度訳してしまうことがあります。今回、この現象を抑える工夫も入りました。",
          "duration_sec": 11.328,
          "audio": "audio/dlg_016_03_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "決まった日時は現地時間を添えて文字で残す",
          "naration_text": "最後は、講師がいる場所の時刻と、日本の時刻を並べて、人数と一緒に文字で残しておきます。これなら後で読み返せますね。",
          "duration_sec": 9.912,
          "audio": "audio/dlg_016_04_male.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "「15日」と「15人」を訳し分ける",
          "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-live-gemini-4-live-translate/"
        }
      ],
      "id": "scene_016",
      "duration_sec": 46.272,
      "start_sec": 711.12
    },
    {
      "title": "教室に取り入れるなら？",
      "accent": "#89d1ff",
      "accent_soft": "#89d1ff26",
      "layout": "hero",
      "kicker": "まとめ",
      "headline": "教室に取り入れるなら？",
      "lead": "開発　一件の修正",
      "image": "images/scene_999.png",
      "source_summary": "開発　一件の修正。対話　空席の案内。翻訳　講師と日程調整",
      "factual_bullets": [
        "開発　一件の修正",
        "対話　空席の案内",
        "翻訳　講師と日程調整"
      ],
      "forbidden_elements": [
        "実在の取引・導入事例との混同",
        "評価値をすべての作業で保証する表現"
      ],
      "image_prompt": "日本語の解説図。教室に取り入れるなら？。開発　一件の修正。対話　空席の案内。翻訳　講師と日程調整。",
      "dialogue": [
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "陶芸教室を例に開発・接客・翻訳を振り返る",
          "naration_text": "七月からの発表を追ってきて、予約サイトを作るところから、お客さんの案内や、海外の先生との打ち合わせまでつながりましたね。",
          "duration_sec": 9.504,
          "audio": "audio/dlg_999_01_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "まずは過去に困った場面を一つ再現",
          "naration_text": "最初に試すなら、実際に困ったことを一つ選びましょう。満席の表示が消えないなら、取り消す前と後を比べるところから始められます。",
          "duration_sec": 10.704,
          "audio": "audio/dlg_999_02_female.mp3"
        },
        {
          "speaker": "male",
          "expression": "neutral",
          "telop_text": "結果の正しさと、待ち時間の両方を記録",
          "naration_text": "手元の例なら、正しく直ったかも、お客さんを何秒待たせたかも、自分で確かめられます。次のモデルが出たら、同じ例でもう一度試せますね。",
          "duration_sec": 11.256,
          "audio": "audio/dlg_999_03_male.mp3"
        },
        {
          "speaker": "female",
          "expression": "neutral",
          "telop_text": "AiDiyで最新のAIニュースを動画に",
          "naration_text": "この動画は AiDiy のニュース版ビデオ生成機能で自動生成されました。ぜひチャンネル登録をお願いします。自分でも AiDiy で最新のエーアイニュースの解説ビデオを作ってみてください。",
          "duration_sec": 13.2,
          "audio": "audio/dlg_999_04_female.mp3"
        }
      ],
      "source_documents": [
        {
          "label": "教室に取り入れるなら？",
          "url": "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-live-gemini-4-live-translate/"
        }
      ],
      "id": "scene_999",
      "duration_sec": 44.664,
      "start_sec": 757.392
    }
  ],
  "total_duration_sec": 802.056
};
