package ir.hesabyar.worker;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

public class ReminderReceiver extends BroadcastReceiver {
    static final String CHANNEL = "karban_reminder";
    static final String ACTION = "ir.hesabyar.worker.REMINDER";
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("karban_reminders", Context.MODE_PRIVATE); }
    static boolean allowed(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        return nm != null && nm.areNotificationsEnabled() && (Build.VERSION.SDK_INT < 33
                || c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED);
    }
    static PendingIntent alarmIntent(Context c, int id) {
        return PendingIntent.getBroadcast(c,id,new Intent(c,ReminderReceiver.class).setAction(ACTION).putExtra("id",id),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    static void schedule(Context c, int id, long at) {
        AlarmManager manager = c.getSystemService(AlarmManager.class);
        if (manager == null) throw new IllegalStateException("Alarm service unavailable");
        // Inexact by design: no special exact-alarm permission and may be delayed by Android.
        manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,Math.max(at,System.currentTimeMillis()+1000),alarmIntent(c,id));
        if (!prefs(c).edit().putLong(Integer.toString(id),at).commit()) {
            manager.cancel(alarmIntent(c,id)); throw new IllegalStateException("Reminder not stored");
        }
    }
    static void cancel(Context c, int id) {
        AlarmManager manager = c.getSystemService(AlarmManager.class);
        if (manager != null) manager.cancel(alarmIntent(c,id));
        if (!prefs(c).edit().remove(Integer.toString(id)).commit()) throw new IllegalStateException("Reminder not removed");
        NotificationManager nm = c.getSystemService(NotificationManager.class); if (nm != null) nm.cancel(id);
    }
    @Override public void onReceive(Context c, Intent intent) {
        if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) {
            for (java.util.Map.Entry<String,?> entry : prefs(c).getAll().entrySet()) {
                try { if (entry.getValue() instanceof Long) schedule(c,Integer.parseInt(entry.getKey()),(Long)entry.getValue()); }
                catch (Exception ignored) { /* Local schedule remains available to retry. */ }
            }
            return;
        }
        if (!ACTION.equals(intent.getAction())) return;
        int id = intent.getIntExtra("id",-1);
        String key = Integer.toString(id);
        if (id < 0 || !prefs(c).contains(key)) return;
        long at=prefs(c).getLong(key,0);
        if (at>System.currentTimeMillis()) return; // stale delivery after rescheduling
        if (!prefs(c).edit().remove(key).commit()) return;
        if (!allowed(c)) return;
        NotificationManager manager = c.getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(new NotificationChannel(CHANNEL,"یادآورهای کاربان",NotificationManager.IMPORTANCE_DEFAULT));
        }
        Intent open = new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent tap = PendingIntent.getActivity(c,id,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c,CHANNEL) : new Notification.Builder(c);
        builder.setSmallIcon(android.R.drawable.ic_popup_reminder).setContentTitle("یادآور کاربان")
               .setContentText("برای مشاهده جزئیات، دفتر را باز کنید.").setContentIntent(tap)
               .setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true);
        manager.notify(id,builder.build());
    }
}
