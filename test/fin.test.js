import assert from 'node:assert/strict';
import test from 'node:test';
import { ambient, base, defaults, materials, presets, profileCsv, solve, width } from '../src/fin.js';

function close(actual, expected, absoluteTolerance) {
  assert.ok(Math.abs(actual - expected) <= absoluteTolerance, actual + ' differs from ' + expected);
}

// Cell-centered finite volumes. This implementation uses the local heat balance,
// half-cell boundary resistances, and a tridiagonal solve, without hyperbolic formulas.
function finiteVolume(settings, cells = 1900) {
  const dx = settings.length / 1000 / cells;
  const t = settings.thickness / 1000;
  const area = width * t;
  const perimeter = 2 * (width + t);
  const k = materials[settings.material].k;
  const axial = k * area / dx;
  const side = settings.h * perimeter * dx;
  const end = settings.tip === 'convective'
    ? 1 / (1 / (settings.h * area) + 1 / (2 * axial))
    : 0;
  const diagonal = new Float64Array(cells).fill(2 * axial + side);
  const forcing = new Float64Array(cells);
  diagonal[0] += axial;
  diagonal[cells - 1] += end - axial;
  forcing[0] = 2 * axial * (base - ambient);

  for (let i = 1; i < cells; i += 1) {
    const factor = -axial / diagonal[i - 1];
    diagonal[i] += factor * axial;
    forcing[i] -= factor * forcing[i - 1];
  }
  const theta = new Float64Array(cells);
  theta[cells - 1] = forcing[cells - 1] / diagonal[cells - 1];
  for (let i = cells - 2; i >= 0; i -= 1) {
    theta[i] = (forcing[i] + axial * theta[i + 1]) / diagonal[i];
  }
  return {
    q: 2 * axial * (base - ambient - theta[0]),
    tip: ambient + theta[cells - 1] * (1 - end / (2 * axial))
  };
}

test('base and tip match the prescribed boundary conditions', () => {
  for (const tip of ['insulated', 'convective']) {
    const model = solve({ ...defaults, tip });
    close(model.temperature(0), base, 1e-11);
    const dx = 1e-6;
    const derivative = (3 * model.temperature(model.L) - 4 * model.temperature(model.L - dx)
      + model.temperature(model.L - 2 * dx)) / (2 * dx);
    close(-model.k * model.area * derivative, model.tipHeat, 2e-7);
    if (tip === 'insulated') assert.equal(model.tipHeat, 0);
    else close(model.tipHeat, defaults.h * model.area * (model.tipTemperature - ambient), 1e-12);
  }
});

test('each preset and supported extreme agrees with an independent finite-volume solve', () => {
  const sizes = [20, 150].flatMap((length) => [1, 8].map((thickness) => ({ length, thickness })));
  const cooling = [5, 100].flatMap((h) => ['insulated', 'convective'].map((tip) => ({ h, tip })));
  const extremes = Object.keys(materials).flatMap((material) =>
    sizes.flatMap((size) => cooling.map((condition) => ({ material, ...size, ...condition }))));
  for (const settings of [...Object.values(presets), ...extremes]) {
    const actual = solve(settings);
    const reference = finiteVolume(settings);
    close(actual.q, reference.q, 3e-4);
    close(actual.tipTemperature, reference.tip, 3e-4);
  }
});

test('integrated side and tip convection conserve heat at steady state', () => {
  for (const settings of Object.values(presets)) {
    const model = solve(settings);
    let sideHeat = 0;
    const dx = model.L / 4000;
    for (let i = 0; i < 4000; i += 1) {
      sideHeat += settings.h * model.perimeter * (model.temperature((i + .5) * dx) - ambient) * dx;
    }
    close(sideHeat + model.tipHeat, model.q, 2e-6);
  }
});

test('insulated heat rate agrees with the MIT tanh formula', () => {
  const model = solve({ ...defaults, tip: 'insulated' });
  const expected = Math.sqrt(defaults.h * model.perimeter * model.k * model.area)
    * (base - ambient) * Math.tanh(model.m * model.L);
  close(model.q, expected, 1e-11);
});

test('finite fin stays warmest at the base and long fins return diminishing gains', () => {
  for (const settings of Object.values(presets)) {
    const model = solve(settings);
    assert.ok(model.efficiency > 0 && model.efficiency <= 1);
    assert.ok(model.biot < .1);
    let previous = base;
    for (let i = 1; i <= 50; i += 1) {
      const next = model.temperature(i * model.L / 50);
      assert.ok(next <= previous && next >= ambient);
      previous = next;
    }
  }
  const q = [50, 100, 150].map((length) => solve({ ...presets.long, length }).q);
  assert.ok(q[2] > q[1] && (q[2] - q[1]) < (q[1] - q[0]) / 100);
});

test('CSV uses millimeters and includes both endpoints', () => {
  const model = solve(defaults);
  const lines = profileCsv(model).trim().split('\n');
  assert.equal(lines.length, 102);
  assert.equal(lines[0], 'distance_from_base_mm,temperature_c');
  assert.equal(lines[1], '0.000,90.000');
  assert.equal(lines.at(-1), '75.000,' + model.tipTemperature.toFixed(3));
});
