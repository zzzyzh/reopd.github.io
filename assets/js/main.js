'use strict';

const progress = document.getElementById('progress');
let scheduled = false;
function updateProgress() {
  const distance = document.documentElement.scrollHeight - window.innerHeight;
  progress.style.width = `${distance > 0 ? Math.max(0, Math.min(100, window.scrollY / distance * 100)) : 0}%`;
  scheduled = false;
}
window.addEventListener('scroll', () => {
  if (!scheduled) { scheduled = true; requestAnimationFrame(updateProgress); }
}, { passive: true });
window.addEventListener('resize', updateProgress);
updateProgress();

const menu = document.querySelector('.menu-button');
const links = document.getElementById('nav-links');
const mobile = window.matchMedia('(max-width: 680px)');
function resetMenu() {
  links.hidden = mobile.matches;
  menu.setAttribute('aria-expanded', 'false');
}
resetMenu();
mobile.addEventListener('change', resetMenu);
menu.addEventListener('click', () => {
  links.hidden = !links.hidden;
  menu.setAttribute('aria-expanded', String(!links.hidden));
});
links.addEventListener('click', event => {
  if (event.target.closest('a') && mobile.matches) resetMenu();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && mobile.matches && !links.hidden) {
    resetMenu();
    menu.focus();
  }
});

const benchmarkButtons = [...document.querySelectorAll('[data-benchmark]')];
const tabGroup = document.querySelector('.benchmark-tabs');
function selectBenchmark(id) {
  benchmarkButtons.forEach(button => {
    const active = button.dataset.benchmark === id;
    button.setAttribute('aria-pressed', String(active));
    document.getElementById(button.dataset.benchmark).hidden = !active;
  });
  updateProgress();
}
tabGroup.style.display = 'flex';
benchmarkButtons.forEach(button => button.addEventListener('click', () => selectBenchmark(button.dataset.benchmark)));
selectBenchmark(location.hash === '#robotwin' ? 'robotwin' : 'libero');
window.addEventListener('hashchange', () => {
  const id = location.hash.slice(1);
  if (id === 'robotwin' || id === 'libero') selectBenchmark(id);
});

const copyButton = document.getElementById('copy-citation');
const copyStatus = document.getElementById('copy-status');
copyButton.addEventListener('click', async () => {
  const citation = document.getElementById('bibtex');
  try {
    await navigator.clipboard.writeText(citation.textContent);
    copyButton.textContent = 'Copied';
    copyStatus.textContent = 'Citation copied to clipboard.';
    setTimeout(() => { copyButton.textContent = 'Copy citation'; }, 2500);
  } catch {
    const range = document.createRange();
    range.selectNodeContents(citation);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    copyStatus.textContent = 'Citation selected. Press Control+C or Command+C to copy.';
    copyButton.textContent = 'Selected — copy with keyboard';
  }
});

// Load task recordings near the viewport and keep their playback rates explicit.
const taskVideos = [...document.querySelectorAll('.task-video')];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const playerState = new WeakMap();

taskVideos.forEach(video => {
  const select = document.querySelector(`select[data-video="${video.id}"]`);
  const state = { visible: false, userPaused: false, automaticPause: false };
  playerState.set(video, state);
  video.defaultPlaybackRate = Number(video.dataset.defaultRate);
  video.playbackRate = video.defaultPlaybackRate;
  video.addEventListener('loadedmetadata', () => {
    video.playbackRate = Number(select.value);
  });
  select.addEventListener('change', () => {
    const rate = Number(select.value);
    video.defaultPlaybackRate = rate;
    video.playbackRate = rate;
  });
  video.addEventListener('ratechange', () => {
    const value = String(video.playbackRate);
    if (![...select.options].some(option => option.value === value)) {
      select.add(new Option(`${value}×`, value));
    }
    select.value = value;
  });
  video.addEventListener('play', () => { state.userPaused = false; });
  video.addEventListener('pause', () => {
    if (state.automaticPause) state.automaticPause = false;
    else if (state.visible) state.userPaused = true;
  });
});

function loadTaskVideo(video) {
  if (video.dataset.src) {
    video.src = video.dataset.src;
    delete video.dataset.src;
    video.load();
  }
}

if ('IntersectionObserver' in window) {
  const loader = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        loadTaskVideo(entry.target);
        loader.unobserve(entry.target);
      }
    });
  }, { rootMargin: '250px' });
  const playback = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      const video = entry.target;
      const state = playerState.get(video);
      state.visible = entry.isIntersecting;
      if (entry.isIntersecting) {
        loadTaskVideo(video);
        if (!state.userPaused && !reduceMotion.matches) video.play().catch(() => {});
      } else if (!video.paused) {
        state.automaticPause = true;
        video.pause();
      }
    });
  }, { threshold: 0.2 });
  taskVideos.forEach(video => { loader.observe(video); playback.observe(video); });
} else {
  taskVideos.forEach(loadTaskVideo);
}
