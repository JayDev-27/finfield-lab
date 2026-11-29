import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { stageCut, stageHeat, thermalColor } from './views.js';

export function mountScene(host, mode, canvas, context, onLoss) {
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0x000000, 0);
  canvas.className = 'webgl';
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);

  const hero = mode === 'hero';
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera();
  const object = new THREE.Group();
  scene.add(object);
  scene.add(new THREE.HemisphereLight(0xf9fff4, 0x5a625d, 2.6));
  const key = new THREE.DirectionalLight(0xfff0e8, 2.05);
  key.position.set(-5, 7, 7);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xe3f5ff, 1.08);
  rim.position.set(5, 3, -3);
  scene.add(rim);

  const box = new THREE.BoxGeometry(1, 1, 1);
  const boxEdges = new THREE.EdgesGeometry(box);
  const edge = new THREE.LineBasicMaterial({ color: 0x303a35, transparent: true, opacity: .49 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xadb5ae, roughness: .34, metalness: .52 });
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x65716c, roughness: .55, metalness: .30 });
  const accent = new THREE.MeshStandardMaterial({ color: 0xb4c0b8, roughness: .45, metalness: .23 });
  const plate = new THREE.Mesh(box, plateMat);
  plate.scale.set(hero ? 5.75 : 2.15, .31, hero ? 3.15 : 2.64);
  plate.position.y = -.18;
  plate.add(new THREE.LineSegments(boxEdges, edge));
  object.add(plate);
  const grooves = new THREE.Group();
  for (let i = -3; i <= 3; i += 1) {
    const groove = new THREE.Mesh(box, accent);
    groove.scale.set(5.67, .014, .017);
    groove.position.set(0, -.018, i * .43);
    grooves.add(groove);
  }
  if (hero) object.add(grooves);

  // Fine machining lines catch the key light along the extruded faces.
  const grain = document.createElement('canvas');
  grain.width = 16;
  grain.height = 256;
  const brush = grain.getContext('2d');
  for (let y = 0; y < grain.height; y++) {
    const shade = Math.round(221 + 11 * Math.sin(y * 2.1) + 8 * Math.cos(y * .13));
    brush.fillStyle = 'rgb(' + [shade, shade, shade].join(',') + ')';
    brush.fillRect(0, y, grain.width, 1);
  }
  const brushed = new THREE.CanvasTexture(grain);
  brushed.colorSpace = THREE.SRGBColorSpace;
  metal.map = brushed;
  const surround = [];
  if (hero) {
    const finGeometry = new RoundedBoxGeometry(1, 1, 1, 2, .035);
    for (let i = -3; i <= 3; i += 1) {
      if (i === 0) continue;
      const fin = new THREE.Mesh(finGeometry, metal);
      fin.scale.set(.22, 2.35, 2.87);
      fin.position.set(i * .82, 1.16, 0);
      object.add(fin);
      surround.push({ fin, index: i });
    }
  }
  const fieldGeometry = new THREE.BoxGeometry(1, 1, 1, 1, 80, 1);
  const pos = fieldGeometry.attributes.position;
  const colors = new THREE.Float32BufferAttribute(new Float32Array(pos.count * 3), 3);
  fieldGeometry.setAttribute('color', colors);
  const field = new THREE.Mesh(fieldGeometry, new THREE.MeshBasicMaterial({ vertexColors: true }));
  const outline = new THREE.LineSegments(boxEdges, new THREE.LineBasicMaterial({ color: 0x39473f, transparent: true, opacity: .58 }));
  field.add(outline);
  object.add(field);

  const probeGroup = new THREE.Group();
  const frameGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-.45, 0, -1.63), new THREE.Vector3(.45, 0, -1.63),
    new THREE.Vector3(.45, 0, 1.63), new THREE.Vector3(-.45, 0, 1.63)
  ]);
  const marker = new THREE.LineLoop(frameGeo, new THREE.LineBasicMaterial({ color: 0xfff2db, transparent: true, depthTest: false }));
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(.90, 3.26).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    color: 0xfff6da, transparent: true, opacity: .20, side: THREE.DoubleSide, depthWrite: false
  }));
  const bead = new THREE.Mesh(new THREE.SphereGeometry(.056, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffeac7, transparent: true, depthTest: false }));
  bead.position.z = 1.63;
  marker.renderOrder = 3;
  bead.renderOrder = 4;
  probeGroup.add(plane, marker, bead);
  object.add(probeGroup);

  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 128;
  const ctx = shadowCanvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, '#3b285d66');
  gradient.addColorStop(.5, '#3b285d3c');
  gradient.addColorStop(1, '#3b285d00');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(hero ? 9 : 6, hero ? 7 : 5), new THREE.MeshBasicMaterial({
    map: shadowTexture, transparent: true, depthWrite: false
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -.37;
  scene.add(shadow);

  const color = new THREE.Color();
  const neutral = new THREE.Color(0xb6bfb7);
  let oldModel;
  let oldHeat;
  function updateField(model, heat) {
    if (model === oldModel && heat === oldHeat) return;
    for (let i = 0; i < pos.count; i += 1) {
      const height = pos.getY(i) + .5;
      const [r, g, b] = thermalColor(model.temperature(height * model.L));
      color.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
      color.lerp(neutral, 1 - heat);
      // Surface shades retain the common temperature palette and reveal the extrusion.
      if (Math.abs(fieldGeometry.attributes.normal.getZ(i)) > .5) color.multiplyScalar(.72);
      colors.setXYZ(i, color.r, color.g, color.b);
    }
    colors.needsUpdate = true;
    oldModel = model;
    oldHeat = heat;
  }

  let lost = false;
  function draw({ progress, model, probe, rotation }) {
    if (lost) return;
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    const cut = hero ? stageCut(progress) : 1;
    const heat = hero ? stageHeat(progress) : 1;
    const height = hero ? 2.35 : 1.18 + 1.4 * model.L / .15;
    const span = Math.max(hero ? 4.8 : 3.15 + height * .39, (hero ? 7.6 : 4.75) * h / w);
    const aspect = w / h;
    camera.left = -span * aspect / 2;
    camera.right = span * aspect / 2;
    camera.top = span / 2;
    camera.bottom = -span / 2;
    camera.near = .1;
    camera.far = 70;
    camera.position.set(6 + cut * 1.3, 5.2 - heat * .45, 9 + cut * .8);
    camera.lookAt(0, hero ? .86 : height / 2 - .12, 0);
    camera.updateProjectionMatrix();
    object.rotation.y = hero ? -.24 + cut * .51 - heat * .20 : -.26 + rotation;
    field.position.y = height / 2;
    field.scale.set(hero ? .22 : .16 + model.t / .008 * .39, height, hero ? 2.87 : 2.34);
    for (const { fin, index } of surround) {
      fin.position.set(index * (.82 + .64 * cut), 1.16 - cut * .39, (index % 2) * cut * .4);
      fin.scale.y = (2.35 - cut * 2.07) * (1 - heat);
      fin.scale.z = 2.87 * (1 - heat * .72);
      fin.visible = heat < .97;
    }
    if (hero) {
      plate.scale.x = 5.75 - cut * 2.95;
      plate.scale.z = 3.15 - cut * .55;
      grooves.visible = cut < .013;
    }
    probeGroup.visible = !hero || heat > .02;
    probeGroup.position.y = Math.max(.012, height * probe);
    marker.material.opacity = heat;
    bead.material.opacity = heat;
    plane.material.opacity = heat * .20;
    updateField(model, heat);
    renderer.setSize(w, h, false);
    renderer.render(scene, camera);
  }

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    lost = true;
    canvas.remove();
    const geometries = new Set();
    const materials = new Set();
    scene.traverse((item) => {
      if (item.geometry) geometries.add(item.geometry);
      if (item.material) materials.add(item.material);
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    shadowTexture.dispose();
    brushed.dispose();
    renderer.dispose();
    onLoss();
  }, { once: true });
  return draw;
}
