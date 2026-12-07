// The approved identity and hero are the default production experience.
const heroBrandPreview = true;
document.body.classList.add('hero-brand-preview');

const clientLogoSection = document.querySelector('.selected-clients');
if (heroBrandPreview && clientLogoSection) {
  const clientMotionReduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  if (clientMotionReduced.matches) {
    clientLogoSection.classList.add('is-in-view');
  } else {
    const clientLogoObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in-view');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.18 });

    clientLogoObserver.observe(clientLogoSection);
  }
}

// Keep only the silent homepage hero moving; all other videos retain their own behavior.
const heroVideo = document.getElementById('hero-video');

if (heroVideo) {
  const heroReduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fallbackEvents = ['pointerdown', 'touchstart', 'keydown'];
  const stationaryRetryDelays = [200, 600, 1200, 2500, 4500];
  let stationaryRetryTimers = [];
  let fallbackListenersActive = false;

  function clearStationaryRetries() {
    stationaryRetryTimers.forEach(window.clearTimeout);
    stationaryRetryTimers = [];
  }

  function removeHeroFallbackListeners() {
    if (!fallbackListenersActive) return;

    fallbackEvents.forEach((eventName) => {
      window.removeEventListener(eventName, retryHeroAfterInteraction);
    });
    fallbackListenersActive = false;
  }

  function addHeroFallbackListeners() {
    if (fallbackListenersActive || heroReduceMotion.matches) return;

    fallbackEvents.forEach((eventName) => {
      window.addEventListener(eventName, retryHeroAfterInteraction, { passive: true });
    });
    fallbackListenersActive = true;
  }

  function attemptHeroPlayback() {
    if (heroReduceMotion.matches) {
      clearStationaryRetries();
      removeHeroFallbackListeners();
      heroVideo.pause();
      return;
    }

    heroVideo.muted = true;
    heroVideo.defaultMuted = true;
    heroVideo.playsInline = true;
    heroVideo.controls = false;

    const playPromise = heroVideo.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          clearStationaryRetries();
          removeHeroFallbackListeners();
        })
        .catch(addHeroFallbackListeners);
    } else if (heroVideo.paused) {
      addHeroFallbackListeners();
    } else {
      removeHeroFallbackListeners();
    }
  }

  function retryHeroAfterInteraction() {
    attemptHeroPlayback();
  }

  function startHeroPlayback() {
    clearStationaryRetries();
    attemptHeroPlayback();

    if (!heroReduceMotion.matches) {
      stationaryRetryTimers = stationaryRetryDelays.map((delay) => (
        window.setTimeout(attemptHeroPlayback, delay)
      ));
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startHeroPlayback, { once: true });
  } else {
    startHeroPlayback();
  }

  heroVideo.addEventListener('loadedmetadata', attemptHeroPlayback);
  heroVideo.addEventListener('loadeddata', attemptHeroPlayback);
  heroVideo.addEventListener('canplay', attemptHeroPlayback);
  heroVideo.addEventListener('playing', () => {
    clearStationaryRetries();
    removeHeroFallbackListeners();
  });
  window.addEventListener('pageshow', attemptHeroPlayback);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') attemptHeroPlayback();
  });
  heroReduceMotion.addEventListener('change', startHeroPlayback);
}

// Featured films play in place, preserving the browsing rhythm of the homepage.
function playFeaturedVideo(targetId, trigger) {
  const video = document.getElementById(targetId);
  if (!video) return;

  document.querySelectorAll('[data-play-target] video').forEach((otherVideo) => {
    if (otherVideo !== video) otherVideo.pause();
  });

  video.muted = false;
  video.volume = 1;
  video.controls = true;
  trigger.classList.add('is-playing');
  video.play().catch(() => {
    // Native controls remain available if a browser blocks programmatic playback.
  });
}

document.querySelectorAll('[data-play-target]').forEach((trigger) => {
  let playLabel = trigger.querySelector('.play-label');
  if (!playLabel) {
    playLabel = document.createElement('span');
    playLabel.className = 'play-label';
    playLabel.setAttribute('aria-hidden', 'true');
    trigger.appendChild(playLabel);
  }
  playLabel.textContent = 'Play';

  const video = document.getElementById(trigger.dataset.playTarget);
  const play = () => playFeaturedVideo(trigger.dataset.playTarget, trigger);
  trigger.addEventListener('click', (event) => {
    if (trigger.classList.contains('is-playing') && event.target === video) return;
    play();
  });
  trigger.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      play();
    }
  });

  if (video) {
    video.addEventListener('play', () => trigger.classList.add('is-playing'));
  }
});

const moreWorkTrack = document.querySelector('.more-grid');
const moreWorkScrollButtons = document.querySelectorAll('[data-more-scroll]');

if (moreWorkTrack && moreWorkScrollButtons.length) {
  const updateMoreWorkControls = () => {
    const maxScroll = moreWorkTrack.scrollWidth - moreWorkTrack.clientWidth;
    moreWorkScrollButtons.forEach((button) => {
      const direction = Number(button.dataset.moreScroll);
      button.disabled = direction < 0
        ? moreWorkTrack.scrollLeft <= 1
        : moreWorkTrack.scrollLeft >= maxScroll - 1;
    });
  };

  moreWorkScrollButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const firstItem = moreWorkTrack.querySelector('figure');
      const itemWidth = firstItem ? firstItem.getBoundingClientRect().width : 200;
      const direction = Number(button.dataset.moreScroll);
      moreWorkTrack.scrollBy({ left: direction * (itemWidth + 16) * 3, behavior: 'smooth' });
    });
  });

  moreWorkTrack.addEventListener('scroll', updateMoreWorkControls, { passive: true });
  window.addEventListener('resize', updateMoreWorkControls);
  updateMoreWorkControls();
}

// Editorial lifestyle films are intentionally silent and only run while nearby.
const lifestyleVideos = document.querySelectorAll('.lifestyle-video');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function setLifestylePlayback(video, shouldPlay) {
  window.clearTimeout(video.lifestylePlaybackTimer);

  if (reduceMotion.matches) {
    video.pause();
    return;
  }

  if (shouldPlay) {
    const delay = Number(video.dataset.lifestyleDelay || 0);
    video.lifestylePlaybackTimer = window.setTimeout(() => {
      video.play().catch(() => {});
    }, delay);
  } else {
    video.pause();
  }
}

if (lifestyleVideos.length) {
  const lifestyleObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => setLifestylePlayback(entry.target, entry.isIntersecting));
  }, { rootMargin: '220px 0px', threshold: 0.01 });

  lifestyleVideos.forEach((video) => lifestyleObserver.observe(video));
  reduceMotion.addEventListener('change', () => {
    lifestyleVideos.forEach((video) => setLifestylePlayback(video, !reduceMotion.matches));
  });
}
