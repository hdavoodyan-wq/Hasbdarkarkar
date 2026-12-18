package ir.hesabyar.worker;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.PluginCall;

public class MainActivity extends BridgeActivity {
    private static final int CREDENTIAL_REQUEST=17391;
    private static final String LOCK_PREF="karban_lock";
    private long pausedAt=-1;
    private boolean firstResume=true, credentialPending=false, locked=false, returningFromCredential=false;
    private PluginCall configureCall;
    private int requestedDelay;
    private LinearLayout cover;
    private TextView lockMessage;

    @Override public void onCreate(Bundle state) {
        registerPlugin(BackupDocumentPlugin.class);
        registerPlugin(KarbanPrintPlugin.class);
        registerPlugin(LocalNotificationsPlugin.class);
        registerPlugin(DeviceLockPlugin.class);
        registerPlugin(IntegrityPlugin.class);
        registerPlugin(AutoBackupPlugin.class);
        registerPlugin(KarbanBillingPlugin.class);
        super.onCreate(state);
        WebView web=getBridge().getWebView();
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowFileAccessFromFileURLs(false);
        web.getSettings().setAllowUniversalAccessFromFileURLs(false);
        web.getSettings().setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        WebView.setWebContentsDebuggingEnabled(false);
        updateWindowSecurity();
        if(lockDelay()!=-2) showCover();
        // An unexpected signature is a warning, not a destructive action. Offline
        // access and exports remain available; paid operations stay unavailable.
        String integrity=IntegrityPlugin.status(this);
        if(!BuildConfig.DEBUG && !"verified".equals(integrity)){
            new androidx.appcompat.app.AlertDialog.Builder(this)
                .setTitle("اعتبار نسخه کاربان")
                .setMessage("امضای این نسخه تأیید نشد. برای خرید یا به‌روزرسانی از نسخه رسمی استفاده کنید. داده‌ها و دریافت پشتیبان بدون محدودیت باقی می‌مانند.")
                .setPositiveButton("ادامه آفلاین",null).show();
        }
        getOnBackPressedDispatcher().addCallback(this,new OnBackPressedCallback(true){
            @Override public void handleOnBackPressed(){
                if(locked||credentialPending){moveTaskToBack(true);return;}
                getBridge().getWebView().evaluateJavascript(
                        "(()=>{const d=[...document.querySelectorAll('dialog[open]')].pop();if(d){if(typeof d.requestClose==='function')d.requestClose();else if(d.dispatchEvent(new Event('cancel',{cancelable:true})))d.close();return true;}const h=location.hash;if(h&&h!=='#home'){location.hash='home';return true}return false})()",
                        handled->{if(!"true".equals(handled))moveTaskToBack(true);});
            }
        });
    }
    private SharedPreferences lockPrefs(){return getSharedPreferences(LOCK_PREF,MODE_PRIVATE);}
    int lockDelay(){return lockPrefs().getInt("delay",-2);}
    private void updateWindowSecurity(){
        if(lockDelay()!=-2)getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
    }
    private void showCover(){
        locked=true;
        if(cover!=null)return;
        WebView web=getBridge().getWebView();
        web.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        web.setVisibility(View.INVISIBLE);
        cover=new LinearLayout(this);
        cover.setOrientation(LinearLayout.VERTICAL);
        cover.setGravity(Gravity.CENTER);
        cover.setPadding(32,32,32,32);
        cover.setBackgroundColor(Color.rgb(250,246,255));
        cover.setClickable(true);
        cover.setFocusable(true);
        lockMessage=new TextView(this);
        lockMessage.setText("کاربان قفل است");
        lockMessage.setTextColor(Color.rgb(52,39,79));
        lockMessage.setTextSize(21);
        lockMessage.setGravity(Gravity.CENTER);
        Button retry=new Button(this);retry.setText("باز کردن با رمز دستگاه");
        retry.setOnClickListener(v->authenticate());
        Button exit=new Button(this);exit.setText("خروج"); exit.setOnClickListener(v->moveTaskToBack(true));
        cover.addView(lockMessage);cover.addView(retry);cover.addView(exit);
        addContentView(cover,new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.MATCH_PARENT));
        cover.requestFocus();
    }
    private void hideCover(){
        locked=false;
        if(cover!=null){
            ((ViewGroup)cover.getParent()).removeView(cover);cover=null;lockMessage=null;
        }
        WebView web=getBridge().getWebView();
        web.setVisibility(View.VISIBLE);
        web.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_AUTO);
    }
    private boolean authenticate(){
        if(credentialPending)return false;
        KeyguardManager manager=getSystemService(KeyguardManager.class);
        Intent intent=manager==null||!manager.isDeviceSecure()?null:manager.createConfirmDeviceCredentialIntent("کاربان","برای دسترسی به اطلاعات احراز هویت کنید.");
        if(intent==null){
            if(lockMessage!=null)lockMessage.setText("رمز دستگاه در دسترس نیست؛ اطلاعات را پاک نکنید.");
            return false;
        }
        credentialPending=true;
        try{startActivityForResult(intent,CREDENTIAL_REQUEST);return true;}
        catch(Exception ex){credentialPending=false;return false;}
    }
    void configureLock(int delay,PluginCall call){
        if(credentialPending||locked||configureCall!=null){call.reject("Authentication busy");return;}
        if(delay==lockDelay()){call.resolve();return;}
        configureCall=call;requestedDelay=delay;showCover();
        if(!authenticate()){
            configureCall=null;hideCover();call.reject("Device credential unavailable");
        }
    }
    @Override public void onResume(){
        super.onResume();
        if(credentialPending)return;
        if(returningFromCredential){returningFromCredential=false;firstResume=false;return;}
        int delay=lockDelay();
        boolean required=delay!=-2&&(locked||firstResume||(delay>=0&&pausedAt>=0&&SystemClock.elapsedRealtime()-pausedAt>=delay));
        firstResume=false;
        if(required){showCover();authenticate();}
        else if(locked)hideCover();
    }
    @Override public void onPause(){
        super.onPause();
        if(!credentialPending)pausedAt=SystemClock.elapsedRealtime();
    }
    @Override protected void onActivityResult(int requestCode,int resultCode,Intent data){
        super.onActivityResult(requestCode,resultCode,data);
        if(requestCode!=CREDENTIAL_REQUEST)return;
        credentialPending=false;returningFromCredential=true;
        PluginCall call=configureCall;configureCall=null;
        if(resultCode==Activity.RESULT_OK){
            if(call!=null){
                if(!lockPrefs().edit().putInt("delay",requestedDelay).commit())call.reject("Lock setting not saved");
                else call.resolve();
            }
            firstResume=false;pausedAt=SystemClock.elapsedRealtime();updateWindowSecurity();hideCover();
            // The ensuing onResume belongs to the authentication result, not a new background event.
            pausedAt=-1;
        }else if(call!=null){
            // Failed settings change leaves the previous setting unchanged.
            if(lockDelay()==-2)hideCover();
            else {showCover(); if(lockMessage!=null)lockMessage.setText("احراز هویت انجام نشد.");}
            call.reject("Authentication cancelled");
        }else{
            showCover();if(lockMessage!=null)lockMessage.setText("احراز هویت انجام نشد؛ برای تلاش دوباره لمس کنید.");
        }
    }
}
