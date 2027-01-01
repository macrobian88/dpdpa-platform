import { Routes, Route } from 'react-router-dom';
import FrameworksListPage from './FrameworksListPage.jsx';
import CreateFrameworkPage from './CreateFrameworkPage.jsx';
import FrameworkBuilderPage from './FrameworkBuilderPage.jsx';

/**
 * Framework sub-router handling list, create, and builder routes.
 * @returns {JSX.Element}
 */
export default function FrameworksPage() {
  return (
    <Routes>
      <Route index element={<FrameworksListPage />} />
      <Route path="new" element={<CreateFrameworkPage />} />
      <Route path=":id" element={<FrameworkBuilderPage />} />
    </Routes>
  );
}
