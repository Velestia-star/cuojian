package com.cuojian.app;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import androidx.core.content.FileProvider;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import org.json.JSONObject;

/**
 * Android 应用内更新（D43）。
 *
 * 前端传入 GitHub Release 里固定命名的 APK 地址与 SHA-256；这里在后台线程下载到
 * cache/updates/，边下边算 SHA-256，校验通过后通过 FileProvider 交给系统安装器。
 * 不申请存储权限；Android 8.0+ 需要用户允许「安装未知应用」，未授权时返回
 * needsPermission，前端引导后会再次调用 install()。
 */
final class AppUpdateInstaller {
    private static final String DOWNLOAD_PREFIX =
        "https://github.com/Velestia-star/cuojian/releases/download/";
    private static final String MIRROR_PREFIX = "https://gh-proxy.com/";
    private static final Pattern VERSION_PATTERN = Pattern.compile("^\\d+\\.\\d+\\.\\d+$");
    private static final Pattern FILE_PATTERN =
        Pattern.compile("^cuojian-\\d+\\.\\d+\\.\\d+\\.apk$");
    private static final Pattern SHA256_PATTERN = Pattern.compile("^[0-9a-fA-F]{64}$");

    private final Activity activity;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Object lock = new Object();

    private String state = "idle";
    private long downloaded = 0;
    private long total = 0;
    private String error = "";
    private String fileName = "";
    private String versionName = "";
    private File apkFile = null;
    private volatile boolean cancelled = false;
    private Thread worker = null;
    private HttpURLConnection connection = null;

    AppUpdateInstaller(Activity activity) {
        this.activity = activity;
    }

    private static final class CancelledException extends IOException {
        CancelledException() {
            super("已取消");
        }
    }

    private static String sha256Hex(byte[] bytes) {
        StringBuilder builder = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) {
            builder.append(String.format(Locale.ROOT, "%02x", b & 0xff));
        }
        return builder.toString();
    }

    private boolean canInstallPackages() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            return activity.getPackageManager().canRequestPackageInstalls();
        }
        return true;
    }

    @JavascriptInterface
    public String getState() {
        long d;
        long t;
        String currentState;
        String currentError;
        String currentFileName;
        String currentVersion;
        synchronized (lock) {
            d = downloaded;
            t = total;
            currentState = state;
            currentError = error;
            currentFileName = fileName;
            currentVersion = versionName;
        }
        try {
            JSONObject object = new JSONObject();
            object.put("state", currentState);
            object.put("downloaded", d);
            object.put("total", t);
            object.put("error", currentError);
            object.put("fileName", currentFileName);
            object.put("versionName", currentVersion);
            object.put("canInstall", canInstallPackages());
            return object.toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    @JavascriptInterface
    public void startDownload(
        String url,
        String expectedSha256,
        String requestedFileName,
        String requestedVersion,
        long expectedSize
    ) {
        if (url == null
            || !url.startsWith(DOWNLOAD_PREFIX)
            || expectedSha256 == null
            || !SHA256_PATTERN.matcher(expectedSha256).matches()
            || requestedFileName == null
            || !FILE_PATTERN.matcher(requestedFileName).matches()
            || requestedVersion == null
            || !VERSION_PATTERN.matcher(requestedVersion).matches()
            || !requestedFileName.equals("cuojian-" + requestedVersion + ".apk")
            || expectedSize <= 0) {
            setError("安装包信息不合法，无法下载更新");
            return;
        }
        synchronized (lock) {
            if ("downloading".equals(state) || "verifying".equals(state)) {
                return;
            }
            cancelled = false;
            downloaded = 0;
            total = expectedSize;
            error = "";
            fileName = requestedFileName;
            versionName = requestedVersion;
            apkFile = null;
            state = "downloading";
        }
        final String downloadUrl = url;
        final String sha256 = expectedSha256.toLowerCase(Locale.ROOT);
        final String safeFileName = requestedFileName;
        final long expectedBytes = expectedSize;
        worker = new Thread(
            () -> download(downloadUrl, sha256, safeFileName, expectedBytes),
            "cuojian-update-download"
        );
        worker.start();
    }

    private void download(String url, String sha256, String safeFileName, long expectedBytes) {
        File dir = new File(activity.getCacheDir(), "updates");
        if (!dir.exists() && !dir.mkdirs()) {
            setError("无法创建更新缓存目录");
            return;
        }
        File part = new File(dir, safeFileName + ".part");
        File target = new File(dir, safeFileName);
        // 镜像优先（只转发同一 GitHub Release 资产），镜像失败 / 校验失败自动回退 GitHub。
        String[] candidates = new String[] { MIRROR_PREFIX + url, url };
        String lastError = "下载更新失败，请重试";
        for (String candidate : candidates) {
            if (cancelled) {
                resetCancelled(part);
                return;
            }
            if (part.exists()) {
                //noinspection ResultOfMethodCallIgnored
                part.delete();
            }
            synchronized (lock) {
                state = "downloading";
                downloaded = 0;
            }
            HttpURLConnection conn = null;
            try {
                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                conn = (HttpURLConnection) new URL(candidate).openConnection();
                conn.setInstanceFollowRedirects(true);
                conn.setConnectTimeout(15000);
                conn.setReadTimeout(30000);
                conn.setRequestProperty("Accept", "application/octet-stream");
                conn.setRequestProperty("User-Agent", "CuoJian-Updater");
                synchronized (lock) {
                    connection = conn;
                }
                int code = conn.getResponseCode();
                if (code != HttpURLConnection.HTTP_OK) {
                    throw new IOException("下载更新失败（HTTP " + code + "）");
                }
                long count = 0;
                byte[] buffer = new byte[48 * 1024];
                try (
                    InputStream input = new BufferedInputStream(conn.getInputStream());
                    FileOutputStream output = new FileOutputStream(part, false)
                ) {
                    int read;
                    while ((read = input.read(buffer)) != -1) {
                        if (cancelled) throw new CancelledException();
                        output.write(buffer, 0, read);
                        digest.update(buffer, 0, read);
                        count += read;
                        synchronized (lock) {
                            downloaded = count;
                        }
                    }
                }
                if (cancelled) throw new CancelledException();
                synchronized (lock) {
                    state = "verifying";
                }
                if (count != expectedBytes) {
                    throw new IOException("安装包大小不符，请重试");
                }
                String actual = sha256Hex(digest.digest());
                if (!actual.equalsIgnoreCase(sha256)) {
                    throw new IOException("安装包校验失败，请重试");
                }
                if (cancelled) throw new CancelledException();
                if (target.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    target.delete();
                }
                if (!part.renameTo(target)) {
                    throw new IOException("无法保存安装包，请重试");
                }
                synchronized (lock) {
                    apkFile = target;
                    downloaded = count;
                    total = expectedBytes;
                    state = "ready";
                }
                attemptInstall();
                return;
            } catch (CancelledException e) {
                resetCancelled(part);
                return;
            } catch (Exception e) {
                lastError = e.getMessage() == null ? "下载更新失败，请重试" : e.getMessage();
                //noinspection ResultOfMethodCallIgnored
                part.delete();
                if (cancelled) {
                    resetCancelled(part);
                    return;
                }
            } finally {
                if (conn != null) conn.disconnect();
                synchronized (lock) {
                    if (connection == conn) connection = null;
                }
            }
        }
        setError(lastError);
    }

    private void resetCancelled(File part) {
        //noinspection ResultOfMethodCallIgnored
        part.delete();
        synchronized (lock) {
            if (cancelled) {
                state = "idle";
                downloaded = 0;
                total = 0;
                error = "";
                fileName = "";
                versionName = "";
            }
        }
    }

    private void setError(String message) {
        synchronized (lock) {
            state = "error";
            error = message == null ? "下载更新失败，请重试" : message;
        }
    }

    @JavascriptInterface
    public void cancelDownload() {
        HttpURLConnection conn;
        synchronized (lock) {
            if (!"downloading".equals(state) && !"verifying".equals(state)) return;
            cancelled = true;
            state = "idle";
            downloaded = 0;
            total = 0;
            error = "";
            fileName = "";
            versionName = "";
            conn = connection;
        }
        if (conn != null) conn.disconnect();
    }

    @JavascriptInterface
    public void install() {
        attemptInstall();
    }

    private void attemptInstall() {
        File file;
        String currentState;
        synchronized (lock) {
            file = apkFile;
            currentState = state;
        }
        if (file == null || !file.exists()) {
            if (!"downloading".equals(currentState) && !"verifying".equals(currentState)) {
                setError("安装包不存在，请重新下载");
            }
            return;
        }
        if (!canInstallPackages()) {
            synchronized (lock) {
                state = "needsPermission";
            }
            return;
        }
        mainHandler.post(
            () -> {
                try {
                    Uri uri = FileProvider.getUriForFile(
                        activity,
                        activity.getPackageName() + ".fileprovider",
                        file
                    );
                    Intent intent = new Intent(Intent.ACTION_VIEW);
                    intent.setDataAndType(uri, "application/vnd.android.package-archive");
                    intent.addFlags(
                        Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK
                    );
                    List<ResolveInfo> handlers = activity
                        .getPackageManager()
                        .queryIntentActivities(intent, PackageManager.MATCH_DEFAULT_ONLY);
                    for (ResolveInfo info : handlers) {
                        activity.grantUriPermission(
                            info.activityInfo.packageName,
                            uri,
                            Intent.FLAG_GRANT_READ_URI_PERMISSION
                        );
                    }
                    activity.startActivity(intent);
                    synchronized (lock) {
                        state = "ready";
                        error = "";
                    }
                } catch (Exception e) {
                    setError(
                        "无法打开系统安装界面：" +
                        (e.getMessage() == null ? "未知错误" : e.getMessage())
                    );
                }
            }
        );
    }

    @JavascriptInterface
    public void openInstallPermissionSettings() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        mainHandler.post(
            () -> {
                try {
                    Intent intent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + activity.getPackageName())
                    );
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    activity.startActivity(intent);
                } catch (Exception e) {
                    setError("无法打开安装权限设置，请到系统设置中允许安装未知应用");
                }
            }
        );
    }

    /** 启动时顺手清理一天前的更新缓存，避免 APK / 残留分段长期占用空间。 */
    void cleanupOldFiles() {
        File dir = new File(activity.getCacheDir(), "updates");
        File[] files = dir.listFiles();
        if (files == null) return;
        long cutoff = System.currentTimeMillis() - 24L * 60L * 60L * 1000L;
        for (File file : files) {
            if (file.lastModified() < cutoff) {
                //noinspection ResultOfMethodCallIgnored
                file.delete();
            }
        }
    }
}
