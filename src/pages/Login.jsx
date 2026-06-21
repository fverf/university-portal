// страница входа и регистрации — форма авторизации и создания аккаунта

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../App';
import { motion } from 'motion/react';

const Login = () => {
    const [mode, setMode] = useState('login');
    const [formData, setFormData] = useState({
        email: '',
        password: '',
        firstName: '',
        lastName: '',
        groupName: ''
    });
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const navigate = useNavigate();
    const { login } = useAuth();

    // функция проверки сложности пароля (используется только при регистрации)
    const getPasswordStrength = (password) => {
        let score = 0;
        if (!password) return { score: 0, label: '', color: 'bg-gray-200', width: 'w-0' };
        if (password.length >= 6) score += 1;
        if (password.length >= 10) score += 1;
        if (/[A-Z]/.test(password)) score += 1;
        if (/[0-9]/.test(password)) score += 1;
        if (/[^A-Za-z0-9]/.test(password)) score += 1;

        if (score <= 1) return { score, label: 'слабый', color: 'bg-red-500', width: 'w-1/4' };
        if (score === 2) return { score, label: 'средний', color: 'bg-yellow-500', width: 'w-2/4' };
        if (score === 3) return { score, label: 'хороший', color: 'bg-blue-500', width: 'w-3/4' };
        return { score, label: 'надежный', color: 'bg-green-500', width: 'w-full' };
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        try {
            if (mode === 'login') {
                const { token, user } = await api.login(formData.email, formData.password);
                login(token, user);
                navigate(`/${user.role}`);
            } else {
                await api.register(formData);
                setMode('login');
                setFormData({ email: '', password: '', firstName: '', lastName: '', groupName: '' });
                setSuccess('регистрация успешна! теперь вы можете войти.');
            }
        } catch (err) {
            setError(err.message);
        }
    };

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-bg-main p-4">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white p-8 rounded-2xl shadow-xl w-full max-w-md border border-brand-blue"
            >
                <h1 className="text-2xl font-bold text-center mb-6 text-brand-dark-brown">
                    {mode === 'login' ? 'авторизация' : 'регистрация'}
                </h1>

                {error && <div className="bg-red-100 text-red-700 p-3 rounded mb-4 text-sm">{error}</div>}
                {success && <div className="bg-green-100 text-green-700 p-3 rounded mb-4 text-sm">{success}</div>}

                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* поля регистрации — показываются только в режиме регистрации */}
                    {mode === 'register' && (
                        <>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs uppercase tracking-wider mb-1 font-semibold text-brand-light-brown">имя</label>
                                    <input 
                                        type="text" name="firstName" required 
                                        value={formData.firstName}
                                        className="w-full p-2 border rounded focus:ring-2 focus:ring-brand-blue outline-none"
                                        onChange={handleChange}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs uppercase tracking-wider mb-1 font-semibold text-brand-light-brown">фамилия</label>
                                    <input 
                                        type="text" name="lastName" required 
                                        value={formData.lastName}
                                        className="w-full p-2 border rounded focus:ring-2 focus:ring-brand-blue outline-none"
                                        onChange={handleChange}
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs uppercase tracking-wider mb-1 font-semibold text-brand-light-brown">учебная группа</label>
                                <input 
                                    type="text" name="groupName" required 
                                    value={formData.groupName}
                                    className="w-full p-2 border rounded focus:ring-2 focus:ring-brand-blue outline-none"
                                    onChange={handleChange}
                                />
                            </div>
                        </>
                    )}
                    
                    <div>
                        <label className="block text-xs uppercase tracking-wider mb-1 font-semibold text-brand-light-brown">электронная почта</label>
                        <input 
                            type="email" name="email" required 
                            value={formData.email}
                            className="w-full p-2 border rounded focus:ring-2 focus:ring-brand-blue outline-none"
                            onChange={handleChange}
                        />
                    </div>
                    
                    <div>
                        <label className="block text-xs uppercase tracking-wider mb-1 font-semibold text-brand-light-brown">пароль</label>
                        <input 
                            type="password" name="password" required 
                            value={formData.password}
                            className="w-full p-2 border rounded focus:ring-2 focus:ring-brand-blue outline-none"
                            onChange={handleChange}
                        />
                        {/* индикатор сложности пароля — только при регистрации */}
                        {mode === 'register' && formData.password && (
                            <div className="mt-2">
                                {(() => {
                                    const strength = getPasswordStrength(formData.password);
                                    return (
                                        <>
                                            <div className="h-1.5 w-full bg-gray-200 rounded-full overflow-hidden">
                                                <div className={`h-full transition-all duration-300 ${strength.color} ${strength.width}`}></div>
                                            </div>
                                            <p className="text-xs mt-1 text-right text-gray-500">{strength.label}</p>
                                        </>
                                    );
                                })()}
                            </div>
                        )}
                    </div>
                    
                    <button 
                        type="submit" 
                        className="w-full bg-brand-dark-brown text-white py-3 rounded-lg font-bold hover:bg-opacity-90 transition-all shadow-md"
                    >
                        {mode === 'login' ? 'войти в систему' : 'зарегистрироваться'}
                    </button>
                </form>

                <div className="mt-6 text-center">
                    <button 
                        onClick={() => {
                            setMode(mode === 'login' ? 'register' : 'login');
                            setFormData({ email: '', password: '', firstName: '', lastName: '', groupName: '' });
                            setError('');
                            setSuccess('');
                        }}
                        className="text-brand-light-brown hover:text-brand-dark-brown text-sm font-medium underline underline-offset-4"
                    >
                        {mode === 'login' ? 'нет учетной записи? зарегистрируйтесь' : 'уже есть учетная запись? войдите'}
                    </button>
                </div>
            </motion.div>
        </div>
    );
};

export default Login;
