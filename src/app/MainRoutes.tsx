import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '../components/AppLayout';
import { BackupPage } from '../pages/BackupPage';
import { LibraryPage } from '../pages/LibraryPage';
import { NewQuestionPage } from '../pages/NewQuestionPage';
import { PracticePage } from '../pages/PracticePage';
import { SettingsLicensesPage } from '../pages/SettingsLicensesPage';
import {
  SettingsAboutPage,
  SettingsAppearancePage,
  SettingsDataPage,
  SettingsPage,
} from '../pages/SettingsPage';
import { SettingsUpdatePage } from '../pages/SettingsUpdatePage';
import { SubjectManagerPage } from '../pages/SubjectManagerPage';
import { SummaryPage } from '../pages/SummaryPage';

/**
 * 纸笺与原生共用的页面树：两套界面只在 .classicRoot 色板 / mode 上不同，
 * 排版、组件、路由与功能（含题目互传）保持同一份实现，避免再次漂移。
 */
export function MainRoutes() {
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
        <Route path="/settings/update" element={<SettingsUpdatePage />} />
        <Route path="/settings/licenses" element={<SettingsLicensesPage />} />
        <Route path="/subjects" element={<SubjectManagerPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
