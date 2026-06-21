import React, { useState, useEffect } from 'react';
import { api } from '../lib/api';
import { motion } from 'motion/react';
import { CheckCircle, Clock, AlertCircle } from 'lucide-react';

const directions = ['Backend', 'Frontend', 'Java', 'Data Scientists'];

const Student = () => {
  const [state, setState] = useState('loading');
  const [formData, setFormData] = useState({
    p1: directions[0],
    p2: directions[1],
    p3: directions[2],
    p4: directions[3],
    hasDebt: false
  });
  const [status, setStatus] = useState([]);
  const [showChangeDirection, setShowChangeDirection] = useState(false);
  const [selectedDirection, setSelectedDirection] = useState(directions[0]);
  const [changeMessage, setChangeMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    const fetchData = async () => {
      const form = await api.getForm();
      if (form) {
        setFormData(form);
        const statusData = await api.getStatus();
        setStatus(statusData);
        setState('status');
      } else {
        setState('form');
      }
    };
    fetchData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await api.submitForm(formData);
    const statusData = await api.getStatus();
    setStatus(statusData);
    setState('status');
  };

  const handlePriorityChange = (index, value) => {
    const newFormData = { ...formData };
    
    let existingIndex = -1;
    for (let i = 0; i < 4; i++) {
      if (i !== index && newFormData[`p${i + 1}`] === value) {
        existingIndex = i;
        break;
      }
    }

    if (existingIndex !== -1) {
      newFormData[`p${existingIndex + 1}`] = newFormData[`p${index + 1}`];
    }
    
    newFormData[`p${index + 1}`] = value;
    setFormData(newFormData);
  };

  const handleChangeDirection = async (e) => {
    e.preventDefault();
    setChangeMessage({ type: '', text: '' });
    
    try {
      const result = await api.changeDirection(selectedDirection);
      setChangeMessage({ type: 'success', text: result.message });
      
      const statusData = await api.getStatus();
      setStatus(statusData);
      
      setTimeout(() => {
        setShowChangeDirection(false);
        setChangeMessage({ type: '', text: '' });
      }, 3000);
    } catch (err) {
      setChangeMessage({ type: 'error', text: err.message });
    }
  };

  if (state === 'loading') return <div className="text-center py-20 text-brand-light-brown">Загрузка...</div>;

  return (
    <div className="max-w-2xl mx-auto">
      {state === 'form' ? (
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="bg-white p-8 rounded-2xl shadow-lg border border-brand-blue"
        >
          <h1 className="text-3xl font-bold mb-6 text-brand-dark-brown">Анкета студента</h1>
          <p className="text-brand-light-brown mb-8 text-sm">Пожалуйста, расставьте направления в порядке приоритета (от самого желаемого к наименее желаемому).</p>
          
          <form onSubmit={handleSubmit} className="space-y-6">
            {[0, 1, 2, 3].map((i) => (
              <div key={i}>
                <label className="block text-xs uppercase tracking-wider mb-2 font-bold text-brand-light-brown">Приоритет {i + 1}</label>
                <select 
                  value={formData[`p${i + 1}`]}
                  onChange={(e) => handlePriorityChange(i, e.target.value)}
                  className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-brand-blue outline-none bg-bg-main"
                >
                  {directions.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            ))}
            
            <div className="flex items-center gap-3 p-4 bg-brand-blue bg-opacity-20 rounded-lg">
              <input 
                type="checkbox" 
                id="hasDebt"
                checked={formData.hasDebt}
                onChange={(e) => setFormData({ ...formData, hasDebt: e.target.checked })}
                className="w-5 h-5 accent-brand-dark-brown"
              />
              <label htmlFor="hasDebt" className="text-brand-dark-brown font-medium">У меня есть задолженности</label>
            </div>
            
            <button 
              type="submit" 
              className="w-full bg-brand-dark-brown text-white py-4 rounded-xl font-bold hover:bg-opacity-90 transition-all shadow-lg text-lg"
            >
              Отправить анкету
            </button>
          </form>
        </motion.div>
      ) : (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="space-y-6"
        >
          <div className="bg-white p-8 rounded-2xl shadow-lg border border-brand-blue">
            <h2 className="text-2xl font-bold mb-6 text-brand-dark-brown">Ваши приоритеты</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[formData.p1, formData.p2, formData.p3, formData.p4].map((p, i) => (
                <div key={i} className="flex items-center gap-3 p-3 bg-bg-main rounded-lg border border-brand-blue border-opacity-30">
                  <span className="bg-brand-dark-brown text-white w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold">{i + 1}</span>
                  <span className="font-medium">{p}</span>
                </div>
              ))}
            </div>
            <div className="mt-6 flex items-center gap-2 text-sm">
              <span className="text-brand-light-brown">Статус задолженностей:</span>
              <span className={`font-bold ${formData.hasDebt ? 'text-red-500' : 'text-green-600'}`}>
                {formData.hasDebt ? 'Есть задолженности' : 'Задолженностей нет'}
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {status.length > 0 ? (
              status.map((s, idx) => (
                <div key={idx} className="p-8 rounded-2xl shadow-lg border flex flex-col items-center text-center gap-4 bg-green-50 border-green-200">
                  <CheckCircle size={64} className="text-green-500" />
                  <div>
                    <h3 className="text-2xl font-bold text-green-800">Вы распределены!</h3>
                    <p className="text-green-700 mt-2">Группа: <span className="font-bold">{s.groupName}</span></p>
                    <p className="text-green-700">Направление: <span className="font-bold">{s.direction}</span></p>
                    <p className="text-green-600 text-sm mt-4">Преподаватель: {s.profFirstName} {s.profLastName}</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 rounded-2xl shadow-lg border flex flex-col items-center text-center gap-4 bg-blue-50 border-blue-200">
                <Clock size={64} className="text-blue-500 animate-pulse" />
                <div>
                  <h3 className="text-2xl font-bold text-blue-800">Ожидание распределения</h3>
                  <p className="text-blue-700 mt-2">Ваша анкета принята и находится на рассмотрении преподавателями.</p>
                </div>
              </div>
            )}
          </div>
          
          <button 
            onClick={() => setState('form')}
            className="w-full text-brand-light-brown hover:text-brand-dark-brown text-sm underline underline-offset-4"
          >
            Редактировать анкету
          </button>
          
          <div className="mt-8 bg-white p-6 rounded-2xl shadow-lg border border-brand-blue">
            <h3 className="text-lg font-bold text-brand-dark-brown mb-4">
              Сменить направление
            </h3>
            
            {!showChangeDirection ? (
              <button
                onClick={() => setShowChangeDirection(true)}
                className="w-full bg-brand-blue text-brand-dark-brown py-3 rounded-xl font-bold hover:bg-brand-dark-brown hover:text-white transition-all"
              >
                Подать заявку на смену направления
              </button>
            ) : (
              <form onSubmit={handleChangeDirection} className="space-y-4">
                <div>
                  <label className="block text-xs uppercase tracking-wider mb-2 font-bold text-brand-light-brown">
                    Новое направление
                  </label>
                  <select
                    value={selectedDirection}
                    onChange={(e) => setSelectedDirection(e.target.value)}
                    className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-brand-blue outline-none bg-bg-main"
                  >
                    {directions.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                
                {changeMessage.text && (
                  <div className={`p-3 rounded-lg text-sm font-bold ${
                    changeMessage.type === 'success' 
                      ? 'bg-green-100 text-green-700' 
                      : 'bg-red-100 text-red-700'
                  }`}>
                    {changeMessage.text}
                  </div>
                )}
                
                <div className="flex gap-3">
                  <button
                    type="submit"
                    className="flex-1 bg-brand-dark-brown text-white py-3 rounded-xl font-bold hover:bg-opacity-90 transition-all"
                  >
                    Подтвердить
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowChangeDirection(false);
                      setChangeMessage({ type: '', text: '' });
                    }}
                    className="flex-1 bg-gray-200 text-gray-700 py-3 rounded-xl font-bold hover:bg-gray-300 transition-all"
                  >
                    Отмена
                  </button>
                </div>
              </form>
            )}
            
            <div className="mt-4 p-4 bg-brand-blue bg-opacity-20 rounded-lg">
              <p className="text-xs text-brand-dark-brown">
                Условия перевода:
                - Нет академических задолженностей
                - Есть свободные места в группе
                - Максимум 30 человек в группе
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default Student;
