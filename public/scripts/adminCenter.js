/**
 * LILAN SPORTS ACADEMY — ADMIN COMMAND CENTER
 * Comprehensive Martial Arts Academy Management Control System
 */

const AdminCenter = {
  container: null,

  init() {
    this.container = document.getElementById('admin-command-view');
    document.getElementById('close-admin-command')?.addEventListener('click', () => {
      this.close();
    });
    document.getElementById('admin-logout-btn')?.addEventListener('click', () => {
      window.AuthManager.logout();
    });

    this.bindTabSwitching();
    this.bindAdminForms();
  },

  bindTabSwitching() {
    const tabs = document.querySelectorAll('.admin-tab-btn');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');

        const target = tab.getAttribute('data-tab');
        document.querySelectorAll('.admin-pane').forEach(p => p.classList.remove('active'));
        document.getElementById(`admin-pane-${target}`)?.classList.add('active');
      });
    });
  },

  async open() {
    const user = window.API.getCurrentUser();
    if (!user || user.role !== 'ADMIN') {
      window.app.showToast('Administrator privileges required.', 'error');
      window.AuthManager.openModal('login');
      return;
    }

    if (this.container) {
      this.container.classList.add('active');
      document.body.style.overflow = 'hidden';
      await this.loadAll();
    }
  },

  close() {
    if (this.container) {
      this.container.classList.remove('active');
      document.body.style.overflow = 'auto';
    }
  },

  async loadAll() {
    await Promise.all([
      this.loadStats(),
      this.loadRegistrations(),
      this.loadStudentAccounts(),
      this.loadPrograms(),
      this.loadEvents(),
      this.loadAchievements(),
      this.loadAnnouncements(),
      this.loadCoachData()
    ]);
  },

  async loadStats() {
    try {
      const res = await window.API.getAdminStats();
      if (res.success) {
        document.getElementById('stat-total-students').innerText = res.stats.total_students;
        document.getElementById('stat-pending-regs').innerText = res.stats.pending_registrations;
        document.getElementById('stat-approved-regs').innerText = res.stats.approved_registrations;
        document.getElementById('stat-active-progs').innerText = res.stats.active_programs;
      }
    } catch (e) {
      console.warn('Failed to load stats', e);
    }
  },

  async loadRegistrations() {
    try {
      const res = await window.API.getAdminRegistrations();
      const tbody = document.getElementById('admin-registrations-tbody');
      if (!tbody) return;

      if (!res.success || res.registrations.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 2rem;">No registration records found.</td></tr>`;
        return;
      }

      tbody.innerHTML = res.registrations.map(r => `
        <tr>
          <td>#${r.id}</td>
          <td><strong>${r.full_name}</strong><br><span style="color:var(--text-muted); font-size:0.8rem;">${r.dob}</span></td>
          <td>${r.email}<br><span style="color:var(--text-muted); font-size:0.8rem;">${r.phone}</span></td>
          <td><strong>${r.program}</strong><br><span style="color:var(--text-muted); font-size:0.8rem;">Exp: ${r.experience}</span></td>
          <td><span class="status-badge ${r.status.toLowerCase()}">${r.status}</span></td>
          <td style="font-size:0.8rem; color:var(--text-secondary); max-width:200px;">${r.emergency_contact}<br><em style="color:var(--text-muted);">${r.additional_info || ''}</em></td>
          <td>
            <div class="action-btn-group">
              <button class="btn-action-sm approve" onclick="window.AdminCenter.updateStatus(${r.id}, 'APPROVED')">APPROVE</button>
              <button class="btn-action-sm reject" onclick="window.AdminCenter.updateStatus(${r.id}, 'REJECTED')">REJECT</button>
            </div>
          </td>
        </tr>
      `).join('');
    } catch (err) {
      console.error(err);
    }
  },

  async loadStudentAccounts() {
    try {
      const res = await window.API.getAdminUsers();
      const tbody = document.getElementById('admin-users-tbody');
      if (!tbody) return;
      if (!res.success || res.users.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:2rem; color:var(--text-muted);">No student accounts found.</td></tr>';
        return;
      }
      tbody.innerHTML = res.users.map(user => `
        <tr>
          <td><strong>${user.name}</strong></td>
          <td>${user.email}</td>
          <td>${user.phone || '—'}</td>
          <td>${String(user.created_at || '').slice(0, 10)}</td>
          <td><button class="btn-action-sm approve" onclick="window.AdminCenter.editStudentAccount(${user.id})">EDIT / RESET</button></td>
        </tr>
      `).join('');
    } catch (err) {
      console.error('Failed to load student accounts', err);
    }
  },

  async editStudentAccount(id) {
    try {
      const res = await window.API.getAdminUsers();
      const user = res.users?.find(item => item.id === id);
      if (!user) throw new Error('Student account not found.');
      const name = prompt('Student name:', user.name);
      if (name === null) return;
      const email = prompt('Student email:', user.email);
      if (email === null) return;
      const phone = prompt('Student phone:', user.phone || '');
      if (phone === null) return;
      const newPassword = prompt('New password (leave empty to keep the current password):', '');
      if (newPassword === null) return;
      await window.API.updateAdminUser(id, { name, email, phone, new_password: newPassword });
      window.app.showToast('Student account updated.', 'success');
      this.loadStudentAccounts();
    } catch (err) {
      window.app.showToast(err.message || 'Could not update the student account.', 'error');
    }
  },

  async updateStatus(id, status) {
    try {
      const res = await window.API.updateRegistrationStatus(id, status);
      if (res.success) {
        window.app.showToast(res.message, 'success');
        this.loadRegistrations();
        this.loadStats();
      }
    } catch (err) {
      window.app.showToast(err.message || 'Status update failed.', 'error');
    }
  },

  async loadPrograms() {
    try {
      const res = await window.API.getPrograms();
      const tbody = document.getElementById('admin-programs-tbody');
      if (!tbody) return;

      tbody.innerHTML = res.programs.map(p => `
        <tr>
          <td>#${p.id}</td>
          <td><strong>${p.title}</strong></td>
          <td><span class="section-tag ${p.category === 'WUSHU' ? 'gold' : ''}" style="font-size:0.7rem; padding:0.2rem 0.6rem;">${p.category}</span></td>
          <td>${p.level}</td>
          <td style="font-size:0.8rem; color:var(--text-muted);">${p.schedule}</td>
          <td>
            <button class="btn-action-sm delete" onclick="window.AdminCenter.deleteProgram(${p.id})">ARCHIVE</button>
          </td>
        </tr>
      `).join('');
    } catch (e) {}
  },

  async deleteProgram(id) {
    if (!confirm('Are you sure you want to archive this training program?')) return;
    try {
      await window.API.deleteProgram(id);
      window.app.showToast('Program archived.', 'success');
      this.loadPrograms();
      this.loadStats();
      window.app.loadPublicContent();
    } catch (err) {
      window.app.showToast(err.message, 'error');
    }
  },

  async loadEvents() {
    try {
      const res = await window.API.getEvents();
      const tbody = document.getElementById('admin-events-tbody');
      if (!tbody) return;

      tbody.innerHTML = res.events.map(ev => `
        <tr>
          <td>#${ev.id}</td>
          <td><strong>${ev.title}</strong></td>
          <td>${ev.date} (${ev.time})</td>
          <td>${ev.venue}</td>
          <td>
            <button class="btn-action-sm delete" onclick="window.AdminCenter.deleteEvent(${ev.id})">DELETE</button>
          </td>
        </tr>
      `).join('');
    } catch (e) {}
  },

  async deleteEvent(id) {
    if (!confirm('Delete this event?')) return;
    try {
      await window.API.deleteEvent(id);
      window.app.showToast('Event deleted.', 'success');
      this.loadEvents();
      window.app.loadPublicContent();
    } catch (err) {
      window.app.showToast(err.message, 'error');
    }
  },

  async loadAchievements() {
    try {
      const res = await window.API.getAchievements();
      const tbody = document.getElementById('admin-achievements-tbody');
      if (!tbody) return;

      tbody.innerHTML = res.achievements.map(a => `
        <tr>
          <td>#${a.id}</td>
          <td><strong>${a.competition}</strong></td>
          <td>${a.athlete}</td>
          <td><span style="color:var(--gold-wushu); font-weight:700;">${a.medal}</span> (${a.year})</td>
          <td>
            <button class="btn-action-sm delete" onclick="window.AdminCenter.deleteAchievement(${a.id})">DELETE</button>
          </td>
        </tr>
      `).join('');
    } catch (e) {}
  },

  async deleteAchievement(id) {
    if (!confirm('Delete this achievement?')) return;
    try {
      await window.API.deleteAchievement(id);
      window.app.showToast('Achievement deleted.', 'success');
      this.loadAchievements();
      window.app.loadPublicContent();
    } catch (err) {
      window.app.showToast(err.message, 'error');
    }
  },

  async loadAnnouncements() {
    try {
      const res = await window.API.getAnnouncements();
      const tbody = document.getElementById('admin-announcements-tbody');
      if (!tbody) return;

      tbody.innerHTML = res.announcements.map(an => `
        <tr>
          <td>#${an.id}</td>
          <td><strong>${an.title}</strong></td>
          <td>${an.priority}</td>
          <td>${an.date}</td>
          <td>
            <button class="btn-action-sm delete" onclick="window.AdminCenter.deleteAnnouncement(${an.id})">DELETE</button>
          </td>
        </tr>
      `).join('');
    } catch (e) {}
  },

  async deleteAnnouncement(id) {
    if (!confirm('Delete this announcement?')) return;
    try {
      await window.API.deleteAnnouncement(id);
      window.app.showToast('Announcement deleted.', 'success');
      this.loadAnnouncements();
    } catch (err) {
      window.app.showToast(err.message, 'error');
    }
  },

  async loadCoachData() {
    try {
      const res = await window.API.getCoachProfile();
      if (res.success && res.coach) {
        const c = res.coach;
        if (document.getElementById('admin-coach-name')) document.getElementById('admin-coach-name').value = c.name || '';
        if (document.getElementById('admin-coach-title')) document.getElementById('admin-coach-title').value = c.title || '';
        if (document.getElementById('admin-coach-exp')) document.getElementById('admin-coach-exp').value = c.experience_years || '';
        if (document.getElementById('admin-coach-bio')) document.getElementById('admin-coach-bio').value = c.bio || '';
        if (document.getElementById('admin-coach-quals')) document.getElementById('admin-coach-quals').value = c.qualifications || '';
        if (document.getElementById('admin-coach-certs')) document.getElementById('admin-coach-certs').value = c.certifications || '';
      }
    } catch (e) {}
  },

  bindAdminForms() {
    // Add Program Form
    document.getElementById('admin-add-program-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target;
      const progData = {
        title: form.title.value,
        category: form.category.value,
        level: form.level.value,
        schedule: form.schedule.value,
        ageGroup: form.ageGroup.value,
        description: form.description.value,
        coach: form.coach.value || 'Master Leel Dharmapriya'
      };

      try {
        await window.API.addProgram(progData);
        window.app.showToast('New program published successfully!', 'success');
        form.reset();
        this.loadPrograms();
        this.loadStats();
        window.app.loadPublicContent();
      } catch (err) {
        window.app.showToast(err.message, 'error');
      }
    });

    // Add Event Form
    document.getElementById('admin-add-event-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target;
      const evData = {
        title: form.title.value,
        date: form.date.value,
        time: form.time.value,
        venue: form.venue.value,
        category: form.category.value,
        description: form.description.value
      };

      try {
        await window.API.addEvent(evData);
        window.app.showToast('Event published successfully!', 'success');
        form.reset();
        this.loadEvents();
        window.app.loadPublicContent();
      } catch (err) {
        window.app.showToast(err.message, 'error');
      }
    });

    // Add Achievement Form
    document.getElementById('admin-add-achievement-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target;
      const achData = {
        competition: form.competition.value,
        athlete: form.athlete.value,
        category: form.category.value,
        medal: form.medal.value,
        year: form.year.value,
        position: form.position.value,
        description: form.description.value
      };

      try {
        await window.API.addAchievement(achData);
        window.app.showToast('Achievement recorded!', 'success');
        form.reset();
        this.loadAchievements();
        window.app.loadPublicContent();
      } catch (err) {
        window.app.showToast(err.message, 'error');
      }
    });

    // Add Announcement Form
    document.getElementById('admin-add-announcement-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target;
      const anData = {
        title: form.title.value,
        priority: form.priority.value,
        content: form.content.value
      };

      try {
        await window.API.addAnnouncement(anData);
        window.app.showToast('Announcement posted!', 'success');
        form.reset();
        this.loadAnnouncements();
      } catch (err) {
        window.app.showToast(err.message, 'error');
      }
    });

    // Save Coach Form
    document.getElementById('admin-coach-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target;
      const coachData = {
        name: form.name.value,
        title: form.title.value,
        experience_years: form.experience_years.value,
        bio: form.bio.value,
        qualifications: form.qualifications.value,
        certifications: form.certifications.value
      };

      try {
        await window.API.updateCoachProfile(coachData);
        window.app.showToast('Coach profile updated across the academy!', 'success');
        window.app.loadPublicContent();
      } catch (err) {
        window.app.showToast(err.message, 'error');
      }
    });
  }
};

window.AdminCenter = AdminCenter;
