/**
 * LILAN SPORTS ACADEMY — MASONRY GALLERY & LIGHTBOX ENGINE
 */

const GalleryEngine = {
  activeCategory: 'ALL',
  items: [
    { id: 1, title: 'National Championship Taolu Showcase', category: 'WUSHU', desc: 'Precision form execution and aerial control during national demonstrations.' },
    { id: 2, title: 'Lei Tai Combat Sparring Camp', category: 'SANDA', desc: 'Full-contact sparring drills and dynamic takedown transitions.' },
    { id: 3, title: 'Coach Leel Dharmapriya Technical Instruction', category: 'COACH', desc: 'Master instruction on internal power and stance biomechanics.' },
    { id: 4, title: 'Youth Athlete Stance & Balance Drills', category: 'TRAINING', desc: 'Instilling discipline and foundational Kung Fu posture in junior disciples.' },
    { id: 5, title: 'National Games Medal Ceremony', category: 'COMPETITIONS', desc: 'Lilan Sports Academy athletes receiving top honors on the podium.' },
    { id: 6, title: 'All-Island Martial Arts Workshop', category: 'EVENTS', desc: 'Regional workshop bringing together elite Wushu practitioners.' },
    { id: 7, title: 'Advanced Broadsword & Staff Routines', category: 'WUSHU', desc: 'Mastery of classical Chinese martial arts weaponry.' },
    { id: 8, title: 'Explosive Heavy Bag Conditioning', category: 'SANDA', desc: 'High-octane conditioning protocols for competitive combat fighters.' },
    { id: 9, title: 'Annual Belting & Ceremony Evaluation', category: 'ACADEMY', desc: 'Tradition, lineage, and honoring the student journey.' }
  ],

  init() {
    this.renderFilters();
    this.renderGallery();
    this.bindLightbox();
  },

  renderFilters() {
    const filterContainer = document.getElementById('gallery-filters-container');
    if (!filterContainer) return;

    const categories = ['ALL', 'ACADEMY', 'COACH', 'TRAINING', 'WUSHU', 'SANDA', 'COMPETITIONS', 'EVENTS'];
    filterContainer.innerHTML = categories.map(cat => `
      <button class="gallery-filter-btn ${cat === this.activeCategory ? 'active' : ''}" data-cat="${cat}">
        ${cat}
      </button>
    `).join('');

    filterContainer.querySelectorAll('.gallery-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.activeCategory = btn.getAttribute('data-cat');
        this.renderFilters();
        this.renderGallery();
      });
    });
  },

  renderGallery() {
    const grid = document.getElementById('gallery-masonry-grid');
    if (!grid) return;

    const filtered = this.activeCategory === 'ALL'
      ? this.items
      : this.items.filter(item => item.category === this.activeCategory);

    grid.innerHTML = filtered.map(item => `
      <div class="gallery-item" data-id="${item.id}" onclick="window.GalleryEngine.openLightbox(${item.id})">
        <canvas class="gallery-item-canvas" id="gal-canvas-${item.id}" width="600" height="420"></canvas>
        <div class="gallery-item-overlay">
          <span class="gallery-item-tag">${item.category}</span>
          <h4 class="gallery-item-title">${item.title}</h4>
        </div>
      </div>
    `).join('');

    // Draw unique martial art procedural canvas art for each item
    filtered.forEach(item => {
      this.drawArtisticCanvas(`gal-canvas-${item.id}`, item);
    });
  },

  drawArtisticCanvas(canvasId, item) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    // Background gradient
    const grad = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.7);
    if (item.category === 'SANDA' || item.category === 'COMPETITIONS') {
      grad.addColorStop(0, '#2d1017');
      grad.addColorStop(0.5, '#160d12');
      grad.addColorStop(1, '#050608');
    } else if (item.category === 'WUSHU' || item.category === 'COACH') {
      grad.addColorStop(0, '#2b2112');
      grad.addColorStop(0.5, '#16120d');
      grad.addColorStop(1, '#050608');
    } else {
      grad.addColorStop(0, '#151c2a');
      grad.addColorStop(0.5, '#0b0f17');
      grad.addColorStop(1, '#050608');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Dynamic martial energy rings & lines
    ctx.strokeStyle = item.category === 'SANDA' ? 'rgba(255, 30, 66, 0.25)' : 'rgba(229, 169, 60, 0.25)';
    ctx.lineWidth = 2;
    for (let r = 30; r < 200; r += 35) {
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Chinese glyph background
    ctx.font = '900 120px "Noto Serif SC", serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const glyphs = { WUSHU: '武', SANDA: '打', COACH: '師', TRAINING: '修', COMPETITIONS: '勝', EVENTS: '壇', ACADEMY: '門' };
    ctx.fillText(glyphs[item.category] || '武', w / 2, h / 2);

    // Glowing particle sparks
    for (let i = 0; i < 45; i++) {
      const px = Math.random() * w;
      const py = Math.random() * h;
      const pr = Math.random() * 2.5 + 0.5;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fillStyle = item.category === 'SANDA' ? 'rgba(255, 30, 66, 0.5)' : 'rgba(229, 169, 60, 0.5)';
      ctx.fill();
    }
  },

  bindLightbox() {
    document.getElementById('close-lightbox-btn')?.addEventListener('click', () => {
      this.closeLightbox();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.closeLightbox();
    });
  },

  openLightbox(id) {
    const item = this.items.find(i => i.id === id);
    if (!item) return;

    const modal = document.getElementById('gallery-lightbox-modal');
    if (modal) {
      modal.classList.add('active');
      document.getElementById('lightbox-title').innerText = item.title;
      document.getElementById('lightbox-desc').innerText = item.desc;
      document.getElementById('lightbox-category').innerText = item.category;

      const lbCanvas = document.getElementById('lightbox-render-canvas');
      if (lbCanvas) {
        lbCanvas.width = 1000;
        lbCanvas.height = 650;
        this.drawArtisticCanvas('lightbox-render-canvas', item);
      }
    }
  },

  closeLightbox() {
    const modal = document.getElementById('gallery-lightbox-modal');
    if (modal) {
      modal.classList.remove('active');
    }
  }
};

window.GalleryEngine = GalleryEngine;
