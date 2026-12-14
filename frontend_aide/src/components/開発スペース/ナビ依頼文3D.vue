<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
defineOptions({name:'ナビ依頼文3D'});
// ナビ調査中の待ち時間の表示「依頼文」。作業中の依頼文（プロンプト案）を短い断片に分け、3D空間の遠くから視点（自分）へ迫り、
// 左右をかすめて背後へ通り過ぎるコメントとして流す。視点はゆっくり揺れる。
// 文字の大きさ・迫る速さ・文字色・位置・横への流れはコメントごとにランダム。文字は断片ごとに1度だけ絵（テクスチャ）にして、
// 移動はGPUに任せるので、毎フレーム文字を描き直さず、なめらかに動く。
import {ref, watch, onMounted, onBeforeUnmount} from 'vue';
import * as THREE from 'three';
import {bindNavigationKeys} from './ナビ入力.js';
import {ナビ依頼文3Dを分割, ナビ依頼文3Dの飛行を作成, COMMENT_ALPHA, FLIGHT} from './ナビ依頼文3D.js';
const props = defineProps({text: {type: String, default: ''}});
const emit = defineEmits(['unsupported']);
const stage = ref(), canvas = ref();
let cleanup = () => {};
const FONT = size => `700 ${size}px "Yu Gothic UI","Meiryo","Noto Sans JP",system-ui,sans-serif`;
const MAX_COMMENTS = 34, TEXTURE_PX = 72, BACKGROUND = 0x05070c;

onMounted(() => {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({canvas: canvas.value, alpha: true, antialias: true, powerPreference: 'low-power'}); }
  catch { emit('unsupported'); return; }
  const el = stage.value;
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene();scene.name='ナビ依頼文3D';
  scene.fog = new THREE.Fog(BACKGROUND, 58, 178);   // 遠くのコメントは暗く、近づくほどはっきり見える
  const camera = new THREE.PerspectiveCamera(62, 1, .2, 300);
  const plane = new THREE.PlaneGeometry(1, 1);
  // 星は文字の背面にまとめて描き、視点を通過する前に消して奥へ戻す。
  const sky = new THREE.BufferGeometry();
  const stars = new Float32Array(1000 * 3);
  for (let i = 0; i < stars.length; i += 3) {
    stars[i] = (Math.random() - .5) * 174;
    stars[i + 1] = (Math.random() - .5) * 115;
    stars[i + 2] = Math.random() * 145;
  }
  sky.setAttribute('position', new THREE.BufferAttribute(stars, 3));
  const light = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {uTime: {value: 0}},
    vertexShader: `
      uniform float uTime;
      varying float vLight;
      void main(){
        float d = 3. + mod(position.z - uTime * 5., 145.);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -d, 1.);
        gl_PointSize = clamp(100. / d, 2., 4.);
        vLight = smoothstep(3.,18.,d) * (1. - smoothstep(70.,148.,d));
      }`,
    fragmentShader: `
      varying float vLight;
      void main(){
        float radius = length(gl_PointCoord - .5);
        gl_FragColor = vec4(.52,.8,1.,vLight * (1. - smoothstep(.05,.5,radius)));
      }`
  });
  const field = new THREE.Points(sky, light);
  field.renderOrder = -2; field.frustumCulled = false; scene.add(field);

  // 文字は断片ごとに1度だけテクスチャにする（白＋黒の縁取り。色はマテリアルの色で掛ける）。
  const textures = new Map();
  function textureOf(text) {
    let item = textures.get(text);
    if (item) return item;
    const measure = document.createElement('canvas').getContext('2d'); measure.font = FONT(TEXTURE_PX);
    const width = Math.min(2048, Math.ceil(measure.measureText(text).width) + TEXTURE_PX), height = Math.ceil(TEXTURE_PX * 1.5);
    const c = document.createElement('canvas'); c.width = width; c.height = height;
    const g = c.getContext('2d'); g.font = FONT(TEXTURE_PX); g.textBaseline = 'middle'; g.textAlign = 'center'; g.lineJoin = 'round';
    g.lineWidth = TEXTURE_PX * .17; g.strokeStyle = 'rgba(0,0,0,.9)'; g.strokeText(text, width / 2, height / 2); g.fillStyle = '#fff'; g.fillText(text, width / 2, height / 2);
    const texture = new THREE.CanvasTexture(c); texture.generateMipmaps = false; texture.minFilter = THREE.LinearFilter; texture.colorSpace = THREE.SRGBColorSpace;
    item = {texture, aspect: width / height}; textures.set(text, item); return item;
  }
  let segments = ナビ依頼文3Dを分割(props.text);
  const prepare = () => { for (const text of segments.slice(0, 80)) textureOf(text); };   // 先に作っておき、表示中に引っかからないようにする
  prepare();
  const stopWatch = watch(() => props.text, value => { segments = ナビ依頼文3Dを分割(value); prepare(); });

  // コメント（板）。使い回して、作り直しを避ける。
  const pool = [], active = [];
  // カメラに近い文を優先する。投影した範囲が重なる間だけ奥の文字を薄くする。
  const visible = [];
  function adjustLabels(dt) {
    active.sort((a, b) => b.position.z - a.position.z);
    visible.length = 0;
    const ease = 1 - Math.exp(-dt * 10);
    for (const mesh of active) {
      const depth = Math.max(1, -mesh.position.z);
      const x = mesh.position.x / depth, y = mesh.position.y / depth;
      const w = mesh.scale.x * .5 / depth, h = mesh.scale.y * .6 / depth;
      const overlap = visible.some(box => Math.abs(x - box.x) < w + box.w && Math.abs(y - box.y) < h + box.h);
      const target = overlap ? .04 : COMMENT_ALPHA;
      mesh.material.opacity += (target - mesh.material.opacity) * ease;
      if (!overlap) visible.push({x, y, w, h});
    }
  }
  function spawn(farOffset = 0, lane = null) {
    if (active.length >= MAX_COMMENTS) return;
    const flight = ナビ依頼文3Dの飛行を作成(segments);
    if (lane) flight.text = segments[active.length % segments.length];
    const {texture, aspect} = textureOf(flight.text);
    if (lane) {
      const [x, y, z] = lane;
      Object.assign(flight, {x: x * Math.min(1, camera.aspect), y, z, speed: FLIGHT.speed.min, height: 2.4});
    }
    let mesh = pool.pop();
    if (!mesh) { mesh = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, opacity: COMMENT_ALPHA})); scene.add(mesh); }
    mesh.material.opacity = lane ? COMMENT_ALPHA : 0;
    mesh.material.map = texture; mesh.material.color.set(flight.color); mesh.visible = true;
    const textHeight = Math.min(flight.height, Math.max(.45, FLIGHT.width / (aspect * 1.5)));   // 幅が広がりすぎる長い断片は文字を小さく
    mesh.scale.set(textHeight * aspect * 1.5, textHeight * 1.5, 1);
    flight.z -= farOffset;   // 最初は、見え始める前の遠くに順に書いておく（見え出したら次々と通り過ぎる）
    mesh.position.set(flight.x, flight.y, flight.z); mesh.userData = flight; active.push(mesh);
  }
  function recycle(index) { const mesh = active[index]; mesh.visible = false; active.splice(index, 1); pool.push(mesh); }

  let raf = 0, frameOwner, disposed = false, last = 0, width = 0, height = 0, nextSpawn = 0, time = 0, started = false;
  function frame(nowMs) {
    if (disposed) return;
    const dt = last ? Math.min(.1, (nowMs - last) / 1000) : 0; last = nowMs;
    const doc = el.ownerDocument, owner = doc.defaultView, rect = el.getBoundingClientRect();
    if (!doc.hidden && rect.width > 0 && rect.height > 0) {
      const nw = Math.floor(rect.width), nh = Math.floor(rect.height), dpr = Math.min(owner.devicePixelRatio || 1, 1.5);
      if (nw !== width || nh !== height) { width = nw; height = nh; renderer.setPixelRatio(dpr); renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix(); }
      if (!started) {
        started = true;
        // 最初の断片は上下に散らし、遠景から続く文が重ならないようにする。
        for (const lane of [[-10, 10, -64], [11, -10, -66], [16, 13, -84], [-17, -14, -88]]) spawn(0, lane);
        let far = 0;
        for (let k = 0; k < 14; k++) { spawn(far); far += 6 + Math.random() * 10; }
      }
      time += dt; nextSpawn -= dt; if (nextSpawn <= 0) { spawn(); nextSpawn = .2 + Math.random() * .4; }
      for (let i = active.length - 1; i >= 0; i--) {
        const mesh = active[i], flight = mesh.userData;
        mesh.position.z += flight.speed * dt; mesh.position.x += flight.vx * dt;
        if (mesh.position.z > FLIGHT.passed) { recycle(i); continue; }
        mesh.rotation.y = -mesh.position.x * .012;   // 少しだけ視点側へ向け、かすめて通り過ぎる感じを出す
      }
      adjustLabels(dt);
      // 視点：ゆっくり揺れる（急な動きはしない）
      camera.position.set(Math.sin(time * .31) * 1.4, Math.sin(time * .23) * .8, 0); camera.rotation.set(Math.sin(time * .19) * .02, Math.sin(time * .27) * .03, Math.sin(time * .17) * .035);
      light.uniforms.uTime.value = time;
      renderer.render(scene, camera);
    }
    schedule();
  }
  function schedule() { frameOwner = el.ownerDocument.defaultView; raf = frameOwner.requestAnimationFrame(frame); }
  // 別ウィンドウへ移された直後も、移動先のフレームで描画を続ける。
  const unbind = bindNavigationKeys(el, {keydown() {}, blur() {}, moved: () => { if (raf) { frameOwner?.cancelAnimationFrame(raf); last = 0; schedule(); } }});
  schedule();
  cleanup = () => {
    disposed = true; stopWatch(); frameOwner?.cancelAnimationFrame(raf); unbind();
    for (const mesh of [...active, ...pool]) mesh.material.dispose();
    for (const {texture} of textures.values()) texture.dispose();
    sky.dispose(); light.dispose();
    plane.dispose(); renderer.dispose(); renderer.forceContextLoss();
  };
});
onBeforeUnmount(() => cleanup());
</script>
<template>
  <div ref="stage" data-scene="ナビ依頼文3D" class="ナビ依頼文3D" role="img" aria-label="ナビ依頼文3D。ナビ調査中の表示。作業中の依頼文が、大きさ・速さ・色をランダムに変えながら、遠くから自分へ迫って左右をかすめ、背後へ通り過ぎるように流れます。">
    <canvas ref="canvas" aria-hidden="true"></canvas>
  </div>
</template>
<style>
.ナビ依頼文3D{position:absolute;inset:0;overflow:hidden;background:radial-gradient(ellipse at 66% 38%,#112442 0,transparent 48%),radial-gradient(ellipse at 32% 62%,#25183a,#060916 62%);outline:none}
.ナビ依頼文3D canvas{display:block;width:100%;height:100%}
</style>
