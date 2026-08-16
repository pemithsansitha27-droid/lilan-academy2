/**
 * LILAN SPORTS ACADEMY — STUDENT PORTAL ("MY LILAN")
 */

const StudentPortal = {
  container: null,

  init() {
    this.container = document.getElementById('student-portal-view');
    document.getElementById('close-student-portal')?.addEventListener('click', () => {
      this.close();
    });
    document.getElementById('student-logout-btn')?.addEventListener('click', () => {
      window.AuthManager.logout();
    });
  },

  async open() {
    const user = window.API.getCurrentUser();
    if (!user) {
      window.AuthManager.openModal('login');
      return;
    }

    if (this.container) {
      this.container.classList.add('active');
      document.body.style.overflow = 'hidden';
      await this.loadData();
    }
  },

  close() {
    if (this.container) {
      this.container.classList.remove('active');
      document.body.style.overflow = 'auto';
    }
  },

  async loadData() {
    try {
      const res = await window.API.getStudentDashboard();
      if (!res.success) throw new Error(res.error);

      // Render User Info
      document.getElementById('student-display-name').innerText = res.user.name;
      document.getElementById('student-display-email').innerText = res.user.email;
      document.getElementById('student-avatar-initial').innerText = res.user.name.charAt(0).toUpperCase();

      // Render Registrations
      const regListEl = document.getElementById('student-registrations-tbody');
      if (regListEl) {
        if (res.registrations.length === 0) {
          regListEl.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted); padding: 2rem;">No active registrations. Join a program below.</td></tr>`;
        } else {
          regListEl.innerHTML = res.registrations.map(r => `
            <tr>
              <td><strong>${r.program}</strong></td>
              <td>${r.experience}</td>
              <td><span class="status-badge ${r.status.toLowerCase()}">${r.status}</span></td>
              <td style="font-family: var(--font-tech); font-size: 0.8rem; color: var(--text-muted);">${r.created_at || 'Recent'}</td>
            </tr>
          `).join('');
        }
      }

      // Render Announcements
      const anListEl = document.getElementById('student-announcements-list');
      if (anListEl) {
        anListEl.innerHTML = res.announcements.map(an => `
          <div style="background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 8px; padding: 1.2rem; margin-bottom: 0.85rem;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 0.3rem;">
              <span style="font-family: var(--font-tech); font-size: 0.75rem; color: var(--crimson-sanda); font-weight: 700;">${an.priority} PRIORITY</span>
              <span style="font-family: var(--font-tech); font-size: 0.75rem; color: var(--text-muted);">${an.date}</span>
            </div>
            <h4 style="font-size: 1.05rem; margin-bottom: 0.4rem; color: var(--text-white);">${an.title}</h4>
            <p style="font-size: 0.88rem; color: var(--text-secondary); line-height: 1.5;">${an.content}</p>
          </div>
        `).join('');
      }

      // Render Upcoming Events
      const evListEl = document.getElementById('student-events-list');
      if (evListEl) {
        evListEl.innerHTML = res.upcoming_events.map(ev => `
          <div style="background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 8px; padding: 1.2rem; margin-bottom: 0.85rem;">
            <div style="font-family: var(--font-tech); font-size: 0.75rem; color: var(--gold-wushu); margin-bottom: 0.2rem;">${ev.date} | ${ev.time}</div>
            <h4 style="font-size: 1.05rem; margin-bottom: 0.3rem;">${ev.title}</h4>
            <p style="font-size: 0.85rem; color: var(--text-muted);">${ev.venue}</p>
          </div>
        `).join('');
      }

    } catch (err) {
      window.app.showToast('Could not load student profile data: ' + err.message, 'error');
    }
  }
};

window.StudentPortal = StudentPortal;
