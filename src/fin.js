export const materials = Object.freeze({
  aluminum: { label: 'Aluminum', k: 205 },
  copper: { label: 'Copper', k: 385 },
  steel: { label: 'Stainless steel', k: 15 }
});

export const base = 90;
export const ambient = 25;
export const width = 0.032;

export const defaults = Object.freeze({
  material: 'aluminum',
  length: 75,
  thickness: 3,
  h: 25,
  tip: 'convective'
});

export const presets = {
  passive: defaults,
  fan: { material: 'aluminum', length: 55, thickness: 2, h: 70, tip: 'convective' },
  long: { material: 'steel', length: 125, thickness: 2, h: 35, tip: 'insulated' }
};

export function solve(settings) {
  const { material, thickness, length, h, tip } = settings;
  const k = materials[material].k;
  const L = length / 1000;
  const t = thickness / 1000;
  const area = width * t;
  const perimeter = 2 * (width + t);
  const m = Math.sqrt(h * perimeter / (k * area));
  const beta = tip === 'convective' ? h / (m * k) : 0;
  const delta = base - ambient;
  const shape = (z) => Math.cosh(z) + beta * Math.sinh(z);
  const denominator = shape(m * L);
  const temperature = (x) => ambient + delta * shape(m * (L - x)) / denominator;
  const tipTemperature = temperature(L);
  const q = k * area * m * delta * (Math.sinh(m * L) + beta * Math.cosh(m * L)) / denominator;
  const tipHeat = beta === 0 ? 0 : h * area * (tipTemperature - ambient);
  const surfaceArea = perimeter * L + (tip === 'convective' ? area : 0);
  const efficiency = q / (h * surfaceArea * delta);
  const effectiveness = q / (h * area * delta);
  return {
    temperature, tipTemperature, tipHeat, q, efficiency, effectiveness,
    biot: h * area / (k * perimeter), m, beta, k, area, perimeter, L, t
  };
}

export function profileCsv(model) {
  const lines = ['distance_from_base_mm,temperature_c'];
  for (let i = 0; i <= 100; i += 1) {
    const x = model.L * i / 100;
    lines.push(`${(x * 1000).toFixed(3)},${model.temperature(x).toFixed(3)}`);
  }
  return `${lines.join('\n')}\n`;
}
