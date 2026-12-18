package ir.hesabyar.worker;

import android.content.Context;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "KarbanPrint")
public class KarbanPrintPlugin extends Plugin {
    private boolean busy;
    @PluginMethod
    public void print(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (busy) { call.reject("Print already open"); return; }
            busy = true;
            try {
                PrintManager manager = (PrintManager)getContext().getSystemService(Context.PRINT_SERVICE);
                if (manager == null) throw new IllegalStateException("Print unavailable");
                PrintDocumentAdapter delegate = getBridge().getWebView().createPrintDocumentAdapter("Karban");
                PrintDocumentAdapter adapter = new PrintDocumentAdapter() {
                    @Override public void onStart() { delegate.onStart(); }
                    @Override public void onLayout(PrintAttributes oldAttributes, PrintAttributes newAttributes,
                            CancellationSignal signal, LayoutResultCallback callback, Bundle extras) {
                        delegate.onLayout(oldAttributes,newAttributes,signal,callback,extras);
                    }
                    @Override public void onWrite(PageRange[] pages, ParcelFileDescriptor fd,
                            CancellationSignal signal, WriteResultCallback callback) {
                        delegate.onWrite(pages,fd,signal,callback);
                    }
                    @Override public void onFinish() {
                        try { delegate.onFinish(); } finally { busy = false; call.resolve(); }
                    }
                };
                manager.print("Karban",adapter,new PrintAttributes.Builder().build());
            } catch (Exception ex) { busy=false; call.reject("Print service unavailable"); }
        });
    }
}
