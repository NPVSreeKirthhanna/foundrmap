import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { WorkspaceProvider } from '@/src/hooks/useWorkspaceData';
import WorkspaceLayout from '@/src/layouts/WorkspaceLayout';
import LandingPage from '@/src/pages/LandingPage';
import OverviewPage from '@/src/pages/OverviewPage';
import ProfilePage from '@/src/pages/ProfilePage';
import DiscoverPage from '@/src/pages/DiscoverPage';
import SavedFoundersPage from '@/src/pages/SavedFoundersPage';
import FounderProfilePage from '@/src/pages/FounderProfilePage';
import EmailStudioPage from '@/src/pages/EmailStudioPage';
import OutreachTrackerPage from '@/src/pages/OutreachTrackerPage';
import DatabasePage from '@/src/pages/DatabasePage';
import SettingsPage from '@/src/pages/SettingsPage';

export default function App() {
  return (
    <WorkspaceProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/app" element={<WorkspaceLayout />}>
            <Route index element={<OverviewPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="discover" element={<DiscoverPage />} />
            <Route path="saved" element={<SavedFoundersPage />} />
            <Route path="founders/:founderId" element={<FounderProfilePage />} />
            <Route path="email" element={<EmailStudioPage />} />
            <Route path="email/:founderId" element={<EmailStudioPage />} />
            <Route path="outreach" element={<OutreachTrackerPage />} />
            <Route path="database" element={<DatabasePage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </WorkspaceProvider>
  );
}
