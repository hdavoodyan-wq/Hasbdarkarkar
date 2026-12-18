// Canonical web source is the current Render preview. The older Vite sample is
// retained for reference but is never used by the Android sync command.
import { readFile, mkdir, writeFile, rm, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { resolve, dirname } from "node:path";
const app = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(app, "../karban-preview/index.html");
const dest = resolve(app, "dist-android");
const original = await readFile(source, "utf8");
const hardened=process.argv.includes("--hardened");
const sha = data => createHash("sha256").update(data).digest("hex");
function once(input, from, to) {
  const pos = input.indexOf(from);
  if (pos < 0 || input.indexOf(from, pos + from.length) !== -1)
    throw new Error("Android adapter anchor changed: " + from.slice(0, 100));
  return input.slice(0,pos) + to + input.slice(pos+from.length);
}
let html = original;
if (!html.includes("<title>کاربان | دفتر کار</title>")) throw new Error("Wrong Karban source");
html=once(html,'async function kn(){let e=new bn(En),t=`hesabyar_worker`;await e.addUpgradeStatement',
'async function kn(){let e=new bn(En),t=`hesabyar_worker`;if(!(await e.isInConfigEncryption()).result)throw Error("رمزنگاری دستگاه فعال نیست؛ هیچ داده‌ای تغییر نکرد.");const existing=(await e.isDatabase(t)).result;if(existing&&!(await e.isDatabaseEncrypted(t)).result)throw Error("پایگاه قبلی بدون رمزنگاری است. با نسخه قبلی فایل پشتیبان رمزدار بگیرید؛ این نسخه اطلاعات موجود را تغییر نمی‌دهد.");const hasSecret=(await e.isSecretStored()).result;if(existing&&!hasSecret)throw Error("کلید پایگاه موجود در دسترس نیست؛ اطلاعات قبلی محفوظ است.");if(!hasSecret){const random=crypto.getRandomValues(new Uint8Array(32));try{await e.setEncryptionSecret(Array.from(random,x=>x.toString(16).padStart(2,"0")).join(""))}finally{random.fill(0)}}await e.addUpgradeStatement');
html=once(html,'e.createConnection(t,!1,`no-encryption`,5,!1)','e.createConnection(t,!0,`secret`,5,!1)');
html=once(html,'function Pe(e,t,n){let r=$(`a`),i=URL.createObjectURL(new Blob([e],{type:t}));r.href=i,r.download=n,r.click(),setTimeout(()=>URL.revokeObjectURL(i),2e3)}',
'function Pe(e,t,n){if(_.isNativePlatform()){return (async()=>{try{const blob=new Blob([e],{type:t});if(blob.size>20*1024*1024)throw Error("حجم فایل بیش از حد مجاز است.");const data=new Uint8Array(await blob.arrayBuffer());let binary="";for(let i=0;i<data.length;i+=16384)binary+=String.fromCharCode(...data.subarray(i,i+16384));const result=await bt.save({base64:btoa(binary),mime:t.split(";")[0],filename:n});if(result.saved)In("فایل ذخیره شد.");else In("ذخیره فایل لغو شد.")}catch{In("ذخیره فایل انجام نشد.")}})()}let r=$(`a`),i=URL.createObjectURL(new Blob([e],{type:t}));r.href=i,r.download=n,r.click(),setTimeout(()=>URL.revokeObjectURL(i),2e3)}');
html=once(html,'_.isNativePlatform()?await bt.save({text:e.text,filename:t}):Pe(e.text,`application/json`,t)',
'_.isNativePlatform()?((await bt.save({text:e.text,filename:t,mime:"application/json"})).saved?In("فایل پشتیبان ذخیره شد."):In("ذخیره فایل لغو شد.")):Pe(e.text,`application/json`,t)');
html=once(html,'if(!e.files[0])return;const raw=await e.files[0].text();','if(!e.files[0])return;if(e.files[0].size>30*1024*1024)throw Error("حجم فایل پشتیبان بیش از حد مجاز است.");const raw=await e.files[0].text();');
html=once(html,'catch{Mn(`h1`).textContent=`دسترسی به دفترها ممکن نشد`,Hn.textContent=`فضای ذخیره‌سازی دستگاه را بررسی کن و صفحه را دوباره باز کن.`}',
'catch(error){Mn(`h1`).textContent=`دسترسی به دفترها ممکن نشد`;Hn.textContent=/رمزنگاری|پایگاه قبلی|کلید پایگاه/.test(error?.message||"")?error.message:"فضای ذخیره‌سازی دستگاه را بررسی کن. اطلاعات را پاک نکنید؛ در صورت تداوم مشکل از پشتیبانی کمک بگیرید."}');
html=once(html,"قفل با رمز دستگاه یا زیست‌سنجی","قفل با رمز دستگاه");
html=once(html,"قفل با رمز دستگاه یا اثر انگشت در نسخهٔ اندروید در دسترس است.","قفل با رمز دستگاه در نسخهٔ اندروید در دسترس است.");
html=once(html,"اعلان زمان‌بندی شد","اعلان زمان‌بندی شد (امکان تأخیر توسط اندروید)");
html=once(html,"پشتیبان روزانه تا وقتی برنامه باز است","پشتیبان روزانه در همین نشست (تا وقتی برنامه باز است)");
// Free commercial edition: do not show mock pricing or an apparent checkout.
const planStart=html.indexOf("function Ke(){let e=$(\"section\",null,\"panel kb-plans kb-premium\")");
const planEnd=html.indexOf("async function qe(e,t,n){e.replaceChildren(Ke())}",planStart);
if(planStart<0||planEnd<=planStart)throw Error("Subscription page adapter anchor changed");
html=html.slice(0,planStart)+`function Ke(){const e=$("section",null,"panel kb-plans kb-premium");e.append($("h2","کاربان رایگان"),$("p","طرح انتشار: ۱۴ روز دسترسی کامل، سپس استفاده رایگان محدود یا خرید اشتراک. در نسخه آماده‌سازی فعلی محدودیت هنوز فعال نیست."),$("p","نسخه رایگان: حداکثر ۳ نفر-کارکرد در روز و ۳۰ در ماه؛ ثبت گروهی به تعداد نفرات محاسبه می‌شود. مشاهده اطلاعات قبلی، پشتیبان و پرداخت دستمزد محدود نمی‌شوند. خرید پس از اتصال حساب و فروشگاه فعال خواهد شد."));const status=$("p");status.setAttribute("role","status");e.append(status);const home=$("a","بازگشت به دفتر کار","kb-free-link");home.href="#home";e.append(home);v("KarbanBilling").status().then(s=>{status.textContent=s.purchaseEnabled?"فروشگاه در حال آماده‌سازی است.":"خرید و تمدید اشتراک غیرفعال است."}).catch(()=>{status.textContent="امکانات رایگان آفلاین در دسترس است."});return e}`+html.slice(planEnd);
// Reuse the identical safe restore flow for manually encrypted files and
// local authenticated snapshots. No direct replacement of the live database.
html=once(html,'const copy=zn.some(b=>b.id===n.book.id||kbPartySearchKey(b.name)===kbPartySearchKey(n.book.name));','await kbRestoreSnapshot(n)}catch(e){In(e.message)}},e.click()}async function kbRestoreSnapshot(n){kbValidateBackup(n);const copy=zn.some(b=>b.id===n.book.id||kbPartySearchKey(b.name)===kbPartySearchKey(n.book.name));');
html=once(html,'In("دفتر بازیابی شد.")}catch(e){In(e.message)}},e.click()}','In("دفتر بازیابی شد.")}');
const autoBackupUi=await readFile(resolve(app,"commercial/android-backup-ui.js"),"utf8");
html=once(html,'async function Ft(e,t,n){',autoBackupUi+'\nasync function Ft(e,t,n){');
html=once(html,'if(!n){r.append($(`p`,`برای یادآورها و ساخت پشتیبان ابتدا یک دفتر انتخاب کنید.`));','if(Ot)await kbNativeBackupSection(r);if(!n){r.append($(`p`,`برای یادآورها و ساخت پشتیبان ابتدا یک دفتر انتخاب کنید.`));');
// On Android the persistent native option replaces the old session-only
// automatic mode; keep manual portable backups as before.
html=once(html,'let h=Mt(p,`پشتیبان روزانه در همین نشست (تا وقتی برنامه باز است)`,`checkbox`);h.checked=Et(n.id),h.onchange=()=>{h.checked||Tt(t,n,null)},','let h={checked:false};');
// Bridge injection happens before the application scripts. Keep the web print
// code unchanged for browser and invoke the Android system print service on APK.
const boot = `<script>window.addEventListener("DOMContentLoaded",()=>{const cap=window.Capacitor;if(!cap?.isNativePlatform?.())return;const nativePrint=cap.registerPlugin("KarbanPrint");window.print=()=>{window.dispatchEvent(new Event("beforeprint"));nativePrint.print().catch(()=>{window.alert("چاپ یا ذخیره PDF انجام نشد.")}).finally(()=>window.dispatchEvent(new Event("afterprint")))};});</script>`;
html=once(html,'</head>',boot+'</head>');
// Release builds re-minify the main module with the already locked Rolldown
// toolchain. Preserve classic script scope and keep legal comments. No new
// dependency, runtime decryption, eval, or property-name mangling.
let hardenedModule=null;
if(hardened){
  const moduleTag=/<script type="module">([\s\S]*?)<\/script>/;
  const match=html.match(moduleTag);
  if(!match)throw Error("Main module not found");
  const scratch=await mkdtemp(resolve(tmpdir(),"karban-js-"));
  try{
    const input=resolve(scratch,"entry.mjs");
    await writeFile(input,match[1]);
    const {rolldown}=await import("rolldown");
    const bundle=await rolldown({input,platform:"browser",treeshake:false});
    try{
      const {output}=await bundle.generate({format:"es",minify:true,sourcemap:false,legalComments:"inline"});
      if(output.length!==1||output[0].type!=="chunk"||output[0].imports.length||output[0].dynamicImports.length)
        throw Error("Unexpected external/chunked module in APK");
      hardenedModule=output[0].code;
      if(!hardenedModule||/sourceMappingURL=/.test(hardenedModule))throw Error("Invalid hardened module");
      const integrity="sha256-"+createHash("sha256").update(hardenedModule).digest("base64");
      html=once(html,match[0],'<script type="module" src="./karban.js" integrity="'+integrity+'"></script>');
    }finally{await bundle.close();}
  }finally{await rm(scratch,{recursive:true,force:true});}
}
// CSP hashes cover the actual inline application scripts; allow only packaged
// resources. Native bridge injection in Capacitor occurs before the meta tag
// or through document-start script. Confirm on physical device before release.
const hashes=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].filter(m=>!m[0].includes('src="./karban.js"')).map(m=>"'sha256-"+createHash("sha256").update(m[1].replace(/\r\n?/g,"\n")).digest("base64")+"'");
if(hashes.length!==(hardened?3:4))throw Error("Unexpected script inventory: "+hashes.length);
const policy="default-src 'self'; script-src 'self' "+hashes.join(" ")+"; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; media-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'";
html=once(html,'<head>','<head>\n<meta http-equiv="Content-Security-Policy" content="'+policy+'">');
await rm(dest,{recursive:true,force:true}); await mkdir(dest,{recursive:true});
await writeFile(resolve(dest,"index.html"),html);
if(hardenedModule!==null)await writeFile(resolve(dest,"karban.js"),hardenedModule);
await writeFile(resolve(dest,"build-info.json"),JSON.stringify({source:"karban-preview/index.html",sourceSha256:sha(original),androidSha256:sha(html),hardened, moduleSha256:hardenedModule===null?null:sha(hardenedModule),schema:5},null,2)+"\n");
console.log("Prepared Android from current Karban preview:",sha(original));
