/**
 * LILAN SPORTS ACADEMY — AUTHENTICATION & SESSION MANAGER
 */

const AuthManager = {
  pendingVerificationId: null,

  init() {
    this.bindEvents();
    this.updateUI();
  },

  bindEvents() {
    // Open Auth Modal
    const loginBtns = document.querySelectorAll('.trigger-login-modal');
    loginBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const user = window.API.getCurrentUser();
        if (user) {
          if (user.role === 'ADMIN') {
            window.AdminCenter.open();
          } else {
            window.StudentPortal.open();
          }
        } else {
          this.openModal('login');
        }
      });
    });

    // Modal Switchers
    document.getElementById('switch-to-register')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.switchTab('register');
    });

    document.getElementById('switch-to-login')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.switchTab('login');
    });

    document.getElementById('switch-to-reset')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.switchTab('reset');
    });

    document.getElementById('switch-back-login')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.switchTab('login');
    });
    document.getElementById('switch-verify-login')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.pendingVerificationId = null;
      this.switchTab('login');
    });

    // Close Auth Modal
    document.getElementById('close-auth-modal')?.addEventListener('click', () => {
      this.closeModal();
    });

    // Login Form Submit
    document.getElementById('auth-login-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value;
      const password = document.getElementById('login-password').value;
      const submitBtn = e.target.querySelector('button[type="submit"]');

      try {
        submitBtn.disabled = true;
        submitBtn.innerText = 'AUTHENTICATING...';
        const res = await window.API.login(email, password);
        if (res.success) {
          if (res.verification_required) {
            this.pendingVerificationId = res.verification_id;
            document.getElementById('verification-email').textContent = res.email;
            document.getElementById('verification-code').value = '';
            this.switchTab('verify');
            window.app.showToast('Verification code sent to your email.', 'success');
          } else {
            this.completeLogin(res.user);
          }
        }
      } catch (err) {
        window.app.showToast(err.message || 'Login failed. Please verify your credentials.', 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerText = 'ENTER PORTAL';
      }
    });

    document.getElementById('auth-verify-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!this.pendingVerificationId) {
        this.switchTab('login');
        return;
      }
      const submitBtn = e.target.querySelector('button[type="submit"]');
      try {
        submitBtn.disabled = true;
        submitBtn.innerText = 'VERIFYING...';
        const res = await window.API.verifyLoginCode(this.pendingVerificationId, document.getElementById('verification-code').value);
        if (res.success) {
          this.pendingVerificationId = null;
          this.completeLogin(res.user);
        }
      } catch (err) {
        window.app.showToast(err.message || 'Verification failed.', 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerText = 'VERIFY & ENTER PORTAL';
      }
    });

    // Register Form Submit
    document.getElementById('auth-register-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('reg-name').value;
      const email = document.getElementById('reg-email').value;
      const password = document.getElementById('reg-password').value;
      const phone = document.getElementById('reg-phone').value;
      const submitBtn = e.target.querySelector('button[type="submit"]');

      try {
        submitBtn.disabled = true;
        submitBtn.innerText = 'CREATING DISCIPLE ACCOUNT...';
        const res = await window.API.register(name, email, password, phone);
        if (res.success) {
          window.app.showToast('Account successfully created. Welcome to Lilan Academy.', 'success');
          this.closeModal();
          this.updateUI();
          window.StudentPortal.open();
        }
      } catch (err) {
        window.app.showToast(err.message || 'Registration failed.', 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerText = 'JOIN ACADEMY';
      }
    });

    // Reset Password Form Submit
    document.getElementById('auth-reset-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('reset-email').value;
      try {
        await window.API.resetPassword(email);
        window.app.showToast('Password reset authorization code has been dispatched.', 'success');
        this.switchTab('login');
      } catch (err) {
        window.app.showToast(err.message || 'Reset failed.', 'error');
      }
    });
  },

  openModal(tab = 'login') {
    const modal = document.getElementById('auth-modal');
    if (modal) {
      modal.classList.add('active');
      this.switchTab(tab);
    }
  },

  closeModal() {
    const modal = document.getElementById('auth-modal');
    if (modal) {
      modal.classList.remove('active');
    }
  },

  completeLogin(user) {
    window.app.showToast(`Welcome back, ${user.name}`, 'success');
    this.closeModal();
    this.updateUI();
    if (user.role === 'ADMIN') {
      window.AdminCenter.open();
    } else {
      window.StudentPortal.open();
    }
  },

  switchTab(tab) {
    document.querySelectorAll('.auth-form-pane').forEach(p => p.style.display = 'none');
    const target = document.getElementById(`auth-pane-${tab}`);
    if (target) {
      target.style.display = 'block';
    }
  },

  updateUI() {
    const user = window.API.getCurrentUser();
    const pill = document.getElementById('navbar-auth-pill');
    const authBtnText = document.getElementById('nav-auth-btn-text');

    if (!pill || !authBtnText) return;

    if (user) {
      pill.style.display = 'flex';
      authBtnText.innerText = user.role === 'ADMIN' ? 'COMMAND CENTER' : 'MY LILAN';
      document.getElementById('auth-pill-username').innerText = user.name.split(' ')[0];
    } else {
      pill.style.display = 'flex';
      authBtnText.innerText = 'LOGIN';
      document.getElementById('auth-pill-username').innerText = 'STUDENT / ADMIN';
    }
  },

  logout() {
    window.API.logout();
    this.updateUI();
    window.app.showToast('You have been logged out of the academy platform.', 'success');
    window.StudentPortal.close();
    window.AdminCenter.close();
  }
};

window.AuthManager = AuthManager;
