import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { installBackend } from "./fixtures";
import { preparePageForReview } from "./pageReady";

for (const width of [375, 1280]) {
  test(`standalone about replaces settings at ${width}`, async ({page}, info) => {
    await installBackend(page, "light");
    await page.setViewportSize({width,height:900});
    await page.goto("/subs");
    const navigation=page.locator(width===375?".studio-mobile-nav":".studio-sidebar");
    await expect(navigation.getByRole("link",{name:"设置",exact:true})).toHaveCount(0);
    await navigation.getByRole("link",{name:"关于",exact:true}).click();
    await expect(page).toHaveURL(/\/about$/);
    await preparePageForReview(page,"dark");
    await expect(page.getByRole("combobox")).toHaveCount(0);
    await expect(page.locator(".studio-about-features")).toContainText("订阅与组合");
    await expect(page.locator(".studio-about-content")).not.toContainText(/Gist|GitLab|Telegram|备份|日志/);
    await expect(page.getByRole("link",{name:"源码与问题反馈",exact:false})).toHaveAttribute("href","https://github.com/panghuli-studio/Sub-Store");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    expect((await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21aa","wcag22aa"]).analyze()).violations).toEqual([]);
    await page.screenshot({path:info.outputPath(`about-${width}.png`),fullPage:true});
  });
}

test("saved themes, OS changes and stored foreign language do not change the approved UI",async ({page})=>{
  await installBackend(page,"light");
  await page.addInitScript(()=>localStorage.setItem("locale","ru"));
  await page.emulateMedia({colorScheme:"light"});
  await page.goto("/about");
  await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
  await expect(page.locator("#about-title")).toHaveText("关于");
  await page.emulateMedia({colorScheme:"dark"});
  await page.emulateMedia({colorScheme:"light"});
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
  await expect(page.locator("#about-title")).toHaveText("关于");
});

for(const kind of ["subs","collections","files"]) {
 test(`simplified ${kind} editor preserves hidden metadata and request options`,async ({page})=>{
  const {db,requests}=await installBackend(page);
  const resource=kind==="subs"?db.subs[0]:kind==="collections"?db.collections[0]:db.files[0];
  const preserved={displayName:resource.displayName,remark:"Keep hidden remark",tag:["Keep tag"],icon:"https://example.invalid/icon.png",isIconColor:false,iconFit:"cover",ua:"Keep-UA",proxy:"http://127.0.0.1:9999",noCache:true,mergeSources:"remoteFirst","age-public-key":"age1test",ignoreFailedRemoteSub:"quiet",ignoreFailedRemoteFile:"quiet",passThroughUA:true,noFlow:true,firstSubFlow:false};
  Object.assign(resource,preserved);
  if(kind==="files")resource.sourceType="local";
  if(kind==="subs")resource.process=[{type:"Quick Setting Operator",args:{udp:"ENABLED",scert:"DISABLED"}}];
  await page.goto(`/edit/${kind}/${encodeURIComponent(resource.name)}`);
  const editor=page.locator(".studio-route-dialog");
  await expect(editor.getByRole("tab",{name:/显示信息|请求与输出/})).toHaveCount(0);
  await expect(editor.locator(".studio-editor-name input")).toHaveValue(resource.name);
  if(kind==="subs") await editor.locator("textarea:visible").fill("https://example.invalid/new");
  await editor.locator(".submit-btn").click();
  const apiPath=`/api/${kind==="subs"?"sub":kind==="collections"?"collection":"file"}/${resource.name}`;
  await expect.poll(()=>requests.find(r=>r.method==="PATCH"&&decodeURIComponent(r.path)===apiPath)?.payload).toBeTruthy();
  const payload=requests.find(r=>r.method==="PATCH"&&decodeURIComponent(r.path)===apiPath)!.payload;
  for(const key of ["displayName","remark","tag","icon","isIconColor","iconFit","ua","proxy","mergeSources","age-public-key"])
    if(kind!=="collections"||!["ua","mergeSources"].includes(key)) expect(payload[key],key).toEqual(preserved[key]);
  if(kind==="subs") {
    expect(payload.process.find(p=>p.type==="Quick Setting Operator").args).toEqual({udp:"ENABLED",scert:"DISABLED"});
    expect(payload.passThroughUA).toBe(true);
    expect(payload.ignoreFailedRemoteSub).toBe("quiet");
  }
  if(kind==="collections")expect(payload.firstSubFlow).toBe(false);
 });
}
