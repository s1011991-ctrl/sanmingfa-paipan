package com.sanmingfa.paipan;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.PendingIntent;
import android.app.ProgressDialog;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * 安卓版 APP 的应用内更新（完整版）：
 *   启动时查 GitHub 最新 Release（api.github.com/.../releases/latest）→ 与当前 versionCode 比较
 *   → 有新版弹窗提示「立即更新 / 稍后」→ 立即更新：若系统未允许安装未知应用则先去设置里打开
 *   → 应用内下载 APK（进度条，可按返回取消）→ 校验大小与 Release 给出的 SHA-256
 *   → 通过 PackageInstaller 写入安装会话，结果广播显式投给 UpdateResultReceiver，由系统弹出安装确认界面
 *   → 若数秒内没等到系统回调（个别机型/ROM 会吞广播），兜底改用系统安装器直接打开已下载的 APK。
 * 覆盖安装（同签名）不会清除已保存的命盘；本类只访问 GitHub 的公开发布信息，不上传任何用户数据。
 * 网络不可用、GitHub 限流等情况一律静默跳过，不影响正常排盘。
 */
final class AppUpdater {
    static final String API_URL = "https://api.github.com/repos/s1011991-ctrl/sanmingfa-paipan/releases/latest";
    static final String ASSET_NAME = "sanmingfa-paipan.apk";
    static final String FALLBACK_URL = "https://github.com/s1011991-ctrl/sanmingfa-paipan/releases/latest/download/" + ASSET_NAME;
    static final String ACTION_RESULT = "com.sanmingfa.paipan.UPDATE_RESULT";
    static final int REQ_INSTALL_PERM = 42;
    private static final int MAX_NOTE = 280;

    private static AppUpdater current;

    private final Activity act;
    private ProgressDialog pd;
    private volatile boolean cancelled;
    private boolean downloading;
    private String url = FALLBACK_URL, digest = "", tag = "";
    private long size;
    // 安装会话与兜底：正常情况下系统很快回调 handleSessionResult；若迟迟没有回调，改用系统安装器直接打开已下载的 APK
    private Handler timer;
    private Runnable fallbackRun;
    private File apkFile;
    private int sessionId = -1;
    private boolean sessionHandled;
    private boolean directOpened;
    private static final long FALLBACK_DELAY_MS = 8000;

    AppUpdater(Activity a) {
        act = a;
        current = this;
    }

    /** 页面销毁时解除引用，避免静态持有 Activity */
    static void detach(Activity a) {
        if (current != null && current.act == a) current = null;
    }

    /** 安装结果广播（由 UpdateResultReceiver 转发过来）；返回 false 表示页面已不在，由接收器自行处理 */
    static boolean onSessionResult(final Intent intent) {
        final AppUpdater u = current;
        if (u == null || intent == null) return false;
        u.act.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                u.handleSessionResult(intent);
            }
        });
        return true;
    }

    /** 页面已不在时的兜底：直接把系统回传的安装确认界面拉起来 */
    static void launchConfirm(Context ctx, Intent intent) {
        if (ctx == null || intent == null) return;
        try {
            int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            if (status != PackageInstaller.STATUS_PENDING_USER_ACTION) return;
            Intent confirm = confirmIntent(intent);
            if (confirm == null) return;
            confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(confirm);
        } catch (Throwable ignored) {
            // 拉不起来就算了，下次打开 APP 仍会提示更新
        }
    }

    /** 启动时调用一次：后台查询新版本，有新版再提示 */
    void checkOnLaunch() {
        if (downloading) return;
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    final JSONObject rel = fetchRelease();
                    if (rel == null) return;
                    final String t = rel.optString("tag_name", "");
                    if (!UpdateUtil.isNewer(t, localCode())) return;
                    String u = FALLBACK_URL, dg = "";
                    long sz = 0;
                    JSONArray arr = rel.optJSONArray("assets");
                    if (arr != null) {
                        for (int i = 0; i < arr.length(); i++) {
                            JSONObject a = arr.optJSONObject(i);
                            if (a != null && ASSET_NAME.equals(a.optString("name"))) {
                                String bu = a.optString("browser_download_url", "");
                                if (bu.startsWith("https://")) u = bu;
                                sz = a.optLong("size", 0);
                                dg = a.optString("digest", "");
                                break;
                            }
                        }
                    }
                    final String fUrl = u, fDigest = dg, fNotes = trimNote(rel.optString("body", ""));
                    final long fSize = sz;
                    act.runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            if (act.isFinishing() || act.isDestroyed()) return;
                            showPrompt(t, fNotes, fSize, fUrl, fDigest);
                        }
                    });
                } catch (Throwable ignored) {
                    // 没网、限流、解析失败：静默跳过
                }
            }
        }, "smf-update-check").start();
    }

    private void showPrompt(String t, String notes, long sz, String u, String dg) {
        tag = t;
        url = u;
        digest = dg == null ? "" : dg;
        size = sz;
        StringBuilder sb = new StringBuilder();
        if (notes != null && notes.length() > 0) sb.append(notes).append("\n\n");
        if (sz > 0) sb.append("安装包约 ").append(UpdateUtil.humanSize(sz)).append("。");
        sb.append("下载完成后会直接调起系统安装界面，点「安装」即可。属于覆盖安装，已保存的命盘不受影响。");
        new AlertDialog.Builder(act)
                .setTitle("发现新版本 " + UpdateUtil.label(t))
                .setMessage(sb.toString())
                .setPositiveButton("立即更新", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface d, int w) {
                        ensurePermissionThenDownload();
                    }
                })
                .setNegativeButton("稍后", null)
                .show();
    }

    /** Android 8 起安装应用需要「安装未知应用」许可：未允许时先去系统设置打开 */
    private void ensurePermissionThenDownload() {
        if (Build.VERSION.SDK_INT >= 26 && !act.getPackageManager().canRequestPackageInstalls()) {
            new AlertDialog.Builder(act)
                    .setTitle("需要允许安装应用")
                    .setMessage("系统要求先允许「三命法排盘」安装应用，才能完成更新。\n\n点「去设置」，打开「允许来自此来源的应用」开关后返回，即可继续下载。")
                    .setPositiveButton("去设置", new DialogInterface.OnClickListener() {
                        @Override
                        public void onClick(DialogInterface d, int w) {
                            try {
                                act.startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                        Uri.parse("package:" + act.getPackageName())), REQ_INSTALL_PERM);
                            } catch (Exception e) {
                                toast("无法打开系统设置");
                            }
                        }
                    })
                    .setNegativeButton("取消", null)
                    .show();
            return;
        }
        startDownload();
    }

    /** 从系统设置页返回后调用：允许了就接着下载 */
    void onActivityResult(int req, int res) {
        if (req != REQ_INSTALL_PERM || downloading) return;
        if (Build.VERSION.SDK_INT < 26 || act.getPackageManager().canRequestPackageInstalls()) startDownload();
        else toast("尚未允许安装应用，无法更新");
    }

    @SuppressWarnings("deprecation")
    private void startDownload() {
        if (downloading) return;
        downloading = true;
        cancelled = false;
        pd = new ProgressDialog(act);
        pd.setProgressStyle(ProgressDialog.STYLE_HORIZONTAL);
        pd.setMax(100);
        pd.setIndeterminate(size <= 0);
        pd.setMessage("正在下载新版本 " + UpdateUtil.label(tag) + "（按返回键可取消）");
        pd.setCanceledOnTouchOutside(false);
        pd.setCancelable(true);
        pd.setOnCancelListener(new DialogInterface.OnCancelListener() {
            @Override
            public void onCancel(DialogInterface d) {
                cancelled = true;
                downloading = false;
            }
        });
        pd.show();
        new Thread(new Runnable() {
            @Override
            public void run() {
                download();
            }
        }, "smf-update-download").start();
    }

    private void progress(final int p) {
        act.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (pd != null && pd.isShowing()) pd.setProgress(p);
            }
        });
    }

    private void dismiss() {
        try {
            if (pd != null && pd.isShowing()) pd.dismiss();
        } catch (Exception ignored) {
        }
        pd = null;
    }

    private void toast(final String msg) {
        act.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (act.isFinishing() || act.isDestroyed()) return;
                Toast.makeText(act, msg, Toast.LENGTH_LONG).show();
            }
        });
    }

    private void fail(final String msg) {
        downloading = false;
        act.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                dismiss();
                if (act.isFinishing() || act.isDestroyed()) return;
                new AlertDialog.Builder(act)
                        .setTitle("更新没有完成")
                        .setMessage(msg)
                        .setPositiveButton("知道了", null)
                        .show();
            }
        });
    }

    private void download() {
        File tmp = new File(act.getCacheDir(), "update.apk");
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(15000);
            c.setReadTimeout(30000);
            c.setInstanceFollowRedirects(true);
            c.setRequestProperty("User-Agent", "SanmingfaPaipan-Android");
            c.setRequestProperty("Accept", "application/octet-stream");
            int code = c.getResponseCode();
            if (code != 200) {
                fail("下载失败（HTTP " + code + "），请稍后再试。");
                return;
            }
            long total = c.getContentLengthLong();
            if (total <= 0) total = size;
            InputStream in = c.getInputStream();
            FileOutputStream fo = new FileOutputStream(tmp);
            java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
            byte[] buf = new byte[16384];
            long got = 0;
            int last = -1, n;
            while ((n = in.read(buf)) > 0) {
                if (cancelled) break;
                fo.write(buf, 0, n);
                md.update(buf, 0, n);
                got += n;
                if (total > 0) {
                    int p = (int) (got * 100 / total);
                    if (p != last) {
                        last = p;
                        progress(p > 100 ? 100 : p);
                    }
                }
            }
            fo.flush();
            fo.close();
            in.close();
            if (cancelled) {
                tmp.delete();
                return;
            }
            if (total > 0 && got != total) {
                tmp.delete();
                fail("下载不完整，请检查网络后重试。");
                return;
            }
            String dg = digest == null ? "" : digest;
            if (dg.startsWith("sha256:")) {
                String mine = hex(md.digest());
                if (!mine.equalsIgnoreCase(dg.substring(7).trim())) {
                    tmp.delete();
                    fail("安装包校验不通过，请稍后重试。");
                    return;
                }
            }
            progress(100);
            install(tmp);
        } catch (Throwable t) {
            tmp.delete();
            if (!cancelled) fail("下载出错，请检查网络后重试。");
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** 把下载好的 APK 写进系统安装会话，交给系统弹安装确认界面 */
    private void install(File apk) throws Exception {
        apkFile = apk;
        sessionHandled = false;
        directOpened = false;
        PackageInstaller pi = act.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams sp = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        long len = apk.length();
        sp.setSize(len);
        int id = pi.createSession(sp);
        sessionId = id;
        // 必须显式点名本应用的接收器：只带 action / package 而接收器没有 intent-filter 时，系统发出的广播匹配不到任何接收者，
        // 安装结果永远回不来（这正是此前「下载完成后不弹安装界面」的原因）。v0.29 起改为显式组件。
        Intent it = new Intent(act, UpdateResultReceiver.class);
        it.setAction(ACTION_RESULT);
        it.setPackage(act.getPackageName());
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 31) flags |= PendingIntent.FLAG_MUTABLE;   // 系统要往返回 Intent 里填 EXTRA_INTENT
        PendingIntent pending = PendingIntent.getBroadcast(act, id, it, flags);
        PackageInstaller.Session s = pi.openSession(id);
        try {
            InputStream in = new FileInputStream(apk);
            OutputStream out = s.openWrite("base.apk", 0, len);
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            out.flush();
            s.fsync(out);
            out.close();
            in.close();
            s.commit(pending.getIntentSender());
        } finally {
            try {
                s.close();
            } catch (Exception ignored) {
            }
        }
        downloading = false;
        act.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                dismiss();
                armFallback();
            }
        });
    }

    /** 提交会话后等系统回调；迟迟不来就改用系统安装器直接打开已下载的 APK */
    private void armFallback() {
        if (timer == null) timer = new Handler(Looper.getMainLooper());
        fallbackRun = new Runnable() {
            @Override
            public void run() {
                if (sessionHandled) return;
                openApkDirect();
            }
        };
        timer.postDelayed(fallbackRun, FALLBACK_DELAY_MS);
    }

    private void cancelFallback() {
        if (timer != null && fallbackRun != null) timer.removeCallbacks(fallbackRun);
    }

    /** 兜底安装：不经过 PackageInstaller 会话回调，直接让系统安装器打开缓存的安装包（本应用自带的只读 ContentProvider 提供） */
    private void openApkDirect() {
        final File apk = apkFile;
        if (apk == null || !apk.exists() || apk.length() <= 0) return;
        if (Build.VERSION.SDK_INT >= 26 && !act.getPackageManager().canRequestPackageInstalls()) {
            toast("请在系统设置里允许「三命法排盘」安装应用，再重新打开 APP 更新");
            return;
        }
        // 放弃那个没被确认的旧会话，避免与新安装冲突
        if (sessionId >= 0) {
            try {
                act.getPackageManager().getPackageInstaller().abandonSession(sessionId);
            } catch (Throwable ignored) {
            }
            sessionId = -1;
        }
        try {
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(ApkProvider.uriFor(), ApkProvider.MIME);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            act.startActivity(i);
            directOpened = true;
            toast("请在系统界面点「安装」完成更新");
        } catch (Throwable t) {
            toast("打不开系统安装界面，请稍后重试或到网页版下载新版");
        }
    }

    private void handleSessionResult(Intent intent) {
        downloading = false;
        sessionHandled = true;
        cancelFallback();
        dismiss();
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            if (directOpened) return;   // 兜底已经拉起过安装界面，不再重复弹
            Intent confirm = confirmIntent(intent);
            if (confirm != null) {
                confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try {
                    act.startActivity(confirm);
                    toast("请在系统界面点「安装」完成更新");
                    return;
                } catch (Exception e) {
                    // 拉不起来就走兜底路径
                }
            }
            openApkDirect();
        } else if (status == PackageInstaller.STATUS_SUCCESS) {
            toast("更新完成");
        } else if (status == PackageInstaller.STATUS_FAILURE_ABORTED) {
            toast("已取消安装");
        } else {
            String msg = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
            String detail = (msg == null || msg.trim().isEmpty()) ? "" : "\n\n系统信息：" + msg.trim();
            new AlertDialog.Builder(act)
                    .setTitle("更新没有完成")
                    .setMessage("系统没有装上这个安装包，可重新打开 APP 再试一次；仍不行就到网页版下载新版。注：安装包与旧版签名一致，覆盖安装不会丢失已保存的命盘。" + detail)
                    .setPositiveButton("知道了", null)
                    .show();
        }
    }

    @SuppressWarnings("deprecation")
    private static Intent confirmIntent(Intent from) {
        if (Build.VERSION.SDK_INT >= 33) return from.getParcelableExtra(Intent.EXTRA_INTENT, Intent.class);
        return from.getParcelableExtra(Intent.EXTRA_INTENT);
    }

    private static JSONObject fetchRelease() throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(API_URL).openConnection();
        try {
            c.setConnectTimeout(10000);
            c.setReadTimeout(10000);
            c.setRequestProperty("User-Agent", "SanmingfaPaipan-Android");
            c.setRequestProperty("Accept", "application/vnd.github+json");
            if (c.getResponseCode() != 200) return null;
            InputStream in = c.getInputStream();
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) {
                bo.write(buf, 0, n);
                if (bo.size() > 262144) break;
            }
            in.close();
            return new JSONObject(new String(bo.toByteArray(), "UTF-8"));
        } finally {
            c.disconnect();
        }
    }

    @SuppressWarnings("deprecation")
    private int localCode() {
        try {
            return act.getPackageManager().getPackageInfo(act.getPackageName(), 0).versionCode;
        } catch (Exception e) {
            return 0;
        }
    }

    private static String trimNote(String s) {
        String t = s == null ? "" : s.trim();
        if (t.length() <= MAX_NOTE) return t;
        return t.substring(0, MAX_NOTE) + "…";
    }

    private static String hex(byte[] d) {
        StringBuilder sb = new StringBuilder(d.length * 2);
        for (byte b : d) sb.append(String.format("%02x", b & 0xff));
        return sb.toString();
    }
}
