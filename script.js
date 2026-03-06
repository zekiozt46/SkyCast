/* ============================================
   SkyCast — script.js v3
   + Autocomplete (Open-Meteo Geocoding)
   + AI Rights Modal
   + 30-Day Forecast
   ============================================ */

// ── State ──
let currentUnit = 'C';
let activeRange = 30;
let activeView  = 'list';
let geoData     = null;
let dailyData   = null;
let currentData = null;
let acTimer     = null;
let acResults   = [];
let acIndex     = -1;

// ── DOM ──
const searchInput    = document.getElementById('searchInput');
const searchBtn      = document.getElementById('searchBtn');
const searchClear    = document.getElementById('searchClear');
const searchBox      = document.getElementById('searchBox');
const geoBtn         = document.getElementById('geoBtn');
const themeToggle    = document.getElementById('themeToggle');
const acDropdown     = document.getElementById('autocompleteDropdown');
const loadingOverlay = document.getElementById('loadingOverlay');
const errorCard      = document.getElementById('errorCard');
const errorMsg       = document.getElementById('errorMsg');
const weatherMain    = document.getElementById('weatherMain');
const welcomeState   = document.getElementById('welcomeState');

const cityName        = document.getElementById('cityName');
const countryName     = document.getElementById('countryName');
const dateTime        = document.getElementById('dateTime');
const tempValue       = document.getElementById('tempValue');
const weatherDesc     = document.getElementById('weatherDesc');
const feelsLike       = document.getElementById('feelsLike');
const humidity        = document.getElementById('humidity');
const windSpeed       = document.getElementById('windSpeed');
const precipitation   = document.getElementById('precipitation');
const uvIndex         = document.getElementById('uvIndex');
const weatherIconAnim = document.getElementById('weatherIconAnim');
const forecastTitle   = document.getElementById('forecastTitle');
const forecastListView  = document.getElementById('forecastListView');
const forecastGridView  = document.getElementById('forecastGridView');
const forecastChartView = document.getElementById('forecastChartView');
const forecastListItems = document.getElementById('forecastListItems');
const forecastGridItems = document.getElementById('forecastGridItems');
const chartLabels       = document.getElementById('chartLabels');
const btnC = document.getElementById('btnC');
const btnF = document.getElementById('btnF');

// ── AI Rights Modal ──
const aiRightsBtn  = document.getElementById('aiRightsBtn');
const aiRightsModal = document.getElementById('aiRightsModal');
const closeModal   = document.getElementById('closeModal');

aiRightsBtn.addEventListener('click', () => {
  aiRightsModal.classList.add('open');
  document.body.style.overflow = 'hidden';
});
closeModal.addEventListener('click', closeAIModal);
aiRightsModal.addEventListener('click', e => { if (e.target === aiRightsModal) closeAIModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAIModal(); });
function closeAIModal() {
  aiRightsModal.classList.remove('open');
  document.body.style.overflow = '';
}

// ── Theme ──
themeToggle.addEventListener('click', () => {
  const html = document.documentElement;
  html.setAttribute('data-theme', html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  if (activeView === 'chart' && dailyData) drawChart();
});

// ── AUTOCOMPLETE ──
searchInput.addEventListener('input', () => {
  const val = searchInput.value.trim();
  searchClear.style.display = val ? 'block' : 'none';
  acIndex = -1;
  clearTimeout(acTimer);
  if (val.length < 2) { hideDropdown(); return; }
  acTimer = setTimeout(() => fetchAutocomplete(val), 280);
});

searchInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    if (acIndex >= 0 && acResults[acIndex]) {
      selectCity(acResults[acIndex]);
    } else {
      doSearch();
    }
    return;
  }
  if (!acDropdown.style.display || acDropdown.style.display === 'none') return;
  const items = acDropdown.querySelectorAll('.ac-item');
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    acIndex = Math.min(acIndex + 1, items.length - 1);
    items.forEach((el, i) => el.classList.toggle('active', i === acIndex));
    if (acResults[acIndex]) searchInput.value = acResults[acIndex].name;
  }
  if (e.key === 'ArrowUp') {
    e.preventDefault();
    acIndex = Math.max(acIndex - 1, -1);
    items.forEach((el, i) => el.classList.toggle('active', i === acIndex));
    if (acIndex === -1) searchInput.value = searchInput.dataset.original || '';
  }
  if (e.key === 'Escape') hideDropdown();
});

searchInput.addEventListener('focus', () => {
  searchInput.dataset.original = searchInput.value;
  if (acResults.length && searchInput.value.trim().length >= 2) showDropdown();
});

searchClear.addEventListener('click', () => {
  searchInput.value = '';
  searchClear.style.display = 'none';
  hideDropdown();
  acResults = [];
  searchInput.focus();
});

document.addEventListener('click', e => {
  if (!e.target.closest('.search-outer')) hideDropdown();
});

async function fetchAutocomplete(query) {
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=7&language=tr&format=json`;
    const res  = await fetch(url);
    const data = await res.json();
    acResults = data.results || [];
    renderDropdown(query);
  } catch {
    hideDropdown();
  }
}

function renderDropdown(query) {
  if (!acResults.length) {
    acDropdown.innerHTML = `<div class="ac-empty">Sonuç bulunamadı</div>`;
    showDropdown(); return;
  }
  const html = acResults.map((r, i) => {
    const flag    = getFlagEmoji(r.country_code);
    const name    = highlightMatch(r.name, query);
    const admin   = [r.admin1, r.admin2, r.country].filter(Boolean).join(', ');
    return `<div class="ac-item" data-index="${i}">
      <span class="ac-flag">${flag}</span>
      <div class="ac-texts">
        <span class="ac-name">${name}</span>
        <span class="ac-sub">${admin}</span>
      </div>
    </div>`;
  }).join('');
  acDropdown.innerHTML = html;
  acDropdown.querySelectorAll('.ac-item').forEach(el => {
    el.addEventListener('mousedown', e => {
      e.preventDefault();
      const idx = parseInt(el.dataset.index);
      selectCity(acResults[idx]);
    });
  });
  showDropdown();
}

function selectCity(result) {
  searchInput.value = result.name;
  searchClear.style.display = 'block';
  hideDropdown();
  const geo = {
    lat: result.latitude, lon: result.longitude,
    timezone: result.timezone, name: result.name,
    country: result.country, country_code: result.country_code
  };
  showLoading();
  fetchWeather(geo).catch(err => { hideLoading(); showError(err.message); });
}

function showDropdown() {
  acDropdown.style.display = 'block';
  searchBox.classList.add('dropdown-open');
}
function hideDropdown() {
  acDropdown.style.display = 'none';
  searchBox.classList.remove('dropdown-open');
}

function highlightMatch(text, query) {
  const q = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(${q})`, 'gi');
  return text.replace(re, '<span class="ac-highlight">$1</span>');
}

function getFlagEmoji(code) {
  if (!code) return '🌍';
  try {
    return code.toUpperCase().replace(/./g, c => String.fromCodePoint(c.charCodeAt(0) + 127397));
  } catch { return '🌍'; }
}

// ── Search ──
searchBtn.addEventListener('click', doSearch);

document.querySelectorAll('.chip').forEach(c => {
  c.addEventListener('click', () => { searchInput.value = c.dataset.city; searchClear.style.display = 'block'; doSearch(); });
});

geoBtn.addEventListener('click', () => {
  if (!navigator.geolocation) { showError('Tarayıcınız konum özelliğini desteklemiyor.'); return; }
  showLoading();
  navigator.geolocation.getCurrentPosition(
    pos => fetchByCoords(pos.coords.latitude, pos.coords.longitude),
    () => { hideLoading(); showError('Konum alınamadı. Lütfen izin verin.'); }
  );
});

async function doSearch() {
  const city = searchInput.value.trim();
  if (!city) { searchInput.focus(); return; }
  hideDropdown();
  showLoading();
  try {
    const geo = await geocodeCity(city);
    await fetchWeather(geo);
  } catch (err) { hideLoading(); showError(err.message); }
}

async function geocodeCity(city) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=tr&format=json`;
  const res  = await fetch(url);
  const data = await res.json();
  if (!data.results?.length) throw new Error(`"${city}" bulunamadı. Farklı bir yazım deneyin.`);
  const r = data.results[0];
  return { lat: r.latitude, lon: r.longitude, timezone: r.timezone, name: r.name, country: r.country, country_code: r.country_code };
}

async function fetchByCoords(lat, lon) {
  let name = 'Konumunuz', country = '', country_code = '', timezone = 'auto';
  try {
    const rev = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=tr`);
    const rd  = await rev.json();
    name         = rd.address?.city || rd.address?.town || rd.address?.village || rd.address?.county || 'Konum';
    country      = rd.address?.country || '';
    country_code = rd.address?.country_code?.toUpperCase() || '';
  } catch (_) {}
  await fetchWeather({ lat, lon, timezone, name, country, country_code });
}

// ── Unit Toggle ──
btnC.addEventListener('click', () => { if (currentUnit !== 'C') { currentUnit = 'C'; updateUnitUI(); refreshDisplay(); } });
btnF.addEventListener('click', () => { if (currentUnit !== 'F') { currentUnit = 'F'; updateUnitUI(); refreshDisplay(); } });
function updateUnitUI() {
  btnC.classList.toggle('active', currentUnit === 'C');
  btnF.classList.toggle('active', currentUnit === 'F');
}
function toDisplay(c) {
  return currentUnit === 'F' ? Math.round(c * 9/5 + 32) + '°F' : Math.round(c) + '°C';
}

// ── Forecast Tabs ──
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeRange = parseInt(btn.dataset.range);
    forecastTitle.textContent = `${activeRange} Günlük Tahmin`;
    if (dailyData) renderForecastView();
  });
});

// ── View Toggle ──
document.getElementById('viewList').addEventListener('click',  () => switchView('list'));
document.getElementById('viewGrid').addEventListener('click',  () => switchView('grid'));
document.getElementById('viewChart').addEventListener('click', () => switchView('chart'));
function switchView(v) {
  activeView = v;
  document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('view' + v.charAt(0).toUpperCase() + v.slice(1)).classList.add('active');
  forecastListView.style.display  = v === 'list'  ? 'block' : 'none';
  forecastGridView.style.display  = v === 'grid'  ? 'block' : 'none';
  forecastChartView.style.display = v === 'chart' ? 'block' : 'none';
  if (dailyData) renderForecastView();
}

// ── FETCH WEATHER ──
async function fetchWeather(geo) {
  geoData = geo;
  const tz = encodeURIComponent(geo.timezone || 'auto');
  const url = `https://api.open-meteo.com/v1/forecast?` +
    `latitude=${geo.lat}&longitude=${geo.lon}` +
    `&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_sum,windspeed_10m_max,uv_index_max` +
    `&current_weather=true` +
    `&hourly=relativehumidity_2m,apparent_temperature,precipitation` +
    `&timezone=${tz}&forecast_days=16`;

  const climateUrl = `https://climate-api.open-meteo.com/v1/climate?` +
    `latitude=${geo.lat}&longitude=${geo.lon}` +
    `&start_date=${getDateStr(17)}&end_date=${getDateStr(30)}` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum` +
    `&models=EC_Earth3P_HR`;

  const [main, climate] = await Promise.all([
    fetch(url).then(r => r.json()),
    fetch(climateUrl).then(r => r.json()).catch(() => null)
  ]);

  if (main.error) throw new Error('Hava verisi alınamadı.');
  processData(main, climate);
  hideLoading(); hideError();
  welcomeState.style.display = 'none';
  weatherMain.style.display  = 'block';
}

function getDateStr(n) {
  const d = new Date(); d.setDate(d.getDate() + n);
  return d.toISOString().split('T')[0];
}

// ── PROCESS ──
function processData(main, climate) {
  const cw = main.current_weather;
  const daily = main.daily;
  const h = main.hourly;
  const humidity_now  = h.relativehumidity_2m ? h.relativehumidity_2m[12] : 60;
  const apparent_now  = h.apparent_temperature ? h.apparent_temperature[12] : cw.temperature;
  const precip_now    = h.precipitation ? h.precipitation.slice(0,24).reduce((a,b)=>a+b,0) : 0;

  currentData = {
    temp: cw.temperature, code: cw.weathercode, isDay: cw.is_day,
    humidity: humidity_now, wind: daily.windspeed_10m_max[0],
    feelsLike: apparent_now, precip: precip_now,
    uv: daily.uv_index_max ? daily.uv_index_max[0] : 0
  };

  dailyData = [];
  for (let i = 0; i < daily.time.length; i++) {
    dailyData.push({
      date: daily.time[i], code: daily.weathercode[i],
      high: daily.temperature_2m_max[i], low: daily.temperature_2m_min[i],
      precip: daily.precipitation_sum[i], wind: daily.windspeed_10m_max[i],
      confidence: i < 3 ? 'high' : i < 7 ? 'medium' : 'low',
      isClimatic: false
    });
  }

  if (climate?.daily) {
    const cd = climate.daily;
    for (let i = 0; i < cd.time.length; i++) {
      dailyData.push({
        date: cd.time[i], code: 1,
        high: cd.temperature_2m_max[i], low: cd.temperature_2m_min[i],
        precip: cd.precipitation_sum?.[i] ?? 0, wind: null,
        confidence: 'low', isClimatic: true
      });
    }
  }

  renderAll();
}

function renderAll() {
  renderCurrentWeather();
  renderForecastView();
  updateBackground();
  renderParticles();
  startClock();
}
function refreshDisplay() {
  if (!currentData) return;
  renderCurrentWeather();
  renderForecastView();
}

// ── CURRENT ──
function renderCurrentWeather() {
  cityName.textContent      = geoData.name;
  countryName.textContent   = geoData.country || getCountryName(geoData.country_code);
  dateTime.textContent      = formatLocalDateTime();
  weatherDesc.textContent   = getWMODesc(currentData.code);
  humidity.textContent      = Math.round(currentData.humidity) + '%';
  windSpeed.textContent     = Math.round(currentData.wind) + ' km/s';
  precipitation.textContent = (currentData.precip||0).toFixed(1) + ' mm';
  uvIndex.textContent       = (currentData.uv||0).toFixed(1);
  weatherIconAnim.textContent = getWMOEmoji(currentData.code, currentData.isDay);
  tempValue.textContent     = toDisplay(currentData.temp);
  feelsLike.innerHTML       = `Hissedilen: <span>${toDisplay(currentData.feelsLike)}</span>`;
}

// ── FORECAST ──
function renderForecastView() {
  const days = dailyData.slice(0, activeRange);
  if (activeView === 'list')  renderList(days);
  if (activeView === 'grid')  renderGrid(days);
  if (activeView === 'chart') drawChart(days);
}

function renderList(days) {
  forecastListItems.innerHTML = '';
  days.forEach((d, i) => {
    const row = document.createElement('div');
    row.className = 'list-row' + (i === 0 ? ' today-row' : '');
    row.style.animationDelay = `${Math.min(i * 0.035, 0.5)}s`;
    const cLabel = {high:'✓ Yüksek', medium:'~ Orta', low:'≈ Tahmini'}[d.confidence];
    const cClass = {high:'conf-high', medium:'conf-medium', low:'conf-low'}[d.confidence];
    row.innerHTML = `
      <div class="lr-date">
        <span class="lr-day-name">${i===0?'Bugün':formatDayName(d.date)}</span>
        <span class="lr-date-str">${formatDateShort(d.date)} <span class="conf-badge ${cClass}">${cLabel}</span></span>
      </div>
      <div class="lr-condition">
        <span class="lr-icon">${getWMOEmoji(d.code,1)}</span>
        <span>${getWMODesc(d.code)}</span>
      </div>
      <div class="lr-high">${toDisplay(d.high)}</div>
      <div class="lr-low">${toDisplay(d.low)}</div>
      <div class="lr-rain">${d.precip!=null ? d.precip.toFixed(1)+' mm' : '—'}</div>
      <div class="lr-wind">${d.wind!=null ? Math.round(d.wind)+' km/s' : '—'}</div>
    `;
    forecastListItems.appendChild(row);
  });
}

function renderGrid(days) {
  forecastGridItems.innerHTML = '';
  days.forEach((d, i) => {
    const card = document.createElement('div');
    card.className = 'fc-card' + (i===0?' today-card':'');
    card.style.animationDelay = `${Math.min(i * 0.04, 0.7)}s`;
    card.innerHTML = `
      <div class="fc-day">${i===0?'Bugün':formatDayShort(d.date)}</div>
      <div class="fc-date">${formatDateMini(d.date)}</div>
      <span class="fc-icon">${getWMOEmoji(d.code,1)}</span>
      <div class="fc-high">${toDisplay(d.high)}</div>
      <div class="fc-low">${toDisplay(d.low)}</div>
      <div class="fc-rain">${d.precip!=null ? '🌧 '+d.precip.toFixed(1)+' mm' : ''}</div>
    `;
    forecastGridItems.appendChild(card);
  });
}

function drawChart(days) {
  days = days || dailyData.slice(0, activeRange);
  const canvas = document.getElementById('tempChart');
  if (!canvas) return;
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const W = Math.max(days.length * 34, 600);
  canvas.width = W; canvas.height = 220;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, 220);

  const highs = days.map(d => currentUnit==='F' ? d.high*9/5+32 : d.high);
  const lows  = days.map(d => currentUnit==='F' ? d.low*9/5+32  : d.low);
  const allV  = [...highs,...lows];
  const minV  = Math.min(...allV) - 3;
  const maxV  = Math.max(...allV) + 3;
  const pL=40, pR=16, pT=20, pB=30;
  const iW = W-pL-pR, iH = 220-pT-pB;
  const xS  = iW / (days.length-1 || 1);
  const xP  = i => pL + i*xS;
  const yP  = v => pT + iH - ((v-minV)/(maxV-minV))*iH;

  // Grid
  const gc = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,80,0.06)';
  const tc = isDark ? 'rgba(200,215,255,0.5)'  : 'rgba(20,50,120,0.5)';
  for (let g=0; g<=4; g++) {
    const y = pT + (iH/4)*g;
    ctx.strokeStyle = gc; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(pL,y); ctx.lineTo(W-pR,y); ctx.stroke();
    ctx.fillStyle = tc; ctx.font = '10px DM Sans,sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(Math.round(maxV-(maxV-minV)*(g/4))+(currentUnit==='F'?'°F':'°C'), pL-5, y+4);
  }

  // Forecast/climate boundary
  const fDays = dailyData.filter(d=>!d.isClimatic).length;
  if (fDays < days.length) {
    const bx = xP(fDays-1) + xS/2;
    ctx.setLineDash([4,4]); ctx.strokeStyle = 'rgba(255,190,50,0.3)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(bx,pT); ctx.lineTo(bx,pT+iH); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,190,50,0.55)'; ctx.font = '9px Syne,sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('← Tahmin  İstatistik →', bx+4, pT+12);
  }

  function drawLine(vals, color, fill) {
    ctx.beginPath(); ctx.moveTo(xP(0), yP(vals[0]));
    for (let i=1; i<vals.length; i++) {
      const cpx = (xP(i-1)+xP(i))/2;
      ctx.bezierCurveTo(cpx, yP(vals[i-1]), cpx, yP(vals[i]), xP(i), yP(vals[i]));
    }
    ctx.lineTo(xP(vals.length-1), pT+iH); ctx.lineTo(xP(0), pT+iH); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    ctx.beginPath(); ctx.moveTo(xP(0), yP(vals[0]));
    for (let i=1; i<vals.length; i++) {
      const cpx = (xP(i-1)+xP(i))/2;
      ctx.bezierCurveTo(cpx, yP(vals[i-1]), cpx, yP(vals[i]), xP(i), yP(vals[i]));
    }
    ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.stroke();
    for (let i=0; i<vals.length; i++) {
      ctx.beginPath(); ctx.arc(xP(i), yP(vals[i]), 3.5, 0, Math.PI*2);
      ctx.fillStyle = color; ctx.fill();
    }
  }

  drawLine(lows,  '#54b4ff', 'rgba(84,180,255,0.08)');
  drawLine(highs, '#ff7b54', 'rgba(255,123,84,0.10)');

  // Labels
  chartLabels.innerHTML = '';
  const step = Math.max(1, Math.floor(days.length/10));
  days.forEach((d, i) => {
    if (i % step !== 0 && i !== days.length-1) return;
    const lbl = document.createElement('span');
    lbl.className = 'chart-lbl';
    lbl.textContent = i===0 ? 'Bug.' : formatDayShort(d.date);
    lbl.style.width = (100/days.length)+'%';
    chartLabels.appendChild(lbl);
  });
}

// ── Background & Particles ──
function updateBackground() {
  const c = currentData.code;
  const b = document.body; b.className = '';
  if (c===0||c===1)        b.classList.add('weather-clear');
  else if (c<=3)            b.classList.add('weather-clouds');
  else if (c<=49)           b.classList.add('weather-fog');
  else if (c<=67)           b.classList.add('weather-rain');
  else if (c<=77)           b.classList.add('weather-snow');
  else if (c<=82)           b.classList.add('weather-rain');
  else if (c<=99)           b.classList.add('weather-thunder');
  else                      b.classList.add('weather-clouds');
}

function renderParticles() {
  const container = document.getElementById('particles');
  container.innerHTML = '';
  const code = currentData.code;
  const isRain = code>=51&&code<=82, isSnow = code>=71&&code<=77, isClear = code===0||code===1;
  let count=0, colors=[];
  if (isRain)       { count=60; colors=['rgba(120,160,255,0.5)']; }
  else if (isSnow)  { count=40; colors=['rgba(220,235,255,0.8)','rgba(200,220,255,0.6)']; }
  else if (isClear) { count=20; colors=['rgba(255,220,80,0.15)','rgba(255,180,60,0.1)']; }
  else              { count=15; colors=['rgba(160,180,220,0.12)']; }
  for (let i=0; i<count; i++) {
    const p = document.createElement('div'); p.className = 'particle';
    const size = isRain ? 2 : (isSnow ? Math.random()*5+3 : Math.random()*6+2);
    p.style.cssText = `left:${Math.random()*100}%;width:${size}px;height:${isRain?14:size}px;` +
      `background:${colors[Math.floor(Math.random()*colors.length)]};` +
      `animation-duration:${Math.random()*4+(isRain?0.6:3)}s;` +
      `animation-delay:${Math.random()*5}s;`;
    container.appendChild(p);
  }
}

// ── Clock ──
let clockInterval = null;
function startClock() {
  if (clockInterval) clearInterval(clockInterval);
  dateTime.textContent = formatLocalDateTime();
  clockInterval = setInterval(() => { dateTime.textContent = formatLocalDateTime(); }, 30000);
}
function formatLocalDateTime() {
  const now = new Date();
  const days   = ['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'];
  const months = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
  return `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()} — ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
}

// ── Helpers ──
function formatDayName(ds)  { const d=new Date(ds+'T12:00'); return ['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'][d.getDay()]; }
function formatDayShort(ds) { const d=new Date(ds+'T12:00'); return ['PAZ','PZT','SAL','ÇAR','PER','CUM','CMT'][d.getDay()]; }
function formatDateShort(ds){ const d=new Date(ds+'T12:00'); return d.getDate()+'/'+(d.getMonth()+1); }
function formatDateMini(ds) { const d=new Date(ds+'T12:00'); return d.getDate()+' '+['Oca','Şub','Mar','Nis','May','Haz','Tem','Ağu','Eyl','Eki','Kas','Ara'][d.getMonth()]; }
function getCountryName(c)  { if(!c) return ''; try { return new Intl.DisplayNames(['tr'],{type:'region'}).of(c); } catch { return c; } }

function getWMOEmoji(code, isDay=1) {
  if (code===0)          return isDay ? '☀️' : '🌙';
  if (code===1)          return isDay ? '🌤️' : '🌙';
  if (code===2)          return '⛅';
  if (code===3)          return '☁️';
  if (code>=45&&code<=48)return '🌫️';
  if (code>=51&&code<=55)return '🌦️';
  if (code>=56&&code<=57)return '🌨️';
  if (code>=61&&code<=65)return '🌧️';
  if (code>=66&&code<=67)return '🌨️';
  if (code>=71&&code<=75)return '❄️';
  if (code===77)         return '🌨️';
  if (code>=80&&code<=82)return '🌧️';
  if (code>=85&&code<=86)return '❄️';
  if (code===95)         return '⛈️';
  if (code>=96&&code<=99)return '⛈️';
  return '🌡️';
}

function getWMODesc(code) {
  return ({0:'Açık',1:'Az bulutlu',2:'Parçalı bulutlu',3:'Kapalı',45:'Sisli',48:'Dondurucu sis',
    51:'Hafif çisenti',53:'Orta çisenti',55:'Yoğun çisenti',56:'Dondurucu çisenti',57:'Yoğun dondurucu çisenti',
    61:'Hafif yağmur',63:'Orta yağmur',65:'Kuvvetli yağmur',66:'Dondurucu yağmur',67:'Kuvvetli dondurucu yağmur',
    71:'Hafif kar',73:'Orta kar',75:'Yoğun kar',77:'Kar tanesi',
    80:'Hafif sağanak',81:'Orta sağanak',82:'Kuvvetli sağanak',
    85:'Kar sağanağı',86:'Kuvvetli kar sağanağı',95:'Gök gürültülü fırtına',
    96:'Dolu ile fırtına',99:'Yoğun dolu ile fırtına'})[code] || 'Bilinmiyor';
}

// ── UI States ──
function showLoading() { loadingOverlay.classList.add('active'); weatherMain.style.display='none'; welcomeState.style.display='none'; errorCard.style.display='none'; }
function hideLoading() { loadingOverlay.classList.remove('active'); }
function showError(m)  { errorMsg.textContent=m; errorCard.style.display='flex'; if(!dailyData) welcomeState.style.display='flex'; }
function hideError()   { errorCard.style.display='none'; }

// ── Auto-start ──
window.addEventListener('DOMContentLoaded', () => {
  searchInput.value = 'İstanbul';
  searchClear.style.display = 'block';
  doSearch();
});