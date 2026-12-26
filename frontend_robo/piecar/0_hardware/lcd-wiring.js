// 配線表から選択肢を作る。スクリプトが動かない環境でも図と表はそのまま読める。
(() => {
  "use strict";
  const picker = document.getElementById("wire-picker");
  const buttons = picker.querySelector('[role="group"]');
  const note = picker.querySelector("output");
  const image = document.getElementById("wire-map");
  const link = document.getElementById("wire-link");
  const all = image.getAttribute("src");
  const rows = [...document.querySelectorAll("#v2-table tr[data-wire]")];
  function select(row) {
    const target = row ? all + "#wire-" + row.dataset.wire : all;
    image.src = link.href = target;
    for (const item of rows) item.classList.toggle("selected", item === row);
    for (const button of buttons.children) {
      button.setAttribute("aria-pressed", String(button.value === (row?.dataset.wire ?? "")));
    }
    if (!row) {
      note.textContent = "端子を選ぶと、図と表でその配線を強調します。";
      return;
    }
    const [name, color, position, pin, signal] = [...row.cells].map(cell => cell.textContent);
    note.textContent = name + "　" + color + "線　→　" + position.replace("段 ", "段の左から ") +
      "（物理 " + pin + " 番・" + signal + "）";
  }
  for (const row of [null, ...rows]) {
    const button = document.createElement("button");
    button.type = "button";
    button.value = row?.dataset.wire ?? "";
    button.textContent = row ? row.cells[0].textContent : "全配線";
    button.setAttribute("aria-controls", "wire-map v2-table");
    if (row) button.style.setProperty("--wire", row.style.getPropertyValue("--wire"));
    button.addEventListener("click", () => select(row));
    buttons.append(button);
  }
  select(null);
  picker.hidden = false;
  const v1 = document.getElementById("v1");
  function showV1() {
    if (["#v1", "#wiring", "#pins"].includes(location.hash)) v1.open = true;
  }
  window.addEventListener("hashchange", showV1);
  showV1();
})();
