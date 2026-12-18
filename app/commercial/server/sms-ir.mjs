// Server-only transport. No credentials in the client or source control.
// An actual send requires explicit server provisioning and approved template.
export function normalizeIranMobile(input){
  if(typeof input!=="string")throw new Error("INVALID_MOBILE");
  const s=input.trim().replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)%16)).replace(/[\s-]/g,"");
  const n=s.replace(/^(?:\+98|0098|98)(?=9)/,"0");
  if(!/^09[0-9]{9}$/.test(n))throw new Error("INVALID_MOBILE");
  return n;
}
export function createSmsIrSender({enabled=false,apiKey,templateId,fetcher=globalThis.fetch}={}){
  if(!enabled)return async()=>{throw new Error("SMS_NOT_ENABLED")};
  if(typeof apiKey!=="string"||!apiKey.trim()||!Number.isSafeInteger(templateId)||templateId<1)throw new Error("SMS_NOT_CONFIGURED");
  return async({mobile,code})=>{
    if(typeof code!=="string"||!/^\d{6}$/.test(code))throw new Error("INVALID_OTP");
    const target=normalizeIranMobile(mobile);
    let response, body;
    try{
      response=await fetcher("https://api.sms.ir/v1/send/verify",{
        method:"POST",redirect:"error",signal:AbortSignal.timeout(10000),
        headers:{"Content-Type":"application/json","Accept":"application/json","x-api-key":apiKey},
        body:JSON.stringify({mobile:target,templateId,parameters:[{name:"CODE",value:code}]})
      });
      if(!response.ok)throw Error();
      body=await response.json();
    }catch{throw new Error("SMS_PROVIDER_UNAVAILABLE")}
    if(body?.status!==1)throw new Error("SMS_PROVIDER_REJECTED");
    // Do not return or log provider response (it may contain sensitive details).
    return {accepted:true};
  };
}
