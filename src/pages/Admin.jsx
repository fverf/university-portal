import React, { useState, useEffect } from 'react';
import { api } from '../lib/api';
import { motion } from 'motion/react';
import { Shield, Trash2, Search, Mail } from 'lucide-react';

const roleMap = {
  student: 'Студент',
  professor: 'Преподаватель',
  admin: 'Админ'
};

const Admin = () => {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    setLoading(true);
    const data = await api.getAdminUsers();
    setUsers(data);
    setLoading(false);
  };

  const handleRoleChange = async (id, role) => {
    await api.updateRole(id, role);
    fetchUsers();
  };

  const handleDelete = async (id) => {
    await api.deleteUser(id);
    setConfirmDeleteId(null);
    fetchUsers();
  };

  const filteredUsers = users.filter(u => 
    u.email.toLowerCase().includes(search.toLowerCase()) ||
    u.firstName.toLowerCase().includes(search.toLowerCase()) ||
    u.lastName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-center gap-6">
        <h1 className="text-3xl font-bold text-brand-dark-brown flex items-center gap-3">
          <Shield size={32} className="text-brand-light-brown" /> Панель администратора
        </h1>
        <div className="relative w-full md:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-light-brown" size={18} />
          <input 
            type="text" 
            placeholder="Поиск пользователей..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-3 border rounded-2xl bg-white shadow-sm focus:ring-2 focus:ring-brand-blue outline-none transition-all"
          />
        </div>
      </div>

      <div className="bg-white rounded-3xl shadow-xl border border-brand-blue overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-brand-blue bg-opacity-30">
              <tr>
                <th className="p-5 text-xs uppercase tracking-wider font-bold text-brand-dark-brown">Пользователь</th>
                <th className="p-5 text-xs uppercase tracking-wider font-bold text-brand-dark-brown">Роль</th>
                <th className="p-5 text-xs uppercase tracking-wider font-bold text-brand-dark-brown">Группа</th>
                <th className="p-5 text-xs uppercase tracking-wider font-bold text-brand-dark-brown">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-blue divide-opacity-20">
              {loading ? (
                <tr><td colSpan="4" className="p-20 text-center text-brand-light-brown">Загрузка данных...</td></tr>
              ) : filteredUsers.length === 0 ? (
                <tr><td colSpan="4" className="p-20 text-center text-brand-light-brown italic">Пользователи не найдены</td></tr>
              ) : filteredUsers.map(u => (
                <tr key={u.id} className="hover:bg-bg-main transition-colors group">
                  <td className="p-5">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-brand-blue bg-opacity-50 flex items-center justify-center text-brand-dark-brown font-bold">
                        {u.firstName[0]}{u.lastName[0]}
                      </div>
                      <div>
                        <p className="font-bold text-brand-dark-brown">{u.firstName} {u.lastName}</p>
                        <p className="text-xs text-brand-light-brown flex items-center gap-1"><Mail size={12} /> {u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-5">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest ${
                      u.role === 'admin' ? 'bg-purple-100 text-purple-700' :
                      u.role === 'professor' ? 'bg-blue-100 text-blue-700' :
                      'bg-gray-100 text-gray-700'
                    }`}>
                      {roleMap[u.role] || u.role}
                    </span>
                  </td>
                  <td className="p-5 text-brand-light-brown font-medium">{u.groupName || '—'}</td>
                  <td className="p-5">
                    <div className="flex items-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
                      <select 
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        className="p-1 text-xs border rounded bg-bg-main outline-none focus:ring-1 focus:ring-brand-blue"
                      >
                        <option value="student">Студент</option>
                        <option value="professor">Преподаватель</option>
                        <option value="admin">Админ</option>
                      </select>
                      {confirmDeleteId === u.id ? (
                        <div className="flex items-center gap-1">
                          <button onClick={() => handleDelete(u.id)} className="text-xs bg-red-500 text-white px-2 py-1 rounded hover:bg-red-600">Да</button>
                          <button onClick={() => setConfirmDeleteId(null)} className="text-xs bg-gray-200 text-gray-700 px-2 py-1 rounded hover:bg-gray-300">Нет</button>
                        </div>
                      ) : (
                        <button 
                          onClick={() => setConfirmDeleteId(u.id)}
                          className="p-2 text-red-500 hover:bg-red-50 rounded-full transition-colors"
                          title="Удалить пользователя"
                        >
                          <Trash2 size={18} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Admin;
