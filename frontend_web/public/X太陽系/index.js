// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
const showLoadError = (message) => {
  const error = document.querySelector('#load-error');
  error.textContent = message;
  error.classList.remove('hidden');
  document.querySelector('#speed-slider').disabled = true;
  document.querySelector('#today-button').disabled = true;
};

import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js').then(
  (THREE) => {
    try { startSolarSystem(THREE); }
    catch (error) {
      console.error(error);
      showLoadError('3D 表示を開始できませんでした。WebGL の設定を確認して、ページを開き直してください。');
    }
  },
  () => showLoadError('3D ライブラリを読み込めませんでした。ネットワーク接続を確認して再読み込みしてください。'),
);

function startSolarSystem(THREE) {

  const canvas = document.getElementById('solar-canvas');
  const dateLabel = document.getElementById('date-label');
  const offsetLabel = document.getElementById('offset-label');
  const speedSlider = document.getElementById('speed-slider');
  const speedLabel = document.getElementById('speed-label');
  const planetList = document.getElementById('planet-list');
  const todayButton = document.getElementById('today-button');
  const planetDetail = document.getElementById('planet-detail');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const loadError = document.getElementById('load-error');

  const DAY_MS = 24 * 60 * 60 * 1000;
  const J2000_UTC = Date.UTC(2000, 0, 1, 12, 0, 0);
  const today = new Date();
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0);
  const speedSteps = [-360, -180, -60, -7, -1, 0, 1, 7, 60, 180, 360];

  const planets = [
    { name: '水星', au: 0.387, period: 87.969, longitude: 252.3, size: 1.5, color: 0xb9b2a8 },
    { name: '金星', au: 0.723, period: 224.701, longitude: 181.9, size: 2.3, color: 0xe7c27d },
    { name: '地球', au: 1.000, period: 365.256, longitude: 100.5, size: 2.5, color: 0x4aa8ff, moon: true },
    { name: '火星', au: 1.524, period: 686.980, longitude: 355.4, size: 1.9, color: 0xe46b4f },
    { name: '木星', au: 5.203, period: 4332.589, longitude: 34.4, size: 6.6, color: 0xd2aa7d },
    { name: '土星', au: 9.537, period: 10759.22, longitude: 50.1, size: 5.7, color: 0xe2c98e, ring: true },
    { name: '天王星', au: 19.191, period: 30685.4, longitude: 314.1, size: 4.2, color: 0x8ee9ee },
    { name: '海王星', au: 30.069, period: 60189.0, longitude: 304.3, size: 4.1, color: 0x5d83ff },
  ];

  let dayOffset = 0;
  let speedDaysPerSecond = 0;
  let lastFrameAt = 0;
  let renderedListDay = null;
  let selectedPlanet = -1;
  let animationId = null;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x030611, 0.0009);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setClearColor(0x000000, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 3000);
  camera.position.set(0, 92, 178);

  const solarGroup = new THREE.Group();
  scene.add(solarGroup);

  const planetMeshes = [];
  const orbitLines = [];
  const planetRows = [];
  const rimGlowMaterial = (color) => new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(color) } },
    vertexShader: `
      varying vec3 viewNormal;
      varying vec3 eye;
      void main() {
        vec4 point = modelViewMatrix * vec4(position, 1.0);
        viewNormal = normalize(normalMatrix * normal);
        eye = -point.xyz;
        gl_Position = projectionMatrix * point;
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying vec3 viewNormal;
      varying vec3 eye;
      void main() {
        float rim = pow(1.0 - max(0.0, dot(normalize(viewNormal), normalize(eye))), 4.0);
        gl_FragColor = vec4(tint, rim * 0.52);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  const seededRandom = (seed) => () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const degToRad = (deg) => deg * Math.PI / 180;

  const orbitRadius = (au) => 12 + Math.sqrt(au / 30.069) * 112;

  const getSimulationDate = () => new Date(todayUtc + dayOffset * DAY_MS);

  const formatDate = (date) => {
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    const weekday = ['日', '月', '火', '水', '木', '金', '土'][date.getUTCDay()];
    return `${year}年${month}月${day}日 (${weekday})`;
  };

  const formatOffset = () => {
    const roundedOffset = Math.floor(dayOffset);
    if (roundedOffset === 0) return '今日';
    const absDays = Math.abs(roundedOffset);
    const direction = roundedOffset > 0 ? '後' : '前';
    if (absDays >= 365) {
      const years = Math.floor(absDays / 365);
      const days = absDays % 365;
      return days === 0 ? `${years}年${direction}` : `${years}年${days}日${direction}`;
    }
    return `${absDays}日${direction}`;
  };

  const daysFromJ2000 = () => (todayUtc + dayOffset * DAY_MS - J2000_UTC) / DAY_MS;

  const planetState = (planet) => {
    const days = daysFromJ2000();
    const angle = degToRad(planet.longitude + days / planet.period * 360);
    return {
      ...planet,
      angle,
      degrees: ((angle * 180 / Math.PI) % 360 + 360) % 360,
    };
  };

  const makeLabel = (text, color) => {
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 256;
    labelCanvas.height = 96;
    const ctx = labelCanvas.getContext('2d');
    ctx.clearRect(0, 0, labelCanvas.width, labelCanvas.height);
    ctx.font = '700 38px "Yu Gothic UI", "Meiryo", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#000000';
    ctx.shadowBlur = 10;
    ctx.fillStyle = color;
    ctx.fillText(text, 128, 48);
    const texture = new THREE.CanvasTexture(labelCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
    sprite.scale.set(17, 6.4, 1);
    return sprite;
  };

  const colorToCss = (color) => `#${color.toString(16).padStart(6, '0')}`;

  const createSkyTexture = () => {
    const textureCanvas = document.createElement('canvas');
    textureCanvas.width = 2048;
    textureCanvas.height = 1024;
    const ctx = textureCanvas.getContext('2d');
    ctx.fillStyle = '#030612';
    ctx.fillRect(0, 0, textureCanvas.width, textureCanvas.height);
    const random = seededRandom(173024);
    const palette = [[92, 67, 164], [40, 116, 178], [142, 76, 130]];
    for (let i = 0; i < 65; i += 1) {
      const x = random() * 2048;
      const y = 526 + 145 * Math.sin(x / 326 + 0.65) + (random() - 0.5) * 146;
      const r = 70 + random() * 155;
      const color = palette[i % palette.length].join(',');
      for (const px of [x - 2048, x, x + 2048]) {
        const mist = ctx.createRadialGradient(px, y, 0, px, y, r);
        mist.addColorStop(0, `rgba(${color},.12)`);
        mist.addColorStop(1, `rgba(${color},0)`);
        ctx.fillStyle = mist;
        ctx.fillRect(px - r, y - r, r * 2, r * 2);
      }
    }

    const randomNormal = () => {
      const u = Math.max(random(), 0.0001);
      const v = Math.max(random(), 0.0001);
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    };

    for (let i = 0; i < 13000; i += 1) {
      const x = random() * textureCanvas.width;
      const bandCenter = textureCanvas.height * (
        0.52
        + Math.sin((x / textureCanvas.width) * Math.PI * 2.1 + 0.65) * 0.13
        + (x / textureCanvas.width - 0.5) * 0.22
      );
      const y = bandCenter + randomNormal() * (28 + random() * 34);
      if (y < 0 || y > textureCanvas.height) continue;

      const core = Math.abs(y - bandCenter) < 22;
      const brightness = core ? 0.52 + random() * 0.42 : 0.34 + random() * 0.34;
      const radius = random() < 0.992 ? 0.12 + random() * 0.18 : 0.28 + random() * 0.18;
      const hue = [204, 218, 238, 44, 18, 285][Math.floor(random() * 6)];
      ctx.fillStyle = `hsla(${hue}, 96%, ${68 + brightness * 24}%, ${brightness})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 3600; i += 1) {
      const x = random() * textureCanvas.width;
      const bandCenter = textureCanvas.height * (
        0.52
        + Math.sin((x / textureCanvas.width) * Math.PI * 2.1 + 0.65) * 0.13
        + (x / textureCanvas.width - 0.5) * 0.22
      );
      const y = bandCenter + randomNormal() * (55 + random() * 48);
      if (y < 0 || y > textureCanvas.height) continue;
      const radius = 0.18 + random() * 0.36;
      ctx.fillStyle = `hsla(${210 + random() * 55}, 90%, 74%, ${0.10 + random() * 0.15})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 7600; i += 1) {
      const x = random() * textureCanvas.width;
      const y = random() * textureCanvas.height;
      const brightness = 0.55 + random() * 0.43;
      const radius = random() < 0.985 ? 0.16 + random() * 0.22 : 0.42 + random() * 0.22;
      const hue = [205, 220, 245, 52, 18, 285][Math.floor(random() * 6)];
      ctx.fillStyle = `hsla(${hue}, 95%, ${66 + brightness * 28}%, ${brightness})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    const texture = new THREE.CanvasTexture(textureCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    return texture;
  };

  const createSkyDome = () => {
    const geometry = new THREE.SphereGeometry(1200, 64, 48);
    const material = new THREE.MeshBasicMaterial({
      map: createSkyTexture(),
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const dome = new THREE.Mesh(geometry, material);
    dome.renderOrder = -1000;
    scene.add(dome);
    return dome;
  };

  const createOrbit = (radius) => {
    const points = [];
    const segments = 192;
    for (let i = 0; i <= segments; i += 1) {
      const angle = i / segments * Math.PI * 2;
      points.push(new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius));
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const material = new THREE.LineBasicMaterial({
      color: 0x8fb8ff,
      transparent: true,
      opacity: 0.36,
      linewidth: 0.6,
    });
    const line = new THREE.Line(geometry, material);
    solarGroup.add(line);
    orbitLines.push(line);
  };

  const surfaceTexture = (index) => {
    const map = document.createElement('canvas');
    map.width = 384;
    map.height = 192;
    const ctx = map.getContext('2d');
    const image = ctx.createImageData(map.width, map.height);
    const colors = [
      [[86, 75, 68], [196, 183, 163]],
      [[142, 99, 51], [250, 215, 151]],
      [[15, 61, 133], [94, 155, 92]],
      [[99, 41, 31], [233, 140, 93]],
      [[110, 65, 47], [247, 216, 174]],
      [[129, 93, 65], [239, 215, 161]],
      [[64, 145, 163], [172, 222, 222]],
      [[40, 62, 142], [113, 162, 225]],
      [[225, 82, 9], [255, 245, 154]],
    ];
    const [dark, light] = colors[index];
    const random = seededRandom(313 + index);
    for (let y = 0; y < map.height; y += 1) {
      const v = y / (map.height - 1);
      const lat = (v - 0.5) * Math.PI;
      const spread = Math.cos(lat);
      for (let x = 0; x < map.width; x += 1) {
        const u = x / map.width * Math.PI * 2;
        // Sample the sphere periodically in longitude so the painted seam wraps.
        const a = spread * Math.cos(u), b = spread * Math.sin(u), c = Math.sin(lat);
        const broad = Math.sin(a * 7 + b * 3 + c * 8) * Math.cos(b * 7 - c * 5)
          + Math.sin(b * 13 + c * 11 - a * 6) * 0.34;
        const grain = random() * 0.08;
        let t = 0.53 + broad * 0.26 + grain;
        if ([1, 4, 5, 6, 7].includes(index)) {
          t = 0.5 + Math.sin(lat * (index === 4 ? 24 : 16) + broad * 1.2) * 0.23
            + Math.cos(lat * 45 + broad * 0.5) * 0.10 + grain;
        }
        const land = index === 2 && broad > 0.17;
        const ice = index === 2 && Math.abs(c) > 0.93 + broad * 0.03;
        const cloud = index === 2 ? Math.max(0, Math.sin(a * 15 + b * 6 + c * 9 + broad * 4) - 0.81) * 1.85 : 0;
        const i = (y * map.width + x) * 4;
        for (let k = 0; k < 3; k += 1) {
          const value = index === 2
            ? (land ? light[k] : dark[k]) * (0.78 + t * 0.43)
            : dark[k] + (light[k] - dark[k]) * t;
          image.data[i + k] = ice ? 230 : value * (1 - cloud) + 232 * cloud;
        }
        image.data[i + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    const texture = new THREE.CanvasTexture(map);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return texture;
  };

  const createSun = () => {
    const sun = new THREE.Mesh(new THREE.SphereGeometry(7.5, 48, 32),
      new THREE.MeshBasicMaterial({ map: surfaceTexture(8), color: 0xffffdb }));
    solarGroup.add(sun);
    const halo = document.createElement('canvas');
    halo.width = halo.height = 128;
    const ctx = halo.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,235,160,0.82)');
    g.addColorStop(0.22, 'rgba(255,178,57,0.6)');
    g.addColorStop(0.46, 'rgba(255,112,36,0.20)');
    g.addColorStop(1, 'rgba(255,87,14,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const map = new THREE.CanvasTexture(halo);
    map.colorSpace = THREE.SRGBColorSpace;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    glow.scale.set(52, 52, 1);
    solarGroup.add(glow);
    scene.add(new THREE.PointLight(0xffe6b6, 980, 420, 1.45));
    scene.add(new THREE.HemisphereLight(0xd7e6ff, 0x494660, 1.04));
    return { sun, glow };
  };

  const createPlanets = () => {
    planets.forEach((planet, index) => {
      const radius = orbitRadius(planet.au);
      createOrbit(radius);

      const geometry = new THREE.SphereGeometry(planet.size, 32, 24);
      const material = new THREE.MeshStandardMaterial({
        map: surfaceTexture(index),
        roughness: 0.58,
        metalness: 0.04,
        emissive: planet.color,
        emissiveIntensity: 0.05,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.userData.planet = planet;
      solarGroup.add(mesh);
      if ([2, 6, 7].includes(index)) {
        const rim = new THREE.Mesh(geometry, rimGlowMaterial(planet.color));
        rim.scale.setScalar(1.025);
        mesh.add(rim);
      }

      let ring = null;
      if (planet.ring) {
        ring = new THREE.Group();
        const bands = [[1.36, 1.46, 0x957458, .42], [1.48, 1.69, 0xe4bd8c, .82],
          [1.7, 1.85, 0xffddad, .68], [1.89, 2.11, 0xc5a37f, .60],
          [2.12, 2.23, 0xe4bd8c, .31]];
        for (const [inner, outer, color, opacity] of bands) {
          ring.add(new THREE.Mesh(
            new THREE.RingGeometry(planet.size * inner, planet.size * outer, 80),
            new THREE.MeshBasicMaterial({ color, opacity, transparent: true,
              side: THREE.DoubleSide, depthWrite: false }),
          ));
        }
        ring.rotation.x = Math.PI / 2.6;
        solarGroup.add(ring);
      }

      let moon = null;
      if (planet.moon) {
        moon = new THREE.Mesh(
          new THREE.SphereGeometry(0.7, 16, 16),
          new THREE.MeshStandardMaterial({ color: 0xdde3ef, roughness: 0.6 }),
        );
        solarGroup.add(moon);
      }

      const label = makeLabel(planet.name, colorToCss(planet.color));
      solarGroup.add(label);
      label.visible = false;
      planetMeshes.push({ planet, mesh, ring, moon, label, orbit: radius });
    });
  };

  const updateDateLabels = () => {
    dateLabel.textContent = formatDate(getSimulationDate());
    offsetLabel.textContent = formatOffset();
  };

  const setSpeedFromSlider = () => {
    const sliderIndex = Number(speedSlider.value);
    speedDaysPerSecond = speedSteps[sliderIndex] ?? 0;
    lastFrameAt = 0;
    if (speedDaysPerSecond === 0) {
      speedLabel.textContent = '停止';
      speedSlider.setAttribute('aria-valuetext', '停止');
      return;
    }
    const sign = speedDaysPerSecond > 0 ? '+' : '';
    speedLabel.textContent = `${sign}${speedDaysPerSecond} 日/秒`;
    speedSlider.setAttribute('aria-valuetext', speedLabel.textContent);
  };

  const selectPlanet = (index) => {
    selectedPlanet = index === selectedPlanet ? -1 : index;
    planetRows.forEach(({ button }, i) => {
      button.setAttribute('aria-pressed', String(i === selectedPlanet));
      planetMeshes[i].label.visible = i === selectedPlanet;
    });
    renderPlanetList(planets.map(planetState));
  };

  const buildPlanetList = () => {
    planets.forEach((planet, index) => {
      const li = document.createElement('li');
      const button = document.createElement('button');
      button.className = 'planet-item';
      button.type = 'button';
      button.setAttribute('aria-pressed', 'false');
      const dot = document.createElement('span');
      dot.className = 'planet-dot';
      dot.style.color = colorToCss(planet.color);
      const name = document.createElement('span');
      name.textContent = planet.name;
      const meta = document.createElement('span');
      meta.className = 'planet-meta';
      button.append(dot, name, meta);
      li.append(button);
      planetList.append(li);
      button.addEventListener('click', () => selectPlanet(index));
      planetRows.push({ button, meta });
    });
  };

  const renderPlanetList = (states) => {
    states.forEach((state, index) => {
      planetRows[index].meta.textContent = `${state.au.toFixed(2)} AU / ${Math.round(state.degrees) % 360}°`;
    });
    const state = states[selectedPlanet];
    planetDetail.textContent = state
      ? `${state.name} ｜ ${state.au.toFixed(2)} AU・${Math.round(state.degrees) % 360}°`
      : '惑星を選ぶと軌道を強調します。';
  };

  const updatePlanets = (time) => {
    const states = planetMeshes.map(({ planet }) => planetState(planet));
    planetMeshes.forEach((entry, index) => {
      const state = states[index];
      const x = Math.cos(state.angle) * entry.orbit;
      const z = Math.sin(state.angle) * entry.orbit;
      const y = Math.sin(state.angle * 2.0) * 2.2;
      entry.mesh.position.set(x, y, z);
      entry.mesh.rotation.y = time * 0.0012 + state.angle;

      if (entry.ring) {
        entry.ring.position.copy(entry.mesh.position);
        entry.ring.rotation.z = state.angle * 0.22;
      }

      if (entry.moon) {
        const moonAngle = state.angle * 13.37;
        entry.moon.position.set(
          x + Math.cos(moonAngle) * 5,
          y + Math.sin(moonAngle * 0.6) * 1.2,
          z + Math.sin(moonAngle) * 5,
        );
      }

      entry.label.position.set(x, y + state.size + 5.2, z);
    });

    const renderedDay = Math.floor(dayOffset);
    if (renderedListDay !== renderedDay) {
      updateDateLabels();
      renderPlanetList(states);
      renderedListDay = renderedDay;
    }
    return states;
  };

  const resize = () => {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = Math.max(43, THREE.MathUtils.radToDeg(2 * Math.atan(0.46 / camera.aspect)));
    camera.updateProjectionMatrix();
  };

  const updateCamera = (time) => {
    const turn = reducedMotion.matches ? 0 : time * 0.000052;
    const angle = 0.78 + turn;
    const elevation = reducedMotion.matches ? 0 : Math.sin(turn * 0.7) * 27;
    camera.position.set(Math.cos(angle) * 291, 146 + elevation, Math.sin(angle) * 258);
    camera.lookAt(0, 0, 0);
  };

  const focusPlanetFromPointer = (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(planetMeshes.map((entry) => entry.mesh), false);
    if (!hits.length) return;
    const planet = hits[0].object.userData.planet;
    selectPlanet(planets.indexOf(planet));
  };

  const skyDome = createSkyDome();
  const { sun, glow } = createSun();
  createPlanets();
  buildPlanetList();
  resize();
  setSpeedFromSlider();
  speedSlider.disabled = false;
  todayButton.disabled = false;
  loadError.classList.add('hidden');

  speedSlider.addEventListener('input', setSpeedFromSlider);
  todayButton.addEventListener('click', () => {
    dayOffset = 0;
    speedSlider.value = String(speedSteps.indexOf(0));
    setSpeedFromSlider();
    renderedListDay = null;
  });
  canvas.addEventListener('pointerdown', focusPlanetFromPointer);
  window.addEventListener('resize', resize);

  const animate = (time) => {
    if (lastFrameAt > 0 && speedDaysPerSecond !== 0) {
      const dtSeconds = Math.min((time - lastFrameAt) / 1000, 0.12);
      dayOffset += speedDaysPerSecond * dtSeconds;
    }
    lastFrameAt = time;

    const visualTime = reducedMotion.matches ? 0 : time;
    updateCamera(visualTime);
    skyDome.position.copy(camera.position);
    skyDome.rotation.y = visualTime * 0.000006;
    sun.rotation.y = visualTime * 0.00035;
    glow.material.opacity = 0.91 + Math.sin(visualTime * 0.002) * 0.08;
    orbitLines.forEach((line, i) => {
      const active = i === selectedPlanet;
      line.material.color.setHex(active ? 0xffcf87 : 0x8fb8ff);
      line.material.opacity = active ? 0.92 : selectedPlanet < 0 ? 0.34 : 0.20;
    });

    updatePlanets(visualTime);
    renderer.render(scene, camera);
    animationId = requestAnimationFrame(animate);
  };
  const stopAnimation = () => {
    if (animationId !== null) cancelAnimationFrame(animationId);
    animationId = null;
    lastFrameAt = 0;
  };
  const startAnimation = () => {
    if (animationId === null && !document.hidden) animationId = requestAnimationFrame(animate);
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopAnimation();
    else startAnimation();
  });
  window.addEventListener('pagehide', stopAnimation);
  window.addEventListener('pageshow', startAnimation);
  startAnimation();
}
