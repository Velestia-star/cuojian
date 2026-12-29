import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { appStore } from './app/deps';
import { useAppStore } from './app/useAppStore';
import { UiModeProvider, useUiMode } from './app/uiMode';
import { ClassicApp } from './classic/App';
import { AmbientCanvas } from './components/AmbientCanvas';
import { AppLayout } from './components/AppLayout';
import { BackupPage } from './pages/BackupPage';
import { LibraryPage } from './pages/LibraryPage';
import { NewQuestionPage } from './pages/NewQuestionPage';
import { PracticePage } from './pages/PracticePage';
import {
  SettingsAboutPage,
  SettingsAppearancePage,
  SettingsDataPage,
  SettingsPage,
} from './pages/SettingsPage';
import { SubjectManagerPage } from './pages/SubjectManagerPage';
import { SummaryPage } from './pages/SummaryPage';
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

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<LibraryPage />} />
        <Route path="/new" element={<NewQuestionPage />} />
        <Route path="/practice" element={<PracticePage />} />
        <Route path="/summary" element={<SummaryPage />} />
        <Route path="/backup" element={<BackupPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/settings/appearance" element={<SettingsAppearancePage />} />
        <Route path="/settings/data" element={<SettingsDataPage />} />
        <Route path="/settings/about" element={<SettingsAboutPage />} />
        <Route path="/subjects" element={<SubjectManagerPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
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
        <AppRoutes />
      </HashRouter>
    </UiModeProvider>
  );
}
