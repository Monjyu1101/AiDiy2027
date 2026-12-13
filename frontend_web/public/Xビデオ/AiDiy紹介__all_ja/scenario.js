window.SCENARIO = {
  "project_name": "AiDiy紹介__all_ja",
  "version": "mcp",
  "title": "AiDiy 紹介｜業務アプリとAIの全体像",
  "source": {
    "type": "agents_and_knowledge",
    "summary": "業務サンプル、AI連携、文書発行を実装と運用ガイドから紹介"
  },
  "target": {
    "language": "ja-JP",
    "format": "html_css_scene_player_with_media",
    "tone": "事実ベース、簡潔、根拠付き、親しみやすく前向き",
    "goal": "AiDiy の全体像を、構成・命名・サンプル・AI・MCP・ビデオ自動生成まで正確かつ楽しく伝える。",
    "audience": "業務アプリを初めて試す方と開発者"
  },
  "assets_policy": {
    "visual_style": "illustration_left_presenter_right",
    "audio_dir": "audio",
    "image_dir": "images",
    "avatar": "../_vrm/VRM_AiDiy.vrm",
    "tts_provider": "freeai:female",
    "audio_mode": "tts"
  },
  "scenes": [
    {
      "id": "scene_000",
      "title": "全体像",
      "expression": "neutral",
      "accent": "#69ddfc",
      "accent_soft": "#69ddfc28",
      "layout": "hero",
      "hero_image_focus": true,
      "background_word": "",
      "kicker": "全体像",
      "headline": "AiDiyで何ができる？",
      "lead": "商品登録から、AIを使った作業の分担まで",
      "subtitle": "AiDiyで何ができるのでしょうか。業務アプリから、AIの活用まで、七つのテーマでご紹介します。",
      "image": "images/scene_000.png",
      "chips": [
        "業務アプリ",
        "AI活用",
        "開発のひな型"
      ],
      "metrics": [],
      "cards": [],
      "facts": [
        "商品登録から、AIを使った作業の分担まで"
      ],
      "evidence": [
        {
          "source": "AGENTS.md",
          "text": "商品登録から、AIを使った作業の分担まで"
        }
      ],
      "image_prompt": "業務アプリの紹介用イラスト。AiDiyで何ができる？。商品登録から、AIを使った作業の分担まで。濃紺を背景に、見出しと字幕は別レイヤーで表示。",
      "short_narration": "AiDiyで何ができるのでしょうか。業務アプリから、エーアイの活用まで、七つのテーマでご紹介します。",
      "long_narration": "毎日の売上を集計して、伝票を発行する。そんな仕事で使う画面を、自分の手で作れたらどうでしょう。AiDiyには、すぐに動かせる業務の見本と、開発や日々の作業を助けるエーアイの機能がそろっています。この動画では、商品の登録や伝票の発行から、エーアイに仕事を頼む方法まで、七つのテーマで紹介します。はじめに、画面を眺めるときのコツを一つ、覚えておいてください。例えば、事務用品を扱う店で、青いノートを売る場面を考えてみます。ノートの名前と値段を決める場所、何冊売れたかを記録する場所、そして紙に出す伝票は、それぞれ別です。それでも、商品を一つに絞って追いかければ、画面同士のつながりが見えてきます。メニューを全部覚える必要はありません。今は何を決めていて、次の画面に何を渡すのか、この二つに注目してください。",
      "short_audio": "audio/short_scene_000.mp3",
      "long_audio": "audio/long_scene_000.mp3",
      "short_start_sec": 0,
      "short_duration_sec": 9.072,
      "long_start_sec": 0,
      "long_duration_sec": 75.552,
      "long_captions": [
        {
          "start_sec": 0,
          "text": "毎日の売上を集計し、伝票を発行する"
        },
        {
          "start_sec": 5.191,
          "text": "自分の仕事に合う画面を作れたら？"
        },
        {
          "start_sec": 10.931,
          "text": "動く業務サンプルと、開発や作業を助けるAI機能"
        },
        {
          "start_sec": 20.493,
          "text": "商品登録からAIへの依頼まで、7つのテーマで紹介"
        },
        {
          "start_sec": 31.5,
          "text": "まずは、どの画面でも同じ商品を追ってみましょう"
        },
        {
          "start_sec": 38.072,
          "text": "例は事務用品店で販売する青いノート"
        },
        {
          "start_sec": 45.25,
          "text": "商品情報・販売記録・帳票は別の場所にあります"
        },
        {
          "start_sec": 55.757,
          "text": "同じ商品を手掛かりに画面をつなぐ"
        },
        {
          "start_sec": 63.741,
          "text": "メニューの暗記は不要です"
        },
        {
          "start_sec": 67.547,
          "text": "「ここで決めること」と「次へ渡す値」に注目"
        }
      ],
      "detail": {
        "headline": "見本のどこを見る？",
        "kicker": "初めて開くなら",
        "lead": "「ここで決めること」と「次へ渡す値」に注目",
        "chips": [
          "入口",
          "操作",
          "出口"
        ],
        "image": "images/detail_000.png",
        "boundary": 4,
        "start_sec": 31.5,
        "end_sec": 75.552
      }
    },
    {
      "id": "scene_001",
      "title": "業務のひな型",
      "expression": "neutral",
      "accent": "#69e4bf",
      "accent_soft": "#69e4bf28",
      "kicker": "業務のひな型",
      "headline": "動く見本から始める",
      "lead": "商品一覧と編集画面を開いてみましょう",
      "subtitle": "商品や取引先を登録する画面が、最初からそろっています。",
      "image": "images/scene_001.png",
      "image_prompt": "業務アプリの紹介用イラスト。動く見本から始める。商品一覧と編集画面を開いてみましょう。濃紺を背景に、見出しと字幕は別レイヤーで表示。",
      "chips": [
        "マスタ",
        "伝票",
        "一覧・編集"
      ],
      "metrics": [],
      "cards": [],
      "facts": [
        "商品一覧と編集画面を開いてみましょう"
      ],
      "evidence": [
        {
          "source": "AGENTS.md",
          "text": "商品一覧と編集画面を開いてみましょう"
        }
      ],
      "short_narration": "商品や取引先を登録する画面が、最初からそろっています。",
      "long_narration": "新しい業務アプリを作るとき、検索や入力の仕組みから、毎回書き始めるのは大変です。AiDiyでは、商品や取引先を登録する画面と、その情報を選んで伝票を作る画面を、ひと続きで試せます。まずは商品一覧を開き、気になる商品を一つ選んでください。名前や単価をどこで確認するのか。画面を動かしてから、似た仕組みを自分の仕事に取り入れられます。実際のメニューを開くと、名前の先頭にアルファベットが付いています。エムは、繰り返し使う基本情報です。青いノートを新しく扱うなら、エム商品の画面で、名称や単価を決めます。一方、ティーは、日々の取引を残す画面です。今日二冊、明日三冊売れたら、商品を二つ作る必要はありません。それぞれの日の売上に、同じ商品を選びます。在庫の動きを調べたいときには、ブイ商品推移表を探してみましょう。",
      "short_audio": "audio/short_scene_001.mp3",
      "long_audio": "audio/long_scene_001.mp3",
      "short_start_sec": 9.072,
      "short_duration_sec": 5.856,
      "long_start_sec": 75.552,
      "long_duration_sec": 79.728,
      "background_word": "",
      "layout": "standard",
      "hero_image_focus": false,
      "long_captions": [
        {
          "start_sec": 0,
          "text": "検索や入力の仕組みを毎回作るのは大変です"
        },
        {
          "start_sec": 9.146,
          "text": "商品・取引先の登録から伝票作成までを試せます"
        },
        {
          "start_sec": 20.274,
          "text": "商品一覧を開き、商品を一つ選んでみましょう"
        },
        {
          "start_sec": 26.752,
          "text": "名前や単価はどこで確認できますか？"
        },
        {
          "start_sec": 30.395,
          "text": "実際に動かして、自分の仕事にも取り入れてみましょう"
        },
        {
          "start_sec": 36.481,
          "text": "機能名の頭文字が行き先のヒントです"
        },
        {
          "start_sec": 42.8,
          "text": "Mは繰り返し使う基本情報"
        },
        {
          "start_sec": 47.148,
          "text": "M商品で名称と単価を登録"
        },
        {
          "start_sec": 54.987,
          "text": "Tは日々の取引の記録"
        },
        {
          "start_sec": 60.189,
          "text": "同じ商品が別の日に売れたら？"
        },
        {
          "start_sec": 67.789,
          "text": "日ごとの売上伝票に同じ商品を指定"
        },
        {
          "start_sec": 72.907,
          "text": "在庫の動きを見るにはV商品推移表へ"
        }
      ],
      "detail": {
        "headline": "頭文字で行き先を探す",
        "kicker": "メニューの読み方",
        "lead": "在庫の動きを見るにはV商品推移表へ",
        "chips": [
          "M 商品",
          "T 商品売上",
          "V 商品推移表"
        ],
        "image": "images/detail_001.png",
        "boundary": 5,
        "start_sec": 36.481,
        "end_sec": 79.728
      }
    },
    {
      "id": "scene_002",
      "title": "日本語で開発",
      "expression": "neutral",
      "accent": "#b7b2ff",
      "accent_soft": "#b7b2ff28",
      "kicker": "日本語で開発",
      "headline": "「商品名」をそのまま追う",
      "lead": "画面の項目名が、コードを読む手掛かりに",
      "subtitle": "画面の「商品名」を、コードやデータベースでも探せます。",
      "image": "images/scene_002.png",
      "image_prompt": "業務アプリの紹介用イラスト。「商品名」をそのまま追う。画面の項目名が、コードを読む手掛かりに。濃紺を背景に、見出しと字幕は別レイヤーで表示。",
      "chips": [
        "画面",
        "API",
        "データベース"
      ],
      "metrics": [],
      "cards": [],
      "facts": [
        "画面の項目名が、コードを読む手掛かりに"
      ],
      "evidence": [
        {
          "source": "AGENTS.md",
          "text": "画面の項目名が、コードを読む手掛かりに"
        }
      ],
      "short_narration": "画面の「商品名」を、コードやデータベースでも探せます。",
      "long_narration": "例えば、商品名を表示する場所を変えたいとします。最初の手掛かりは、画面に出ている、商品名、という言葉です。AiDiyは、画面とサーバーの間で受け渡す項目や、データベースの列にも、日本語の名前を使います。コードの中で商品名を検索して、一覧での見せ方や、入力した値の保存先をたどってみましょう。使う人と作る人が、同じ言葉で変更点を相談できます。今度は、長い商品名が途中で切れている、という相談が来たとしましょう。いきなりデータを書き直す前に、編集画面では最後まで読めるかを確認します。次に、商品一覧を取得する通信の結果を見ます。商品名という項目に、最後の文字まで返ってきているでしょうか。全部届いていれば、一覧の列幅や、長い文字を省略する設定を先に調べます。通信の時点ですでに短ければ、サーバーが返す値や、保存した値までたどります。同じ項目を順番に調べると、直す場所を絞り込めます。",
      "short_audio": "audio/short_scene_002.mp3",
      "long_audio": "audio/long_scene_002.mp3",
      "short_start_sec": 14.928,
      "short_duration_sec": 4.848,
      "long_start_sec": 155.28,
      "long_duration_sec": 87.048,
      "background_word": "",
      "layout": "standard",
      "hero_image_focus": false,
      "long_captions": [
        {
          "start_sec": 0,
          "text": "「商品名」の表示場所を変えたいときは？"
        },
        {
          "start_sec": 5.291,
          "text": "画面に出ている「商品名」が手掛かりです"
        },
        {
          "start_sec": 12.121,
          "text": "APIの項目やデータベースの列にも日本語を使用"
        },
        {
          "start_sec": 21.963,
          "text": "「商品名」をコードで検索し、表示や保存先をたどる"
        },
        {
          "start_sec": 31.581,
          "text": "使う人と作る人が同じ言葉で相談できます"
        },
        {
          "start_sec": 37.763,
          "text": "例「一覧で長い商品名が途中までしか見えない」"
        },
        {
          "start_sec": 44.82,
          "text": "同じ商品の編集画面と見比べる"
        },
        {
          "start_sec": 52.338,
          "text": "一覧のAPIが返した商品名を確認"
        },
        {
          "start_sec": 58.03,
          "text": "末尾まで届いていますか？"
        },
        {
          "start_sec": 64.043,
          "text": "届いていれば列幅や省略表示を調べる"
        },
        {
          "start_sec": 72.53,
          "text": "届いていなければ応答と保存データを確認"
        },
        {
          "start_sec": 81.038,
          "text": "同じ項目の変化を追って修正箇所を絞る"
        }
      ],
      "detail": {
        "headline": "表示とデータを切り分ける",
        "kicker": "開発者向けの例",
        "lead": "同じ項目の変化を追って修正箇所を絞る",
        "chips": [
          "Vue",
          "API",
          "SQLite"
        ],
        "image": "images/detail_002.png",
        "boundary": 5,
        "start_sec": 37.763,
        "end_sec": 87.048
      }
    },
    {
      "id": "scene_003",
      "title": "システム構成",
      "expression": "neutral",
      "accent": "#6ddaff",
      "accent_soft": "#6ddaff28",
      "kicker": "システム構成",
      "headline": "画面の裏で動く仕組み",
      "lead": "5つのバックエンドが役割を分担",
      "subtitle": "画面の裏では、業務処理とAIの機能が役割を分けています。",
      "image": "images/scene_003.png",
      "image_prompt": "業務アプリの紹介用イラスト。画面の裏で動く仕組み。5つのバックエンドが役割を分担。濃紺を背景に、見出しと字幕は別レイヤーで表示。",
      "chips": [
        "Core・Apps",
        "Tools",
        "TaskTeam・Local"
      ],
      "metrics": [],
      "cards": [],
      "facts": [
        "5つのバックエンドが役割を分担"
      ],
      "evidence": [
        {
          "source": "AGENTS.md",
          "text": "5つのバックエンドが役割を分担"
        }
      ],
      "short_narration": "画面の裏では、業務処理とエーアイの機能が役割を分けています。",
      "long_narration": "画面を担当するのは、ビュー、スリー。画面からの依頼を受け付けるのは、パイソンの、ファスト、エーピーアイです。裏側では、ログインや文書管理を担当するコアと、商品や売上を扱うアップスが、それぞれのデータベースを使います。さらに、道具を呼び出すツールズ、作業を管理するタスクチーム、端末でモデルを動かすローカルがあります。何かを変更したいときは、まずどの役割に関わるかを確かめます。では、その修正に使う道具を見てみましょう。エイドの画面でプロジェクトを開いて、まず商品一覧のファイルを探します。コードの画面では、エーアイに、表示が切れる原因の候補と、関係する箇所を教えて、と頼めます。提案が出たら、変更する範囲を確認しましょう。ターミナルで検証した後は、実際のブラウザで、長い名前と短い名前の両方を表示します。名前を広げた結果、隣の単価が読めなくなっていないかも、見落とせない点です。",
      "short_audio": "audio/short_scene_003.mp3",
      "long_audio": "audio/long_scene_003.mp3",
      "short_start_sec": 19.776,
      "short_duration_sec": 5.592,
      "long_start_sec": 242.328,
      "long_duration_sec": 82.104,
      "background_word": "",
      "layout": "standard",
      "hero_image_focus": false,
      "long_captions": [
        {
          "start_sec": 0,
          "text": "画面を担当するのは Vue 3"
        },
        {
          "start_sec": 4.325,
          "text": "画面からの依頼を受け付けるのは Python の FastAPI"
        },
        {
          "start_sec": 11.319,
          "text": "CoreとAppsはそれぞれのデータベースを使用"
        },
        {
          "start_sec": 22.57,
          "text": "ツールはTools、作業管理はTaskTeam、端末での推論はLocal"
        },
        {
          "start_sec": 32.41,
          "text": "変更したい機能を担当する場所を確認しましょう"
        },
        {
          "start_sec": 38.927,
          "text": "開発作業の流れを見てみましょう"
        },
        {
          "start_sec": 43.641,
          "text": "AIDEで商品一覧のファイルを探す"
        },
        {
          "start_sec": 50.617,
          "text": "Codeで原因の候補と関係する箇所を相談"
        },
        {
          "start_sec": 60.32,
          "text": "先に変更範囲を確認"
        },
        {
          "start_sec": 65.338,
          "text": "Termで検証し、ブラウザで長短の名前を確認"
        },
        {
          "start_sec": 74.415,
          "text": "隣の単価欄も読めるか確認"
        }
      ],
      "detail": {
        "headline": "どの画面を開く？",
        "kicker": "開発の道具",
        "lead": "隣の単価欄も読めるか確認",
        "chips": [
          "AIDE",
          "Code",
          "Term"
        ],
        "image": "images/detail_003.png",
        "boundary": 5,
        "start_sec": 38.927,
        "end_sec": 82.104
      }
    },
    {
      "id": "scene_004",
      "title": "売上と文書",
      "expression": "neutral",
      "accent": "#ffcd7b",
      "accent_soft": "#ffcd7b28",
      "kicker": "売上と文書",
      "headline": "伝票を作り、後から探す",
      "lead": "発行した売上伝票は、取引先や日付から検索",
      "subtitle": "売上伝票をPDFにして、取引先や日付で探せます。",
      "image": "images/scene_004.png",
      "image_prompt": "業務アプリの紹介用イラスト。伝票を作り、後から探す。発行した売上伝票は、取引先や日付から検索。濃紺を背景に、見出しと字幕は別レイヤーで表示。",
      "chips": [
        "T商品売上",
        "F文書発行",
        "F文書内容"
      ],
      "metrics": [],
      "cards": [],
      "facts": [
        "発行した売上伝票は、取引先や日付から検索"
      ],
      "evidence": [
        {
          "source": "AGENTS.md",
          "text": "発行した売上伝票は、取引先や日付から検索"
        }
      ],
      "short_narration": "売上伝票をPDFにして、取引先や日付で探せます。",
      "long_narration": "売上を登録した後で、先月の伝票をもう一度見たいと言われたら、どこを探しますか。AiDiyでは、商品売上の編集画面から、文書発行に進めます。発行した売上伝票のピーディーエフは、ファイリングの対象です。文書内容の画面を開けば、取引先や日付を手掛かりに、目的の伝票を探せます。金額が合っているかを確認するときは、元の売上伝票と見比べてみましょう。文書を探すときに知っておきたいのが、原本と、検索に使う情報の違いです。原本は、発行した時点の伝票そのものです。日付や取引先、金額などは、それを探すための索引にもなります。例えば、検索用の情報を直しても、原本に印字された文字や金額はそのままです。同じ文書に複数の版があるときは、一覧には最新版が表示されます。以前の版を確認したい場合は、改訂履歴を開き、登録日時を確かめてから原本を選びましょう。",
      "short_audio": "audio/short_scene_004.mp3",
      "long_audio": "audio/long_scene_004.mp3",
      "short_start_sec": 25.368,
      "short_duration_sec": 5.832,
      "long_start_sec": 324.432,
      "long_duration_sec": 82.752,
      "background_word": "",
      "layout": "standard",
      "hero_image_focus": false,
      "long_captions": [
        {
          "start_sec": 0,
          "text": "先月の伝票をもう一度見たいときは？"
        },
        {
          "start_sec": 8.602,
          "text": "T商品売上の編集画面から文書発行へ"
        },
        {
          "start_sec": 15.561,
          "text": "発行したPDFは「売上伝票」として保存"
        },
        {
          "start_sec": 21.763,
          "text": "F文書内容で取引先や日付を手掛かりに検索"
        },
        {
          "start_sec": 30.455,
          "text": "元の伝票と金額を照合しましょう"
        },
        {
          "start_sec": 37.712,
          "text": "PDFの原本と検索用の情報を区別"
        },
        {
          "start_sec": 45.654,
          "text": "原本は発行時点の内容です"
        },
        {
          "start_sec": 50.619,
          "text": "日付・取引先・金額は検索の手掛かり"
        },
        {
          "start_sec": 57.714,
          "text": "索引を訂正しても原本の印字は変わりません"
        },
        {
          "start_sec": 66.087,
          "text": "一覧では最新版を表示"
        },
        {
          "start_sec": 73.154,
          "text": "以前の原本は「改訂履歴」から確認"
        }
      ],
      "detail": {
        "headline": "原本と検索項目の違い",
        "kicker": "ファイリング",
        "lead": "以前の原本は「改訂履歴」から確認",
        "chips": [
          "発行",
          "索引",
          "再確認"
        ],
        "image": "images/detail_004.png",
        "boundary": 5,
        "start_sec": 37.712,
        "end_sec": 82.752
      }
    },
    {
      "id": "scene_005",
      "title": "AIとの対話",
      "expression": "neutral",
      "accent": "#ffb49b",
      "accent_soft": "#ffb49b28",
      "kicker": "AIとの対話",
      "headline": "文字でも、声でも相談",
      "lead": "AIの説明と実際の画面を見比べましょう",
      "subtitle": "チャットやアバターを使って、AIに相談できます。",
      "image": "images/scene_005.png",
      "image_prompt": "業務アプリの紹介用イラスト。文字でも、声でも相談。AIの説明と実際の画面を見比べましょう。濃紺を背景に、見出しと字幕は別レイヤーで表示。",
      "chips": [
        "チャット",
        "音声",
        "アバター"
      ],
      "metrics": [],
      "cards": [],
      "facts": [
        "AIの説明と実際の画面を見比べましょう"
      ],
      "evidence": [
        {
          "source": "AGENTS.md",
          "text": "AIの説明と実際の画面を見比べましょう"
        }
      ],
      "short_narration": "チャットやアバターを使って、エーアイに相談できます。",
      "long_narration": "エーアイには、作りたいものを、ふだんの言葉で相談できます。例えば、初めて売上画面を使う人のために、入力の順番を説明したい、と伝えてみましょう。文章を読み返したいときは、チャットが便利です。声で相談したいときは、音声の設定を確認して、アバターを試してみてください。返ってきた説明を実際の画面と見比べて、ボタンの名前や操作の順番を確かめます。ここで、エーアイへの頼み方を少し変えてみます。単に、操作を説明して、と伝えると、どこから始めて、どこまで書くかが決まりません。そこで、初めて売上を登録する人向けに、商品を選んでから保存するまでを、一行一操作で書いて、と頼みます。さらに、確認できないボタン名は、推測せずに質問して、と添えます。これなら、手元の画面を一つずつ操作しながら、どの行を修正すべきかを確かめられます。",
      "short_audio": "audio/short_scene_005.mp3",
      "long_audio": "audio/long_scene_005.mp3",
      "short_start_sec": 31.2,
      "short_duration_sec": 4.68,
      "long_start_sec": 407.184,
      "long_duration_sec": 79.032,
      "background_word": "",
      "layout": "standard",
      "hero_image_focus": false,
      "long_captions": [
        {
          "start_sec": 0,
          "text": "作りたいものを普段の言葉でAIに相談"
        },
        {
          "start_sec": 6.144,
          "text": "例「初めて売上画面を使う人に入力の順番を説明したい」"
        },
        {
          "start_sec": 15.97,
          "text": "文章を読み返すならチャットが便利です"
        },
        {
          "start_sec": 20.778,
          "text": "声で相談するには音声設定を確認してアバターへ"
        },
        {
          "start_sec": 28.79,
          "text": "ボタンの名前と操作順を実際の画面で確認"
        },
        {
          "start_sec": 37.192,
          "text": "操作ガイドを頼むときの例"
        },
        {
          "start_sec": 42.035,
          "text": "対象とゴールが曖昧だと説明の範囲も曖昧に"
        },
        {
          "start_sec": 51.109,
          "text": "「初めての人向けに、商品選択から保存まで一行一操作で」"
        },
        {
          "start_sec": 62.88,
          "text": "「不明なボタン名は質問して」と添える"
        },
        {
          "start_sec": 70.305,
          "text": "実際に操作し、該当する行を修正"
        }
      ],
      "detail": {
        "headline": "答えを確かめやすい頼み方",
        "kicker": "相談の実例",
        "lead": "実際に操作し、該当する行を修正",
        "chips": [
          "対象",
          "範囲",
          "形式"
        ],
        "image": "images/detail_005.png",
        "boundary": 5,
        "start_sec": 37.192,
        "end_sec": 79.032
      }
    },
    {
      "id": "scene_006",
      "title": "ツール連携",
      "expression": "neutral",
      "accent": "#63e4e2",
      "accent_soft": "#63e4e228",
      "kicker": "ツール連携",
      "headline": "台本から動画を作る",
      "lead": "Windowsは22個、Linux・macOSは21個のMCPサーバー",
      "subtitle": "音声合成やブラウザ操作を組み合わせて、動画も作れます。",
      "image": "images/scene_006.png",
      "image_prompt": "業務アプリの紹介用イラスト。台本から動画を作る。Windowsは22個、Linux・macOSは21個のMCPサーバー。濃紺を背景に、見出しと字幕は別レイヤーで表示。",
      "chips": [
        "MCP",
        "音声合成",
        "ブラウザ操作"
      ],
      "metrics": [],
      "cards": [],
      "facts": [
        "Windowsは22個、Linux・macOSは21個のMCPサーバー"
      ],
      "evidence": [
        {
          "source": "AGENTS.md",
          "text": "Windowsは22個、Linux・macOSは21個のMCPサーバー"
        }
      ],
      "short_narration": "音声合成やブラウザ操作を組み合わせて、動画も作れます。",
      "long_narration": "作った操作説明を、動画にする方法もあります。エムシーピーは、エーアイから外部の道具を呼び出すための共通の仕組みです。AiDiyでは、ツールズがその窓口です。例えば、説明文を短い場面に分けて、音声合成で一つずつ読み上げます。次に、ブラウザで見出しや字幕を表示します。最後に、音声と場面が切り替わるタイミングを確かめると、繰り返し見られる操作ガイドになります。まず一場面だけ作るなら、伝票を保存してから発行する、という操作がおすすめです。字幕には、画面にあるボタンの名前を、そのまま残します。一方、音声では、ピーディーエフと、聞き取りやすく読ませます。出来上がったら、音を消して、図と字幕だけで手順が伝わるかを確かめます。次に、音だけを聞いて、順序や数字がわかるかを確かめます。最後に両方を合わせると、説明より早く図が切り替わってしまう場所も見つけられます。",
      "short_audio": "audio/short_scene_006.mp3",
      "long_audio": "audio/long_scene_006.mp3",
      "short_start_sec": 35.88,
      "short_duration_sec": 5.472,
      "long_start_sec": 486.216,
      "long_duration_sec": 80.664,
      "background_word": "",
      "layout": "standard",
      "hero_image_focus": false,
      "long_captions": [
        {
          "start_sec": 0,
          "text": "操作説明を動画にしてみましょう"
        },
        {
          "start_sec": 5.463,
          "text": "MCPはAIが道具を呼び出すための共通の仕組み"
        },
        {
          "start_sec": 12.222,
          "text": "AiDiyではToolsが窓口です"
        },
        {
          "start_sec": 16.335,
          "text": "説明文を場面に分けて、音声を合成"
        },
        {
          "start_sec": 24.322,
          "text": "ブラウザに見出しと字幕を表示"
        },
        {
          "start_sec": 29.118,
          "text": "音声と場面の切り替えを確認すれば、操作ガイドに"
        },
        {
          "start_sec": 38.159,
          "text": "例「伝票を保存してから発行する」"
        },
        {
          "start_sec": 46.474,
          "text": "字幕は画面と同じ「PDF文書発行」"
        },
        {
          "start_sec": 52.413,
          "text": "音声は聞き取りやすい読み方に"
        },
        {
          "start_sec": 58.894,
          "text": "まず消音で、図と字幕を確認"
        },
        {
          "start_sec": 66.269,
          "text": "次は音だけで、順序と数字を確認"
        },
        {
          "start_sec": 72.703,
          "text": "最後に、声と図が切り替わる位置を合わせる"
        }
      ],
      "detail": {
        "headline": "一場面だけ作って試す",
        "kicker": "動画の点検",
        "lead": "最後に、声と図が切り替わる位置を合わせる",
        "chips": [
          "台本",
          "字幕",
          "再生"
        ],
        "image": "images/detail_006.png",
        "boundary": 6,
        "start_sec": 38.159,
        "end_sec": 80.664
      }
    },
    {
      "id": "scene_007",
      "title": "作業の分担",
      "expression": "neutral",
      "accent": "#a6baff",
      "accent_soft": "#a6baff28",
      "kicker": "作業の分担",
      "headline": "一つの依頼を手順に分ける",
      "lead": "TaskとTeamは独立したアプリで利用",
      "subtitle": "タスクとチームで、AIに頼む仕事を整理できます。",
      "image": "images/scene_007.png",
      "image_prompt": "業務アプリの紹介用イラスト。一つの依頼を手順に分ける。TaskとTeamは独立したアプリで利用。濃紺を背景に、見出しと字幕は別レイヤーで表示。",
      "chips": [
        "Task",
        "Team",
        "結果の確認"
      ],
      "metrics": [],
      "cards": [],
      "facts": [
        "TaskとTeamは独立したアプリで利用"
      ],
      "evidence": [
        {
          "source": "AGENTS.md",
          "text": "TaskとTeamは独立したアプリで利用"
        }
      ],
      "short_narration": "タスクとチームで、エーアイに頼む仕事を整理できます。",
      "long_narration": "毎月繰り返す作業なら、何を頼み、どんな結果が欲しいかを、先に書き出してみましょう。タスクの画面では、依頼を手順に分けて、進み具合を確かめられます。チームの画面では、複数のエーアイに役割を分けて依頼できます。例えば、操作ガイドの下書きを作る役と、実際の画面に照らして確認する役です。どちらも独立したアプリとして開きます。公開する前には、自分でも手順を試してください。もう少し詳しく、確認を担当する役への依頼を考えてみます。下書きを読んで、問題があれば教えて、という頼み方だけでは、確認した範囲がわかりにくいですね。例えば、練習用の伝票で、変更を保存した場合と、保存しなかった場合の二通りを比べてもらいます。報告には、試した条件、予想した結果、実際の結果を、分けて書いてもらいましょう。まだ試せていない手順も書いてもらえば、人が次に何を確かめるかを判断できます。",
      "short_audio": "audio/short_scene_007.mp3",
      "long_audio": "audio/long_scene_007.mp3",
      "short_start_sec": 41.352,
      "short_duration_sec": 4.8,
      "long_start_sec": 566.88,
      "long_duration_sec": 83.088,
      "background_word": "",
      "layout": "standard",
      "hero_image_focus": false,
      "long_captions": [
        {
          "start_sec": 0,
          "text": "繰り返す作業の内容と欲しい結果を書き出す"
        },
        {
          "start_sec": 9.008,
          "text": "Taskで依頼を手順に分けて進み具合を確認"
        },
        {
          "start_sec": 15.966,
          "text": "Teamで複数のAIに役割を分担"
        },
        {
          "start_sec": 22.073,
          "text": "操作ガイドの下書きを作る役と、手順を確認する役"
        },
        {
          "start_sec": 30.463,
          "text": "TaskとTeamはそれぞれ独立したアプリです"
        },
        {
          "start_sec": 34.598,
          "text": "公開前に自分でも試しましょう"
        },
        {
          "start_sec": 39.803,
          "text": "確認役にどこまで頼むかを決める"
        },
        {
          "start_sec": 46.409,
          "text": "「問題があれば教えて」だけでは範囲が曖昧"
        },
        {
          "start_sec": 55.891,
          "text": "練習用の伝票で保存済みと未保存を比較"
        },
        {
          "start_sec": 66.17,
          "text": "条件・期待した結果・実際の結果を分ける"
        },
        {
          "start_sec": 75.216,
          "text": "未確認の手順を残して人が引き継ぐ"
        }
      ],
      "detail": {
        "headline": "どこまでできたら完了？",
        "kicker": "分担の具体例",
        "lead": "未確認の手順を残して人が引き継ぐ",
        "chips": [
          "下書き",
          "確認",
          "完了"
        ],
        "image": "images/detail_007.png",
        "boundary": 6,
        "start_sec": 39.803,
        "end_sec": 83.088
      }
    },
    {
      "id": "scene_999",
      "title": "次の一歩",
      "expression": "neutral",
      "accent": "#75efce",
      "accent_soft": "#75efce28",
      "layout": "hero",
      "hero_image_focus": true,
      "background_word": "",
      "kicker": "次の一歩",
      "headline": "あなたなら何を作りますか？",
      "lead": "解説編では、売上登録からPDFの確認までを図解",
      "subtitle": "ご視聴ありがとうございました。まずは商品一覧を開いてみましょう。",
      "image": "images/scene_999.png",
      "chips": [
        "商品一覧",
        "売上伝票",
        "解説編へ"
      ],
      "metrics": [],
      "cards": [],
      "facts": [
        "解説編では、売上登録からPDFの確認までを図解"
      ],
      "evidence": [
        {
          "source": "AGENTS.md",
          "text": "解説編では、売上登録からPDFの確認までを図解"
        }
      ],
      "image_prompt": "業務アプリの紹介用イラスト。あなたなら何を作りますか？。解説編では、売上登録からPDFの確認までを図解。濃紺を背景に、見出しと字幕は別レイヤーで表示。",
      "short_narration": "ご視聴ありがとうございました。まずは商品一覧を開いてみましょう。",
      "long_narration": "最後に、ここまでの話を、一つの小さな改善案にまとめましょう。商品名が切れるという困り事なら、まず、どの画面で、どれくらい長い名前のときに起きるかを、記録します。次に、一覧の列を少し広げる案と、名前を二行まで表示する案を、比べてみます。一度にたくさんの商品を見たい人と、似た商品を見分けたい人では、選ぶ案が違うかもしれません。実際に使う人に、同じ商品を探してもらってください。探しやすくなったかを確かめるところまでが、一つの改善です。ご視聴ありがとうございました。まずは商品一覧で一つの商品を選び、伝票でどのように使うかを確かめてみてください。続く解説編では、二つの商品を例に、売上の入力から、発行した伝票の照合までをたどります。自分の仕事に置き換えたら、どんな画面があると便利でしょうか。あなたなら、AiDiyで何を作りますか。",
      "short_audio": "audio/short_scene_999.mp3",
      "long_audio": "audio/long_scene_999.mp3",
      "short_start_sec": 46.152,
      "short_duration_sec": 6.264,
      "long_start_sec": 649.968,
      "long_duration_sec": 79.584,
      "long_captions": [
        {
          "start_sec": 0,
          "text": "最初の改善案を作ってみましょう"
        },
        {
          "start_sec": 6.973,
          "text": "どの画面で、何文字のときに起きるか"
        },
        {
          "start_sec": 17.621,
          "text": "列を広げる案と2行表示を比較"
        },
        {
          "start_sec": 26.472,
          "text": "一覧性と名前の読みやすさを比較"
        },
        {
          "start_sec": 35.577,
          "text": "同じ商品を探してもらう"
        },
        {
          "start_sec": 41.453,
          "text": "利用者が探しやすくなったかを確認"
        },
        {
          "start_sec": 47.697,
          "text": "ご視聴ありがとうございました"
        },
        {
          "start_sec": 50.769,
          "text": "商品一覧で一つ選び、伝票での使い方を確認"
        },
        {
          "start_sec": 59.465,
          "text": "解説編では、二つの商品の売上登録から伝票照合までを紹介"
        },
        {
          "start_sec": 70.014,
          "text": "あなたの仕事に、どんな画面があると便利ですか？"
        },
        {
          "start_sec": 75.649,
          "text": "あなたならAiDiyで何を作りますか？"
        }
      ],
      "detail": {
        "headline": "最初の変更を計画する",
        "kicker": "小さな改善案",
        "lead": "利用者が探しやすくなったかを確認",
        "chips": [
          "困り事",
          "変更",
          "確認"
        ],
        "image": "images/detail_999.png",
        "boundary": 6,
        "start_sec": 0,
        "end_sec": 47.697
      }
    }
  ],
  "total_short_duration_sec": 52.416,
  "total_long_duration_sec": 729.552,
  "language": "ja",
  "source_documents": [
    "AGENTS.md",
    "backend_server/AGENTS.md",
    "backend_tools/AGENTS.md",
    "_AIDIY/knowledge/共通,文書ファイリング.md",
    "frontend_web/src/components/Tトラン/T商品売上/T商品売上編集.vue",
    "backend_server/apps_crud/T商品売上.py",
    "frontend_aide/AGENTS.md",
    "backend_server/apps_router/M商品.py"
  ]
};
