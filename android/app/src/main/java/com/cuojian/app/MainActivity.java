package com.cuojian.app;

import android.os.Bundle;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher()
            .addCallback(
                this,
                new OnBackPressedCallback(true) {
                    @Override
                    public void handleOnBackPressed() {
                        handleWebBack();
                    }
                }
            );
    }

    /**
     * 系统返回（左右边缘滑动返回手势 / 返回键）先交给前端按页面层级退回上一级；
     * 前端返回 false（已在题库首页或页面尚未挂载）时，结束 Activity 退出 App。
     * Capacitor 默认不接管系统返回，不处理会直接结束 Activity。
     */
    private void handleWebBack() {
        Bridge bridge = getBridge();
        WebView webView = bridge == null ? null : bridge.getWebView();
        if (webView == null) {
            finish();
            return;
        }
        webView.evaluateJavascript(
            "(function(){try{return !!(window.__cuojianHandleBack && window.__cuojianHandleBack());}catch(e){return false;}})()",
            new ValueCallback<String>() {
                @Override
                public void onReceiveValue(String handled) {
                    if (!"true".equals(handled)) {
                        finish();
                    }
                }
            }
        );
    }
}
