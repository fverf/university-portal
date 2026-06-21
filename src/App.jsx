import React, { createContext, useContext, useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useNavigate } from 'react-router-dom';
import { api } from './lib/api';
import Login from './pages/Login';
import Student from './pages/Student';
import Professor from './pages/Professor';
import Admin from './pages/Admin';
import { LogOut, User as UserIcon } from 'lucide-react';

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

const ProtectedRoute = ({ children, role }) => {
  const { user, loading } = useAuth();
  if (loading) return <div>Загрузка...</div>;
  if (!user) return <Navigate to="/login" />;
  if (role && user.role !== role) return <Navigate to={`/${user.role}`} />;
  return children;
};

const roleMap = {
  student: 'Студент',
  professor: 'Преподаватель',
  admin: 'Админ'
};

const Layout = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-brand-dark-brown text-white p-4 shadow-md">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <Link to="/" className="text-2xl font-bold tracking-tight">Распределение студентов</Link>
          {user && (
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <UserIcon size={20} />
                <span className="hidden sm:inline">{user.firstName} {user.lastName} ({roleMap[user.role] || user.role})</span>
              </div>
              <button 
                onClick={() => { logout(); navigate('/login'); }}
                className="bg-brand-light-brown hover:bg-opacity-80 px-3 py-1 rounded flex items-center gap-1 transition-all"
              >
                <LogOut size={18} />
                <span className="hidden sm:inline">Выход</span>
              </button>
            </div>
          )}
        </div>
      </header>
      <main className="flex-grow max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {children}
      </main>
    </div>
  );
};

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      api.getMe()
        .then(setUser)
        .catch(() => localStorage.removeItem('token'))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = (token, userData) => {
    localStorage.setItem('token', token);
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      <Router>
        <Layout>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/student" element={<ProtectedRoute role="student"><Student /></ProtectedRoute>} />
            <Route path="/professor" element={<ProtectedRoute role="professor"><Professor /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute role="admin"><Admin /></ProtectedRoute>} />
            <Route path="/" element={
              user ? <Navigate to={`/${user.role}`} /> : <Navigate to="/login" />
            } />
          </Routes>
        </Layout>
      </Router>
    </AuthContext.Provider>
  );
}
