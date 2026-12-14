// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
// sales_web.py --camera の一時環境専用。撮影画像や認証情報はログ・証跡に保存しない。
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

export async function checkCamera(page, reader, origin) {
  assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
  const title = 'F-303 カメラ入力試験';
  const context = page.context();
  let analyses = 0;
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (decodeURI(url.pathname).endsWith('/AI解析')) {
      analyses++;
      return route.abort();
    }
    return url.origin === origin ? route.continue() : route.abort();
  });
  async function openList(actor) {
    await actor.goto(origin + '/F文書');
    await actor.getByRole('region', { name: /F文書ファイリング/ }).getByRole('link', { name: /F文書内容/ }).click();
  }
  await openList(page);
  await page.getByRole('link', { name: '新規登録' }).click();
  await page.getByLabel('文書分類', { exact: true }).selectOption('領収書');
  await page.getByLabel('タイトル', { exact: true }).fill(title);
  const camera = page.getByLabel('カメラで撮影');
  assert.equal(await camera.getAttribute('capture'), 'environment');
  assert.equal(await camera.getAttribute('accept'), 'image/*');
  await context.grantPermissions(['camera'], { origin });
  let shot;
  try {
    shot = await page.evaluate(async () => {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
      const track = stream.getVideoTracks()[0];
      try {
        const video = document.createElement('video');
        video.muted = true;
        video.srcObject = stream;
        await video.play();
        await new Promise(resolve => video.requestVideoFrameCallback(resolve));
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d').drawImage(video, 0, 0);
        return { width: canvas.width, height: canvas.height, device: track.label,
          jpeg: canvas.toDataURL('image/jpeg', 0.9).split(',')[1] };
      } finally {
        stream.getTracks().forEach(t => t.stop());
        if (track.readyState !== 'ended') throw Error('カメラ停止失敗');
      }
    });
  } finally {
    await context.clearPermissions();
  }
  assert.ok(shot.width > 0 && shot.height > 0 && shot.jpeg);
  const buffer = Buffer.from(shot.jpeg, 'base64');
  console.log('F-303 撮影・停止 OK', shot.device, shot.width, shot.height);
  // PC版Chromeでは capture 付き入力もファイル選択になる。実際の撮影結果を渡す。
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('label.camera-input').click()]);
  await chooser.setFiles({ name: 'camera-test.jpg', mimeType: 'image/jpeg', buffer });
  const preview = page.getByAltText('取り込んだ原本のプレビュー');
  await preview.waitFor();
  assert.deepEqual(await preview.evaluate(async img => {
    await img.decode();
    return [img.naturalWidth, img.naturalHeight];
  }), [shot.width, shot.height]);
  await page.getByRole('button', { name: '登録', exact: true }).click();
  await page.getByText('文書を登録しました。').waitFor();
  await page.reload();
  await page.getByRole('link', { name: title }).click();
  await page.locator('.original-name').filter({ hasText: /\.jpg$/i }).waitFor();
  assert.equal(await page.getByRole('button', { name: /^(再)?印刷$/ }).count(), 0);
  const [download] = await Promise.all([page.waitForEvent('download'),
    page.getByRole('button', { name: 'ダウンロード', exact: true }).click()]);
  const hash = createHash('sha256');
  assert.equal(download.suggestedFilename(), 'camera-test.jpg');
  for await (const chunk of await download.createReadStream()) hash.update(chunk);
  await download.delete();
  assert.ok(hash.digest().equals(createHash('sha256').update(buffer).digest()), '原本が一致しません');
  assert.equal(analyses, 0);
  await openList(reader);
  await reader.getByText('文書がありません。').waitFor();
  assert.equal(await reader.getByRole('link', { name: title }).count(), 0);
  console.log('F-303 プレビュー・登録・再取得・原本一致・別利用者非表示・AI解析なし OK');
}
