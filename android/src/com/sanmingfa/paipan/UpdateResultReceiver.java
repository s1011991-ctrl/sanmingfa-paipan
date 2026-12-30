package com.sanmingfa.paipan;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** 接收 PackageInstaller 的安装结果回调，转给 AppUpdater 处理（仅本应用内部显式 Intent） */
public class UpdateResultReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        AppUpdater.onSessionResult(intent);
    }
}
