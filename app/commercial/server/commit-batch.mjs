import {createHash} from "node:crypto";
import {decideBatch,periodKeys} from "./entitlement.mjs";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// This is not a public route. The endpoint must authenticate the account and
// obtain requestBytes from the exact submitted body, not a client digest.
// The ledger adapter must validate document type, ownership, amounts, root
// lineage, one replacement, payroll status, and write in this transaction.
export async function commitCommercialBatch({pool,auth,requestId,requestBytes,validateLedger,appendLedger}){
  if(!auth?.verified||!uuid.test(auth.accountId)||!uuid.test(requestId))throw Error("AUTH_REQUIRED");
  if(!Buffer.isBuffer(requestBytes)||requestBytes.length>20*1024*1024)throw Error("INVALID_REQUEST");
  const digest=createHash("sha256").update(requestBytes).digest("hex");
  const c=await pool.connect();
  try{
    await c.query("BEGIN");
    const id=auth.accountId;
    // Lock account first; serializes all device/batch usage for this account.
    const a=(await c.query("SELECT *, now() AS server_now FROM karban_commercial.accounts WHERE account_id=$1 FOR UPDATE",[id])).rows[0];
    if(!a)throw Error("AUTH_REQUIRED");
    const replay=(await c.query("SELECT request_digest,result FROM karban_commercial.operation_batches WHERE account_id=$1 AND request_id=$2",[id,requestId])).rows[0];
    if(replay){
      if(replay.request_digest!==digest)throw Error("IDEMPOTENCY_CONFLICT");
      await c.query("COMMIT");return replay.result;
    }
    const serverNow=new Date(a.server_now).toISOString();
    const keys=periodKeys(serverNow);
    const p=(await c.query("SELECT * FROM karban_commercial.policy WHERE singleton=true")).rows[0];
    if(!p)throw Error("POLICY_UNAVAILABLE");
    const policy={trialDays:p.trial_days,dailyUnits:p.daily_units,monthlyUnits:p.monthly_units,activeBooks:p.active_books};
    const account={verifiedAt:new Date(a.verified_at).toISOString(),trialEndsAt:new Date(a.trial_ends_at).toISOString(),verifiedPaidUntil:a.verified_paid_until==null?null:new Date(a.verified_paid_until).toISOString(),freeBookIds:a.free_book_ids};
    const usageRows=(await c.query("SELECT period_type,units FROM karban_commercial.usage WHERE account_id=$1 AND ((period_type='day' AND period_key=$2) OR (period_type='month' AND period_key=$3))",[id,keys.day,keys.month])).rows;
    const usage={dayUnits:0,monthUnits:0};
    for(const row of usageRows)usage[row.period_type+"Units"]=row.units;
    // Callback MUST inspect the authoritative account directory and historical
    // ledger. It may read but must never commit outside this transaction.
    const items=await validateLedger(c,{accountId:id,requestBytes,serverNow});
    const result=decideBatch({account,serverNow,policy,usage,items});
    // Append canonical accounting records and license usage atomically.
    await appendLedger(c,{accountId:id,items,result});
    for(let i=0;i<items.length;i++){
      const {doc,rootId}=items[i];
      if(doc.kind!=="work")continue;
      const r=result.results[i];
      await c.query("INSERT INTO karban_commercial.work_lineage(account_id,book_id,document_id,root_id,peak_units,charge) VALUES($1,$2,$3,$4,$5,$6)",
        [id,doc.book,doc.id,rootId??doc.id,r.peak,r.charge]);
    }
    if(result.charged>0){
      for(const [type,key,units] of [["day",keys.day,result.dayUnits],["month",keys.month,result.monthUnits]]){
        await c.query("INSERT INTO karban_commercial.usage(account_id,period_type,period_key,units) VALUES($1,$2,$3,$4) ON CONFLICT(account_id,period_type,period_key) DO UPDATE SET units=excluded.units",[id,type,key,units]);
      }
    }
    await c.query("INSERT INTO karban_commercial.operation_batches(account_id,request_id,request_digest,result) VALUES($1,$2,$3,$4::jsonb)",[id,requestId,digest,JSON.stringify(result)]);
    await c.query("COMMIT");return result;
  }catch(e){try{await c.query("ROLLBACK")}catch{}throw e;}finally{c.release();}
}
