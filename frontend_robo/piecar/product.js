// セットアップで保存した公式写真があれば表示する。なければ同梱の図を残す。
const product = document.querySelector(".product");
const photo = new Image();
photo.onload = () => {
  photo.alt = "OSOYOO V4.0 の完成例。前にカメラ、車体の上に Raspberry Pi と拡張基板";
  product.querySelector("img").replaceWith(photo);
  product.querySelector("a").href = photo.src;
  product.querySelector("figcaption").textContent = "OSOYOO の製品写真（クリックで拡大）";
};
if (location.protocol === "file:") photo.src = new URL(".piecar/assets/piecar-product.jpg", document.currentScript.src);
