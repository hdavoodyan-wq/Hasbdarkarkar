package ir.hesabyar.worker;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;

public class AutoBackupJob extends JobService {
    static final int ID=0x4b4201;
    private volatile JobParameters active;
    static boolean schedule(Context c){
        JobScheduler scheduler=c.getSystemService(JobScheduler.class);
        if(scheduler==null)return false;
        JobInfo.Builder job=new JobInfo.Builder(ID,new ComponentName(c,AutoBackupJob.class))
                .setPeriodic(24L*60*60*1000,3L*60*60*1000).setPersisted(true);
        if(android.os.Build.VERSION.SDK_INT>=26)job.setRequiresBatteryNotLow(true).setRequiresStorageNotLow(true);
        return scheduler.schedule(job.build())==JobScheduler.RESULT_SUCCESS;
    }
    static void cancel(Context c){
        JobScheduler scheduler=c.getSystemService(JobScheduler.class);
        if(scheduler!=null)scheduler.cancel(ID);
    }
    @Override public boolean onStartJob(JobParameters p){
        if(!AutoBackup.prefs(this).getBoolean("enabled",false))return false;
        active=p;
        new Thread(()->{
            boolean retry=false;
            try{AutoBackup.create(getApplicationContext());}
            catch(Exception e){AutoBackup.prefs(this).edit().putBoolean("failed",true).apply();retry=true;}
            final boolean again=retry;
            new android.os.Handler(getMainLooper()).post(()->{if(active==p){active=null;jobFinished(p,again);}});
        },"karban-autobackup").start();
        return true;
    }
    @Override public boolean onStopJob(JobParameters p){active=null;return true;}
}
