import { Routes, Route } from 'react-router-dom';
import QueriesListPage from './QueriesListPage.jsx';
import QueryDetailPage from './QueryDetailPage.jsx';

export default function QueriesPage() {
  return (
    <Routes>
      <Route index element={<QueriesListPage />} />
      <Route path=":id" element={<QueryDetailPage />} />
    </Routes>
  );
}
