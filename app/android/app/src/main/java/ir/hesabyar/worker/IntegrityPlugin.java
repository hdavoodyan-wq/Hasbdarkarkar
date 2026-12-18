package ir.hesabyar.worker;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name="KarbanIntegrity")
public class IntegrityPlugin extends Plugin {
    static String status(Context context) {
        if (BuildConfig.DEBUG) return "qa";
        String expected=BuildConfig.EXPECTED_SIGNER_SHA256;
        if(!expected.matches("[0-9a-f]{64}"))return "unconfigured";
        try {
            PackageManager pm=context.getPackageManager();
            PackageInfo info;
            Signature[] signatures;
            if(Build.VERSION.SDK_INT>=28){
                info=pm.getPackageInfo(context.getPackageName(),PackageManager.GET_SIGNING_CERTIFICATES);
                signatures=info.signingInfo==null?null:info.signingInfo.getApkContentsSigners();
            }else{
                info=pm.getPackageInfo(context.getPackageName(),PackageManager.GET_SIGNATURES);
                signatures=info.signatures;
            }
            if(signatures==null||signatures.length!=1)return "mismatch";
            byte[] fingerprint=MessageDigest.getInstance("SHA-256").digest(signatures[0].toByteArray());
            StringBuilder hex=new StringBuilder(64);
            for(byte b:fingerprint)hex.append(String.format(java.util.Locale.ROOT,"%02x",b&0xff));
            return MessageDigest.isEqual(hex.toString().getBytes(StandardCharsets.US_ASCII),
                    expected.getBytes(StandardCharsets.US_ASCII))?"verified":"mismatch";
        }catch(Exception e){return "unavailable";}
    }
    @PluginMethod public void status(PluginCall call){
        JSObject result=new JSObject(); result.put("state",status(getContext()));
        result.put("packageName",getContext().getPackageName()); call.resolve(result);
    }
}
