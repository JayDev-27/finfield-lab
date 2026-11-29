import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource-variable/dm-sans/wght.css';
import './style.css';
import { ambient, base, defaults, materials, presets, profileCsv, solve } from './fin.js';
import { clamp, drawProjection, smooth, surface } from './views.js';

const byId = (id) => document.getElementById(id);
const setText = (id, value) => { byId(id).textContent = value; };
const form = byId('controls');
const probeInput = byId('probe');
const plot = byId('plot');
const compareButton = byId('compare');
const rotateButton = byId('rotate');
const stageTitle = document.querySelector('[data-stage-title]');
const stageDetail = document.querySelector('[data-stage-detail]');
const stageProgress = document.querySelector('[data-progress]');
const track = document.querySelector('.hero-track');
const hero = document.querySelector('.hero');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const shortHero = matchMedia('(max-width: 800px), (max-height: 680px)');
const views = Object.fromEntries(['hero', 'lab'].map((mode) => {
  const host = document.querySelector('[data-view="' + mode + '"]');
  return [mode, { host, canvas: host.querySelector('.fallback'), draw: null }];
}));
const stages = [
  ['01 / THE HEAT SINK', 'Fins give the metal more surface area in contact with air.'],
  ['02 / ONE FIN', 'Isolate a fin to follow heat from its base toward the tip.'],
  ['03 / TEMPERATURE FIELD', 'The tip runs cooler. Every cross-section has one temperature.']
];
const specimen = solve({ ...presets.long, material: 'aluminum', length: 98, thickness: 1.5, h: 82 });
let settings = { ...defaults };
let model = solve(settings);
let saved = null;
let probe = .5;
let rotation = 0;
let progress = 0;
let previousStage = -1;
let plotBounds = null;

function renderView(mode) {
  const view = views[mode];
  const data = mode === 'hero'
    ? { mode, model: specimen, progress, probe: .58, rotation: 0 }
    : { mode, model, progress: 1, probe, rotation };
  if (view.draw) view.draw(data);
  else drawProjection(view.canvas, data);
}

function syncView(mode) {
  const view = views[mode];
  view.canvas.hidden = Boolean(view.draw);
  view.host.dataset.renderer = view.draw ? 'webgl' : 'canvas';
  if (mode === 'lab') {
    rotateButton.disabled = !view.draw;
    setText('view-code', view.draw ? '3D TEMPERATURE MAP' : '2D PROJECTION');
  }
  renderView(mode);
}

const sceneModule = new IntersectionObserver((entries, observer) => {
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting) continue;
    observer.unobserve(target);
    const mode = target.dataset.view;
    const canvas = document.createElement('canvas');
    let context;
    try {
      context = canvas.getContext('webgl2', { alpha: true, antialias: true });
    } catch {
      continue;
    }
    if (!context) continue;
    import('./scene.js').then(({ mountScene }) => {
      views[mode].draw = mountScene(target, mode, canvas, context, () => {
        views[mode].draw = null;
        syncView(mode);
      });
      syncView(mode);
    }).catch((error) => {
      console.warn('Finfield Lab could not start the 3D view.', error);
      syncView(mode);
    });
  }
}, { rootMargin: '160px' });

for (const [mode, view] of Object.entries(views)) {
  syncView(mode);
  new ResizeObserver(() => renderView(mode)).observe(view.host);
  sceneModule.observe(view.host);
}

const stageButtons = [...document.querySelectorAll('[data-position]')];
let compactSelection = null;
let scrollFrame = 0;
function updateHero() {
  scrollFrame = 0;
  const rect = track.getBoundingClientRect();
  if (rect.bottom <= 0 && previousStage >= 0) return;
  const navHeight = document.querySelector('.nav').offsetHeight;
  if ((reduced.matches || shortHero.matches) && compactSelection !== null) progress = compactSelection;
  else if (reduced.matches) progress = 1;
  else if (shortHero.matches) progress = clamp((navHeight - rect.top) / (rect.height * .55));
  else progress = clamp((navHeight - rect.top) / (track.offsetHeight - hero.offsetHeight));
  const stage = progress < .31 ? 0 : progress < .65 ? 1 : 2;
  if (stage !== previousStage) {
    [stageTitle.textContent, stageDetail.textContent] = stages[stage];
    stageProgress.dataset.stage = stage;
    stageButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === stage)));
    previousStage = stage;
  }
  hero.style.setProperty('--copy-opacity', (1 - smooth((progress - .31) / .36) * .12).toFixed(3));
  renderView('hero');
}
function scheduleHero() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(updateHero);
}
for (const button of stageButtons) {
  button.addEventListener('click', () => {
    const position = Number(button.dataset.position);
    if (reduced.matches || shortHero.matches) {
      compactSelection = position;
      updateHero();
    } else {
      const start = scrollY + track.getBoundingClientRect().top - document.querySelector('.nav').offsetHeight;
      scrollTo({ top: start + position * (track.offsetHeight - hero.offsetHeight), behavior: 'instant' });
    }
  });
}
window.addEventListener('scroll', scheduleHero, { passive: true });
window.addEventListener('resize', scheduleHero);
reduced.addEventListener('change', scheduleHero);
shortHero.addEventListener('change', scheduleHero);
updateHero();

function renderPlot() {
  const shot = surface(plot);
  if (!shot) return;
  const { ctx, w, h } = shot;
  const left = 43;
  const right = w - 14;
  const top = 14;
  const bottom = h - 36;
  const longest = Math.max(model.L, saved?.model.L ?? 0);
  const tickEvery = longest > .085 ? 25 : longest > .041 ? 15 : 10;
  const xmax = Math.ceil(longest * 1000 / tickEvery - 1e-9) * tickEvery;
  const px = (mm) => left + (right - left) * mm / xmax;
  const py = (temperature) => bottom - (bottom - top) * (temperature - ambient) / (base - ambient);
  plotBounds = { left, right, xmax, top, bottom };
  ctx.font = '11px ui-monospace, Menlo, monospace';
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#e4dde6';
  ctx.fillStyle = '#5f5465';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  for (const temperature of [25, 40, 55, 70, 90]) {
    const y = py(temperature);
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    ctx.fillText(String(temperature) + '°', left - 7, y);
  }
  ctx.textAlign = 'center';
  for (let mm = 0; mm <= xmax + .01; mm += tickEvery) {
    const x = px(mm);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
    ctx.fillText(String(mm), x - (mm === xmax ? 3 : 0), bottom + 11);
  }
  ctx.fillText('Distance (mm)', (left + right) / 2, h - 7);
  const line = (curve) => {
    ctx.beginPath();
    for (let i = 0; i <= 100; i += 1) {
      const x = curve.L * i / 100;
      const point = [px(x * 1000), py(curve.temperature(x))];
      if (i === 0) ctx.moveTo(...point);
      else ctx.lineTo(...point);
    }
  };
  const area = ctx.createLinearGradient(0, top, 0, bottom);
  area.addColorStop(0, '#a382db48');
  area.addColorStop(1, '#a382db04');
  line(model);
  ctx.lineTo(px(model.L * 1000), bottom);
  ctx.lineTo(left, bottom);
  ctx.fillStyle = area;
  ctx.fill();
  ctx.strokeStyle = '#6b50a7';
  ctx.lineWidth = 2.6;
  line(model);
  ctx.stroke();
  if (saved) {
    ctx.strokeStyle = '#a0543e';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 4]);
    line(saved.model);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const probeLength = probe * model.L;
  const marker = [px(probeLength * 1000), py(model.temperature(probeLength))];
  ctx.beginPath();
  ctx.moveTo(marker[0], top);
  ctx.lineTo(marker[0], bottom);
  ctx.strokeStyle = '#7b6698';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(...marker, 4.5, 0, 2 * Math.PI);
  ctx.fillStyle = '#fffdfa';
  ctx.fill();
  ctx.strokeStyle = '#634994';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function renderProbe() {
  const x = model.L * probe;
  const temperature = model.temperature(x);
  setText('probe-distance', (x * 1000).toFixed(1) + ' mm');
  setText('probe-temp', temperature.toFixed(1) + ' °C');
  probeInput.setAttribute('aria-valuetext', (x * 1000).toFixed(1) + ' millimeters from the base, ' + temperature.toFixed(1) + ' degrees Celsius');
  renderView('lab');
  renderPlot();
}

function renderResults() {
  const { k, q, efficiency, tipTemperature, m, L, biot, tipHeat } = model;
  const exposed = settings.tip === 'convective';
  setText('material-value', k + ' W/(m·K)');
  setText('length-value', settings.length + ' mm');
  setText('thickness-value', settings.thickness + ' mm');
  setText('h-value', settings.h + ' W/(m²·K)');
  const units = { length: 'millimeters', thickness: 'millimeters', h: 'watts per square meter kelvin' };
  for (const name of Object.keys(units)) {
    form.elements.namedItem(name).setAttribute('aria-valuetext', settings[name] + ' ' + units[name]);
  }
  setText('heat', q.toFixed(2) + ' W');
  setText('efficiency', (efficiency * 100).toFixed(1) + '%');
  setText('tip-temp', tipTemperature.toFixed(1) + ' °C');
  setText('model-m', 'm = ' + m.toFixed(2) + ' m⁻¹ · mL = ' + (m * L).toFixed(2));
  setText('model-tip', tipHeat.toFixed(3) + ' W leaves through the tip');
  setText('model-heat', q.toFixed(2) + ' W enters at the base · ' + model.effectiveness.toFixed(1) + '× bare patch');
  setText('biot', biot.toExponential(2));
  setText('tip-equation', exposed ? '−kA θ′(L) = hA θ(L)' : 'θ′(L) = 0');
  setText('tip-explanation', exposed
    ? 'The exposed tip loses heat to the air. An insulated tip instead has zero heat flow at the end.'
    : 'The tip is insulated, so all the heat escapes through the fin’s sides.');
  const description = 'Temperature versus distance. Current fin cools from ' + base + ' degrees Celsius at the base to '
    + tipTemperature.toFixed(1) + ' degrees at ' + settings.length + ' millimeters.'
    + (saved ? ' Baseline tip: ' + saved.model.tipTemperature.toFixed(1) + ' degrees at ' + saved.settings.length + ' millimeters.' : '');
  plot.setAttribute('aria-label', description);
  for (const button of form.querySelectorAll('[data-preset]')) {
    const preset = presets[button.dataset.preset];
    button.setAttribute('aria-pressed', String(Object.keys(settings).every((key) => settings[key] === preset[key])));
  }
  if (saved) {
    const change = q - saved.model.q;
    setText('comparison-status', (change >= 0 ? '+' : '−') + Math.abs(change).toFixed(2) + ' W vs. baseline');
  } else {
    setText('comparison-status', '');
  }
  renderProbe();
}

function applySettings(next) {
  settings = { ...next };
  for (const [name, value] of Object.entries(settings)) form.elements.namedItem(name).value = value;
  model = solve(settings);
  renderResults();
}

for (const output of document.querySelectorAll('output')) output.setAttribute('aria-live', 'off');
form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('input', () => {
  const values = new FormData(form);
  settings = {
    material: values.get('material'),
    tip: values.get('tip'),
    length: Number(values.get('length')),
    thickness: Number(values.get('thickness')),
    h: Number(values.get('h'))
  };
  model = solve(settings);
  renderResults();
});
form.addEventListener('reset', (event) => {
  event.preventDefault();
  probe = .5;
  probeInput.value = 50;
  applySettings(defaults);
});
for (const button of form.querySelectorAll('[data-preset]')) {
  button.addEventListener('click', () => applySettings(presets[button.dataset.preset]));
}
probeInput.addEventListener('input', () => {
  probe = Number(probeInput.value) / 100;
  renderProbe();
});
plot.addEventListener('pointerdown', (event) => {
  if (!plotBounds || event.button !== 0) return;
  const x = event.clientX - plot.getBoundingClientRect().left;
  const position = clamp((x - plotBounds.left) / (plotBounds.right - plotBounds.left) * plotBounds.xmax / (model.L * 1000));
  probeInput.value = Math.round(position * 100);
  probeInput.dispatchEvent(new Event('input'));
});
new ResizeObserver(renderPlot).observe(plot);

rotateButton.addEventListener('click', () => {
  rotation = (rotation + Math.PI / 4) % (Math.PI * 2);
  renderView('lab');
});
let drag = null;
views.lab.host.addEventListener('pointerdown', (event) => {
  if (!views.lab.draw || event.button !== 0) return;
  drag = { id: event.pointerId, start: event.clientX, rotation };
  views.lab.host.setPointerCapture(event.pointerId);
});
views.lab.host.addEventListener('pointermove', (event) => {
  if (drag?.id !== event.pointerId) return;
  rotation = drag.rotation + (event.clientX - drag.start) / 95;
  renderView('lab');
});
views.lab.host.addEventListener('lostpointercapture', () => { drag = null; });

compareButton.addEventListener('click', () => {
  saved = saved ? null : { settings: { ...settings }, model };
  compareButton.textContent = saved ? 'Clear baseline' : 'Save baseline';
  compareButton.setAttribute('aria-pressed', String(Boolean(saved)));
  byId('baseline-key').hidden = !saved;
  if (saved) setText('baseline-name', 'Baseline · ' + materials[settings.material].label + ', ' + settings.length + ' mm');
  renderResults();
});
byId('export').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([profileCsv(model)], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'finfield-profile.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
renderResults();
