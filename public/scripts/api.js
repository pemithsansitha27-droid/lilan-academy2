/**
 * LILAN SPORTS ACADEMY — REST API CLIENT & AUTH STATE
 */

const API = {
  baseUrl: '',

  getToken() {
    return localStorage.getItem('lilan_auth_token') || '';
  },

  setToken(token) {
    if (token) {
      localStorage.setItem('lilan_auth_token', token);
    } else {
      localStorage.removeItem('lilan_auth_token');
    }
  },

  getCurrentUser() {
    const userStr = localStorage.getItem('lilan_user');
    try {
      return userStr ? JSON.parse(userStr) : null;
    } catch {
      return null;
    }
  },

  setCurrentUser(user) {
    if (user) {
      localStorage.setItem('lilan_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('lilan_user');
    }
  },

  async request(endpoint, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };

    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        ...options,
        headers
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'An error occurred while communicating with the academy server.');
      }
      return data;
    } catch (err) {
      console.error(`API Error [${endpoint}]:`, err);
      throw err;
    }
  },

  // Auth Endpoints
  async register(name, email, password, phone) {
    const data = await this.request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, phone })
    });
    if (data.success && data.token) {
      this.setToken(data.token);
      this.setCurrentUser(data.user);
    }
    return data;
  },

  async login(email, password) {
    const data = await this.request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    if (data.success && data.token) {
      this.setToken(data.token);
      this.setCurrentUser(data.user);
    }
    return data;
  },

  async verifyLoginCode(verificationId, code) {
    const data = await this.request('/api/auth/verify-login-code', {
      method: 'POST',
      body: JSON.stringify({ verification_id: verificationId, code })
    });
    if (data.success && data.token) {
      this.setToken(data.token);
      this.setCurrentUser(data.user);
    }
    return data;
  },

  async logout() {
    this.setToken(null);
    this.setCurrentUser(null);
  },

  async getMe() {
    return this.request('/api/auth/me');
  },

  async resetPassword(email) {
    return this.request('/api/auth/reset', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  },

  // Content Endpoints
  async getPrograms() {
    return this.request('/api/programs');
  },

  async getAchievements() {
    return this.request('/api/achievements');
  },

  async getEvents() {
    return this.request('/api/events');
  },

  async getAnnouncements() {
    return this.request('/api/announcements');
  },

  async getCoachProfile() {
    return this.request('/api/coach');
  },

  async getGallery() {
    return this.request('/api/gallery');
  },

  // Registration & Student Dashboard
  async submitRegistration(regData) {
    return this.request('/api/registrations', {
      method: 'POST',
      body: JSON.stringify(regData)
    });
  },

  async getStudentDashboard() {
    return this.request('/api/student/dashboard');
  },

  // Contact
  async sendContactMessage(msgData) {
    return this.request('/api/contact', {
      method: 'POST',
      body: JSON.stringify(msgData)
    });
  },

  // Admin Operations
  async getAdminRegistrations() {
    return this.request('/api/registrations');
  },

  async updateRegistrationStatus(regId, status) {
    return this.request(`/api/registrations/${regId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status })
    });
  },

  async getAdminStats() {
    return this.request('/api/stats');
  },

  async getAdminUsers() {
    return this.request('/api/admin/users');
  },

  async updateAdminUser(id, userData) {
    return this.request(`/api/admin/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(userData)
    });
  },

  async addProgram(progData) {
    return this.request('/api/programs', {
      method: 'POST',
      body: JSON.stringify(progData)
    });
  },

  async deleteProgram(id) {
    return this.request(`/api/programs/${id}`, {
      method: 'DELETE'
    });
  },

  async addEvent(eventData) {
    return this.request('/api/events', {
      method: 'POST',
      body: JSON.stringify(eventData)
    });
  },

  async deleteEvent(id) {
    return this.request(`/api/events/${id}`, {
      method: 'DELETE'
    });
  },

  async addAchievement(achData) {
    return this.request('/api/achievements', {
      method: 'POST',
      body: JSON.stringify(achData)
    });
  },

  async deleteAchievement(id) {
    return this.request(`/api/achievements/${id}`, {
      method: 'DELETE'
    });
  },

  async addAnnouncement(anData) {
    return this.request('/api/announcements', {
      method: 'POST',
      body: JSON.stringify(anData)
    });
  },

  async deleteAnnouncement(id) {
    return this.request(`/api/announcements/${id}`, {
      method: 'DELETE'
    });
  },

  async updateCoachProfile(coachData) {
    return this.request('/api/coach', {
      method: 'PUT',
      body: JSON.stringify(coachData)
    });
  }
};

window.API = API;
