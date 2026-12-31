'use strict';

// Windows 应用内更新（D43 / D50）：只接受本站 Release 的 Setup 安装包，按 GitHub API
// 提供的 SHA-256 校验通过后才允许主进程启动安装程序。下载优先走 gh-proxy.com 镜像，
// 失败自动回退 GitHub 固定 Release 地址；渲染层拿不到 Node / 文件系统。

const crypto = require('node:crypto');
const fs = require('node:fs');
const https = require('node:https');
const path = require('node:path');

const DOWNLOAD_PREFIX = 'https://github.com/Velestia-star/cuojian/releases/download/';
const MIRROR_PREFIX = 'https://gh-proxy.com/';
const MIRROR_HOST = 'gh-proxy.com';
const FILE_PATTERN = /^CuoJian-\d+\.\d+\.\d+-Setup\.exe$/;
const SHA256_PATTERN = /^[0-9a-fA-F]{64}$/;
const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;

/** 校验渲染层传来的更新请求；任何字段不合法都直接拒绝。 */
function validateRequest(request) {
  if (!request || typeof request !== 'object') {
    throw new Error('更新请求格式不正确');
  }
  const { url, sha256, fileName, size, version } = request;
  if (typeof url !== 'string' || !url.startsWith(DOWNLOAD_PREFIX)) {
    throw new Error('更新地址不受信任');
  }
  if (typeof sha256 !== 'string' || !SHA256_PATTERN.test(sha256)) {
    throw new Error('安装包摘要不合法');
  }
  if (typeof fileName !== 'string' || !FILE_PATTERN.test(fileName)) {
    throw new Error('安装包文件名不合法');
  }
  if (typeof version !== 'string' || !VERSION_PATTERN.test(version)) {
    throw new Error('版本号不合法');
  }
  if (fileName !== `CuoJian-${version}-Setup.exe`) {
    throw new Error('安装包与版本不匹配');
  }
  if (!Number.isFinite(size) || size <= 0) {
    throw new Error('安装包大小不合法');
  }
  return {
    url,
    sha256: sha256.toLowerCase(),
    fileName,
    size: Math.round(size),
    version,
  };
}

/** 固定顺序：gh-proxy.com 镜像优先（只转发同一 GitHub Release 资产），失败回退 GitHub。 */
function downloadUrlsFor(canonicalUrl) {
  return [`${MIRROR_PREFIX}${canonicalUrl}`, canonicalUrl];
}

/**
 * 下载并校验 Windows Setup。
 * registerRequest 让调用方持有当前 HTTP 请求，用于取消；成功 / 失败都会清空。
 * httpsImpl 允许单测注入假的 https 客户端，生产默认用 node:https。
 */
function downloadUpdate(request, destDir, onProgress, registerRequest, httpsImpl = https) {
  const clean = validateRequest(request);
  const candidates = downloadUrlsFor(clean.url);
  return new Promise((resolve, reject) => {
    fs.mkdirSync(destDir, { recursive: true });
    const partPath = path.join(destDir, `${clean.fileName}.part`);
    const targetPath = path.join(destDir, clean.fileName);
    let settled = false;
    let currentReq = null;
    let lastError = new Error('下载更新失败，请重试');

    const finish = (error) => {
      if (settled) return;
      settled = true;
      currentReq = null;
      registerRequest?.(null);
      if (error) {
        try {
          fs.rmSync(partPath, { force: true });
        } catch {
          // 临时文件清不掉也不影响错误提示
        }
        reject(error);
      } else {
        resolve({ path: targetPath, ...clean });
      }
    };

    const startCandidate = (index) => {
      if (settled) return;
      if (index >= candidates.length) {
        finish(lastError);
        return;
      }
      try {
        fs.rmSync(partPath, { force: true });
      } catch {
        // 下一次尝试会重新创建
      }
      let redirects = 0;
      let attemptDone = false;
      let lastSent = 0;
      const digest = crypto.createHash('sha256');

      const failAttempt = (error) => {
        if (attemptDone || settled) return;
        attemptDone = true;
        currentReq = null;
        registerRequest?.(null);
        try {
          fs.rmSync(partPath, { force: true });
        } catch {
          // 清不掉也继续回退
        }
        lastError = error instanceof Error ? error : new Error(String(error));
        startCandidate(index + 1);
      };

      const get = (url) => {
        if (attemptDone || settled) return;
        let parsed;
        try {
          parsed = new URL(url);
        } catch {
          failAttempt(new Error('更新地址不正确'));
          return;
        }
        const host = parsed.hostname;
        const trustedHost =
          host === 'github.com' || host.endsWith('.githubusercontent.com') || host === MIRROR_HOST;
        if (parsed.protocol !== 'https:' || !trustedHost) {
          failAttempt(new Error('更新地址不受信任'));
          return;
        }
        const req = httpsImpl.get(
          parsed,
          {
            headers: { 'User-Agent': 'CuoJian-Updater', Accept: 'application/octet-stream' },
            timeout: 30000,
          },
          (res) => {
            if (attemptDone || settled) {
              res.resume();
              return;
            }
            if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
              currentReq = null;
              res.resume();
              redirects += 1;
              if (redirects > 5) {
                failAttempt(new Error('更新下载重定向过多'));
                return;
              }
              get(new URL(res.headers.location, url).toString());
              return;
            }
            if (res.statusCode !== 200) {
              currentReq = null;
              res.resume();
              failAttempt(new Error(`下载更新失败（HTTP ${res.statusCode}）`));
              return;
            }
            let downloaded = 0;
            let responseDone = false;
            let pendingAbort = null;
            const output = fs.createWriteStream(partPath, { flags: 'w' });
            const abort = (error) => {
              if (responseDone) return;
              responseDone = true;
              pendingAbort = error;
              res.destroy();
              output.destroy();
            };
            output.on('error', abort);
            output.on('close', () => {
              if (pendingAbort !== null) {
                const error = pendingAbort;
                pendingAbort = null;
                failAttempt(error);
              }
            });
            res.on('error', abort);
            res.on('data', (chunk) => {
              if (responseDone) return;
              downloaded += chunk.length;
              if (downloaded > clean.size) {
                abort(new Error('安装包大小不符，请重试'));
                return;
              }
              digest.update(chunk);
              if (!output.write(chunk)) {
                res.pause();
                output.once('drain', () => res.resume());
              }
              if (Date.now() - lastSent >= 200 || downloaded >= clean.size) {
                lastSent = Date.now();
                onProgress?.({ state: 'downloading', downloaded, total: clean.size });
              }
            });
            res.on('end', () => {
              if (responseDone) return;
              output.end(() => {
                if (responseDone) return;
                if (downloaded !== clean.size) {
                  abort(new Error('安装包大小不符，请重试'));
                  return;
                }
                onProgress?.({ state: 'verifying', downloaded, total: clean.size });
                if (digest.digest('hex') !== clean.sha256) {
                  abort(new Error('安装包校验失败，请重试'));
                  return;
                }
                try {
                  fs.rmSync(targetPath, { force: true });
                  fs.renameSync(partPath, targetPath);
                } catch {
                  abort(new Error('无法保存安装包，请重试'));
                  return;
                }
                responseDone = true;
                attemptDone = true;
                currentReq = null;
                registerRequest?.(null);
                onProgress?.({ state: 'ready', downloaded, total: clean.size });
                finish(null);
              });
            });
          },
        );
        currentReq = req;
        registerRequest?.(req);
        req.on('timeout', () => {
          // 重定向后的旧请求可能还挂着 timeout；只让当前活跃请求的失败终止下载。
          if (!attemptDone && currentReq === req) {
            req.destroy(new Error('下载超时，请检查网络后重试'));
          }
        });
        req.on('error', (error) => {
          if (currentReq === req) failAttempt(error);
        });
      };

      get(candidates[index]);
    };

    startCandidate(0);
  });
}

module.exports = {
  validateRequest,
  downloadUpdate,
  downloadUrlsFor,
  DOWNLOAD_PREFIX,
  MIRROR_PREFIX,
};
