import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UPDATE_INTERVAL_MS } from '../features/update/update';
import {
  UPDATE_AUTO_KEY,
  UPDATE_LAST_CHECKED_KEY,
  useUpdateStore,
} from './updateStore';

const NOW = new Date('2026-12-30T00:00:00Z').getTime();

const NEW_RELEASE = {
  tag_name: 'v9.9.9',
  name: '错笺 v9.9.9',
  body: '- 新版本说明',
  published_at: '2026-12-30T00:00:00Z',
};

const CURRENT_RELEASE = {
  ...NEW_RELEASE,
  tag_name: 'v0.4.6',
  name: '错笺 v0.4.6',
};

function resetStore(): void {
  useUpdateStore.setState({
    autoCheck: true,
    lastCheckedAt: null,
    checking: false,
    status: 'idle',
    release: null,
    error: null,
    promptOpen: false,
  });
}

function stubFetch(payload: unknown = NEW_RELEASE, ok = true): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn(async () => ({
    ok,
    status: ok ? 200 : 500,
    json: async () => payload,
  }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  window.localStorage.clear();
  resetStore();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  window.localStorage.clear();
  resetStore();
});

describe('自动检查更新', () => {
  it('首次启动（未检查过）自动查询，发现新版本打开启动提示并记录检查时间', async () => {
    const fetchMock = stubFetch();
    await useUpdateStore.getState().runAutoCheck();

    const state = useUpdateStore.getState();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(state.status).toBe('available');
    expect(state.release?.tagName).toBe('v9.9.9');
    expect(state.promptOpen).toBe(true);
    expect(state.checking).toBe(false);
    expect(state.lastCheckedAt).toBe(NOW);
    expect(window.localStorage.getItem(UPDATE_LAST_CHECKED_KEY)).toBe(String(NOW));
  });

  it('24 小时内再次进入不重复请求，也不重新弹提示', async () => {
    const fetchMock = stubFetch();
    useUpdateStore.setState({ lastCheckedAt: NOW - UPDATE_INTERVAL_MS + 1 });
    await useUpdateStore.getState().runAutoCheck();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(useUpdateStore.getState().promptOpen).toBe(false);
  });

  it('满 24 小时再次检查；发现新版本时重新弹提示', async () => {
    const fetchMock = stubFetch();
    useUpdateStore.setState({ lastCheckedAt: NOW - UPDATE_INTERVAL_MS });
    await useUpdateStore.getState().runAutoCheck();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(useUpdateStore.getState().promptOpen).toBe(true);
  });

  it('关闭自动检查后不再请求；重新开启只落盘，下次启动才查', async () => {
    const fetchMock = stubFetch();
    useUpdateStore.getState().setAutoCheck(false);
    expect(useUpdateStore.getState().autoCheck).toBe(false);
    expect(window.localStorage.getItem(UPDATE_AUTO_KEY)).toBe('0');

    await useUpdateStore.getState().runAutoCheck();
    expect(fetchMock).not.toHaveBeenCalled();

    useUpdateStore.getState().setAutoCheck(true);
    expect(useUpdateStore.getState().autoCheck).toBe(true);
    expect(window.localStorage.getItem(UPDATE_AUTO_KEY)).toBe('1');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('关闭自动检查会收起已打开的启动提示', () => {
    useUpdateStore.setState({ promptOpen: true });
    useUpdateStore.getState().setAutoCheck(false);
    expect(useUpdateStore.getState().promptOpen).toBe(false);
  });

  it('已是最新版本：不弹提示，状态为 up-to-date', async () => {
    stubFetch(CURRENT_RELEASE);
    await useUpdateStore.getState().runAutoCheck();
    const state = useUpdateStore.getState();
    expect(state.status).toBe('up-to-date');
    expect(state.promptOpen).toBe(false);
    expect(state.release?.tagName).toBe('v0.4.6');
  });

  it('自动检查失败静默：状态 error、不弹提示，但仍记下检查时间', async () => {
    const fetchMock = vi.fn(async () => {
      throw new Error('offline');
    });
    vi.stubGlobal('fetch', fetchMock);
    await useUpdateStore.getState().runAutoCheck();
    const state = useUpdateStore.getState();
    expect(state.status).toBe('error');
    expect(state.error).toContain('offline');
    expect(state.promptOpen).toBe(false);
    expect(state.checking).toBe(false);
    expect(state.lastCheckedAt).toBe(NOW);
  });

  it('GitHub 返回非 2xx 同样进入 error，不弹提示', async () => {
    stubFetch(NEW_RELEASE, false);
    await useUpdateStore.getState().runAutoCheck();
    const state = useUpdateStore.getState();
    expect(state.status).toBe('error');
    expect(state.error).toBe('GitHub 返回 500');
    expect(state.promptOpen).toBe(false);
  });
});

describe('手动检查与提示关闭', () => {
  it('手动检查不受 24 小时节流限制，且不自动弹出启动提示', async () => {
    const fetchMock = stubFetch();
    useUpdateStore.setState({ lastCheckedAt: NOW });
    const outcome = await useUpdateStore.getState().checkNow({ manual: true });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(outcome).toEqual({
      status: 'available',
      release: expect.objectContaining({ tagName: 'v9.9.9' }),
      skipped: false,
    });
    expect(useUpdateStore.getState().promptOpen).toBe(false);
    expect(useUpdateStore.getState().status).toBe('available');
  });

  it('手动检查发现是最新版本：状态 up-to-date 且不弹提示', async () => {
    stubFetch(CURRENT_RELEASE);
    await useUpdateStore.getState().checkNow({ manual: true });
    expect(useUpdateStore.getState().status).toBe('up-to-date');
    expect(useUpdateStore.getState().promptOpen).toBe(false);
  });

  it('暂不更新只关闭本次提示；24 小时内不会再次自动弹', async () => {
    stubFetch();
    await useUpdateStore.getState().runAutoCheck();
    expect(useUpdateStore.getState().promptOpen).toBe(true);

    useUpdateStore.getState().dismissPrompt();
    expect(useUpdateStore.getState().promptOpen).toBe(false);

    await useUpdateStore.getState().runAutoCheck();
    expect(useUpdateStore.getState().promptOpen).toBe(false);
    expect(useUpdateStore.getState().release?.tagName).toBe('v9.9.9');
  });

  it('自动检查与手动检查并发时共用同一个请求', async () => {
    let resolveFetch: (value: unknown) => void = () => {};
    const fetchMock = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    useUpdateStore.setState({ lastCheckedAt: null });

    const auto = useUpdateStore.getState().runAutoCheck();
    const manual = useUpdateStore.getState().checkNow({ manual: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    resolveFetch({
      ok: true,
      status: 200,
      json: async () => NEW_RELEASE,
    });
    await Promise.all([auto, manual]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(useUpdateStore.getState().status).toBe('available');
  });
});
