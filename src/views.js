import { ambient, base } from './fin.js';

const cold = [102, 104, 185];
const middle = [160, 136, 189];
const hot = [244, 146, 115];

export function thermalColor(temperature) {
  const value = Math.max(0, Math.min(1, (temperature - ambient) / (base - ambient)));
  const from = value < 0.5 ? cold : middle;
  const to = value < 0.5 ? middle : hot;
  const blend = value < 0.5 ? value * 2 : (value - 0.5) * 2;
  return from.map((channel, i) => Math.round(channel + (to[i] - channel) * blend));
}

export const lerp = (a, b, amount) => a + (b - a) * amount;
export const clamp = (value) => Math.max(0, Math.min(1, value));
export const smooth = (value) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};
export const stageCut = (progress) => smooth((progress - .15) / .46);
export const stageHeat = (progress) => smooth((progress - .53) / .35);

export function surface(canvas) {
  const rect = canvas.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.round(rect.width * ratio);
  const h = Math.round(rect.height * ratio);
  if (!w || !h) return null;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);
  return { ctx, w: rect.width, h: rect.height };
}

export function drawProjection(canvas, { mode, progress, model, probe }) {
  const shot = surface(canvas);
  if (!shot) return;
  const { ctx, w, h } = shot;
  const hero = mode === 'hero';
  const cut = hero ? stageCut(progress) : 1;
  const heat = hero ? stageHeat(progress) : 1;
  const scale = Math.min(w / 8.4, h / (hero ? 5.9 : 4.1));
  const project = ([x, y, z]) => [w / 2 + (x * .91 - z * .58) * scale, h * .59 + (x * .28 + z * .47 - y * .88) * scale];
  const path = (points) => {
    ctx.beginPath();
    for (const [i, p] of points.map(project).entries()) {
      if (i === 0) ctx.moveTo(...p);
      else ctx.lineTo(...p);
    }
    ctx.closePath();
  };
  const face = (points, fill, outline = true) => {
    path(points);
    ctx.fillStyle = fill;
    ctx.fill();
    if (outline) {
      ctx.strokeStyle = '#4537575a';
      ctx.lineWidth = .7;
      ctx.stroke();
    }
  };
  const prism = ([x, y, z], [a, b, c], fills, stroke = true) => {
    face([[x, y, z], [x+a, y, z], [x+a, y+b, z], [x, y+b, z]], fills[0], stroke);
    face([[x+a, y, z], [x+a, y, z+c], [x+a, y+b, z+c], [x+a, y+b, z]], fills[1], stroke);
    face([[x, y+b, z], [x+a, y+b, z], [x+a, y+b, z+c], [x, y+b, z+c]], fills[2], stroke);
  };
  ctx.save();
  ctx.translate(w * .51, h * (hero ? .79 : .84));
  ctx.scale(1, .25);
  const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, scale * 3.23);
  shadow.addColorStop(0, '#42245b66');
  shadow.addColorStop(1, '#42245b00');
  ctx.fillStyle = shadow;
  ctx.fillRect(-scale * 3.3, -scale * 3.3, scale * 6.6, scale * 6.6);
  ctx.restore();

  const metal = ['#adb7ae', '#78857d', '#d7dfd4'];
  const plate = ['#828d83', '#526057', '#aab6ad'];
  const finHeight = hero ? 2.5 : 1.15 + 1.35 * model.L / .15;
  const thick = hero ? .20 : .18 + .35 * model.t / .008;
  const finY = hero ? -.04 : -.70;
  if (hero) {
    ctx.globalAlpha = 1 - cut * .88;
    prism([-2.8, -.39, 1.26], [5.65, .36, -2.55], plate);
  }
  function singleFin(x, highlighted) {
    if (!highlighted || heat === 0) {
      prism([x, finY, 1.2], [thick, finHeight, -2.4], metal);
      return;
    }
    for (let i = 0; i < 48; i += 1) {
      const rgb = thermalColor(model.temperature(model.L * (i + .5) / 48));
      const fill = [rgb, rgb.map((c) => c * .72), rgb.map((c) => Math.min(255, c * 1.12))]
        .map((rgbValues, k) => {
          if (heat === 1) return 'rgb(' + rgbValues.join(' ') + ')';
          const channelValues = [[159, 147, 183], [113, 100, 135], [198, 185, 211]][k];
          return 'rgb(' + rgbValues.map((c, channel) => Math.round(lerp(channelValues[channel], c, heat))).join(' ') + ')';
        });
      prism([x, finY + i * finHeight / 48, 1.2], [thick, finHeight / 48 + .005, -2.4], fill, false);
    }
  }
  if (hero) {
    for (let i = -3; i <= 3; i += 1) {
      if (i === 0) continue;
      ctx.globalAlpha = (1 - cut * .78) * (1 - heat);
      singleFin(i * (.8 + cut * .32), false);
    }
  }
  ctx.globalAlpha = 1;
  if (!hero) prism([-1.12, -1.02, 1.55], [2.24, .32, -3.1], plate);
  singleFin(-thick / 2, true);
  if (!hero || heat > .02) {
    ctx.globalAlpha = hero ? heat : 1;
    const y = finY + finHeight * probe;
    face([[-.45,y,1.40],[.45,y,1.40],[.45,y,-1.40],[-.45,y,-1.40]], '#fff5e16e', true);
    const [x, screenY] = project([0, y, 1.38]);
    ctx.beginPath();
    ctx.arc(x, screenY, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#fff9f1';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#4d356b';
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}
