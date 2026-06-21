import React, { useState, useEffect } from 'react';
import { api } from '../lib/api';
import { motion } from 'motion/react';
import { Filter, Download, Plus, Trash2, Users, ChevronRight, UserPlus, UserMinus, Search } from 'lucide-react';
import { useAuth } from '../App';

const studentDirections = ['Backend', 'Frontend', 'Java', 'Data Scientists'];
const groupDirections = ['Backend', 'Frontend', 'Java', 'Data Scientists', 'Практика', 'Английский'];

const Professor = () => {
  const [state, setState] = useState('students');
  const [students, setStudents] = useState([]);
  const [groups, setGroups] = useState([]);
  const [allGroups, setAllGroups] = useState([]);
  const [filter, setFilter] = useState({ direction: '', debtStatus: 'all' });
  const [newGroup, setNewGroup] = useState({ name: '', direction: groupDirections[0] });
  const [selectedStudentsForNewGroup, setSelectedStudentsForNewGroup] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [confirmDeleteGroupId, setConfirmDeleteGroupId] = useState(null);
  const [groupMembers, setGroupMembers] = useState([]);
  const { user } = useAuth();

  useEffect(() => {
    fetchStudents();
    fetchGroups();
    fetchAllGroups();
  }, []);

  const fetchStudents = async () => {
    const data = await api.getStudents(filter.direction, filter.debtStatus);
    setStudents(data);
  };

  const fetchGroups = async () => {
    const data = await api.getGroups();
    setGroups(data.filter(g => g.professorId === user.id));
  };

  const fetchAllGroups = async () => {
    const data = await api.getGroups();
    setAllGroups(data);
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    await api.createGroup({ ...newGroup, studentIds: selectedStudentsForNewGroup });
    setNewGroup({ name: '', direction: groupDirections[0] });
    setSelectedStudentsForNewGroup([]);
    fetchGroups();
    fetchAllGroups();
    fetchStudents();
  };

  const handleDeleteGroup = async (id) => {
    await api.deleteGroup(id);
    setConfirmDeleteGroupId(null);
    fetchGroups();
    fetchAllGroups();
  };

  const handleAssign = async (groupId, userId) => {
    await api.assignStudent(groupId, userId);
    fetchStudents();
    if (selectedGroup && selectedGroup.id === groupId) {
      const members = await api.getGroupMembers(groupId);
      setGroupMembers(members);
    }
  };

  const handleUnassign = async (groupId, userId) => {
    await api.unassignStudent(groupId, userId);
    fetchStudents();
    if (selectedGroup && selectedGroup.id === groupId) {
      const members = await api.getGroupMembers(groupId);
      setGroupMembers(members);
    }
  };

  const viewGroupMembers = async (group) => {
    setSelectedGroup(group);
    const members = await api.getGroupMembers(group.id);
    setGroupMembers(members);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-4 border-b border-brand-blue pb-4">
        <button 
          onClick={() => setState('students')}
          className={`px-4 py-2 rounded-lg font-bold transition-all ${state === 'students' ? 'bg-brand-dark-brown text-white shadow-md' : 'text-brand-light-brown hover:bg-brand-blue hover:bg-opacity-20'}`}
        >
          Список студентов
        </button>
        <button 
          onClick={() => setState('groups')}
          className={`px-4 py-2 rounded-lg font-bold transition-all ${state === 'groups' ? 'bg-brand-dark-brown text-white shadow-md' : 'text-brand-light-brown hover:bg-brand-blue hover:bg-opacity-20'}`}
        >
          Мои группы
        </button>
        <button 
          onClick={() => setState('all_groups')}
          className={`px-4 py-2 rounded-lg font-bold transition-all ${state === 'all_groups' ? 'bg-brand-dark-brown text-white shadow-md' : 'text-brand-light-brown hover:bg-brand-blue hover:bg-opacity-20'}`}
        >
          Все группы
        </button>
      </div>

      {state === 'students' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
          <div className="bg-white p-6 rounded-2xl shadow-md border border-brand-blue flex flex-wrap items-center justify-between gap-6">
            <div className="flex flex-wrap items-center gap-6">
              <div className="flex items-center gap-2">
                <Filter size={18} className="text-brand-light-brown" />
                <select 
                  value={filter.direction}
                  onChange={(e) => setFilter({ ...filter, direction: e.target.value })}
                  className="p-2 border rounded-lg bg-bg-main outline-none focus:ring-2 focus:ring-brand-blue"
                >
                  <option value="">Все направления</option>
                  {studentDirections.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <Filter size={18} className="text-brand-light-brown" />
                <select 
                  value={filter.debtStatus}
                  onChange={(e) => setFilter({ ...filter, debtStatus: e.target.value })}
                  className="p-2 border rounded-lg bg-bg-main outline-none focus:ring-2 focus:ring-brand-blue"
                >
                  <option value="all">Все студенты</option>
                  <option value="debt">Только должники</option>
                  <option value="no_debt">Без долгов</option>
                </select>
              </div>
              <button 
                onClick={fetchStudents}
                className="flex items-center gap-2 bg-brand-blue text-brand-dark-brown px-4 py-2 rounded-lg hover:bg-brand-dark-brown hover:text-white transition-colors font-bold shadow-sm"
              >
                <Search size={18} />
                Применить фильтр
              </button>
            </div>
            <button 
              onClick={() => api.exportCSV(filter.direction, filter.debtStatus)}
              className="flex items-center gap-2 bg-brand-light-brown text-white px-4 py-2 rounded-lg hover:bg-brand-dark-brown transition-colors shadow-sm"
            >
              <Download size={18} />
              Экспорт CSV
            </button>
          </div>

          <div className="bg-white rounded-2xl shadow-md border border-brand-blue overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-brand-blue bg-opacity-30">
                  <tr>
                    <th className="p-4 text-xs uppercase tracking-wider font-bold text-brand-dark-brown">Студент</th>
                    <th className="p-4 text-xs uppercase tracking-wider font-bold text-brand-dark-brown">Группа</th>
                    <th className="p-4 text-xs uppercase tracking-wider font-bold text-brand-dark-brown">Приоритеты</th>
                    <th className="p-4 text-xs uppercase tracking-wider font-bold text-brand-dark-brown">Задолженность</th>
                    <th className="p-4 text-xs uppercase tracking-wider font-bold text-brand-dark-brown">Статус</th>
                    <th className="p-4 text-xs uppercase tracking-wider font-bold text-brand-dark-brown">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-blue divide-opacity-20">
                  {students.map(s => (
                    <tr key={s.id} className="hover:bg-bg-main transition-colors">
                      <td className="p-4 font-medium">{s.firstName} {s.lastName}</td>
                      <td className="p-4 text-brand-light-brown">{s.groupName}</td>
                      <td className="p-4 text-xs">
                        <div className="flex flex-col gap-1">
                          <span className="text-brand-dark-brown font-bold">1: {s.p1 || '-'}</span>
                          <span className="text-brand-light-brown">2: {s.p2 || '-'}</span>
                          <span className="text-brand-light-brown">3: {s.p3 || '-'}</span>
                          <span className="text-brand-light-brown">4: {s.p4 || '-'}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className={`px-2 py-1 rounded-full text-xs font-bold ${s.hasDebt ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                          {s.hasDebt ? 'Есть' : 'Нет'}
                        </span>
                      </td>
                      <td className="p-4 text-sm">
                        {s.assignedGroup ? (
                          <span className="text-green-600 font-bold">{s.assignedGroup}</span>
                        ) : (
                          <span className="text-brand-light-brown italic">Не распределен</span>
                        )}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <select 
                            className="p-1 text-xs border rounded bg-bg-main outline-none"
                            onChange={(e) => handleAssign(e.target.value, s.id)}
                            value={""}
                          >
                            <option value="" disabled>Назначить в...</option>
                            {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                          </select>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}

      {state === 'groups' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-white p-6 rounded-2xl shadow-md border border-brand-blue">
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                <Plus size={20} /> Создать группу
              </h2>
              <form onSubmit={handleCreateGroup} className="space-y-4">
                <div>
                  <label className="block text-xs uppercase tracking-wider mb-1 font-bold text-brand-light-brown">Название</label>
                  <input 
                    type="text" required
                    value={newGroup.name}
                    onChange={(e) => setNewGroup({ ...newGroup, name: e.target.value })}
                    className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-brand-blue outline-none"
                    placeholder="Напр. Backend-1"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider mb-1 font-bold text-brand-light-brown">Направление</label>
                  <select 
                    value={newGroup.direction}
                    onChange={(e) => setNewGroup({ ...newGroup, direction: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-bg-main outline-none"
                  >
                    {groupDirections.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider mb-1 font-bold text-brand-light-brown">Студенты</label>
                  <div className="max-h-40 overflow-y-auto border rounded-lg p-2 bg-bg-main space-y-1">
                    {students.length === 0 ? (
                      <div className="text-xs text-brand-light-brown italic p-1">Нет доступных студентов</div>
                    ) : (
                      students.map(s => (
                        <label key={s.id} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-white p-1 rounded transition-colors">
                          <input 
                            type="checkbox" 
                            checked={selectedStudentsForNewGroup.includes(s.id)}
                            onChange={(e) => {
                              if (e.target.checked) setSelectedStudentsForNewGroup([...selectedStudentsForNewGroup, s.id]);
                              else setSelectedStudentsForNewGroup(selectedStudentsForNewGroup.filter(id => id !== s.id));
                            }}
                            className="accent-brand-dark-brown"
                          />
                          <span>{s.firstName} {s.lastName} <span className="text-xs text-brand-light-brown">({s.groupName || 'Нет группы'}, {s.p1 || 'Нет приоритета'})</span></span>
                        </label>
                      ))
                    )}
                  </div>
                </div>
                <button type="submit" className="w-full bg-brand-dark-brown text-white py-2 rounded-lg font-bold hover:bg-brand-blue hover:text-brand-dark-brown transition-colors">
                  Создать
                </button>
              </form>
            </div>

            <div className="space-y-4">
              <h2 className="text-xl font-bold text-brand-dark-brown px-2">Ваши группы</h2>
              {groups.map(g => (
                <div 
                  key={g.id} 
                  onClick={() => viewGroupMembers(g)}
                  className={`p-4 rounded-2xl shadow-sm border cursor-pointer transition-all flex justify-between items-center ${selectedGroup?.id === g.id ? 'bg-brand-blue border-brand-dark-brown' : 'bg-white border-brand-blue hover:shadow-md'}`}
                >
                  <div>
                    <h3 className="font-bold text-brand-dark-brown">{g.name}</h3>
                    <p className="text-xs text-brand-light-brown uppercase tracking-widest">{g.direction}</p>
                    <p className="text-xs mt-1 text-brand-dark-brown flex items-center gap-1"><Users size={12} /> {g.memberCount} студентов</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {confirmDeleteGroupId === g.id ? (
                      <div className="flex items-center gap-1">
                        <button onClick={(e) => { e.stopPropagation(); handleDeleteGroup(g.id); }} className="text-xs bg-red-500 text-white px-2 py-1 rounded hover:bg-red-600">Да</button>
                        <button onClick={(e) => { e.stopPropagation(); setConfirmDeleteGroupId(null); }} className="text-xs bg-gray-200 text-gray-700 px-2 py-1 rounded hover:bg-gray-300">Нет</button>
                      </div>
                    ) : (
                      <button 
                        onClick={(e) => { e.stopPropagation(); setConfirmDeleteGroupId(g.id); }}
                        className="p-2 text-red-500 hover:bg-red-500 hover:text-white rounded-full transition-colors"
                      >
                        <Trash2 size={18} />
                      </button>
                    )}
                    <ChevronRight size={20} className="text-brand-light-brown" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2">
            {selectedGroup ? (
              <div className="bg-white p-6 rounded-2xl shadow-md border border-brand-blue min-h-[400px]">
                <div className="flex justify-between items-center mb-6">
                  <div>
                    <h2 className="text-2xl font-bold text-brand-dark-brown">{selectedGroup.name}</h2>
                    <p className="text-brand-light-brown uppercase text-xs tracking-widest font-bold">{selectedGroup.direction}</p>
                  </div>
                  <div className="text-brand-light-brown text-sm">
                    Состав группы: {groupMembers.length} чел.
                  </div>
                </div>

                <div className="space-y-2">
                  {groupMembers.length === 0 ? (
                    <div className="text-center py-20 text-brand-light-brown italic">В группе пока нет студентов</div>
                  ) : (
                    groupMembers.map(m => (
                      <div key={m.id} className="flex justify-between items-center p-3 bg-bg-main rounded-xl border border-brand-blue border-opacity-30">
                      <div>
                      <p className="font-bold text-brand-dark-brown">{m.firstName} {m.lastName}</p>
                      <p className="text-xs text-brand-light-brown">Группа: {m.groupName}</p>
                        {m.joined_at && (
                          <p className="text-xs text-brand-light-brown">Присоединился: {new Date(m.joined_at).toLocaleDateString('ru-RU')}</p>
                       )}
                      </div>
                      <button 
                      onClick={() => handleUnassign(selectedGroup.id, m.id)}
                      className="flex items-center gap-1 text-red-500 hover:bg-red-500 hover:text-white px-2 py-1 rounded transition-colors text-sm font-bold"
                     >
                       Исключить
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl shadow-md border border-brand-blue border-dashed p-20 flex flex-col items-center justify-center text-center">
                <Users size={64} className="text-brand-blue mb-4" />
                <h3 className="text-xl font-bold text-brand-dark-brown">Выберите группу</h3>
                <p className="text-brand-light-brown mt-2">Чтобы просмотреть список студентов и управлять составом</p>
              </div>
            )}
          </div>
        </motion.div>
      )}

      {state === 'all_groups' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1 space-y-4">
            <h2 className="text-xl font-bold text-brand-dark-brown px-2">Все группы</h2>
            {allGroups.map(g => (
              <div 
                key={g.id} 
                onClick={() => viewGroupMembers(g)}
                className={`p-4 rounded-2xl shadow-sm border cursor-pointer transition-all flex justify-between items-center ${selectedGroup?.id === g.id ? 'bg-brand-blue border-brand-dark-brown' : 'bg-white border-brand-blue hover:shadow-md'}`}
              >
                <div>
                  <h3 className="font-bold text-brand-dark-brown">{g.name}</h3>
                  <p className="text-xs text-brand-light-brown uppercase tracking-widest">{g.direction}</p>
                  <p className="text-xs mt-1 text-brand-dark-brown flex items-center gap-1"><Users size={12} /> {g.memberCount} студентов</p>
                  <p className="text-xs mt-1 text-brand-light-brown">Преп: {g.profFirstName} {g.profLastName}</p>
                </div>
                <ChevronRight size={20} className="text-brand-light-brown" />
              </div>
            ))}
          </div>
          
          <div className="lg:col-span-2">
            {selectedGroup ? (
              <div className="bg-white p-6 rounded-2xl shadow-md border border-brand-blue min-h-[400px]">
                <div className="flex justify-between items-center mb-6">
                  <div>
                    <h2 className="text-2xl font-bold text-brand-dark-brown">{selectedGroup.name}</h2>
                    <p className="text-brand-light-brown uppercase text-xs tracking-widest font-bold">{selectedGroup.direction}</p>
                    <p className="text-sm text-brand-dark-brown mt-1">Преподаватель: {selectedGroup.profFirstName} {selectedGroup.profLastName}</p>
                  </div>
                  <div className="text-brand-light-brown text-sm">
                    Состав группы: {groupMembers.length} чел.
                  </div>
                </div>

                <div className="space-y-2">
                  {groupMembers.length === 0 ? (
                    <div className="text-center py-20 text-brand-light-brown italic">В группе пока нет студентов</div>
                  ) : (
                    groupMembers.map(m => (
                      <div key={m.id} className="flex justify-between items-center p-3 bg-bg-main rounded-xl border border-brand-blue border-opacity-30">
                        <div>
                          <p className="font-bold text-brand-dark-brown">{m.firstName} {m.lastName}</p>
                          <p className="text-xs text-brand-light-brown">Группа: {m.groupName}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl shadow-md border border-brand-blue border-dashed p-20 flex flex-col items-center justify-center text-center">
                <Users size={64} className="text-brand-blue mb-4" />
                <h3 className="text-xl font-bold text-brand-dark-brown">Выберите группу</h3>
                <p className="text-brand-light-brown mt-2">Чтобы просмотреть список студентов</p>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default Professor;
