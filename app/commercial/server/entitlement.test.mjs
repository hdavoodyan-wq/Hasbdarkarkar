import {test} from "node:test";
import assert from "node:assert/strict";
import {decideBatch,entitlement,initialTrialEndsAt,periodKeys,chooseReceiptBrand,workUnits} from "./entitlement.mjs";
import {createSmsIrSender,normalizeIranMobile} from "./sms-ir.mjs";
const verifiedAt="2026-12-01T10:00:00Z";
const account={verifiedAt,trialEndsAt:initialTrialEndsAt(verifiedAt),freeBookIds:["b"]};
const now="2026-12-18T12:00:00Z", usage={dayUnits:0,monthUnits:0};
const worker=(id,extra={})=>({doc:{id,book:"b",kind:"work",values:{mode:"daily",...extra}},partyType:"worker"});
const group=(id,men,women=0)=>({doc:{id,book:"b",kind:"work",values:{mode:"daily",kbCount_men:String(men),kbCount_women:String(women),kbCount_youngMen:"0",kbCount_youngWomen:"0",groupFee:"30000"}},partyType:"group"});
const run=(items,over={})=>decideBatch({account,serverNow:now,usage,items,...over});
test("14 days trial, boundary and paid expiry are server timestamps",()=>{
  assert.equal(entitlement(account,"2026-12-15T09:59:59Z").state,"trial");
  assert.equal(entitlement(account,"2026-12-15T10:00:00Z").state,"free");
  assert.equal(run([group("g",20)],{serverNow:"2026-12-12T10:00:00Z"}).charged,0);
  assert.equal(entitlement({...account,verifiedPaidUntil:"2027-01-01"},now).state,"professional");
});
test("group of 10 / 20 and mixed categories cannot bypass quota",()=>{
  assert.throws(()=>run([group("g",10)]),/DAILY_LIMIT/);
  assert.throws(()=>run([group("g",20)]),/DAILY_LIMIT/);
  assert.equal(workUnits(group("g",5,3).doc,"group"),8);
  assert.equal(run([group("g",2,1)]).charged,3);
  assert.throws(()=>run([group("g",2,1),worker("w")]),/DAILY_LIMIT/);
  assert.throws(()=>run([group("g",2)],{usage:{dayUnits:0,monthUnits:29}}),/MONTHLY_LIMIT/);
});
test("reversal, repayment, same-size verified correction and increased count",()=>{
  assert.equal(run([{doc:{id:"p",kind:"payment",book:"old"}},{doc:{id:"r",kind:"reverse",book:"old"}}],{usage:{dayUnits:3,monthUnits:30}}).charged,0);
  assert.equal(run([{...group("g",10),verifiedCorrection:true,priorPeak:10}],{usage:{dayUnits:3,monthUnits:30}}).charged,0);
  assert.equal(run([{...group("g",11),verifiedCorrection:true,priorPeak:10}]).charged,1);
  assert.throws(()=>run([{...group("g",10),priorPeak:10}]),/INVALID_CORRECTION_CREDIT/);
});
test("free book limit and no new monthly payroll; old obligations permitted",()=>{
  assert.throws(()=>run([{...worker("w"),doc:{...worker("w").doc,book:"old"}}]),/FREE_ACTIVE_BOOK_LIMIT/);
  assert.throws(()=>run([worker("w",{mode:"monthly"})]),/MONTHLY_PAYROLL_REQUIRES_PRO/);
  assert.equal(run([{...worker("w",{mode:"monthly"}),existingPayrollObligation:true}]).charged,0);
});
test("Iranian calendar quota boundary and brand history",()=>{
  assert.notEqual(periodKeys("2026-12-20T20:29:59Z").day,periodKeys("2026-12-20T20:30:00Z").day);
  const plan=entitlement(account,now);
  assert.equal(chooseReceiptBrand(plan,"karban","custom"),"karban");
  assert.equal(chooseReceiptBrand(plan,"karban","custom",{historical:true}),"custom");
});
test("SMS adapter stays disabled; mock only; Persian number",async()=>{
  assert.equal(normalizeIranMobile("+۹۸۹۱۲۳۴۵۶۷۸۹"),"09123456789");
  await assert.rejects(createSmsIrSender()({mobile:"09123456789",code:"012345"}),/NOT_ENABLED/);
  let request=null;
  const send=createSmsIrSender({enabled:true,apiKey:"fake-test-key",templateId:123,fetcher:async(url,options)=>{
    request={url,body:JSON.parse(options.body)};return {ok:true,json:async()=>({status:1})};
  }});
  assert.deepEqual(await send({mobile:"09123456789",code:"012345"}),{accepted:true});
  assert.equal(request.body.parameters[0].value,"012345");
  assert.equal(request.url,"https://api.sms.ir/v1/send/verify");
});
