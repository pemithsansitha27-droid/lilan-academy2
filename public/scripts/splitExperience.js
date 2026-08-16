/**
 * LILAN SPORTS ACADEMY — INTERACTIVE WUSHU VS SANDA SPLIT ENGINE
 */

function initSplitExperience() {
  const container = document.querySelector('.split-experience-section');
  const wushuPane = document.querySelector('.pane-wushu');
  const sandaPane = document.querySelector('.pane-sanda');

  if (!container || !wushuPane || !sandaPane) return;

  wushuPane.addEventListener('mouseenter', () => {
    if (window.soundEngine) {
      window.soundEngine.playWhoosh(480, 0.2);
    }
  });

  sandaPane.addEventListener('mouseenter', () => {
    if (window.soundEngine) {
      window.soundEngine.playImpact();
    }
  });

  // Dynamic parallax lighting follow inside panes
  [wushuPane, sandaPane].forEach((pane) => {
    pane.addEventListener('mousemove', (e) => {
      const rect = pane.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const glow = pane.querySelector('.pane-bg-glow');
      if (glow) {
        glow.style.transform = `translate(${x - rect.width / 2}px, ${y - rect.height / 2}px) scale(1.35)`;
      }
    });

    pane.addEventListener('mouseleave', () => {
      const glow = pane.querySelector('.pane-bg-glow');
      if (glow) {
        glow.style.transform = `translate(-50%, -50%) scale(1)`;
      }
    });
  });
}

document.addEventListener('DOMContentLoaded', initSplitExperience);
