const path=require("node:path");
const {launch}=require("../../../desktop/launch.cjs");
const args=process.argv.slice(2);
if (process.platform!=="win32" && (!args.length || !args.every(arg=>["--check","--help","-h"].includes(arg)))) {
  console.error("aidiy_piecar_direct は Windows の Wi-Fi Direct を使用します。");
  process.exitCode=2;
} else launch({command:"aidiy_piecar_direct", appDir:__dirname, environment:path.resolve(__dirname,"../../../piecar/.piecar"),
  appFiles:["package.json","main.cjs","index.html","page.js","transport.cjs","connect.ps1"],
  allowDiagnostics:false});
