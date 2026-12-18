package ir.hesabyar.worker;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Set;
import java.util.HashSet;
import java.util.Arrays;

@CapacitorPlugin(name = "BackupDocument")
public class BackupDocumentPlugin extends Plugin {
    private static final int MAX_BYTES = 30 * 1024 * 1024;
    private static final Set<String> TYPES = new HashSet<>(Arrays.asList(
            "application/json", "text/plain", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "application/pdf", "text/csv"));
    private boolean busy;

    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("filename", "");
        String mime = call.getString("mime", "application/json");
        String text = call.getString("text");
        String encoded = call.getString("base64");
        if (name.isEmpty() || name.length() > 160 || name.contains("/") || name.contains("\\")
                || name.chars().anyMatch(Character::isISOControl) || !TYPES.contains(mime)
                || (text == null) == (encoded == null)
                || (text != null && text.length() > MAX_BYTES)
                || (encoded != null && encoded.length() > ((MAX_BYTES + 2L) / 3L) * 4L)) {
            call.reject("Invalid export");
            return;
        }
        getActivity().runOnUiThread(() -> {
            if (busy) { call.reject("Another export is open"); return; }
            busy = true;
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType(mime);
            intent.putExtra(Intent.EXTRA_TITLE, name);
            try { startActivityForResult(call, intent, "saved"); }
            catch (Exception ex) { busy = false; call.reject("File picker unavailable"); }
        });
    }

    @ActivityCallback
    private void saved(PluginCall call, ActivityResult result) {
        if (call == null) { busy = false; return; }
        Intent data = result.getData();
        Uri uri = data == null ? null : data.getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            busy = false;
            JSObject response = new JSObject(); response.put("saved", false); call.resolve(response);
            return;
        }
        // Never save to a broad filesystem path or log file contents.
        new Thread(() -> {
            byte[] bytes = null;
            boolean ok = false;
            try {
                String text = call.getString("text");
                bytes = text != null ? text.getBytes(StandardCharsets.UTF_8)
                        : Base64.decode(call.getString("base64"), Base64.DEFAULT);
                if (bytes.length > MAX_BYTES || !"content".equals(uri.getScheme()))
                    throw new IllegalArgumentException("Invalid document");
                try (OutputStream stream = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                    if (stream == null) throw new IllegalStateException("File not writable");
                    stream.write(bytes); stream.flush();
                }
                ok = true;
            } catch (Exception ex) {
                try { DocumentsContract.deleteDocument(getContext().getContentResolver(), uri); }
                catch (Exception ignored) { /* Provider may leave an incomplete file. */ }
            } finally {
                if (bytes != null) java.util.Arrays.fill(bytes, (byte) 0);
                boolean success = ok;
                getActivity().runOnUiThread(() -> {
                    busy = false;
                    if (!success) call.reject("Export failed; verify the destination file");
                    else { JSObject response = new JSObject(); response.put("saved", true); call.resolve(response); }
                });
            }
        }, "karban-export").start();
    }
}
