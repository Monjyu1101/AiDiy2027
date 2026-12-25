const path=require("node:path");
const {launch}=require("../../../desktop/launch.cjs");
const args=process.argv.slice(2);
if (process.platform!=="win32" && (!args.length || !args.every(arg=>["--check","--help","-h"].includes(arg)))) {
  console.error("aidiy_piecar_wifi は Windows の Wi-Fi Direct を使用します。");
  process.exitCode=2;
} else launch({command:"aidiy_piecar_wifi", appDir:__dirname, environment:path.resolve(__dirname,"../../.piecar"),
  appFiles:["package.json","main.cjs","index.html","page.js","wheels.js","external-camera.js","profile.cjs","transport.cjs","controller.cjs","program.cjs","connect.ps1"],
  checkFiles:["protocol/robo_time.js","piecar/assets/piecar.css","piecar/assets/piecar-product.svg","protocol/robo_protocol.cjs","protocol/robo_modules.cjs",
    "piecar/raspi/commands.json"].map(name=>path.resolve(__dirname,"../../..",name)),
  allowDiagnostics:false});
