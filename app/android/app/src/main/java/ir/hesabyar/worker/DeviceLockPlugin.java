package ir.hesabyar.worker;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name="DeviceLock")
public class DeviceLockPlugin extends Plugin {
    @PluginMethod public void status(PluginCall call) {
        JSObject result=new JSObject(); result.put("delay",((MainActivity)getActivity()).lockDelay()); call.resolve(result);
    }
    @PluginMethod public void configure(PluginCall call) {
        Integer delay=call.getInt("delay");
        if(delay==null||!(delay==-2||delay==-1||delay==0||delay==60000||delay==300000)){
            call.reject("Invalid lock delay");return;
        }
        getActivity().runOnUiThread(()->((MainActivity)getActivity()).configureLock(delay,call));
    }
}
