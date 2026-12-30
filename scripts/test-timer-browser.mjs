import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const server = await createServer({
  server: { host:'127.0.0.1', port:5196, hmr:false, watch:null },
  cacheDir: 'node_modules/.vite-timer-test',
  plugins: [{
    name: 'fixture-timer',
    resolveId(id) { if (id === '/timer-fixture.js') return id; },
    load(id) {
      if (id !== '/timer-fixture.js') return;
      return `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { useFieldTimer } from '/src/context/useFieldTimer.js';
        let now = 100;
        performance.now = () => now;
        window.advance = ms => { now += ms; };
        function Timer() {
          const [scores, setScores] = React.useState({});
          window.timer = useFieldTimer({ scores, setScores, updateTeamStaging() {} });
          window.results = scores;
          return React.createElement('div', null, window.timer.fieldTimer.elapsedSeconds);
        }
        createRoot(document.body.appendChild(document.createElement('section'))).render(React.createElement(Timer));
      `;
    },
  }],
});
let browser;
try {
  await server.listen();
  const origin = server.resolvedUrls.local[0];
  browser = await chromium.launch({...(process.env.CHROME_BIN ? {executablePath:process.env.CHROME_BIN} : {channel:'chrome'})});
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.route('**/*', route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
  await page.goto(origin);
  await page.addScriptTag({ type:'module', url:origin+'timer-fixture.js' });
  await page.waitForFunction(()=>window.timer);
  for (const [id, level, limit, over, blocks] of [['A','SD',480,0,0],['B','SMP',720,1,1],['C','SD',480,31,2]]) {
    await page.evaluate(id=>window.timer.startFieldTimer(id),id);
    await page.waitForFunction(()=>window.timer.fieldTimer.isRunning);
    await page.evaluate(()=>{ window.advance(100250); window.timer.pauseFieldTimer(); });
    await page.waitForFunction(()=>!window.timer.fieldTimer.isRunning);
    await page.evaluate(()=>{ window.advance(90000); window.timer.resumeFieldTimer(); });
    await page.waitForFunction(()=>window.timer.fieldTimer.isRunning);
    await page.evaluate(([id,level,seconds])=>{
      window.advance(seconds*1000-100250);
      window.timer.stopAndSaveFieldTimer(id,level);
    },[id,level,limit+over]);
    await page.waitForFunction(id=>window.results[id],id);
    const result = await page.evaluate(id=>window.results[id],id);
    assert.equal(result.fieldTimerData.durationSeconds,limit+over);
    assert.equal(result.penalties.overTimeBlocks,blocks);
    assert.equal(result.penalties.totalPenalty,blocks*20);
  }
  assert.deepEqual(errors,[]);
  console.log('Timer Chrome: jeda, lanjut, selang tanpa tick, batas SD/SMP dan penalti OK');
} finally {
  await browser?.close();
  await server.close();
}
