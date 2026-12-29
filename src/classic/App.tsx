import { Navigate, Route, Routes } from 'react-router-dom';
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

/**
 * 原生界面。与新版共用同一套 store / 路由 / 数据，
 * 只替换视觉层，所以切换界面不会丢当前一轮、也不会迁移数据。
 */
export function ClassicApp() {
  return (
    <div className="classicRoot">
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<LibraryPage />} />
          <Route path="/new" element={<NewQuestionPage />} />
          <Route path="/practice" element={<PracticePage />} />
          <Route path="/summary" element={<SummaryPage />} />
          <Route path="/backup" element={<BackupPage />} />
          <Route path="/subjects" element={<SubjectManagerPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/appearance" element={<SettingsAppearancePage />} />
          <Route path="/settings/data" element={<SettingsDataPage />} />
          <Route path="/settings/about" element={<SettingsAboutPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </div>
  );
}
