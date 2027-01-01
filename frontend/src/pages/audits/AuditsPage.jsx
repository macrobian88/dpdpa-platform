import { Routes, Route } from 'react-router-dom';
import AuditsListPage from './AuditsListPage.jsx';
import CreateAuditPage from './CreateAuditPage.jsx';
import AuditWorkspacePage from './AuditWorkspacePage.jsx';

/**
 * Audit sub-router handling list, create, and workspace routes.
 * @returns {JSX.Element}
 */
export default function AuditsPage() {
  return (
    <Routes>
      <Route index element={<AuditsListPage />} />
      <Route path="new" element={<CreateAuditPage />} />
      <Route path=":id" element={<AuditWorkspacePage />} />
    </Routes>
  );
}
