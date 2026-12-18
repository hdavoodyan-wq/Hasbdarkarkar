// Server-only authentication contract using PostgreSQL. No endpoints publicly
// exposed here; an approved HTTPS deployment and private credentials required.
import {createHmac,randomInt,randomUUID,randomBytes,timingSafeEqual} from "node:crypto";
import {normalizeIranMobile} from "./sms-ir.mjs";
import {initialTrialEndsAt} from "./entitlement.mjs";
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const tokenPattern=/^[A-Za-z0-9_-]{43}$/;
const DAY=86400000;
export function createAuth({pool,secret,sendSms,enabled=false,dailySmsLimit=100}){
  if(!enabled)throw Error("AUTH_NOT_ENABLED");
  if(!Buffer.isBuffer(secret)||secret.length<32||!pool||typeof sendSms!=="function"||
     !Number.isSafeInteger(dailySmsLimit)||dailySmsLimit<1)throw Error("AUTH_NOT_CONFIGURED");
  const mac=(purpose,...parts)=>createHmac("sha256",secret).update(JSON.stringify([purpose,...parts])).digest("hex");
  const randomToken=()=>randomBytes(32).toString("base64url");
  const same=(a,b)=>typeof a==="string"&&typeof b==="string"&&a.length===64&&b.length===64&&timingSafeEqual(Buffer.from(a,"hex"),Buffer.from(b,"hex"));
  async function transaction(fn){
    const c=await pool.connect();
    try{await c.query("BEGIN");const r=await fn(c);await c.query("COMMIT");return r}
    catch(e){try{await c.query("ROLLBACK")}catch{}throw e}finally{c.release()}
  }
  async function serverTime(c){return new Date((await c.query("SELECT clock_timestamp() AS ts")).rows[0].ts)}
  async function bucket(c,key,cap,now,windowMs){
    const slice=Math.floor(now.getTime()/windowMs);
    const expiry=new Date((slice+1)*windowMs);
    const r=await c.query(`INSERT INTO davion_auth.rate_bucket(bucket,hits,expires_at) VALUES($1,1,$2)
      ON CONFLICT(bucket) DO UPDATE SET hits=davion_auth.rate_bucket.hits+1
      WHERE davion_auth.rate_bucket.hits<$3 RETURNING hits`,[key+":"+slice,expiry,cap]);
    return r.rowCount===1;
  }
  // trusted IP from ingress, not a user-provided X-Forwarded-For value.
  function ipKey(ip){if(typeof ip!=="string"||ip.length<2||ip.length>80)throw Error("INVALID_ORIGIN");return mac("ip",ip)}
  async function issueOtp({mobile,ip}){
    const normalized=normalizeIranMobile(mobile), phone=mac("phone",normalized), origin=ipKey(ip);
    const id=randomUUID(),code=String(randomInt(1000000)).padStart(6,"0");
    const reserved=await transaction(async c=>{
      await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",["otp:"+phone]);
      const now=await serverTime(c);
      const recent=(await c.query("SELECT created_at FROM davion_auth.otp WHERE phone_hash=$1 ORDER BY created_at DESC LIMIT 1",[phone])).rows[0];
      if(recent&&now-new Date(recent.created_at)<60000)return false;
      if(!await bucket(c,"send-phone:"+phone,5,now,DAY))return false;
      if(!await bucket(c,"send-ip:"+origin,30,now,DAY))return false;
      if(!await bucket(c,"send-global",dailySmsLimit,now,DAY))return false;
      await c.query("UPDATE davion_auth.otp SET state='superseded' WHERE phone_hash=$1 AND state IN ('pending','sent')",[phone]);
      await c.query("INSERT INTO davion_auth.otp(id,phone_hash,phone_last4,code_mac,state,created_at,expires_at) VALUES($1,$2,$3,$4,'pending',$5,$6)",
        [id,phone,normalized.slice(-4),mac("otp",id,phone,code),now,new Date(now.getTime()+180000)]);
      return true;
    });
    if(!reserved)throw Error("TRY_LATER");
    // Reserve limits before sending; no auto retries or duplicate/missed refund.
    // Unknown timeout may have sent: keep the cooldown and do not send again.
    try{
      await sendSms({mobile:normalized,code});
      await transaction(c=>c.query("UPDATE davion_auth.otp SET state='sent' WHERE id=$1 AND state='pending' AND expires_at>clock_timestamp()",[id]));
      return {challengeId:id,expiresInSeconds:180,retryAfterSeconds:60};
    }catch{
      await transaction(c=>c.query("UPDATE davion_auth.otp SET state='failed' WHERE id=$1 AND state='pending'",[id]));
      throw Error("SMS_UNAVAILABLE");
    }
  }
  async function verifyOtp({challengeId,code,ip}){
    if(!uuid.test(challengeId)||typeof code!=="string"||!/^\d{6}$/.test(code))throw Error("INVALID_OTP");
    const origin=ipKey(ip);
    const result=await transaction(async c=>{
      const now=await serverTime(c);
      if(!await bucket(c,"verify-ip:"+origin,80,now,DAY))return null;
      const row=(await c.query("SELECT * FROM davion_auth.otp WHERE id=$1 FOR UPDATE",[challengeId])).rows[0];
      if(!row||row.state!=="sent"||new Date(row.expires_at)<=now||row.attempts>=5)return null;
      if(!await bucket(c,"verify-phone:"+row.phone_hash,20,now,DAY))return null;
      await c.query("UPDATE davion_auth.otp SET attempts=attempts+1 WHERE id=$1",[challengeId]);
      if(!same(row.code_mac,mac("otp",challengeId,row.phone_hash,code)))return null; // commit failure attempt
      await c.query("UPDATE davion_auth.otp SET state='used' WHERE id=$1",[challengeId]);
      const identity=(await c.query(`INSERT INTO davion_auth.identities(id,phone_hash,phone_last4,verified_at)
        VALUES($1,$2,$3,$4) ON CONFLICT(phone_hash) DO UPDATE SET phone_last4=EXCLUDED.phone_last4
        RETURNING id,verified_at`,[randomUUID(),row.phone_hash,row.phone_last4,now])).rows[0];
      const policy=(await c.query("SELECT trial_days FROM karban_commercial.policy WHERE singleton=true")).rows[0];
      if(!policy)throw Error("POLICY_UNAVAILABLE");
      // Trial initialized only on first successfully verified phone, never reset by login.
      const first=new Date(identity.verified_at);
      await c.query(`INSERT INTO karban_commercial.accounts(account_id,verified_at,trial_ends_at)
        VALUES($1,$2,$3) ON CONFLICT(account_id) DO NOTHING`,[identity.id,first,initialTrialEndsAt(first,{trialDays:policy.trial_days,dailyUnits:3,monthlyUnits:30,activeBooks:1})]);
      const access=randomToken(),refresh=randomToken();
      await c.query(`INSERT INTO davion_auth.sessions(id,identity_id,product,access_hash,refresh_hash,created_at,access_expires_at,refresh_expires_at,absolute_expires_at)
        VALUES($1,$2,'karban',$3,$4,$5,$6,$7,$8)`,
        [randomUUID(),identity.id,mac("access",access),mac("refresh",refresh),now,new Date(+now+900000),new Date(+now+90*DAY),new Date(+now+365*DAY)]);
      return {accessToken:access,refreshToken:refresh,expiresInSeconds:900,phoneLast4:row.phone_last4};
    });
    if(!result)throw Error("INVALID_OR_EXPIRED_CODE");
    return result;
  }
  async function authenticate(access){
    if(typeof access!=="string"||!tokenPattern.test(access))throw Error("AUTH_REQUIRED");
    return transaction(async c=>{
      const s=(await c.query(`SELECT identity_id FROM davion_auth.sessions WHERE access_hash=$1 AND product='karban'
        AND revoked_at IS NULL AND access_expires_at>clock_timestamp() AND absolute_expires_at>clock_timestamp()`,[mac("access",access)])).rows[0];
      if(!s)throw Error("AUTH_REQUIRED");
      return {accountId:s.identity_id,verified:true};
    });
  }
  async function refreshSession(refresh){
    if(typeof refresh!=="string"||!tokenPattern.test(refresh))throw Error("AUTH_REQUIRED");
    const result=await transaction(async c=>{
      const row=(await c.query("SELECT * FROM davion_auth.sessions WHERE refresh_hash=$1 AND product='karban' FOR UPDATE",[mac("refresh",refresh)])).rows[0];
      const now=await serverTime(c);
      if(!row||row.revoked_at||new Date(row.refresh_expires_at)<=now||new Date(row.absolute_expires_at)<=now)return null;
      const access=randomToken(),next=randomToken(),end=+new Date(row.absolute_expires_at);
      await c.query("UPDATE davion_auth.sessions SET access_hash=$1,refresh_hash=$2,access_expires_at=$3,refresh_expires_at=$4 WHERE id=$5",
        [mac("access",access),mac("refresh",next),new Date(Math.min(+now+900000,end)),new Date(Math.min(+now+90*DAY,end)),row.id]);
      return {accessToken:access,refreshToken:next,expiresInSeconds:Math.max(0,Math.min(900,Math.floor((end-+now)/1000)))};
    });
    if(!result)throw Error("AUTH_REQUIRED");return result;
  }
  async function revoke(access){
    if(typeof access!=="string"||!tokenPattern.test(access))throw Error("AUTH_REQUIRED");
    await transaction(c=>c.query("UPDATE davion_auth.sessions SET revoked_at=clock_timestamp() WHERE access_hash=$1 AND revoked_at IS NULL",[mac("access",access)]));
  }
  return {issueOtp,verifyOtp,authenticate,refreshSession,revoke};
}
