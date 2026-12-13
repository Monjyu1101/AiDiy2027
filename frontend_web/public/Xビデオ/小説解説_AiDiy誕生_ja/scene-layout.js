(() => {
  const scene = window.SCENARIO.scenes[window._SCENE_INDEX];
  const opening = scene.id === "scene_000";
  const [first, second] = scene.title.split("　");
  const chapter = opening ? "序曲" : second ? first : "";
  const title = opening ? "AiDiy誕生" : second || first;
  const stage = document.createElement("main");
  stage.className = opening ? "opening" : "";
  const picture = new Image();
  picture.id = "sceneImage";
  picture.alt = scene.subtitle;
  picture.src = scene.image;
  stage.append(picture);
  stage.id = scene.id;

  const text = (parent, tag, value) => {
    const node = document.createElement(tag);
    node.textContent = value;
    parent.append(node);
    return node;
  };
  const copy = text(stage, "header", "");
  const kicker = text(copy, "div", "");
  if (chapter) text(kicker, "strong", chapter);
  text(kicker, "span", scene.kicker);
  text(copy, "h1", title).id = "sceneTitle";
  text(copy, "p", scene.headline).id = "headline";

  // 伝票と書棚では、金額と一文字の違いを同じ位置で見比べられる。
  if (scene.id === "scene_030" || scene.id === "scene_031") {
    const file = scene.id === "scene_031";
    const exhibit = text(stage, "aside", "");
    text(exhibit, "small", file ? "F文書内容　／　改訂履歴" : "T商品売上　／　PDF文書発行");
    if (file) {
      for (const [edition, note] of [["第２版", "西口へお届け"], ["初版", "東口へお届け"]]) {
        const line = text(exhibit, "div", "");
        text(line, "span", edition);
        text(line, "b", note);
      }
      text(exhibit, "footer", "売上伝票　　1,748 円");
    } else {
      text(exhibit, "div", scene.lead);
      text(exhibit, "footer", "売上備考　　東口へお届け");
    }
  }
  document.body.append(stage);
})();
