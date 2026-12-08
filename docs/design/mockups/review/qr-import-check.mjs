import { chromium, firefox, webkit } from 'playwright';
import QRCode from 'qrcode';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const directory = await mkdtemp(join(tmpdir(), 'sub-store-qr-check-'));
const valid = 'https://example.com/subscription?token=example-only';
const image = join(directory, 'valid.png');
const invalid = join(directory, 'invalid.png');
await QRCode.toFile(image, valid);
await QRCode.toFile(invalid, 'vless://example-only');
const waitForValue = async input => { const start = Date.now(); while (await input.inputValue() !== valid && Date.now() - start < 5000) await new Promise(resolve => setTimeout(resolve, 50)); assert.equal(await input.inputValue(), valid); };
try {
 for (const [name, engine] of Object.entries({ chromium, firefox, webkit })) {
  const browser = await engine.launch();
  try {
   const page = await browser.newPage({viewport:{width:1280,height:900}});
   await page.addInitScript(() => { if(navigator.mediaDevices) Object.defineProperty(navigator.mediaDevices, 'enumerateDevices', {value:async()=>[]}); });
   const errors=[]; page.on('pageerror', error => errors.push(error.message));
   await page.goto((process.env.QR_PREVIEW_URL || 'http://127.0.0.1:4319/') + '#/subs');
   await page.getByRole('button',{name:'新建条目',exact:true}).click();
   const input = page.getByLabel('链接',{exact:true});
   const button = page.getByRole('button',{name:'通过二维码填写订阅地址'});
   const [chooser] = await Promise.all([page.waitForEvent('filechooser'), button.click()]);
   await chooser.setFiles(image); await waitForValue(input);
   assert.equal(await page.locator('.qr-import-panel, .qr-import-tools').count(), 0);
   await page.getByLabel('二维码图片',{exact:true}).setInputFiles(invalid);
   await page.getByText('二维码中不是有效的 HTTP/HTTPS 订阅链接').waitFor();
   assert.equal(await input.inputValue(),valid);
   const png = await QRCode.toDataURL(valid);
   await input.evaluate(async (element, data) => {
    const blob = await (await fetch(data)).blob(); const transfer = new DataTransfer();
    transfer.items.add(new File([blob], 'pasted.png', {type:'image/png'}));
    element.dispatchEvent(new ClipboardEvent('paste', {clipboardData:transfer,bubbles:true}));
   }, png);
   await waitForValue(input);
   for(const width of [1280,375]) {
    await page.setViewportSize({width,height:900}); await page.evaluate(()=>document.fonts.ready);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    const geometry = await page.locator('.qr-link-label').evaluate(row => {
     const label = row.querySelector('label').getBoundingClientRect(); const button = row.querySelector('button').getBoundingClientRect();
     return {centerDifference:Math.abs(label.y+label.height/2-button.y-button.height/2),width:button.width,height:button.height};
    });
    assert(geometry.centerDifference<1); assert(geometry.width>=44); assert(geometry.height>=44);
    await page.screenshot({path:join(tmpdir(),`qr-compact-${name}-${width}.png`)});
   }
   assert.deepEqual(errors,[]); console.log(name, 'image import, invalid-link preservation, paste and label alignment passed');
  } finally { await browser.close(); }
 }
} finally { await rm(directory,{recursive:true,force:true}); }
