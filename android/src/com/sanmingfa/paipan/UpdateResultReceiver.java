package com.sanmingfa.paipan;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * 接收 PackageInstaller 的安装结果回调，转给 AppUpdater 处理。
 * AppUpdater 提交安装会话时用显式组件 Intent 投递到这里（清单里不导出，外部应用发不进来）。
 */
public class UpdateResultReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (AppUpdater.onSessionResult(intent)) return;
        // 界面已经不在了（进程还在）：直接把系统回传的安装确认界面拉起来
        AppUpdater.launchConfirm(context, intent);
    }
}
