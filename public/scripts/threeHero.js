/**
 * LILAN SPORTS ACADEMY — 3D WEBGL HERO ENGINE
 * Three.js Volumetric Hall, Floating Qi Dust & Interactive Bagua Gyro
 */

class ThreeHeroEngine {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.particles = null;
    this.gyroRing1 = null;
    this.gyroRing2 = null;
    this.gyroCore = null;
    this.mouseX = 0;
    this.mouseY = 0;
    this.targetX = 0;
    this.targetY = 0;
    this.animationFrameId = null;

    if (this.canvas) {
      this.init();
    }
  }

  init() {
    if (typeof THREE === 'undefined') {
      this.fallback2D();
      return;
    }

    try {
      // Scene
      this.scene = new THREE.Scene();
      this.scene.fog = new THREE.FogExp2(0x040507, 0.025);

      // Camera
      const width = this.canvas.parentElement.clientWidth || window.innerWidth;
      const height = this.canvas.parentElement.clientHeight || window.innerHeight;
      this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);
      this.camera.position.z = 32;

      // Renderer
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: true
      });
      this.renderer.setSize(width, height);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

      // Ambient & Spot Lights
      const ambientLight = new THREE.AmbientLight(0x111622, 1.2);
      this.scene.add(ambientLight);

      const redSpot = new THREE.SpotLight(0xff1e42, 3.5, 100, Math.PI / 4, 0.5, 1);
      redSpot.position.set(-18, 15, 20);
      this.scene.add(redSpot);

      const goldSpot = new THREE.SpotLight(0xe5a93c, 3.0, 100, Math.PI / 4, 0.5, 1);
      goldSpot.position.set(18, 15, 20);
      this.scene.add(goldSpot);

      // Build Particles (Qi Floating Dust)
      this.buildParticleField();

      // Build Bagua Gyro Rings
      this.buildMartialGyro();

      // Build Dojo Hall Floor Grid
      this.buildDojoGrid();

      // Mouse Listener
      window.addEventListener('mousemove', (e) => {
        this.targetX = (e.clientX - window.innerWidth / 2) * 0.0008;
        this.targetY = (e.clientY - window.innerHeight / 2) * 0.0008;
      });

      // Resize Listener
      window.addEventListener('resize', () => this.onResize());

      // Start Render Loop
      this.animate();
    } catch (e) {
      console.warn('Three.js initialization failed, reverting to canvas fallback:', e);
      this.fallback2D();
    }
  }

  buildParticleField() {
    const particleCount = 1200;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);

    const color1 = new THREE.Color(0xff1e42); // Crimson
    const color2 = new THREE.Color(0xe5a93c); // Gold
    const color3 = new THREE.Color(0xffffff); // White dust

    for (let i = 0; i < particleCount; i++) {
      const i3 = i * 3;
      positions[i3] = (Math.random() - 0.5) * 60;
      positions[i3 + 1] = (Math.random() - 0.5) * 45;
      positions[i3 + 2] = (Math.random() - 0.5) * 60;

      const mixedColor = Math.random() > 0.6 ? color1 : (Math.random() > 0.4 ? color2 : color3);
      colors[i3] = mixedColor.r;
      colors[i3 + 1] = mixedColor.g;
      colors[i3 + 2] = mixedColor.b;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: 0.22,
      vertexColors: true,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending
    });

    this.particles = new THREE.Points(geometry, material);
    this.scene.add(this.particles);
  }

  buildMartialGyro() {
    const gyroGroup = new THREE.Group();

    // Outer Torus Ring
    const ring1Geo = new THREE.TorusGeometry(8, 0.08, 16, 100);
    const ring1Mat = new THREE.MeshBasicMaterial({
      color: 0xff1e42,
      wireframe: true,
      transparent: true,
      opacity: 0.35
    });
    this.gyroRing1 = new THREE.Mesh(ring1Geo, ring1Mat);
    gyroGroup.add(this.gyroRing1);

    // Inner Torus Ring
    const ring2Geo = new THREE.TorusGeometry(6, 0.06, 16, 80);
    const ring2Mat = new THREE.MeshBasicMaterial({
      color: 0xe5a93c,
      wireframe: true,
      transparent: true,
      opacity: 0.4
    });
    this.gyroRing2 = new THREE.Mesh(ring2Geo, ring2Mat);
    gyroGroup.add(this.gyroRing2);

    // Core Icosahedron Energy Crystal
    const coreGeo = new THREE.IcosahedronGeometry(2.2, 1);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      wireframe: true,
      transparent: true,
      opacity: 0.25
    });
    this.gyroCore = new THREE.Mesh(coreGeo, coreMat);
    gyroGroup.add(this.gyroCore);

    gyroGroup.position.set(0, 2, -5);
    this.gyroGroup = gyroGroup;
    this.scene.add(gyroGroup);
  }

  buildDojoGrid() {
    const gridHelper = new THREE.GridHelper(80, 40, 0xff1e42, 0x151b26);
    gridHelper.position.y = -12;
    this.scene.add(gridHelper);
  }

  onResize() {
    if (!this.canvas || !this.renderer || !this.camera) return;
    const width = this.canvas.parentElement.clientWidth || window.innerWidth;
    const height = this.canvas.parentElement.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  animate() {
    this.animationFrameId = requestAnimationFrame(() => this.animate());

    // Mouse smoothing
    this.mouseX += (this.targetX - this.mouseX) * 0.05;
    this.mouseY += (this.targetY - this.mouseY) * 0.05;

    if (this.camera) {
      this.camera.position.x = this.mouseX * 30;
      this.camera.position.y = -this.mouseY * 20;
      this.camera.lookAt(0, 0, 0);
    }

    if (this.particles) {
      this.particles.rotation.y += 0.0006;
      this.particles.rotation.x += 0.0003;
    }

    if (this.gyroRing1 && this.gyroRing2 && this.gyroCore) {
      this.gyroRing1.rotation.x += 0.005;
      this.gyroRing1.rotation.y += 0.007;
      this.gyroRing2.rotation.y -= 0.008;
      this.gyroRing2.rotation.z += 0.004;
      this.gyroCore.rotation.x += 0.01;
      this.gyroCore.rotation.y += 0.01;
    }

    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  fallback2D() {
    if (!this.canvas) return;
    const ctx = this.canvas.getContext('2d');
    const width = (this.canvas.width = window.innerWidth);
    const height = (this.canvas.height = window.innerHeight);

    const particles = [];
    for (let i = 0; i < 120; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: Math.random() * 2 + 1,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        color: Math.random() > 0.5 ? 'rgba(255, 30, 66, 0.4)' : 'rgba(229, 169, 60, 0.4)'
      });
    }

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      });
      requestAnimationFrame(render);
    };
    render();
  }
}

window.ThreeHeroEngine = ThreeHeroEngine;
