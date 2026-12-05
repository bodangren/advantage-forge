import { chromium } from 'playwright';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 320, height: 568 } });
await page.goto('about:blank');
const rows = await page.evaluate(() => {
  const text = 'การทำงานเป็นทีม/การทำงานเป็นทีม/การทำงานเป็นทีม';
  const out = [];
  for (const lh of [0.95, 1, 1.05, 1.1, 1.15, 1.2]) {
    for (const br of [true, false]) {
      const el = document.createElement('b');
      el.style.cssText = `display:block;position:absolute;left:0;top:0;width:270px;font:700 27px/1.15 system-ui,"Noto Sans Thai",sans-serif;line-height:${lh};overflow-wrap:anywhere;word-break:keep-all;max-height:none;overflow:visible`;
      el.textContent = '';
      if (br) {
        let s = '';
        for (const ch of text) { s += ch; if (ch === 'ม') s += '\u000b'; }
        el.textContent = s;
        el.innerHTML = text.replace(/ม/g, 'ม<wbr>');
      } else el.textContent = text;
      document.body.append(el);
      out.push({ lh, br, sH: el.scrollHeight, cH: el.clientHeight, sW: el.scrollWidth, cW: el.clientWidth, rects: (() => { const r = document.createRange(); r.selectNodeContents(el); return [...r.getClientRects()].length; })() });
      el.remove();
    }
  }
  return out;
});
console.table(rows);
await browser.close();
