package ir.hesabyar.worker;

import android.Manifest;
import android.os.Build;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONObject;

@CapacitorPlugin(name="LocalNotifications",permissions={
    @Permission(alias="display",strings={Manifest.permission.POST_NOTIFICATIONS})
})
public class LocalNotificationsPlugin extends Plugin {
    private void respond(PluginCall call) {
        JSObject result = new JSObject(); result.put("display",ReminderReceiver.allowed(getContext())?"granted":"denied");
        call.resolve(result);
    }
    @PluginMethod public void requestPermissions(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && !ReminderReceiver.allowed(getContext()))
            requestPermissionForAlias("display",call,"permissionResult");
        else respond(call);
    }
    @PermissionCallback private void permissionResult(PluginCall call) { respond(call); }
    @PluginMethod public void checkPermissions(PluginCall call) { respond(call); }
    @PluginMethod public void schedule(PluginCall call) {
        if (!ReminderReceiver.allowed(getContext())) { call.reject("Notification permission denied"); return; }
        try {
            JSArray items=call.getArray("notifications");
            if (items == null || items.length()!=1) throw new IllegalArgumentException("One reminder required");
            JSONObject item=items.getJSONObject(0);
            int id=item.getInt("id");
            String date=item.getJSONObject("schedule").getString("at");
            // ISO-8601 Date serialization has fixed UTC form from JS, including milliseconds.
            java.text.SimpleDateFormat parser = new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",java.util.Locale.US);
            parser.setTimeZone(java.util.TimeZone.getTimeZone("UTC")); parser.setLenient(false);
            java.text.ParsePosition pos=new java.text.ParsePosition(0);
            java.util.Date parsed=parser.parse(date,pos);
            if(parsed==null||pos.getIndex()!=date.length()||id<0||parsed.getTime()<=System.currentTimeMillis())throw new IllegalArgumentException("Invalid reminder");
            ReminderReceiver.schedule(getContext(),id,parsed.getTime());
            JSObject result=new JSObject(); result.put("notifications",items); call.resolve(result);
        } catch(Exception ex){call.reject("Reminder could not be scheduled");}
    }
    @PluginMethod public void cancel(PluginCall call){
        try {
            JSArray items=call.getArray("notifications");
            if(items==null||items.length()>1000)throw new IllegalArgumentException("Invalid reminders");
            for(int i=0;i<items.length();i++)ReminderReceiver.cancel(getContext(),items.getJSONObject(i).getInt("id"));
            call.resolve();
        }catch(Exception ex){call.reject("Reminder could not be cancelled");}
    }
}
