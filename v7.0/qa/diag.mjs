// Diagnostic: print app state for each ?shot= mode (no screenshot).
import { chromium } from '/home/user/alizes/v6.0/qa/node_modules/playwright/index.mjs';

const file = 'file:///home/user/alizes/v7.0/alizes.html';
const shots = ['title', 'play', 'bank', 'ring', 'end', 'transition', 'finale'];

const browser = await chromium.launch();
for (const shot of shots) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${file}?shot=${shot}`, { waitUntil: 'load' });
  await page.waitForTimeout(3200);
  const st = await page.evaluate(() => {
    const a = window.__alizes;
    if (!a) return null;
    return {
      screen: a.screen,
      levelIndex: a.levelIndex,
      frozen: !!a.frozen,
      hasResults: !!a.results,
      resultsScore: a.results ? a.results.score : null,
      resultsAction: a.results ? a.results.action : null,
      transition: a.transition ? { to: a.transition.to && a.transition.to.id, objectiveMet: a.transition.objectiveMet } : null,
      campaign: a.campaign ? { sector: a.campaign.sector, scores: a.campaign.sectorScores } : null,
      rt: window.__alizesRT ? window.__alizesRT() : null,
      rings: a.state ? a.state.rings : null,
      roll: a.state ? +a.state.roll.toFixed(2) : null,
    };
  });
  console.log(shot, '=>', JSON.stringify(st), errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no-errors');
  await page.close();
}
await browser.close();
