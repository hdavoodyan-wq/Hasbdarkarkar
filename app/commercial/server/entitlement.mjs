// Server-only Karban rules. Never trust plan, timestamps, party type or
// correction credit supplied by an APK. Call after auth and ledger validation.
export const DEFAULT_POLICY=Object.freeze({
  trialDays:14, dailyUnits:3, monthlyUnits:30, activeBooks:1,
});
const GROUP_KEYS=["kbCount_men","kbCount_women","kbCount_youngMen","kbCount_youngWomen"];
const WORK_MODES=new Set(["daily","hourly","piece","mixed","monthly","payrollCorrection"]);
const UNMETERED=new Set(["payment","settle","driverPayment","receive","reverse","bill","expense","transfer","service","rule"]);
const DAY=86400000;
function integer(value,max=1000000){
  if(typeof value==="string"&&/^[0-9۰-۹٠-٩]+$/.test(value)){
    value=Number(value.replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)%16)));
  }
  if(!Number.isSafeInteger(value)||value<0||value>max)throw new Error("INVALID_COUNT");
  return value;
}
export function normalizePolicy(policy=DEFAULT_POLICY){
  return Object.freeze({
    // trial length is anchored to the immutable signup account, not updated retroactively.
    trialDays:integer(policy.trialDays,365),
    dailyUnits:integer(policy.dailyUnits),
    monthlyUnits:integer(policy.monthlyUnits),
    activeBooks:integer(policy.activeBooks,1000),
  });
}
function date(value){const n=typeof value==="number"?value:Date.parse(value);if(!Number.isFinite(n))throw new Error("INVALID_SERVER_TIME");return n}
export function periodKeys(serverNow){
  const time=new Date(date(serverNow));
  const parts=Object.fromEntries(new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn",{
    timeZone:"Asia/Tehran",year:"numeric",month:"2-digit",day:"2-digit"
  }).formatToParts(time).map(x=>[x.type,x.value]));
  const month=parts.year+"-"+parts.month;
  return {day:month+"-"+parts.day,month};
}
export function entitlement(account,serverNow,policy=DEFAULT_POLICY){
  if(!account?.verifiedAt||!account?.trialEndsAt)throw new Error("AUTH_REQUIRED");
  const now=date(serverNow), start=date(account.verifiedAt), end=date(account.trialEndsAt);
  if(now<start||end<start)throw new Error("INVALID_ACCOUNT");
  const p=normalizePolicy(policy);
  const state=account.verifiedPaidUntil!=null&&date(account.verifiedPaidUntil)>now?"professional":now<end?"trial":"free";
  const premium=state!=="free";
  return {state,trialEndsAt:new Date(end).toISOString(),premium,dailyLimit:premium?null:p.dailyUnits,monthlyLimit:premium?null:p.monthlyUnits,
    activeBookLimit:premium?null:p.activeBooks,customBrand:premium,advancedReports:premium,excel:premium,
    monthlyPayroll:premium,ads:!premium,cloud:true,read:true,manualBackup:true,settlement:true};
}
export function initialTrialEndsAt(verifiedAt,policy=DEFAULT_POLICY){
  return new Date(date(verifiedAt)+normalizePolicy(policy).trialDays*DAY).toISOString();
}
/** Effective worker count comes from the validated canonical work document.
 * The server resolves partyType from its own directory, never from request.values.partyType. */
export function workUnits(doc,partyType){
  if(!doc||typeof doc.kind!=="string")throw new Error("INVALID_DOCUMENT");
  if(UNMETERED.has(doc.kind))return 0;
  if(doc.kind!=="work"||!WORK_MODES.has(doc.values?.mode))throw new Error("UNKNOWN_DOCUMENT");
  const v=doc.values;
  if(v.mode==="payrollCorrection")return 0; // only after ledger verifies finalized period and unique correction
  if(partyType==="worker"){
    if(GROUP_KEYS.some(k=>Object.hasOwn(v,k)))throw new Error("INVALID_WORKER_COUNTS");
    // Some historical work schemas carry count; don't let a multi-person work be charged as one.
    const n=integer(v.count??1);if(n<1)throw new Error("INVALID_COUNT");return n;
  }
  if(partyType!=="group")throw new Error("INVALID_PARTY");
  let n;
  if(GROUP_KEYS.some(k=>Object.hasOwn(v,k))){
    n=GROUP_KEYS.reduce((sum,k)=>sum+integer(v[k]??0),0);
    // The four historical category values are authoritative, not a legacy aggregate.
  }else{
    // Do not infer the headcount of an old group from its current membership.
    if(v.count==null)throw new Error("GROUP_COUNT_REQUIRED");
    n=integer(v.count);
  }
  if(n===0&&v.attendance==="absent"&&doc.amount==="0")return 0;
  if(n<1||n>1000000)throw new Error("INVALID_COUNT");
  return n; // leader fee is money, not a headcount.
}
/** items are trusted, ledger-validated operations. A correction credit is the
 * historical high-water headcount of the same actually reversed record lineage.
 * Its ownership, party, work date and single replacement must be verified by
 * the server in the same transaction. New work has peak=0. */
export function decideBatch({account,serverNow,policy,usage,items}){
  const plan=entitlement(account,serverNow,policy);
  if(!Array.isArray(items)||items.length<1||items.length>10000)throw new Error("INVALID_BATCH");
  const currentDay=integer(usage.dayUnits),currentMonth=integer(usage.monthUnits);
  let charge=0;
  const seen=new Set(),results=[];
  for(const item of items){
    const doc=item.doc;
    if(typeof doc?.id!=="string"||!doc.id||seen.has(doc.id))throw new Error("DUPLICATE_DOCUMENT");
    seen.add(doc.id);
    const units=workUnits(doc,item.partyType);
    const priorPeak=integer(item.priorPeak??0);
    const isCorrection=item.verifiedCorrection===true;
    if(priorPeak&&!isCorrection)throw new Error("INVALID_CORRECTION_CREDIT");
    const delta=Math.max(0,units-priorPeak);
    const existingPayroll=doc.kind==="work"&&doc.values.mode==="monthly"&&item.existingPayrollObligation===true;
    if(!plan.premium&&doc.kind==="work"){
      if(doc.values.mode==="monthly"&&!existingPayroll)throw new Error("MONTHLY_PAYROLL_REQUIRES_PRO");
      // Existing monthly obligation must be settled accurately; no new payroll period allowed.
      if(delta>0&&!existingPayroll&&!(account.freeBookIds??[account.freeBookId]).slice(0,plan.activeBookLimit).includes(doc.book))throw new Error("FREE_ACTIVE_BOOK_LIMIT");
    }
    const billable=plan.premium||existingPayroll?0:delta;
    charge+=billable;
    results.push({id:doc.id,units,priorPeak,peak:Math.max(units,priorPeak),charge:billable});
  }
  if(!plan.premium&&charge>0){
    if(currentDay+charge>plan.dailyLimit)throw new Error("DAILY_LIMIT");
    if(currentMonth+charge>plan.monthlyLimit)throw new Error("MONTHLY_LIMIT");
  }
  return {plan,charged:charge,dayUnits:currentDay+charge,monthUnits:currentMonth+charge,results,...periodKeys(serverNow)};
}
export function chooseReceiptBrand(plan,appBrand,storedBrand,{historical=false}={}){
  return historical?storedBrand:plan.customBrand?storedBrand:appBrand;
}
/** active book selection is a server operation; read/pay/restore never call this. */
export function allowNewActiveBook(plan,activeCount){
  return plan.premium||integer(activeCount)<plan.activeBookLimit;
}
