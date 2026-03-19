/**
 * Jyotish App — Main Application Logic
 * Shared utilities and helpers across all pages
 */

// ─── MARKDOWN RENDERER (lightweight) ──────────────────────────────────────────

function renderMarkdown(text) {
  if (!text) return '';
  return text
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^#### (.+)$/gm, '<h4 style="color:var(--gold-light);margin:.75rem 0 .3rem;font-size:.9rem;">$1</h4>')
    .replace(/^> (.+)$/gm, '<blockquote>$1</blockquote>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/^• (.+)$/gm, '<li>$1</li>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/^\d+\. (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>\n?)+/g, m => `<ul>${m}</ul>`)
    .replace(/\n\n/g, '</p><p>')
    .replace(/^(?!<[hbul]|<\/[hbul]|<li)(.+)$/gm, '<p>$1</p>')
    .replace(/<p><\/p>/g, '')
    .replace(/<p>(<[hbul])/g, '$1')
    .replace(/(<\/[hbul]>)<\/p>/g, '$1');
}

// ─── STRENGTH BADGE HTML ────────────────────────────────────────────────────

function strengthBadge(str) {
  const s = (str || '').toLowerCase();
  let cls = 'str-neutral', label = str || 'Neutral';
  if (s.includes('exalt')) { cls = 'str-exalted'; label = str; }
  else if (s.includes('own') || s.includes('svastha')) { cls = 'str-own'; label = str; }
  else if (s.includes('debil')) { cls = 'str-debil'; label = 'Debilitated'; }
  else if (s.includes('mula')) { cls = 'str-mula'; label = 'Moolatrikona'; }
  return `<span class="strength-badge ${cls}">${label}</span>`;
}

// ─── DASHA TABLE RENDERER ───────────────────────────────────────────────────

function renderDashaTable(dasha, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const nowJD = dateToJD(new Date());

  let html = `<div class="dasha-header"><span>Mahadasha</span><span>Start</span><span>End</span><span>Years</span></div>`;

  dasha.dashas.forEach((d, di) => {
    const isActive = d.startJD <= nowJD && nowJD < d.endJD;
    const toggleId = `ad-${di}`;
    html += `
      <div class="dasha-row${isActive ? ' active-dasha' : ''}">
        <span class="dasha-lord">${isActive ? '▶ ' : ''}${d.lord}</span>
        <span class="dasha-dates">${d.start}</span>
        <span class="dasha-dates">${d.end}</span>
        <span class="dasha-years">${parseFloat(d.years).toFixed(1)}y</span>
      </div>
      <div id="${toggleId}" style="display:${isActive ? 'block' : 'none'};padding:0 0.75rem 0.5rem;">
        ${renderAntardashas(d.antardashas, nowJD)}
      </div>
    `;
  });

  container.innerHTML = html;

  // Click to toggle antardashas
  container.querySelectorAll('.dasha-row').forEach((row, i) => {
    row.style.cursor = 'pointer';
    row.addEventListener('click', () => {
      const panel = document.getElementById(`ad-${i}`);
      if (panel) panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
    });
  });
}

function renderAntardashas(antardashas, nowJD) {
  if (!antardashas || !antardashas.length) return '';
  let html = '<div class="antardasha-list">';
  antardashas.forEach((ad, ai) => {
    const isActive = ad.startJD <= nowJD && nowJD < ad.endJD;
    html += `
      <div class="antardasha-row${isActive ? ' active' : ''}">
        <span class="antardasha-lord">${isActive ? '▶ ' : ''}${ad.lord}</span>
        <span>${ad.start}</span>
        <span>${ad.end}</span>
      </div>
      ${isActive && ad.pratyantardashas ? renderPratyantardashas(ad.pratyantardashas, nowJD) : ''}
    `;
  });
  html += '</div>';
  return html;
}

function renderPratyantardashas(pds, nowJD) {
  let html = '<div style="padding-left:1rem;font-size:0.78rem;">';
  pds.forEach(pd => {
    const isActive = pd.startJD <= nowJD && nowJD < pd.endJD;
    html += `<div style="padding:.25rem .5rem;color:${isActive ? 'var(--gold)' : 'var(--muted)'};border-left:1px solid rgba(212,168,67,0.15);">
      ${isActive ? '▶ ' : ''}${pd.lord}: ${pd.start} → ${pd.end}
    </div>`;
  });
  return html + '</div>';
}

function dateToJD(date) {
  const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
  let Y = y, M = m;
  if (M <= 2) { Y--; M += 12; }
  const A = Math.floor(Y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (Y + 4716)) + Math.floor(30.6001 * (M + 1)) + d + B - 1524.5;
}

// ─── PLANET TABLE RENDERER ──────────────────────────────────────────────────

function renderPlanetTable(planets, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const PLANET_SYMBOLS = {
    Sun:'☉', Moon:'☽', Mercury:'☿', Venus:'♀', Mars:'♂',
    Jupiter:'♃', Saturn:'♄', Rahu:'☊', Ketu:'☋'
  };

  let html = `<table class="planet-table">
    <thead><tr>
      <th>Planet</th><th>Position</th><th>Sign</th><th>House</th><th>Status</th><th>Lord</th>
    </tr></thead><tbody>`;

  const ORDER = ['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Rahu','Ketu'];
  for (const name of ORDER) {
    const p = planets[name];
    if (!p) continue;
    html += `<tr>
      <td><span style="font-size:1rem;margin-right:.35rem">${PLANET_SYMBOLS[name]||''}</span><strong>${name}</strong></td>
      <td style="font-family:'Cinzel',serif;font-size:.82rem">${p.formatted || p.sign + ' ' + parseFloat(p.degree).toFixed(1) + '°'}</td>
      <td>${p.sign || ''}</td>
      <td style="text-align:center">${p.house || ''}</td>
      <td>${strengthBadge(p.strength)}</td>
      <td style="color:var(--muted);font-size:.82rem">${p.lord || ''}</td>
    </tr>`;
  }

  html += '</tbody></table>';
  container.innerHTML = html;
}

// ─── YOGA RENDERER ──────────────────────────────────────────────────────────

function renderYogas(yogas, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  if (!yogas || yogas.length === 0) {
    container.innerHTML = '<p class="text-muted text-sm">No prominent yogas detected with the simplified calculation. A deeper analysis may reveal additional yogas.</p>';
    return;
  }

  let html = '<div class="yoga-grid">';
  yogas.forEach(y => {
    html += `<div class="yoga-card">
      <div class="yoga-name">${y.name}</div>
      <div class="yoga-quality">${y.quality}</div>
      <div class="yoga-desc">${y.desc}</div>
    </div>`;
  });
  html += '</div>';
  container.innerHTML = html;
}

// ─── GEOCODING ──────────────────────────────────────────────────────────────

async function geocodePlace(query, onSelect) {
  if (!query || query.length < 3) return;
  try {
    const resp = await fetch(`/api/geocode?place=${encodeURIComponent(query)}`);
    const data = await resp.json();
    if (data.success && data.results) return data.results;
  } catch (e) { console.error('Geocode error:', e); }
  return [];
}

// ─── PLACE INPUT WIDGET ──────────────────────────────────────────────────────

function initPlaceInput(inputId, latId, lonId, utcId) {
  const input = document.getElementById(inputId);
  const latInput = document.getElementById(latId);
  const lonInput = document.getElementById(lonId);
  const utcInput = document.getElementById(utcId);
  if (!input) return;

  // Create dropdown
  const dropdown = document.createElement('div');
  dropdown.className = 'place-results';
  input.parentElement.style.position = 'relative';
  input.parentElement.appendChild(dropdown);

  let timer;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 3) { dropdown.classList.remove('open'); return; }
    timer = setTimeout(async () => {
      const results = await geocodePlace(q);
      if (!results || !results.length) { dropdown.classList.remove('open'); return; }
      dropdown.innerHTML = results.slice(0, 5).map((r, i) =>
        `<div class="place-result-item" data-idx="${i}">
          <div class="city">${r.city || r.displayName.split(',')[0]}</div>
          <div class="country">${r.country} — ${r.lat.toFixed(4)}°, ${r.lon.toFixed(4)}°</div>
        </div>`
      ).join('');
      dropdown.classList.add('open');
      dropdown._results = results;
    }, 400);
  });

  dropdown.addEventListener('click', e => {
    const item = e.target.closest('.place-result-item');
    if (!item) return;
    const idx = +item.dataset.idx;
    const r = dropdown._results[idx];
    input.value = r.displayName.split(',').slice(0, 2).join(',');
    if (latInput) latInput.value = r.lat.toFixed(6);
    if (lonInput) lonInput.value = r.lon.toFixed(6);
    // Auto-set UTC offset from lon (rough estimate)
    if (utcInput && !utcInput.dataset.manual) {
      utcInput.value = (r.lon / 15).toFixed(1);
    }
    dropdown.classList.remove('open');
  });

  document.addEventListener('click', e => {
    if (!input.contains(e.target) && !dropdown.contains(e.target)) {
      dropdown.classList.remove('open');
    }
  });

  if (utcInput) {
    utcInput.addEventListener('change', () => { utcInput.dataset.manual = '1'; });
  }
}

// ─── LOADING OVERLAY ─────────────────────────────────────────────────────────

function showLoading(msg) {
  let overlay = document.getElementById('loading-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'loading-overlay';
    overlay.className = 'loading-overlay';
    overlay.innerHTML = `
      <div class="loading-mandala"></div>
      <div class="loading-text" id="loading-msg">Calculating celestial positions…</div>
    `;
    document.body.appendChild(overlay);
  }
  document.getElementById('loading-msg').textContent = msg || 'Calculating celestial positions…';
  overlay.classList.add('show');
}
function hideLoading() {
  const overlay = document.getElementById('loading-overlay');
  if (overlay) overlay.classList.remove('show');
}

// ─── NAV ACTIVE STATE ────────────────────────────────────────────────────────

function setActiveNav() {
  const path = window.location.pathname;
  document.querySelectorAll('.nav-links a').forEach(a => {
    const href = a.getAttribute('href');
    if (href && path.includes(href.replace('.html', '')) && href !== '/') {
      a.classList.add('active');
    } else if (href === '/' && path === '/') {
      a.classList.add('active');
    }
  });
}

// ─── MOBILE NAV ──────────────────────────────────────────────────────────────

function initMobileNav() {
  const toggle = document.getElementById('nav-toggle');
  const links = document.getElementById('nav-links');
  if (toggle && links) {
    toggle.addEventListener('click', () => links.classList.toggle('open'));
  }
}

// ─── SCROLL TO TOP ───────────────────────────────────────────────────────────

function initScrollTop() {
  const btn = document.querySelector('.scroll-top');
  if (!btn) return;
  window.addEventListener('scroll', () => {
    btn.classList.toggle('visible', window.scrollY > 400);
  });
  btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
}

// ─── TABS ────────────────────────────────────────────────────────────────────

function initTabs(containerSelector) {
  const containers = document.querySelectorAll(containerSelector || '[data-tabs]');
  containers.forEach(container => {
    const btns = container.querySelectorAll('.tab-btn');
    const panels = container.querySelectorAll('.tab-panel');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        panels.forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        const panel = container.querySelector(`#${btn.dataset.tab}`);
        if (panel) panel.classList.add('active');
      });
    });
  });
}

// ─── INIT ─────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  setActiveNav();
  initMobileNav();
  initScrollTop();
  initTabs();
});
