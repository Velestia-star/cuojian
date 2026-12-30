import { useCallback, useEffect, useRef, useState } from 'react';
import type { UpdateAsset } from './update';
import {
  normalizeDesktopUpdateState,
  parseAndroidUpdaterState,
  type DesktopUpdateState,
  type UpdatePlatform,
} from './nativeUpdate';

export type InstallerPhase =
  | 'idle'
  | 'downloading'
  | 'verifying'
  | 'needs-permission'
  | 'ready'
  | 'installing'
  | 'error';

export interface NativeUpdateView {
  phase: InstallerPhase;
  downloaded: number;
  total: number;
  error: string | null;
  canInstall: boolean;
}

const INITIAL_VIEW: NativeUpdateView = {
  phase: 'idle',
  downloaded: 0,
  total: 0,
  error: null,
  canInstall: false,
};

function errorText(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function sameVersion(stateVersion: string, version: string): boolean {
  return stateVersion === '' || stateVersion === version;
}

export interface NativeUpdateController {
  view: NativeUpdateView;
  start: () => void;
  install: () => void;
  cancel: () => void;
  openPermissionSettings: () => void;
}

/**
 * 应用内更新的状态机：下载进度来自 Android 原生 / Electron 主进程，前端只负责展示。
 * Android 用轮询读取原生状态（下载在原生线程）；Windows 由主进程推送进度。
 * 组件卸载不会中断下载；重新进入更新页会读取原生 / 主进程的当前状态并继续显示。
 */
export function useNativeUpdate(
  platform: UpdatePlatform,
  asset: UpdateAsset | null,
  version: string,
): NativeUpdateController {
  const [view, setView] = useState<NativeUpdateView>(INITIAL_VIEW);
  const viewRef = useRef(view);
  viewRef.current = view;

  const applyAndroid = useCallback(
    (raw: string): void => {
      const next = parseAndroidUpdaterState(raw);
      if (!sameVersion(next.versionName, version)) {
        setView(INITIAL_VIEW);
        return;
      }
      if (next.state === 'idle') {
        setView(INITIAL_VIEW);
        return;
      }
      setView({
        phase: next.state === 'needsPermission' ? 'needs-permission' : next.state,
        downloaded: next.downloaded,
        total: next.total,
        error: next.error || null,
        canInstall: next.canInstall,
      });
    },
    [version],
  );

  const applyDesktop = useCallback(
    (raw: unknown): void => {
      const next: DesktopUpdateState = normalizeDesktopUpdateState(raw);
      if (!sameVersion(next.version, version)) {
        setView(INITIAL_VIEW);
        return;
      }
      if (next.state === 'idle') {
        setView(INITIAL_VIEW);
        return;
      }
      setView({
        phase: next.state,
        downloaded: next.downloaded,
        total: next.total,
        error: next.error || null,
        canInstall: true,
      });
    },
    [version],
  );

  // 挂载 / 资产变化时接入当前原生状态；Windows 同时订阅主进程进度。
  useEffect(() => {
    if (!asset || platform === 'web') {
      setView(INITIAL_VIEW);
      return;
    }
    let disposed = false;
    if (platform === 'android') {
      const bridge = window.CuojianUpdater;
      if (!bridge) {
        setView(INITIAL_VIEW);
        return;
      }
      applyAndroid(bridge.getState());
      return () => {
        disposed = true;
      };
    }
    const api = window.cuojianDesktop;
    if (!api) {
      setView(INITIAL_VIEW);
      return;
    }
    const unsubscribe = api.onUpdateProgress((state) => {
      if (!disposed) applyDesktop(state);
    });
    void api
      .getUpdateState()
      .then((state) => {
        if (!disposed) applyDesktop(state);
      })
      .catch(() => {
        // 主进程还没启动下载时读取失败不影响页面
      });
    return () => {
      disposed = true;
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [platform, asset, applyAndroid, applyDesktop]);

  // Android 下载 / 校验中轮询原生状态；取消或完成会自动停下。
  useEffect(() => {
    if (platform !== 'android' || !asset) return;
    if (view.phase !== 'downloading' && view.phase !== 'verifying' && view.phase !== 'installing') {
      return;
    }
    const bridge = window.CuojianUpdater;
    if (!bridge) return;
    const timer = window.setInterval(() => applyAndroid(bridge.getState()), 350);
    return () => window.clearInterval(timer);
  }, [platform, asset, view.phase, applyAndroid]);

  // 从系统「安装未知应用」设置返回后：若已授权就继续安装。
  useEffect(() => {
    if (platform !== 'android' || !asset) return;
    const onVisible = (): void => {
      if (document.visibilityState !== 'visible') return;
      const bridge = window.CuojianUpdater;
      if (!bridge) return;
      const next = parseAndroidUpdaterState(bridge.getState());
      if (next.state === 'needsPermission' && next.canInstall) {
        bridge.install();
      }
      applyAndroid(bridge.getState());
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [platform, asset, applyAndroid]);

  const start = useCallback((): void => {
    if (!asset) return;
    if (platform === 'android') {
      const bridge = window.CuojianUpdater;
      if (!bridge) return;
      setView({
        phase: 'downloading',
        downloaded: 0,
        total: asset.size,
        error: null,
        canInstall: viewRef.current.canInstall,
      });
      try {
        bridge.startDownload(asset.url, asset.sha256, asset.name, version, asset.size);
        applyAndroid(bridge.getState());
      } catch (error) {
        setView({
          phase: 'error',
          downloaded: 0,
          total: asset.size,
          error: errorText(error, '无法开始下载安装包'),
          canInstall: false,
        });
      }
      return;
    }
    if (platform === 'windows') {
      const api = window.cuojianDesktop;
      if (!api) return;
      setView({
        phase: 'downloading',
        downloaded: 0,
        total: asset.size,
        error: null,
        canInstall: true,
      });
      void api
        .downloadUpdate({
          url: asset.url,
          sha256: asset.sha256,
          fileName: asset.name,
          size: asset.size,
          version,
        })
        .then((state) => applyDesktop(state))
        .catch((error) => {
          setView({
            phase: 'error',
            downloaded: 0,
            total: asset.size,
            error: errorText(error, '无法开始下载安装包'),
            canInstall: true,
          });
        });
    }
  }, [asset, platform, version, applyAndroid, applyDesktop]);

  const install = useCallback((): void => {
    if (!asset) return;
    if (platform === 'android') {
      const bridge = window.CuojianUpdater;
      if (!bridge) return;
      bridge.install();
      applyAndroid(bridge.getState());
      return;
    }
    if (platform === 'windows') {
      const api = window.cuojianDesktop;
      if (!api) return;
      setView((current) => ({ ...current, phase: 'installing', error: null }));
      void api
        .installUpdate()
        .then((result) => {
          if (!result.started) {
            setView((current) => ({
              ...current,
              phase: 'error',
              error: result.error || '无法启动安装程序',
            }));
          }
        })
        .catch((error) => {
          setView((current) => ({
            ...current,
            phase: 'error',
            error: errorText(error, '无法启动安装程序'),
          }));
        });
    }
  }, [asset, platform, applyAndroid]);

  const cancel = useCallback((): void => {
    if (!asset) return;
    if (platform === 'android') {
      const bridge = window.CuojianUpdater;
      if (!bridge) return;
      bridge.cancelDownload();
      applyAndroid(bridge.getState());
      return;
    }
    if (platform === 'windows') {
      const api = window.cuojianDesktop;
      if (!api) return;
      void api
        .cancelUpdate()
        .then((state) => applyDesktop(state))
        .catch(() => undefined);
    }
  }, [asset, platform, applyAndroid, applyDesktop]);

  const openPermissionSettings = useCallback((): void => {
    if (platform !== 'android') return;
    window.CuojianUpdater?.openInstallPermissionSettings();
  }, [platform]);

  return { view, start, install, cancel, openPermissionSettings };
}
