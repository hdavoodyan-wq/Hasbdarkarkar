package ir.hesabyar.worker;

import android.app.job.JobScheduler;
import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;

@CapacitorPlugin(name="KarbanAutoBackup")
public class AutoBackupPlugin extends Plugin {
    private JSObject state(){
        Context c=getContext();
        SharedPreferences prefs=AutoBackup.prefs(c);
        JobScheduler scheduler=c.getSystemService(JobScheduler.class);
        JSArray copies=new JSArray();
        for(File f:AutoBackup.files(c))copies.put(f.getName());
        JSObject result=new JSObject();
        result.put("enabled",prefs.getBoolean("enabled",false));
        result.put("scheduled",scheduler!=null&&scheduler.getPendingJob(AutoBackupJob.ID)!=null);
        result.put("failed",prefs.getBoolean("failed",false));
        result.put("last",prefs.getLong("last",0));
        result.put("copies",copies);
        return result;
    }
    @PluginMethod public void status(PluginCall call){call.resolve(state());}
    @PluginMethod public void configure(PluginCall call){
        boolean enable=Boolean.TRUE.equals(call.getBoolean("enabled"));
        SharedPreferences prefs=AutoBackup.prefs(getContext());
        if(!prefs.edit().putBoolean("enabled",enable).commit()){call.reject("Backup setting not saved");return;}
        if(enable&&!AutoBackupJob.schedule(getContext())){
            prefs.edit().putBoolean("enabled",false).commit();call.reject("Backup scheduling failed");return;
        }
        if(!enable)AutoBackupJob.cancel(getContext());
        call.resolve(state());
    }
    @PluginMethod public void create(PluginCall call){
        new Thread(()->{
            try{AutoBackup.create(getContext());call.resolve(state());}
            catch(Exception e){AutoBackup.prefs(getContext()).edit().putBoolean("failed",true).apply();call.reject("Automatic backup failed");}
        },"karban-backup-now").start();
    }
    @PluginMethod public void read(PluginCall call){
        new Thread(()->{
            try{JSObject result=new JSObject();result.put("snapshot",AutoBackup.read(getContext(),call.getString("id")));call.resolve(result);}
            catch(Exception e){call.reject("Backup could not be read");}
        },"karban-backup-read").start();
    }
}
