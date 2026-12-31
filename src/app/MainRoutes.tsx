import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '../components/AppLayout';
import { BackupPage } from '../pages/BackupPage';
import { LibraryPage } from '../pages/LibraryPage';
import { NewQuestionPage } from '../pages/NewQuestionPage';
import { PracticePage } from '../pages/PracticePage';
import { SettingsLicensesPage } from '../pages/SettingsLicensesPage';
import { SettingsGuidePage } from '../pages/SettingsGuidePage';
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
 * 唯一界面风格（纸笺）的页面树：所有页面共用同一套排版、组件、路由与功能；
 * 配色只通过 html[data-palette] 覆盖 accent token，不再有第二套界面模式（D41）。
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
        <Route path="/settings/guide" element={<SettingsGuidePage />} />
        <Route path="/settings/update" element={<SettingsUpdatePage />} />
        <Route path="/settings/licenses" element={<SettingsLicensesPage />} />
        <Route path="/subjects" element={<SubjectManagerPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
