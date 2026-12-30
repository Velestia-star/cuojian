import { useEffect } from 'react';
import { HashRouter } from 'react-router-dom';
import { BackButtonBridge } from './app/BackButtonBridge';
import { appStore } from './app/deps';
import { MainRoutes } from './app/MainRoutes';
import { useAppStore } from './app/useAppStore';
import { UiModeProvider, useUiMode } from './app/uiMode';
import { ClassicApp } from './classic/App';
import { AmbientCanvas } from './components/AmbientCanvas';
import styles from './App.module.css';

let booted = false;

function BootScreen({ detail }: { detail?: string }) {
  return (
    <div className={styles.bootShell}>
      <AmbientCanvas />
      <div className={styles.boot}>
        <span className={styles.bootSeal} aria-hidden="true">
          笺
        </span>
        <p className={styles.bootTitle}>错笺</p>
        {detail ? (
          <>
            <p className={styles.bootText}>本地数据库打不开</p>
            <p className={styles.detail}>{detail}</p>
          </>
        ) : (
          <>
            <p className={styles.bootText}>正在打开本地题库…</p>
            <span className={styles.bootLine} aria-hidden="true" />
          </>
        )}
      </div>
    </div>
  );
}

function AppRoutes() {
  const { mode } = useUiMode();
  if (mode === 'classic') return <ClassicApp />;
  return <MainRoutes />;
}

export default function App() {
  const ready = useAppStore((s) => s.ready);
  const bootError = useAppStore((s) => s.bootError);

  // StrictMode 下 effect 会跑两次，用模块级标记避免重复恢复队列
  useEffect(() => {
    if (booted) return;
    booted = true;
    void appStore.getState().init();
  }, []);

  if (!ready) return <BootScreen />;
  if (bootError) return <BootScreen detail={bootError} />;

  return (
    <UiModeProvider>
      <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <BackButtonBridge />
        <AppRoutes />
      </HashRouter>
    </UiModeProvider>
  );
}
