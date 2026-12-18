// Adapter for a future approved Node HTTPS service; no listener or external calls
// are started by importing this file. Only mount behind verified TLS ingress.
function response(res,status,payload){
  res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
  res.end(JSON.stringify(payload));
}
async function body(req){
  if(!/^application\/json(?:;|$)/i.test(req.headers["content-type"]??""))throw Error("INVALID_REQUEST");
  const chunks=[];let total=0;
  for await(const chunk of req){
    total+=chunk.length;
    if(total>4096)throw Error("INVALID_REQUEST");
    chunks.push(chunk);
  }
  const value=JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if(!value||typeof value!=="object"||Array.isArray(value))throw Error("INVALID_REQUEST");
  return value;
}
const bearer=req=>{
  const match=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??"");
  if(!match)throw Error("AUTH_REQUIRED");return match[1];
};
export function createAuthHandler({auth,secureRequest,clientIp}){
  if(!auth||typeof secureRequest!=="function"||typeof clientIp!=="function")throw Error("INGRESS_NOT_CONFIGURED");
  return async(req,res)=>{
    const routes=new Set(["/v1/karban/auth/request","/v1/karban/auth/verify","/v1/karban/auth/refresh","/v1/karban/auth/logout","/v1/karban/auth/me"]);
    const path=(req.url??"").split("?")[0];
    if(!routes.has(path)){response(res,404,{error:"NOT_FOUND"});return}
    try{
      if(!secureRequest(req))throw Error("TLS_REQUIRED");
      if(path.endsWith("/me")){
        if(req.method!=="GET")throw Error("METHOD_NOT_ALLOWED");
        await auth.authenticate(bearer(req));
        response(res,200,{authenticated:true});return;
      }
      if(req.method!=="POST")throw Error("METHOD_NOT_ALLOWED");
      if(path.endsWith("/logout")){
        await auth.revoke(bearer(req));response(res,200,{ok:true});return;
      }
      const payload=await body(req);
      // The service chooses product and trust boundary. No user-supplied plan,
      // account id, destination provider URL, timestamp or IP address is honored.
      if(path.endsWith("/request")){
        response(res,200,await auth.issueOtp({mobile:payload.mobile,ip:clientIp(req)}));return;
      }
      if(path.endsWith("/verify")){
        response(res,200,await auth.verifyOtp({challengeId:payload.challengeId,code:payload.code,ip:clientIp(req)}));return;
      }
      response(res,200,await auth.refreshSession(payload.refreshToken));
    }catch(e){
      const statuses={INVALID_REQUEST:400,INVALID_MOBILE:400,INVALID_OTP:400,INVALID_OR_EXPIRED_CODE:401,AUTH_REQUIRED:401,TRY_LATER:429,SMS_UNAVAILABLE:503,TLS_REQUIRED:403,METHOD_NOT_ALLOWED:405};
      const status=statuses[e?.message]??(e instanceof SyntaxError?400:503);
      response(res,status,{error:statuses[e?.message]?e.message:status===400?"INVALID_REQUEST":"SERVICE_UNAVAILABLE"});
    }
  };
}
