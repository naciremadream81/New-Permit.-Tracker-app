import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { useQuery } from 'react-query';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Packages from './pages/Packages';
import PackageDetail from './pages/PackageDetail';
import CreatePackage from './pages/CreatePackage';
import Templates from './pages/Templates';
import Counties from './pages/Counties';
import Reports from './pages/Reports';
import { api } from './services/api';
import { toast } from 'react-hot-toast';

function App() {
  // Check API health on app start
  const { data: healthStatus } = useQuery(
    'health',
    () => api.get('/health'),
    {
      retry: false,
      onError: () => {
        toast.error('Unable to connect to the API server. Please check if the backend is running.');
      },
    }
  );

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/packages" element={<Packages />} />
        <Route path="/packages/new" element={<CreatePackage />} />
        <Route path="/packages/:id" element={<PackageDetail />} />
        <Route path="/templates" element={<Templates />} />
        <Route path="/counties" element={<Counties />} />
        <Route path="/reports" element={<Reports />} />
      </Routes>
    </Layout>
  );
}

export default App;
