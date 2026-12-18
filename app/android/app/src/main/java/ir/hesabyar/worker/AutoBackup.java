package ir.hesabyar.worker;

import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;
import androidx.security.crypto.EncryptedSharedPreferences;
import androidx.security.crypto.MasterKey;
import net.zetetic.database.sqlcipher.SQLiteDatabase;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Arrays;
import java.util.Comparator;
import java.util.LinkedHashMap;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** A read-only logical backup, never a copy of a live SQLite/WAL file. */
final class AutoBackup {
    static final int LIMIT = 20 * 1024 * 1024;
    private static final String ALIAS = "karban-auto-backup-v1";
    private static final String FILE_PATTERN = "[0-9]{13}\\.kb";
    private static final String SQL =
        "SELECT id bookid,'book' kind,json_object('id',id,'name',name,'activity',activity,'description',description,'created',created,'year',year,'startDate',startDate,'endDate',endDate,'archived',archived) payload FROM books " +
        "UNION ALL SELECT d.scope,'rows',d.payload FROM directory d JOIN books b ON b.id=d.scope " +
        "UNION ALL SELECT b.id,'people',p.payload FROM books b JOIN directory p ON p.scope='person' WHERE EXISTS (SELECT 1 FROM directory d WHERE d.scope=b.id AND json_extract(d.payload,'$.personId')=p.id) " +
        "UNION ALL SELECT j.book,'journal',j.payload FROM journal j JOIN books b ON b.id=j.book " +
        "UNION ALL SELECT r.book,'reminders',r.payload FROM reminders r JOIN books b ON b.id=r.book " +
        "UNION ALL SELECT b.id,'prefs',json_object('key',s.key,'value',s.value) FROM books b JOIN settings s ON s.key IN (" +
        "'letterhead:'||b.id,'signature:'||b.id,'stamp:'||b.id,'transport:'||b.id,'currency:'||b.id,'wageTariffs:'||b.id,'due:'||b.id)";
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("karban_auto_backup", Context.MODE_PRIVATE); }
    private static File dir(Context c) { return new File(c.getNoBackupFilesDir(),"karban-auto"); }
    static File[] files(Context c) {
        File[] files=dir(c).listFiles(f -> f.isFile() && f.getName().matches(FILE_PATTERN));
        if(files==null)return new File[0];
        Arrays.sort(files,Comparator.comparing(File::getName).reversed());
        return files;
    }
    private static SecretKey key(boolean create) throws Exception {
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);
        if(ks.containsAlias(ALIAS))return (SecretKey)ks.getKey(ALIAS,null);
        if(!create)throw new IllegalStateException("Backup key missing");
        KeyGenerator kg=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        kg.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256).setRandomizedEncryptionRequired(true).build());
        return kg.generateKey();
    }
    private static JSONObject snapshot(Context c) throws Exception {
        File database=c.getDatabasePath("hesabyar_workerSQLite.db");
        if(!database.isFile())throw new IllegalStateException("Database unavailable");
        // Use the exact SQLite plugin 8.1.1 secret store; never generate/reset
        // the database key here. This is intentionally version-coupled.
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);
        if(!ks.containsAlias(MasterKey.DEFAULT_MASTER_KEY_ALIAS))
            throw new IllegalStateException("Database key unavailable");
        MasterKey master=new MasterKey.Builder(c).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build();
        SharedPreferences encrypted=EncryptedSharedPreferences.create(c,"sqlite_encrypted_shared_prefs",master,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM);
        String secret=encrypted.getString("secret","");
        if(secret==null||!secret.matches("[0-9a-f]{64}"))throw new IllegalStateException("Database secret unavailable");
        System.loadLibrary("sqlcipher");
        LinkedHashMap<String,JSONObject> books=new LinkedHashMap<>();
        long size=0;
        // Explicit no-op corruption callback: SQLCipher's default handler may
        // delete a corrupt database. Never allow a backup operation to do so.
        SQLiteDatabase db=SQLiteDatabase.openDatabase(database.getAbsolutePath(),secret,null,
            SQLiteDatabase.OPEN_READONLY|SQLiteDatabase.NO_LOCALIZED_COLLATORS,corrupt -> {},null);
        try {
            // All rows come from one SELECT: a consistent SQLite read snapshot.
            try(Cursor cursor=db.rawQuery(SQL,new String[0])) {
                while(cursor.moveToNext()){
                    String id=cursor.getString(0),kind=cursor.getString(1),raw=cursor.getString(2);
                    if(raw==null||(size+=raw.getBytes(StandardCharsets.UTF_8).length)>LIMIT)
                        throw new IllegalStateException("Backup too large");
                    JSONObject book=books.get(id);
                    if(book==null){
                        book=new JSONObject().put("rows",new JSONArray()).put("people",new JSONArray())
                            .put("journal",new JSONArray()).put("reminders",new JSONArray()).put("prefs",new JSONObject());
                        books.put(id,book);
                    }
                    JSONObject row=new JSONObject(raw);
                    if("book".equals(kind))book.put("book",row);
                    else if("prefs".equals(kind))book.getJSONObject("prefs").put(row.getString("key"),row.getString("value"));
                    else book.getJSONArray(kind).put(row);
                }
            }
        }finally{db.close();}
        JSONArray result=new JSONArray();
        for(JSONObject book:books.values()){
            if(!book.has("book"))throw new IllegalStateException("Incomplete backup");
            result.put(book);
        }
        // Never rotate a good backup out for an empty/missing database.
        if(result.length()==0)throw new IllegalStateException("No books to back up");
        return new JSONObject().put("version",1).put("books",result);
    }
    static synchronized long create(Context c) throws Exception {
        if(!prefs(c).getBoolean("enabled",false))throw new IllegalStateException("Backup disabled");
        long now=System.currentTimeMillis();
        byte[] plain=snapshot(c).toString().getBytes(StandardCharsets.UTF_8);
        try{
            if(plain.length>LIMIT)throw new IllegalStateException("Backup too large");
            if(!prefs(c).getBoolean("enabled",false))throw new IllegalStateException("Backup disabled");
            File folder=dir(c);
            if(!folder.isDirectory()&&!folder.mkdirs())throw new IllegalStateException("Backup folder unavailable");
            // If old copies exist, never generate a replacement key silently.
            Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE,key(files(c).length==0));
            String filename=Long.toString(now)+".kb";
            cipher.updateAAD(filename.getBytes(StandardCharsets.US_ASCII));
            byte[] iv=cipher.getIV(),ciphertext=cipher.doFinal(plain);
            if(iv.length!=12)throw new IllegalStateException("Invalid nonce");
            AtomicFile dest=new AtomicFile(new File(folder,filename));
            FileOutputStream out=dest.startWrite();
            try{out.write(iv);out.write(ciphertext);dest.finishWrite(out);}
            catch(Exception e){dest.failWrite(out);throw e;}
            // Confirm authenticated read before any retention changes.
            try{read(c,filename);}catch(Exception e){dest.delete();throw e;}
            File[] files=files(c);
            for(int i=7;i<files.length;i++)new AtomicFile(files[i]).delete();
            prefs(c).edit().putLong("last",now).putBoolean("failed",false).apply();
            return now;
        }finally{Arrays.fill(plain,(byte)0);}
    }
    static synchronized JSONObject read(Context c,String name) throws Exception {
        if(name==null||!name.matches(FILE_PATTERN))throw new IllegalArgumentException("Invalid backup");
        File file=new File(dir(c),name);
        if(!file.isFile()||file.length()<29||file.length()>LIMIT+28L)throw new IllegalStateException("Backup unavailable");
        byte[] bytes=new AtomicFile(file).readFully();
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE,key(false),new GCMParameterSpec(128,Arrays.copyOf(bytes,12)));
        cipher.updateAAD(name.getBytes(StandardCharsets.US_ASCII));
        byte[] plain=cipher.doFinal(bytes,12,bytes.length-12);
        try{
            JSONObject result=new JSONObject(new String(plain,StandardCharsets.UTF_8));
            if(result.getInt("version")!=1)throw new IllegalStateException("Invalid backup version");
            return result;
        }finally{Arrays.fill(plain,(byte)0);}
    }
}
