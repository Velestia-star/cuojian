import { describe, expect, it } from 'vitest';
import {
  detectUpdatePlatform,
  normalizeDesktopUpdateState,
  parseAndroidUpdaterState,
} from './nativeUpdate';

describe('应用内更新原生状态解析', () => {
  it('Android：解析下载 / 权限状态，脏数据与坏 JSON 回 idle', () => {
    expect(
      parseAndroidUpdaterState(
        JSON.stringify({
          state: 'downloading',
          downloaded: 1500,
          total: 1200,
          error: '',
          fileName: 'cuojian-9.9.9.apk',
          versionName: '9.9.9',
          canInstall: true,
        }),
      ),
    ).toEqual({
      state: 'downloading',
      downloaded: 1200,
      total: 1200,
      error: '',
      fileName: 'cuojian-9.9.9.apk',
      versionName: '9.9.9',
      canInstall: true,
    });
    expect(parseAndroidUpdaterState('not-json')).toMatchObject({ state: 'idle' });
    expect(parseAndroidUpdaterState(JSON.stringify({ state: 'weird' }))).toMatchObject({
      state: 'idle',
    });
  });

  it('Windows：保留 ready / installing，未知状态回 idle', () => {
    expect(
      normalizeDesktopUpdateState({
        state: 'ready',
        version: '9.9.9',
        downloaded: 100,
        total: 100,
        error: '',
      }),
    ).toEqual({ state: 'ready', version: '9.9.9', downloaded: 100, total: 100, error: '' });
    expect(normalizeDesktopUpdateState({ state: 'unknown' })).toMatchObject({ state: 'idle' });
    expect(normalizeDesktopUpdateState(null)).toMatchObject({ state: 'idle' });
  });

  it('按原生桥是否存在判断平台', () => {
    const win = {} as Window;
    expect(detectUpdatePlatform(win)).toBe('web');
    win.CuojianUpdater = {
      startDownload: () => undefined,
      getState: () => '{}',
      install: () => undefined,
      openInstallPermissionSettings: () => undefined,
      cancelDownload: () => undefined,
    };
    expect(detectUpdatePlatform(win)).toBe('android');
    delete win.CuojianUpdater;
    win.cuojianDesktop = {
      platform: 'win32',
      downloadUpdate: async () => ({
        state: 'idle',
        version: '',
        downloaded: 0,
        total: 0,
        error: '',
      }),
      cancelUpdate: async () => ({
        state: 'idle',
        version: '',
        downloaded: 0,
        total: 0,
        error: '',
      }),
      installUpdate: async () => ({ started: true }),
      getUpdateState: async () => ({
        state: 'idle',
        version: '',
        downloaded: 0,
        total: 0,
        error: '',
      }),
      onUpdateProgress: () => () => undefined,
    };
    expect(detectUpdatePlatform(win)).toBe('windows');
  });
});
