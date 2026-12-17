const motionButton = document.querySelector('#motion');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let motionEnabled = false;
function updateMotion() {
  const allowed = !reducedMotion.matches;
  if (!allowed) motionEnabled = false;
  document.documentElement.classList.toggle('motion-on', allowed && motionEnabled);
  motionButton.setAttribute('aria-pressed', String(motionEnabled));
  motionButton.textContent = allowed ? (motionEnabled ? 'Pause motion' : 'Enable motion') : 'Reduced motion on';
  motionButton.disabled = !allowed;
}
motionButton.hidden = false;
motionButton.addEventListener('click', () => { motionEnabled = !motionEnabled; updateMotion(); });
reducedMotion.addEventListener('change', updateMotion);
updateMotion();

// Native anchors work without JavaScript. Move focus as well as the viewport
// so keyboard and screen-reader users continue at the chosen destination.
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', () => {
    const destination = document.getElementById(link.hash.slice(1));
    if (!destination) return;
    if (!destination.hasAttribute('tabindex')) destination.setAttribute('tabindex', '-1');
    destination.focus({ preventScroll: true });
  });
});

const shareButton = document.querySelector('#share');
const shareStatus = document.querySelector('#share-status');
shareButton.hidden = false;
shareButton.addEventListener('click', async () => {
  const url = new URL(location.href);
  url.hash = '';
  const data = { title: document.title, text: 'Our system. Your story. Explore Design System Wrapped 2026.', url: url.href };
  shareStatus.textContent = '';
  try {
    if (navigator.share) {
      await navigator.share(data);
      shareStatus.textContent = 'Story shared.';
    } else if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(data.url);
      shareStatus.textContent = 'Story link copied to your clipboard.';
    } else {
      shareStatus.textContent = `Copy the story link from your browser’s address bar: ${data.url}`;
    }
  } catch (error) {
    shareStatus.textContent = error.name === 'AbortError' ? 'Sharing cancelled.' : 'Sharing is unavailable. Copy the link from your browser’s address bar.';
  }
});
