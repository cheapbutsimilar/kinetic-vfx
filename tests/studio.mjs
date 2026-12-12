import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const server = await createServer({
  server: { host: '127.0.0.1', port: 0, strictPort: false },
  define: {
    'import.meta.env.VITE_SUPABASE_URL': '""',
    'import.meta.env.VITE_SUPABASE_ANON_KEY': '""',
  },
});
await server.listen();
const url = server.resolvedUrls.local[0];
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (err) => {
    errors.push(err.message);
    console.error(err.message);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text());
  });
  page.on('dialog', (d) => d.accept(d.type() === 'prompt' ? 'Renamed' : undefined));
  const button = (name) => page.getByRole('button', { name, exact: true });
  const mine = () => page.getByRole('tab', { name: /My Looks/ }).click();
  await page.goto(url);
  await button('ENTER. — enter the studio').click();
  await button('Sign In').waitFor();
  await button('Sign In').click();
  for (const provider of ['Google', 'Apple', 'GitHub', 'X (Twitter)', 'Facebook', 'Password', 'Magic Link']) {
    assert.equal(await page.getByRole('dialog').getByText(provider, { exact: true }).count(), 1);
  }
  await button('Continue as guest').click();
  await page.waitForFunction(async () => (await import('/src/state/store.ts')).useStore.getState().source);
  assert.equal(await page.evaluate(async () => (await import('/src/engine/engine.ts')).engine.error), null);
  await page.evaluate(async () => (await import('/src/state/store.ts')).useStore.getState().ui({ playing: false, zoom: 0.25 }));
  await button('Media Library').click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), button('+ Upload').click()]);
  await chooser.setFiles(['public/samples/v1-drift-tokyo.mp4', 'public/samples/thumbs/01-pink-field.jpg']);
  await page.getByText('01-pink-field.jpg', { exact: true }).first().waitFor();
  await page.getByRole('dialog').getByText('01-pink-field.jpg').click();
  await page.getByRole('navigation', { name: 'Primary actions' }).getByText('Audio / Motion').click();
  const marker = async (time, id) => {
    await page.getByLabel('Marker look').selectOption(id);
    await page.getByLabel('Marker time (seconds)').fill(String(time));
    await button('+ Marker').click();
  };
  await marker(2, 'duo-pop');
  await marker(0, 'tracker-mono');
  await page.evaluate(async () => {
    const { useStore } = await import('/src/state/store.ts');
    const s = useStore.getState();
    const node = s.flowAdd({ type: 'shader', kind: 'bloom' }, { pos: { x: 123, y: 456 } });
    s.flowDisconnect(node);
    s.flowAddBranch();
    s.modAdd('bass', node, 'mix', 0.2);
  });
  await mine();
  await page.getByLabel('Look name').fill('Test');
  await button('Save Look').click();
  await button('Duplicate').click();
  await button('Test copy Apply').waitFor();
  await button('Rename').first().click();
  await button('Renamed Apply').waitFor();
  await button('Delete').first().click();
  await button('Renamed Apply').waitFor({ state: 'detached' });
  await button('Overwrite').click();
  if (process.env.FRACT_SCREENSHOT) await page.screenshot({ path: process.env.FRACT_SCREENSHOT });
  const [download] = await Promise.all([page.waitForEvent('download'), button('Export JSON').click()]);
  const path = await download.path();
  const file = JSON.parse(await (await import('node:fs/promises')).readFile(path, 'utf8'));
  assert.deepEqual(
    file.doc.markers.map((m) => m.at),
    [0, 2],
  );
  assert.equal(file.doc.mods.length, 1);
  assert.equal(file.doc.branches.length, 1);
  assert.equal(file.doc.loose.length, 1);
  assert.ok(file.thumbnail.length > 3000);
  await button('Delete').click();
  await button('Duplicate').waitFor({ state: 'detached' });
  await page.locator('input[accept*="json"]').setInputFiles(path);
  await button('Duplicate').waitFor();
  await page.reload();
  await page.waitForFunction(async () => (await import('/src/state/store.ts')).useStore.getState().source);
  await mine();
  await page.getByRole('button', { name: /Test.*Apply/ }).click();
  const restored = await page.evaluate(async () => (await import('/src/state/store.ts')).useStore.getState().doc);
  assert.deepEqual(restored, file.doc);
  await button('Media Library').click();
  assert.equal(await page.getByRole('dialog').getByText('v1-drift-tokyo.mp4').count(), 1);
  await page.getByRole('dialog').getByText('01-pink-field.jpg').click();
  await page.waitForFunction(async () => (await import('/src/state/store.ts')).useStore.getState().source?.kind === 'image');
  console.log('게스트 편집, 미디어, My Looks CRUD, JSON, 새로고침 통과');

  const result = await page.evaluate(async () => {
    const { useStore } = await import('/src/state/store.ts');
    const { engine } = await import('/src/engine/engine.ts');
    const { onFrame } = await import('/src/state/runtime.ts');
    const { renderMp4 } = await import('/src/engine/export.ts');
    const { buildLook, LOOKS, defaultHud } = await import('/src/state/presets.ts');
    const { lookFile } = await import('/src/state/lookFile.ts');
    const { SHADER_ORDER, defaultShader } = await import('/src/state/shaderDefs.ts');
    const { putMarker } = await import('/src/state/markers.ts');
    const { Tracker, toGray } = await import('/src/engine/tracker.ts');
    const { analyze } = await import('/src/engine/quadtree.ts');
    const { hudToSvg } = await import('/src/engine/hud.ts');
    const { serializeLook } = await import('/src/state/library.ts');
    const thumb = 'data:image/jpeg;base64,AAAA';
    for (const spec of LOOKS) {
      const doc = buildLook(spec);
      lookFile.parse(serializeLook({ doc, name: spec.name, thumbnail: thumb, seconds: 6 }));
    }
    if (!SHADER_ORDER.every((k) => defaultShader(k).mix < 1)) throw Error('mix');
    const sampleFrame = engine.sample(160);
    const subjects = new Tracker().detect(toGray(sampleFrame), sampleFrame.width, sampleFrame.height, defaultHud());
    if (!subjects.some(b => b.x < 0.53 && b.x + b.w > 0.53 && b.y < 0.66 && b.y + b.h > 0.66 && b.w < 0.4)) {
      throw Error('01-pink-field 피사체 검출 실패 ' + JSON.stringify(subjects));
    }
    const tracker = new Tracker();
    const pixels = (x, base = 20) => {
      const g = new Uint8Array(10000).fill(base);
      for (let y = 30; y < 60; y++) g.fill(230, y * 100 + x, y * 100 + x + 24);
      return g;
    };
    const detect = (g, mode) => tracker.detect(g, 100, 100, { ...defaultHud(), mode });
    const corners = detect(pixels(40), 'feature');
    if (corners.length !== 4) throw Error('corners ' + corners.length);
    for (const x of [40, 41, 42]) {
      tracker.update(detect(pixels(x), 'feature'));
      tracker.step(1 / 30, 0.6);
    }
    if (tracker.visible(4).length !== 4) throw Error('corner lock');
    if (!hudToSvg(500, 500, tracker.visible(4), defaultHud()).includes(' V')) throw Error('link');
    for (const x of [30, 31, 32, 33, 34]) {
      tracker.update(detect(pixels(x), 'subject'));
      tracker.step(1 / 30, 0.6);
    }
    tracker.update([]);
    if (tracker.visible(4).length !== 1 || tracker.visible(4)[0].id !== 1) throw Error('hysteresis');
    detect(new Uint8Array(10000).fill(30), 'motion');
    if (detect(new Uint8Array(10000).fill(130), 'motion').length) throw Error('exposure drift');
    if (!detect(pixels(42, 130), 'motion').length) throw Error('motion');
    const moving = new Tracker();
    for (const x of [10, 12, 14, 16, 18, 20]) {
      moving.update(moving.detect(pixels(x), 100, 100, { ...defaultHud(), mode: 'motion' }));
      moving.step(1 / 30, 0.6);
    }
    if (moving.visible(4).length !== 1 || moving.visible(4)[0].w < 0.2) throw Error('motion lock');
    const profile = (v) => {
      const img = new ImageData(10, 10);
      img.data.fill(v);
      for (let i = 3; i < 400; i += 4) img.data[i] = 255;
      return analyze(img).balance;
    };
    if (!(profile(15).shadow > profile(240).shadow && profile(240).highlight > profile(15).highlight)) throw Error('balance');

    const solid = (c) => buildLook({ nodes: [{ shader: 'duotone', mix: 1, c: { shadow: c, mid: c, high: c } }] });
    const s = useStore.getState();
    s.ui({ playing: false });
    s.mutate((d) => putMarker(putMarker({ ...d, markers: [] }, 0, 'Red', solid('#ff0000')), 0.25, 'Blue', solid('#0000ff')));
    const sample = (el) => {
      const c = document.createElement('canvas');
      c.width = 8;
      c.height = 8;
      const ctx = c.getContext('2d');
      ctx.drawImage(el, 0, 0, 8, 8);
      return [...ctx.getImageData(4, 4, 1, 1).data].slice(0, 3);
    };
    const live = [];
    for (const t of [0.249, 0.25, 0]) {
      engine.seek(t);
      await new Promise((resolve) => {
        const off = onFrame(() => {
          off();
          live.push(sample(engine.canvas));
          resolve();
        });
      });
    }
    const movie = await renderMp4({
      seconds: 0.5,
      fps: 24,
      maxSide: 192,
      signal: new AbortController().signal,
      onProgress() {},
    });
    const video = document.createElement('video');
    video.src = URL.createObjectURL(movie.blob);
    await new Promise((resolve, reject) => {
      video.onloadeddata = resolve;
      video.onerror = () => reject(Error('decode'));
    });
    const offline = [];
    for (const t of [5.5 / 24, 6.5 / 24]) {
      await new Promise((resolve) => {
        video.onseeked = resolve;
        video.currentTime = t;
      });
      offline.push(sample(video));
    }
    URL.revokeObjectURL(video.src);
    return { looks: LOOKS.length, effects: SHADER_ORDER.length, live, offline, frames: movie.frames };
  });
  console.log(result);
  assert.equal(result.frames, 12);
  for (const [a, b] of [result.live, result.offline]) {
    assert.ok(a[0] > 160 && a[2] < 100 && b[2] > 160 && b[0] < 100);
  }
  await button('Media Library').click();
  const [audioPicker] = await Promise.all([page.waitForEvent('filechooser'), button('+ Upload').click()]);
  const wav = Buffer.alloc(44 + 16000);
  wav.write('RIFF');
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(16000, 40);
  await audioPicker.setFiles({ name: 'silent.wav', mimeType: 'audio/wav', buffer: wav });
  await page.getByRole('dialog').getByText('silent.wav').click();
  await page.getByRole('tab', { name: 'flow', exact: true }).click();
  await page.locator('[data-node-id="output"]').waitFor({ state: 'attached' });
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
