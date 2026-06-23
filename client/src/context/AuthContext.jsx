import { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [pendingCompanies, setPendingCompanies] = useState([]);

  // Restore session on mount
  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      setAuthLoading(false);
      return;
    }
    api.get('/auth/me')
      .then((res) => {
        const u = res.data?.user || res.data;
        setUser(normalizeUser(u));
        if (u.role === 'admin') loadPendingCompanies();
      })
      .catch(() => {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
      })
      .finally(() => setAuthLoading(false));
  }, []);

  const normalizeUser = (u) => ({
    ...u,
    id: u.id || u._id,
    profileImage: u.profileImage || u.avatar || null,
  });

  const loadPendingCompanies = async () => {
    try {
      const res = await api.get('/admin/users?role=company');
      const companies = (res.data || []).filter((c) => c.approvalStatus === 'pending');
      setPendingCompanies(companies);
    } catch {
      // non-critical
    }
  };

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { accessToken, refreshToken, user: u } = res.data;
    localStorage.setItem('accessToken', accessToken);
    if (refreshToken) localStorage.setItem('refreshToken', refreshToken);
    const normalized = normalizeUser(u);
    setUser(normalized);
    if (normalized.role === 'admin') loadPendingCompanies();
    return { success: true, role: normalized.role };
  };

  const register = async (userData) => {
    const res = await api.post('/auth/register', userData);
    const isCompany = userData.role === 'company';
    if (isCompany) {
      return { success: true, pendingApproval: true };
    }
    const { accessToken, refreshToken, user: u } = res.data;
    localStorage.setItem('accessToken', accessToken);
    if (refreshToken) localStorage.setItem('refreshToken', refreshToken);
    setUser(normalizeUser(u));
    return { success: true, pendingApproval: false };
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout', {});
    } catch {
      // ignore
    }
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    setUser(null);
    setPendingCompanies([]);
  };

  const updateProfile = (updates) => {
    setUser((prev) => ({ ...prev, ...updates, profileImage: updates.profileImage || updates.avatar || prev?.profileImage }));
  };

  const approveCompany = async (companyId) => {
    await api.patch(`/admin/users/${companyId}/approval`, { approved: true });
    setPendingCompanies((prev) => prev.filter((c) => c.id !== companyId));
  };

  const rejectCompany = async (companyId) => {
    await api.patch(`/admin/users/${companyId}/approval`, { approved: false });
    setPendingCompanies((prev) => prev.filter((c) => c.id !== companyId));
  };

  return (
    <AuthContext.Provider value={{
      user, authLoading, login, register, logout, updateProfile,
      pendingCompanies, approveCompany, rejectCompany,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
