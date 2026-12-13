// _common/aidiy_scene.js が用意した要素に、この紹介編の要点を表示する。
function renderScenePage(index) {
  const base = window.SCENARIO.scenes[index];
  let showingDetail = false;
  window.addEventListener("message", event => {
    if (event.source !== window.parent || event.origin !== window.origin) return;
    const message = event.data;
    if (message?.type !== "aidiy-intro-detail" || message.sceneIndex !== index) return;
    if (!base.detail || showingDetail === message.visible) return;
    showingDetail = message.visible;
    draw(showingDetail ? { ...base, ...base.detail } : base);
  });
  draw(base);
}

function draw(scene) {
  const byId = id => document.getElementById(id);
  document.documentElement.style.setProperty("--accent", scene.accent);
  byId("stage").classList.toggle("stage-hero-focus", !!scene.hero_image_focus);
  byId("sceneTitle").textContent = scene.headline;
  byId("kicker").textContent = scene.kicker;
  byId("lead").textContent = scene.lead;
  byId("chips").replaceChildren();
  for (const label of scene.chips || []) {
    const chip = document.createElement("span");
    chip.textContent = label;
    byId("chips").append(chip);
  }
  const picture = byId("sceneImage");
  const message = byId("imagePlaceholder");
  picture.onload = () => { message.hidden = true; };
  picture.onerror = () => { message.textContent = "画像を表示できません"; };
  picture.alt = scene.headline;
  picture.src = scene.image;
}
