package ir.hesabyar.worker;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Explicit free-release provider. No store SDK, receipt or paid state is fabricated. */
@CapacitorPlugin(name="KarbanBilling")
public class KarbanBillingPlugin extends Plugin {
    @PluginMethod public void status(PluginCall call) {
        JSObject result=new JSObject();
        result.put("mode","free");
        result.put("store","none");
        result.put("purchaseEnabled",false);
        result.put("integrity",IntegrityPlugin.status(getContext()));
        result.put("products",new JSArray());
        result.put("subscription","not-configured");
        call.resolve(result);
    }
    @PluginMethod public void purchase(PluginCall call){call.reject("STORE_NOT_CONFIGURED");}
    @PluginMethod public void restore(PluginCall call){call.reject("STORE_NOT_CONFIGURED");}
}
