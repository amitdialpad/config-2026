const data = window.CONFIG_2026_DATA;

const $ = (selector) => document.querySelector(selector);
let activeFilter = 'All';
let activeView = 'list';
const videosById = new Map(data.videos.map((video) => [video.videoId, video]));

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char]));
}

const storage = {
  get(key) {
    try {
      return window.localStorage ? window.localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      if (window.localStorage) window.localStorage.setItem(key, value);
    } catch {}
  },
};

function noteKey(video, field) {
  return `config-2026:${video.videoId}:${field}`;
}

function storedValue(video, field, fallback) {
  const stored = storage.get(noteKey(video, field));
  if (stored === null) return fallback;
  if (fallback && stored.trim() === '') return fallback;
  return stored;
}

function noteField(video, field, label, fallback) {
  return `
    <label class="note-field">
      <span>${escapeHtml(label)}</span>
      <textarea data-video-id="${video.videoId}" data-field="${field}">${escapeHtml(storedValue(video, field, fallback))}</textarea>
    </label>
  `;
}

function publishedNote(video) {
  return video.publishedNote || '';
}

function ratingKey(videoId) {
  return `config-2026:${videoId}:rating`;
}

function ratingValue(videoId) {
  const stored = storage.get(ratingKey(videoId));
  const fallback = videosById.get(videoId)?.publishedRating || 0;
  const value = Number(stored === null || stored === '' ? fallback : stored);
  return Number.isInteger(value) && value >= 1 && value <= 5 ? value : 0;
}

function starRating(video, variant = '') {
  const current = ratingValue(video.videoId);
  const stars = [1, 2, 3, 4, 5].map((value) => `
    <button
      type="button"
      class="star-button ${value <= current ? 'is-selected' : ''}"
      data-rating-video="${escapeHtml(video.videoId)}"
      data-rating="${value}"
      aria-label="${value} star${value === 1 ? '' : 's'}"
      aria-pressed="${value <= current ? 'true' : 'false'}"
    >&#9733;</button>
  `).join('');

  return `
    <div class="rating ${variant ? `rating-${variant}` : ''}" aria-label="Rating for ${escapeHtml(video.title)}">
      <span class="rating-label">Rating</span>
      <div class="stars" role="group">${stars}</div>
    </div>
  `;
}

function bindNoteInputs() {
  document.querySelectorAll('textarea[data-video-id]').forEach((textarea) => {
    textarea.addEventListener('input', () => {
      storage.set(`config-2026:${textarea.dataset.videoId}:${textarea.dataset.field}`, textarea.value);
    });
  });
}

function updateRatingDisplay(videoId, rating) {
  document.querySelectorAll('[data-rating-video]').forEach((button) => {
    if (button.dataset.ratingVideo !== videoId) return;
    const value = Number(button.dataset.rating);
    button.classList.toggle('is-selected', value <= rating);
    button.setAttribute('aria-pressed', String(value <= rating));
  });
}

function bindRatings() {
  document.querySelectorAll('[data-rating-video]').forEach((button) => {
    button.addEventListener('click', () => {
      const videoId = button.dataset.ratingVideo;
      const selected = Number(button.dataset.rating);
      const current = ratingValue(videoId);
      const next = current === selected ? 0 : selected;
      storage.set(ratingKey(videoId), next ? String(next) : '');
      if (activeFilter === 'All') {
        updateRatingDisplay(videoId, next);
      } else {
        renderIndex();
      }
    });
  });
}

function slugifyFilter(filter) {
  return String(filter || 'All')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'all';
}

function availableFilters() {
  return Array.from(document.querySelectorAll('.tag-filter'))
    .map((button) => button.dataset.filter || 'All');
}

function filterFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('filter') || params.get('tag');
  if (!raw) return 'All';
  const normalized = raw.toLowerCase().trim();
  return availableFilters().find((filter) =>
    slugifyFilter(filter) === normalized || filter.toLowerCase() === normalized
  ) || 'All';
}

function viewFromUrl() {
  return new URLSearchParams(window.location.search).get('view') === 'grid' ? 'grid' : 'list';
}

function updateUrlState({ replace = false } = {}) {
  const url = new URL(window.location.href);
  if (activeFilter === 'All') {
    url.searchParams.delete('filter');
  } else {
    url.searchParams.set('filter', slugifyFilter(activeFilter));
  }

  if (activeView === 'grid') {
    url.searchParams.set('view', 'grid');
  } else {
    url.searchParams.delete('view');
  }

  window.history[replace ? 'replaceState' : 'pushState']({}, '', url);
}

function setActiveFilter(filter, { updateUrl = true } = {}) {
  const filters = availableFilters();
  activeFilter = filters.includes(filter) ? filter : 'All';
  document.querySelectorAll('.tag-filter').forEach((item) => {
    item.classList.toggle('is-active', (item.dataset.filter || 'All') === activeFilter);
  });
  renderIndex();
  if (updateUrl) updateUrlState();
}

function switchView(view, { updateUrl = false } = {}) {
  activeView = view === 'grid' ? 'grid' : 'list';
  const isGrid = activeView === 'grid';
  $('#video-index').hidden = isGrid;
  $('#video-grid').hidden = !isGrid;

  document.querySelectorAll('.view-button').forEach((button) => {
    const isActive = button.dataset.view === activeView;
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-pressed', String(isActive));
  });

  if (updateUrl) updateUrlState();
}

function bindViewToggle() {
  document.querySelectorAll('.view-button').forEach((button) => {
    button.addEventListener('click', () => {
      switchView(button.dataset.view, { updateUrl: true });
    });
  });
}

function bindTagFilters() {
  document.querySelectorAll('.tag-filter').forEach((button) => {
    button.addEventListener('click', () => {
      setActiveFilter(button.dataset.filter || 'All');
    });
  });
}

function bindGridJumps() {
  document.querySelectorAll('[data-jump-video]').forEach((button) => {
    button.addEventListener('click', () => {
      switchView('list', { updateUrl: true });
      const target = document.getElementById(`video-${button.dataset.jumpVideo}`);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

function syncFromUrl() {
  switchView(viewFromUrl());
  setActiveFilter(filterFromUrl(), { updateUrl: false });
}

function speakerDetails(video) {
  return Array.isArray(video.speakerDetails) ? video.speakerDetails : [];
}

function speakerNames(video) {
  const names = speakerDetails(video).map((speaker) => speaker.name).filter(Boolean);
  if (names.length) return names.join(' + ');
  if (Array.isArray(video.speakers) && video.speakers.length) return video.speakers.join(' + ');
  return 'Config speaker';
}

function speakerRole(video) {
  const labels = speakerDetails(video)
    .map((speaker) => (speaker.jobs || []).join(' / '))
    .filter(Boolean);
  if (labels.length) return labels.join(' + ');
  const firstComma = (video.speakerLine || '').indexOf(',');
  return firstComma > -1 ? video.speakerLine.slice(firstComma + 1).trim() : '';
}

function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

function primaryHeadshot(video) {
  return speakerDetails(video).find((speaker) => speaker.headshotUrl) || {};
}

function photoMarkup(video, name) {
  const photo = primaryHeadshot(video);
  const label = `Open ${video.title} in a new tab`;
  const image = photo.headshotUrl
    ? `<img class="speaker-photo" src="${escapeHtml(photo.headshotUrl)}" alt="${escapeHtml(photo.headshotAlt || name)}" loading="lazy">`
    : `<span class="initials">${escapeHtml(initials(name))}</span>`;

  return `
    <a class="speaker-media" href="${escapeHtml(video.url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(label)}">
      ${image}
      <span class="play-overlay" aria-hidden="true"><span class="play-icon"></span></span>
    </a>
  `;
}

function videoRow(video) {
  const name = speakerNames(video);
  const role = speakerRole(video);
  const duration = video.duration ? `<span>${escapeHtml(video.duration)}</span>` : '';
  const roleMarkup = role ? `<p class="speaker-role">${escapeHtml(role)}</p>` : '';

  return `
    <article class="video-row" id="video-${video.videoId}">
      ${photoMarkup(video, name)}
      <div class="speaker-copy">
        <a class="speaker-name" href="${escapeHtml(video.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(name)}</a>
        ${role ? `<p class="speaker-role speaker-role-mobile">${escapeHtml(role)}</p>` : ''}
        ${starRating(video, 'mobile')}
        <a class="talk-title" href="${escapeHtml(video.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(video.title)}</a>
      </div>
      <div class="speaker-meta">
        ${roleMarkup}
        <p class="talk-meta">${duration}</p>
        ${starRating(video)}
      </div>
      <a class="video-arrow" href="${escapeHtml(video.url)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${escapeHtml(video.title)} in a new tab">&#8599;</a>
      <div class="notes-area">
        ${noteField(video, 'myNotes', 'My notes', publishedNote(video))}
      </div>
    </article>
  `;
}

function gridCard(video) {
  const name = speakerNames(video);
  const role = speakerRole(video);

  return `
    <article class="grid-card">
      ${photoMarkup(video, name)}
      <button type="button" class="grid-jump" data-jump-video="${escapeHtml(video.videoId)}" aria-label="Open notes for ${escapeHtml(video.title)}">
        <span class="grid-name">${escapeHtml(name)}</span>
        ${role ? `<span class="grid-role">${escapeHtml(role)}</span>` : ''}
        <span class="grid-title">${escapeHtml(video.title)}</span>
      </button>
      ${starRating(video, 'grid')}
    </article>
  `;
}

function filteredVideos() {
  if (activeFilter === 'All') return data.videos;
  return data.videos
    .filter((video) => (video.noteFilters || []).includes(activeFilter))
    .map((video, index) => ({ video, index }))
    .sort((a, b) => ratingValue(b.video.videoId) - ratingValue(a.video.videoId) || a.index - b.index)
    .map(({ video }) => video);
}

function renderIndex() {
  const videos = filteredVideos();
  $('#video-index').innerHTML = videos.map(videoRow).join('');
  $('#video-grid').innerHTML = videos.map(gridCard).join('');
  bindNoteInputs();
  bindRatings();
  bindGridJumps();
}

bindViewToggle();
bindTagFilters();
window.addEventListener('popstate', syncFromUrl);
syncFromUrl();
