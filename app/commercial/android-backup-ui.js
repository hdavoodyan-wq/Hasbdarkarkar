async function kbNativeBackupSection(host) {
  const panel=jt(host,"پشتیبان خودکار دستگاه");
  panel.append($("p","هر روز یک نسخه رمزدار از همه دفترها در فضای خصوصی گوشی ساخته می‌شود؛ تا ۷ نسخه نگهداری خواهد شد. اندروید ممکن است اجرای روزانه را به تأخیر بیندازد. برای انتقال یا خرابی و حذف برنامه، فایل دستی رمزدار را در محل دیگری نگه دارید.","kb-form-hint"));
  const native=v("KarbanAutoBackup"), status=Nt(panel), list=$("div");
  const check=Mt(panel,"فعال‌سازی پشتیبان خودکار","checkbox");
  const now=$("button","پشتیبان همین حالا","secondary"); now.type="button";
  panel.append(now,list);
  let busy=false;
  async function render(){
    const s=await native.status();check.checked=s.enabled;now.disabled=!s.enabled||busy;
    status.textContent=(s.enabled?(s.scheduled?"زمان‌بندی روزانه فعال است.":"زمان‌بندی فعال نیست؛ دوباره فعال کنید."):"پشتیبان خودکار غیرفعال است.")+
      (s.last?" آخرین نسخه: "+At(new Date(s.last)):" هنوز نسخه‌ای ثبت نشده است.")+
      (s.failed?" آخرین تلاش ناموفق بود. از پشتیبان دستی استفاده کنید و دوباره تلاش کنید.":"");
    list.replaceChildren();
    for(const id of s.copies||[]){
      const row=$("div",null,"device-row"), details=$("div");
      const button=Ne("مشاهده نسخه",async()=>{
        button.disabled=true;details.replaceChildren($("p","در حال خواندن نسخه رمزدار…"));
        try {
          const {snapshot}=await native.read({id});
          details.replaceChildren();
          for(const book of snapshot.books){
            try{
              book.journal.sort((a,b)=>a.seq-b.seq);
              kbValidateBackup(book);
              const item=$("div");
              item.append($("strong",book.book.name),$("small"," · "+book.journal.length.toLocaleString("fa-IR")+" سند"),
                Ne("بازیابی دفتر",async()=>{try{await kbRestoreSnapshot(book)}catch(err){await kbAsk("بازیابی انجام نشد: "+err.message)}},"secondary"),
                Ne("فایل رمزدار قابل انتقال",async()=>{
                  try{
                    const password=await kbPrompt("رمز فایل پشتیبان (حداقل ۱۰ نویسه)");
                    if(password===null)return;
                    const json=await vt(book,password);
                    await yt(json,password);
                    const saved=await bt.save({text:json,filename:"karban-backup-"+id.slice(0,13)+".json",mime:"application/json"});
                    In(saved.saved?"فایل رمزدار ذخیره شد.":"ذخیره فایل لغو شد.");
                  }catch(err){await kbAsk("ساخت فایل انجام نشد: "+err.message)}
                },"secondary"));
              details.append(item);
            }catch{details.append($("p","یکی از دفترهای این نسخه معتبر نیست و بازیابی آن مسدود شد."))}
          }
        }catch{details.replaceChildren($("p","خواندن نسخه ممکن نشد؛ از فایل دستی رمزدار استفاده کنید."))}
        finally{button.disabled=false}
      });
      row.append($("span",At(new Date(Number(id.slice(0,13))))),button);list.append(row,details);
    }
  }
  async function change(action){
    if(busy)return;busy=true;check.disabled=true;now.disabled=true;
    try{await action();await render()}
    catch{try{await render()}catch{}status.textContent+=" عملیات انجام نشد؛ داده‌های دفتر تغییر نکردند."}
    finally{busy=false;check.disabled=false;try{now.disabled=!(await native.status()).enabled}catch{now.disabled=true}}
  }
  check.onchange=()=>change(async()=>{
    const enabled=check.checked;
    await native.configure({enabled});
    if(enabled&&zn.length)await native.create();
  });
  now.onclick=()=>change(()=>native.create());
  try{await render()}catch{check.disabled=true;now.disabled=true;status.textContent="پشتیبان خودکار در این نسخه در دسترس نیست؛ فایل دستی رمزدار را نگه دارید."}
}
