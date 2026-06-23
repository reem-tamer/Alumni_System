import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DataProvider } from './context/DataContext';
import { NotificationProvider } from './context/NotificationContext';

import Layout from './components/Layout/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Feed from './pages/Feed';
import JobPostings from './pages/JobPostings';
import Events from './pages/Events';
import Surveys from './pages/Surveys';
import Announcements from './pages/Announcements';
import Profile from './pages/Profile';
import AlumniNetwork from './pages/AlumniNetwork';

import AdminDashboard from './pages/admin/AdminDashboard';
import ManageUsers from './pages/admin/ManageUsers';
import ManageEvents from './pages/admin/ManageEvents';
import ManageAnnouncements from './pages/admin/ManageAnnouncements';
import ManageSurveys from './pages/admin/ManageSurveys';
import ManageJobs from './pages/admin/ManageJobs';
import AdminSettings from './pages/admin/AdminSettings';

import AlumniDirectory from "./pages/Company/AlumniDirectory";
import CompanyJobs from "./pages/Company/CompanyJobs";

function ProtectedRoute({ children }) {
  const { user, authLoading } = useAuth();
  if (authLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function AdminRoute({ children }) {
  const { user, authLoading } = useAuth();
  if (authLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return children;
}

function PublicRoute({ children }) {
  const { user, authLoading } = useAuth();
  if (authLoading) return null;
  if (user) {
    if (user.role === 'admin') return <Navigate to="/admin" replace />;
    if (user.role === 'company') return <Navigate to="/company/jobs" replace />;
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

function AppContent() {
  const { authLoading } = useAuth();

  if (authLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <div>Loading...</div>
      </div>
    );
  }

  return (
    <DataProvider>
      <Routes>
        <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />

        <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="feed" element={<Feed />} />
          <Route path="jobs" element={<JobPostings />} />
          <Route path="events" element={<Events />} />
          <Route path="surveys" element={<Surveys />} />
          <Route path="announcements" element={<Announcements />} />
          <Route path="profile" element={<Profile />} />
          <Route path="profile/:userId" element={<Profile />} />
          <Route path="/network" element={<AlumniNetwork />} />

          <Route path="company/directory" element={<AlumniDirectory />} />
          <Route path="company/jobs" element={<CompanyJobs />} />
        </Route>

        <Route path="/admin" element={<AdminRoute><Layout /></AdminRoute>}>
          <Route index element={<AdminDashboard />} />
          <Route path="users" element={<ManageUsers />} />
          <Route path="events" element={<ManageEvents />} />
          <Route path="announcements" element={<ManageAnnouncements />} />
          <Route path="surveys" element={<ManageSurveys />} />
          <Route path="jobs" element={<ManageJobs />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </DataProvider>
  );
}

function App() {
  return (
    <NotificationProvider>
      <BrowserRouter>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </BrowserRouter>
    </NotificationProvider>
  );
}

export default App;
