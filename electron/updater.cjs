'use strict';

// Windows 应用内更新（D43）：只接受本站 Release 的 Setup 安装包，按 GitHub API
// 提供的 SHA-256 校验通过后才允许主进程启动安装程序。渲染层拿不到 Node / 文件系统。

const crypto = require('node:crypto');
const fs = require('node:fs');
const https = require('node:https');
const path = require('node:path');

const DOWNLOAD_PREFIX = 'https://github.com/Velestia-star/cuojian/releases/download/';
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

/**
 * 下载并校验 Windows Setup。
 * registerRequest 让调用方持有当前 HTTP 请求，用于取消；成功 / 失败都会清空。
 */
function downloadUpdate(request, destDir, onProgress, registerRequest) {
  const clean = validateRequest(request);
  return new Promise((resolve, reject) => {
    fs.mkdirSync(destDir, { recursive: true });
    const partPath = path.join(destDir, `${clean.fileName}.part`);
    const targetPath = path.join(destDir, clean.fileName);
    const digest = crypto.createHash('sha256');
    let settled = false;
    let redirects = 0;
    let lastSent = 0;
    let currentReq = null;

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

    const get = (url) => {
      let parsed;
      try {
        parsed = new URL(url);
      } catch {
        finish(new Error('更新地址不正确'));
        return;
      }
      if (
        parsed.protocol !== 'https:' ||
        !(parsed.hostname === 'github.com' || parsed.hostname.endsWith('.githubusercontent.com'))
      ) {
        finish(new Error('更新地址不受信任'));
        return;
      }
      const req = https.get(
        parsed,
        {
          headers: { 'User-Agent': 'CuoJian-Updater', Accept: 'application/octet-stream' },
          timeout: 30000,
        },
        (res) => {
          if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
            currentReq = null;
            res.resume();
            redirects += 1;
            if (redirects > 5) {
              finish(new Error('更新下载重定向过多'));
              return;
            }
            get(new URL(res.headers.location, url).toString());
            return;
          }
          if (res.statusCode !== 200) {
            currentReq = null;
            res.resume();
            finish(new Error(`下载更新失败（HTTP ${res.statusCode}）`));
            return;
          }
          let downloaded = 0;
          let done = false;
          const output = fs.createWriteStream(partPath, { flags: 'w' });
          const abort = (error) => {
            if (done) return;
            done = true;
            res.destroy();
            output.destroy();
            finish(error);
          };
          output.on('error', abort);
          res.on('error', abort);
          res.on('data', (chunk) => {
            if (done) return;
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
            if (done) return;
            output.end(() => {
              if (done) return;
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
              done = true;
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
        if (currentReq === req) req.destroy(new Error('下载超时，请检查网络后重试'));
      });
      req.on('error', (error) => {
        if (currentReq === req) finish(error);
      });
    };

    get(clean.url);
  });
}

module.exports = { validateRequest, downloadUpdate, DOWNLOAD_PREFIX };
