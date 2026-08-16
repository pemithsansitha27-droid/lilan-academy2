/**
 * LILAN SPORTS ACADEMY — MASTER ORCHESTRATOR
 * Controls opening sequence, public content rendering, 3D tilt, and interactive modals
 */

const app = {
  heroEngine: null,

  init() {
    this.runHeroOpeningSequence();
    this.bindGlobalEvents();
    this.bindRegistrationModal();
    this.bindContactForm();
    this.loadPublicContent();
    this.init3DTilt();

    // Initialize Subsystems
    if (window.AuthManager) window.AuthManager.init();
    if (window.StudentPortal) window.StudentPortal.init();
    if (window.AdminCenter) window.AdminCenter.init();
    if (window.GalleryEngine) window.GalleryEngine.init();
  },

  runHeroOpeningSequence() {
    const laserLine = document.querySelector('.hero-laser-line');
    const heroContent = document.querySelector('.hero-content');

    // 1. Initialize Three.js WebGL
    this.heroEngine = new window.ThreeHeroEngine('hero-three-canvas');

    // 2. Cinematic Light Ignition
    setTimeout(() => {
      if (laserLine) laserLine.classList.add('ignite');
    }, 400);

    // 3. Volumetric Hall Expansion
    setTimeout(() => {
      if (laserLine) {
        laserLine.classList.remove('ignite');
        laserLine.classList.add('expand');
      }
    }, 1800);

    // 4. Reveal Monumental Typography & CTAs
    setTimeout(() => {
      if (heroContent) heroContent.classList.add('revealed');
    }, 2400);
  },

  bindGlobalEvents() {
    // Header Scroll Effect
    const header = document.querySelector('.main-header');
    window.addEventListener('scroll', () => {
      if (window.scrollY > 60) {
        header?.classList.add('scrolled');
      } else {
        header?.classList.remove('scrolled');
      }
    });

    // Audio Toggle
    const audioBtn = document.getElementById('navbar-audio-btn');
    audioBtn?.addEventListener('click', () => {
      const isPlaying = window.soundEngine.toggleSound();
      audioBtn.classList.toggle('playing', isPlaying);
      const hint = document.getElementById('sound-hint-banner');
      if (hint) {
        hint.style.display = isPlaying ? 'none' : 'inline-flex';
      }
      this.showToast(isPlaying ? 'Cinematic Martial Audio Engaged.' : 'Audio Muted.', 'success');
    });

    document.getElementById('sound-hint-banner')?.addEventListener('click', () => {
      audioBtn?.click();
    });

    // Mobile Nav Toggle
    const mobileToggle = document.getElementById('mobile-nav-toggle');
    const navMenu = document.querySelector('.nav-menu');
    mobileToggle?.addEventListener('click', () => {
      navMenu?.classList.toggle('mobile-active');
    });

    // Smooth Scroll Links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
      anchor.addEventListener('click', function(e) {
        const href = this.getAttribute('href');
        if (href === '#' || href.startsWith('#modal')) return;
        const target = document.querySelector(href);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: 'smooth' });
        }
      });
    });

    // Video Journey Play Trigger
    document.getElementById('journey-play-trigger')?.addEventListener('click', () => {
      if (window.soundEngine) window.soundEngine.playWhoosh(300, 0.4);
      this.showToast('Lilan Sports Academy cinematic documentary mode loaded.', 'success');
    });
  },

  bindRegistrationModal() {
    const modal = document.getElementById('registration-modal');
    const openBtns = document.querySelectorAll('.trigger-register-program');
    const closeBtn = document.getElementById('close-reg-modal');
    const form = document.getElementById('academy-registration-form');

    openBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const progTitle = btn.getAttribute('data-program-title');
        if (progTitle && form && form.program) {
          form.program.value = progTitle;
        }
        modal?.classList.add('active');
      });
    });

    closeBtn?.addEventListener('click', () => {
      modal?.classList.remove('active');
    });

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = form.querySelector('button[type="submit"]');

      const payload = {
        fullName: form.fullName.value,
        dob: form.dob.value,
        phone: form.phone.value,
        email: form.email.value,
        program: form.program.value,
        experience: form.experience.value,
        emergencyContact: form.emergencyContact.value,
        additionalInfo: form.additionalInfo.value
      };

      try {
        submitBtn.disabled = true;
        submitBtn.innerText = 'TRANSMITTING APPLICATION...';
        const res = await window.API.submitRegistration(payload);
        if (res.success) {
          this.showToast(res.message, 'success');
          form.reset();
          modal?.classList.remove('active');
        }
      } catch (err) {
        this.showToast(err.message || 'Registration submission failed.', 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerText = 'SUBMIT APPLICATION';
      }
    });
  },

  bindContactForm() {
    const contactForm = document.getElementById('public-contact-form');
    contactForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = contactForm.querySelector('button[type="submit"]');
      const payload = {
        name: contactForm.name.value,
        email: contactForm.email.value,
        phone: contactForm.phone.value,
        subject: contactForm.subject.value,
        message: contactForm.message.value
      };

      try {
        submitBtn.disabled = true;
        submitBtn.innerText = 'SENDING MESSAGE...';
        const res = await window.API.sendContactMessage(payload);
        if (res.success) {
          this.showToast(res.message, 'success');
          contactForm.reset();
        }
      } catch (err) {
        this.showToast(err.message || 'Could not dispatch message.', 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerText = 'DISPATCH INQUIRY';
      }
    });
  },

  async loadPublicContent() {
    // 1. Load Coach Profile
    try {
      const coachRes = await window.API.getCoachProfile();
      if (coachRes.success && coachRes.coach) {
        const c = coachRes.coach;
        const nameEl = document.getElementById('coach-profile-name');
        const bioEl = document.getElementById('coach-profile-bio');
        const expEl = document.getElementById('coach-profile-exp');
        const qualsEl = document.getElementById('coach-profile-quals');

        if (nameEl) nameEl.innerText = c.name;
        if (bioEl) bioEl.innerText = c.bio;
        if (expEl) expEl.innerText = c.experience_years;
        if (qualsEl) {
          qualsEl.innerHTML = `
            <li class="coach-cred-item">
              <svg viewBox="0 0 24 24"><path d="M12 2L1 21h22L12 2zm0 4.2L18.8 19H5.2L12 6.2z"/></svg>
              <span>${c.qualifications}</span>
            </li>
            <li class="coach-cred-item">
              <svg viewBox="0 0 24 24"><path d="M12 2L1 21h22L12 2zm0 4.2L18.8 19H5.2L12 6.2z"/></svg>
              <span>${c.coaching_history}</span>
            </li>
            <li class="coach-cred-item">
              <svg viewBox="0 0 24 24"><path d="M12 2L1 21h22L12 2zm0 4.2L18.8 19H5.2L12 6.2z"/></svg>
              <span>${c.certifications}</span>
            </li>
          `;
        }
      }
    } catch (e) {
      console.warn('Could not load coach profile:', e);
    }

    // 2. Load Programs
    try {
      const progRes = await window.API.getPrograms();
      const grid = document.getElementById('public-programs-grid');
      if (progRes.success && grid) {
        grid.innerHTML = progRes.programs.map(p => `
          <div class="program-card glass-card">
            <div>
              <span class="program-badge">${p.category}</span>
              <h3 class="program-title">${p.title}</h3>
              <p class="program-desc">${p.description}</p>
              <div class="program-meta-list">
                <div class="program-meta-item"><span class="meta-label">Level:</span><span class="meta-value">${p.level}</span></div>
                <div class="program-meta-item"><span class="meta-label">Age:</span><span class="meta-value">${p.age_group}</span></div>
                <div class="program-meta-item"><span class="meta-label">Schedule:</span><span class="meta-value">${p.schedule}</span></div>
                <div class="program-meta-item"><span class="meta-label">Instructor:</span><span class="meta-value">${p.coach}</span></div>
              </div>
            </div>
            <button class="btn btn-primary btn-sm trigger-register-program" data-program-title="${p.title}" onclick="app.openProgramRegistration('${p.title}')">
              ENROLL IN PROGRAM
            </button>
          </div>
        `).join('');
      }
    } catch (e) {
      console.warn('Could not load programs:', e);
    }

    // 3. Load Achievements
    try {
      const achRes = await window.API.getAchievements();
      const achGrid = document.getElementById('public-achievements-grid');
      if (achRes.success && achGrid) {
        achGrid.innerHTML = achRes.achievements.map(a => `
          <div class="achievement-card glass-card">
            <div class="medal-crest">
              <svg viewBox="0 0 24 24"><path d="M12 2L15 8.5L22 9.2L17 14L18.5 21L12 17.5L5.5 21L7 14L2 9.2L9 8.5L12 2Z"/></svg>
            </div>
            <div class="achievement-comp">${a.competition} (${a.year})</div>
            <h4 class="achievement-title">${a.athlete} — <span style="color:var(--gold-wushu);">${a.medal}</span></h4>
            <p class="achievement-desc">${a.description}</p>
          </div>
        `).join('');
      }
    } catch (e) {
      console.warn('Could not load achievements:', e);
    }

    // 4. Load Events
    try {
      const eventRes = await window.API.getEvents();
      const evList = document.getElementById('public-events-list');
      if (eventRes.success && evList) {
        evList.innerHTML = eventRes.events.map(ev => {
          const d = new Date(ev.date);
          const monthStr = d.toLocaleString('default', { month: 'short' });
          const dayNum = d.getDate() || '15';
          return `
            <div class="event-card glass-card">
              <div class="event-date-badge">
                <div class="event-month">${monthStr}</div>
                <div class="event-day">${dayNum}</div>
              </div>
              <div class="event-details">
                <span class="section-tag ${ev.category === 'WUSHU' ? 'gold' : ''}" style="font-size:0.7rem; padding:0.2rem 0.6rem; margin-bottom:0.4rem;">${ev.category}</span>
                <h3>${ev.title}</h3>
                <p style="font-size:0.9rem; color:var(--text-secondary); margin-bottom:0.5rem;">${ev.description}</p>
                <div class="event-meta-info">
                  <span>📍 ${ev.venue}</span>
                  <span>⏰ ${ev.time}</span>
                </div>
              </div>
              <div>
                <button class="btn btn-glass btn-sm trigger-register-program" data-program-title="Event: ${ev.title}" onclick="app.openProgramRegistration('Event: ${ev.title}')">
                  RESERVE SPOT
                </button>
              </div>
            </div>
          `;
        }).join('');
      }
    } catch (e) {
      console.warn('Could not load events:', e);
    }
  },

  openProgramRegistration(programTitle) {
    const modal = document.getElementById('registration-modal');
    const form = document.getElementById('academy-registration-form');
    if (form && form.program) {
      form.program.value = programTitle;
    }
    modal?.classList.add('active');
  },

  init3DTilt() {
    const cards = document.querySelectorAll('.glass-card');
    cards.forEach(card => {
      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        card.style.setProperty('--mouse-x', `${x}px`);
        card.style.setProperty('--mouse-y', `${y}px`);

        const centerX = rect.width / 2;
        const centerY = rect.height / 2;
        const rotateX = ((y - centerY) / centerY) * -7;
        const rotateY = ((x - centerX) / centerX) * 7;
        card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px)`;
      });

      card.addEventListener('mouseleave', () => {
        card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0)';
      });
    });
  },

  showToast(message, type = 'normal') {
    const container = document.getElementById('toast-container') || (() => {
      const c = document.createElement('div');
      c.id = 'toast-container';
      c.className = 'toast-container';
      document.body.appendChild(c);
      return c;
    })();

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <div style="font-size: 1.1rem;">${type === 'success' ? '✓' : (type === 'error' ? '⚠' : '🥋')}</div>
      <div>${message}</div>
    `;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  }
};

window.app = app;
document.addEventListener('DOMContentLoaded', () => app.init());
