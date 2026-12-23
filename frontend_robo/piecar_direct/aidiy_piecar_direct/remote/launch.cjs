const path=require("node:path");
const {launch}=require("../../../desktop/launch.cjs");
const args=process.argv.slice(2);
if (process.platform!=="win32" && (!args.length || !args.every(arg=>["--check","--help","-h"].includes(arg)))) {
  console.error("aidiy_piecar_direct は Windows の Wi-Fi Direct を使用します。");
  process.exitCode=2;
} else launch({command:"aidiy_piecar_direct", appDir:__dirname, environment:path.resolve(__dirname,"../../.piecar"),
  appFiles:["package.json","main.cjs","index.html","page.js","external-camera.js","profile.cjs","transport.cjs","program.cjs","connect.ps1"],
  checkFiles:["piecar.css","piecar-product.svg"].map(name=>path.resolve(__dirname,"../../../piecar/assets",name)),
  allowDiagnostics:false});
