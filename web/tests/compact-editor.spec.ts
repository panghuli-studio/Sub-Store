import {test,expect} from '@playwright/test';
import {installBackend} from './fixtures';
import {preparePageForReview} from './pageReady';
for(const width of [375,1280])test(`approved compact editor layout at ${width}`,async({page},info)=>{
  const {db,requests}=await installBackend(page);
  db.subs[0].quota={plan:'cycle',total:200,used:38.5,reset:'monthly',resetDay:1,expiry:'date',expire:'2027-12-01'};
  await page.setViewportSize({width,height:900});
  await page.goto('/edit/subs/JMS-demo');
  const dialog=page.locator('.studio-sub-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('tab')).toHaveCount(0);
  await expect(dialog.getByText('使用说明',{exact:true})).toHaveCount(0);
  await expect(dialog.locator('.label-tips')).toHaveCount(0);
  const disclosure=dialog.getByRole('button',{name:/额度与重置/});
  await expect(disclosure).toHaveAttribute('aria-expanded','false');
  const geo=await dialog.evaluate(el=>{
    const r=el.getBoundingClientRect();const title=el.querySelector('h2')!.getBoundingClientRect();
    const tools=el.querySelector('.studio-url-tools')!.getBoundingClientRect();
    const label=el.querySelector('.studio-url-label')!.getBoundingClientRect();
    const source=el.querySelector('.studio-source-options')!.getBoundingClientRect();const name=el.querySelector('.studio-editor-name')!.getBoundingClientRect();
    return {sourceX:source.x,nameX:name.x,width:r.width,titleWidth:title.width,toolsY:tools.y+tools.height/2,labelY:label.y+label.height/2,overflow:document.documentElement.scrollWidth>innerWidth};
  });
  expect(geo.width).toBe(width===1280?440:width-24);
  expect(geo.titleWidth).toBeLessThanOrEqual(1);
  expect(Math.abs(geo.toolsY-geo.labelY)).toBeLessThan(1);
  expect(geo.overflow).toBe(false);
  expect(geo.sourceX).toBe(geo.nameX);
  await preparePageForReview(page,'dark');
  await page.screenshot({path:info.outputPath('collapsed.png')});
  await disclosure.click();
  const quota=dialog.locator('.quota-fields');
  await quota.getByLabel('到期日',{exact:true}).scrollIntoViewIfNeeded();
  const pairs=await quota.evaluate(el=>{
    const r=(selector:string)=>{const x=el.querySelector(selector)!.getBoundingClientRect();return {width:x.width,y:x.y};};
    return [r('.quota-reset'),r('.quota-resetDay'),r('.quota-expiry'),r('.quota-expire')];
  });
  expect(pairs.every(r=>r.width<200)).toBe(true);
  expect(pairs[0].y).toBe(pairs[1].y);expect(pairs[2].y).toBe(pairs[3].y);
  await page.screenshot({path:info.outputPath('expanded.png')});
  await dialog.getByRole('button',{name:'取消',exact:true}).click();
  await expect(page).toHaveURL(/\/subs$/);
  expect(requests.filter(r=>r.method==='PATCH')).toHaveLength(0);
});

test('quota reset labels stay on one line at the production mobile control width',async({page})=>{
  const {db}=await installBackend(page);
  db.subs[0].quota={plan:'cycle',total:200,used:38.5,reset:'monthly',resetDay:1,expiry:'date',expire:'2027-12-01'};
  await page.setViewportSize({width:375,height:900});
  await page.goto('/edit/subs/JMS-demo');
  await page.getByRole('button',{name:/额度与重置/}).click();
  const reset=page.getByRole('combobox',{name:'重置方式',exact:true});
  await page.evaluate(()=>document.fonts.ready);
  await reset.evaluate(el=>{el.style.setProperty('width','143.5px','important');el.style.setProperty('min-width','0','important');el.style.boxSizing='border-box';el.style.fontSize='16px';el.style.lineHeight='24px';const value=el.querySelector('span')!;value.style.fontSize='16px';value.style.lineHeight='24px';});
  await expect.poll(()=>reset.evaluate(el=>el.getBoundingClientRect().width)).toBe(143.5);
  await expect.poll(()=>reset.evaluate(el=>el.getBoundingClientRect().height)).toBe(48);
  await reset.click();
  await page.getByRole('option',{name:'每隔固定天数',exact:true}).click();
  await expect.poll(()=>reset.evaluate(el=>el.getBoundingClientRect().height)).toBe(48);
});
