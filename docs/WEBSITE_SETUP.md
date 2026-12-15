# サイトの設定

## Cloudflare Pages

このリポジトリ用にCloudflare Pagesプロジェクトを作り、次のように設定します。

- ビルドコマンド：空欄
- 出力ディレクトリ：`site`
- 本番ブランチ：`main`

サイトはPagesの標準URL（`*.pages.dev`）で公開できます。独自ドメインの設定は不要です。

`functions/` のコードはPages Functionsとしてデプロイされます。Git連携またはWranglerを使ってデプロイしてください。ダッシュボードからのファイル直接アップロードではFunctionsはデプロイされません。

Wranglerから初回デプロイする場合は、プロジェクトを作成してから次を実行します。

```sh
npx wrangler pages project create 524-open-character-project --production-branch main
npx wrangler pages deploy site --project-name 524-open-character-project
```

以後の更新も、リポジトリのルートで2行目のコマンドを実行します。

## ファンサイトのニュース

- 新しいコーナーや機能を追加するときは、同じ変更でニュースも更新し、同時に公開します。公開を保留する場合はお知らせも保留します。
- 公開日と「何ができるようになったか」がひと目で分かる短い見出しを載せ、利用できるページに直接リンクします。例は「壁紙コーナーを新設しました！」「3Dモデルを閲覧・DLできます！」です。
- すべての作り手を公平に扱うため、ファンが作ってくださったものを個別に取り上げるニュースは掲載しません。作者名や言い回しにかかわらず、作品の紹介は作者の意向を確認したうえで「みんなの作品」で扱います。
- サイトやアカウントの変更をお知らせする際は、必要に応じて協力者のお名前やお礼を短く添えます。
- `functions/api/news.js` で、サイトと一緒に公開する機能の案内（`siteNews`）と microCMS の `news` を日付順にまとめます。トップは最新3件、一覧は全件です。同じ案内を両方に登録する必要はありません。過去の作品紹介の除外と旧記事の短縮もここで行います。
- `siteNews` に追加したら、取得に失敗したときにも同じ案内が出るよう、`site/index.html` の最新3件と `site/news/index.html` の一覧を合わせます。
- 公開前に通常表示と取得失敗時の表示を確認します。公開後はトップとニュース一覧で日付・順番・重複の有無を確認し、見出しを開いて目的のページや機能にたどり着けることを確かめます。

## microCMS

1. リスト形式のコンテンツAPIを作り、API IDを `works` にします。
2. 次のフィールドを追加します。フィールドIDは記載どおりにしてください。

| フィールドID | 種類 | 必須 |
| --- | --- | --- |
| `title` | テキスト | はい |
| `post_url` | テキスト | はい |
| `creator_name` | テキスト | いいえ |
| `creator_url` | テキスト | いいえ |
| `category` | テキスト | はい |
| `comment` | テキストエリア | いいえ |
| `permission_confirmed` | 真偽値 | はい |

3. APIキーに `works` APIのGETとPOST権限を設定します。HobbyプランはAPIキーが1個なので、GETもPOSTもPages Functions経由にし、キーをブラウザへ渡さないようにします。
4. コンテンツ登録APIの初期状態は非公開のままにしてください。フォームから届いた投稿は下書きで登録され、管理画面で確認して公開します。

## Cloudflare Pagesの環境変数

Pagesプロジェクトの「設定」→「環境変数とシークレット」に次を登録します。

| 名前 | 種類 | 値 |
| --- | --- | --- |
| `MICROCMS_SERVICE_ID` | 環境変数 | microCMSのサービスID（`https://`や`.microcms.io`を除いた部分） |
| `MICROCMS_API_KEY` | シークレット | microCMSのAPIキー |
| `TURNSTILE_SITE_KEY` | 環境変数 | Cloudflare Turnstileのサイトキー |
| `TURNSTILE_SECRET_KEY` | シークレット | Cloudflare Turnstileのシークレットキー |

Turnstileには、本番サイトの`pages.dev`ホスト名を登録します。4項目を設定して再デプロイすると、投稿フォームが有効になります。

## 登録から公開まで

1. 投稿者がX投稿URL、作品の種類、任意の紹介文を入力します。
2. 投稿者本人、または掲載許可を得た人であることを確認して送信します。
3. サイトのFunctionsがURLを検証し、Turnstileを確認してからmicroCMSに下書き登録します。
4. 管理画面で作者・投稿・内容を確認して公開します。

Xの投稿画像はXの埋め込み表示を使います。投稿が削除・非公開化された場合などは、X側の仕様で画像が表示されなくなることがあります。

## GitHubからの公開

`.github/workflows/publish-pages.yml` は、main の `site/`、`functions/`、`wrangler.jsonc`、公開処理自身の変更で実行されます。Actions画面から手動実行もできます。公開先は既存の `524-open-character-project` に固定しています。

初回に、対象Cloudflareアカウントの「Account → Cloudflare Pages → Edit」を許可したAPIトークンを、リポジトリのActionsシークレット `CLOUDFLARE_API_TOKEN` に登録してください。トークン本文はソースやチャットへ貼らないでください。アカウントIDはワークフローに設定済みです。

公開処理は作品URLと重複、専用ギャラリーの存在を検査し、WranglerでFunctionsを含めて公開します。公開後はトップ・`/works/`・JavaScript・CSSを読み戻して、その実行のソースとの一致を確認します。キーが未登録なら公開前に停止します。設定を保存しただけでは公開済みになりません。
