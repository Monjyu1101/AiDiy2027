const path=require("node:path");
const {launch}=require("../../../desktop/launch.cjs");
launch({command:"aidiy_piecar", appDir:__dirname, environment:path.resolve(__dirname,"../../.piecar"),
  appFiles:["package.json","main.cjs","index.html","page.js","wheels.js","external-camera.js","profile.cjs","transport.cjs","controller.cjs","face-control.cjs","hands.cjs","hands.py","program.cjs","connect.ps1"],
  checkFiles:[
    "desktop/drive-hold.js","desktop/reconnect.js",
    "protocol/robo_time.js","protocol/robo_logs.js","protocol/robo_protocol.cjs","protocol/robo_modules.cjs",
    "piecar/assets/piecar-sonar.js","piecar/assets/piecar-bluetooth.js","piecar/assets/piecar.css",
    "piecar/assets/piecar-product.svg","piecar/raspi/commands.json","piecar/raspi/runtime.json",
    "piecar/raspi/direct_runtime.py",
    "piecar/raspi/core.py", "piecar/raspi/update.py", "piecar/raspi/direct_radio.py",
  ].map(name=>path.resolve(__dirname,"../../..",name)),
});
