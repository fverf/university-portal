const API_URL = '/api';

const getHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };
};

export const api = {
  async login(email, password) {
    const res = await fetch(`${API_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Неверный email или пароль');
    }
    return res.json();
  },

  async register(data) {
    const res = await fetch(`${API_URL}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Ошибка регистрации');
    }
    return res.json();
  },

  async getMe() {
    const res = await fetch(`${API_URL}/me`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Не авторизован');
    return res.json();
  },

  async getAdminUsers() {
    const res = await fetch(`${API_URL}/admin/users`, { headers: getHeaders() });
    return res.json();
  },

  async updateRole(id, role) {
    const res = await fetch(`${API_URL}/admin/users/${id}/role`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ role })
    });
    return res.json();
  },

  async deleteUser(id) {
    const res = await fetch(`${API_URL}/admin/users/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    return res.json();
  },

  async submitForm(data) {
    const res = await fetch(`${API_URL}/student/form`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    return res.json();
  },

  async getForm() {
    const res = await fetch(`${API_URL}/student/form`, { headers: getHeaders() });
    return res.json();
  },

  async getStatus() {
    const res = await fetch(`${API_URL}/student/status`, { headers: getHeaders() });
    return res.json();
  },

  async getStudents(direction = '', debtStatus = 'all') {
    const res = await fetch(`${API_URL}/professor/students?direction=${direction}&debtStatus=${debtStatus}`, { headers: getHeaders() });
    return res.json();
  },

  async getGroups() {
    const res = await fetch(`${API_URL}/professor/groups`, { headers: getHeaders() });
    return res.json();
  },

  async getGroupMembers(id) {
    const res = await fetch(`${API_URL}/professor/groups/${id}/members`, { headers: getHeaders() });
    return res.json();
  },

  async createGroup(data) {
    const res = await fetch(`${API_URL}/professor/groups`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    return res.json();
  },

  async deleteGroup(id) {
    const res = await fetch(`${API_URL}/professor/groups/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    return res.json();
  },

  async assignStudent(groupId, userId) {
    const res = await fetch(`${API_URL}/professor/groups/${groupId}/assign`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ userId })
    });
    return res.json();
  },

  async unassignStudent(groupId, userId) {
    const res = await fetch(`${API_URL}/professor/groups/${groupId}/unassign`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ userId })
    });
    return res.json();
  },

  async exportCSV(direction = '', debtStatus = 'all') {
    const res = await fetch(`${API_URL}/professor/export?direction=${direction}&debtStatus=${debtStatus}`, { headers: getHeaders() });
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'students.csv';
    a.click();
  },
  async changeDirection(newDirection) {
    const res = await fetch(`${API_URL}/student/change-direction`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ newDirection })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Ошибка при смене направления');
    }
    return res.json();
  }
};
