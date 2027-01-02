const path=require("node:path");
const {launch}=require("../../../desktop/launch.cjs");
launch({command:"aidiy_piecar", appDir:__dirname, environment:path.resolve(__dirname,"../../.piecar"),
  appFiles:["package.json","main.cjs","index.html","view.js","view.css","wheels.js","external-camera.js","profile.cjs","connection-log.cjs","transport.cjs","controller.cjs","face-control.cjs","audio.cjs","speaker.js","voice-pilot.cjs","voice_pilot.py","voice_tts.py","voice_eyes.py","codex-job.cjs","hands.cjs","hands.py","program.cjs","connect.ps1"],
  checkFiles:[
    "desktop/drive-hold.js",
    "protocol/robo_vehicle_bt.js","protocol/robo_protocol.cjs","protocol/robo_modules.cjs",
    "piecar/assets/piecar-sonar.js","piecar/assets/piecar-bluetooth.js",
    "piecar/assets/pc-built-in.svg","piecar/assets/usb-camera.svg","piecar/assets/pico/facefinder.bin",
    "piecar/assets/piecar-product.svg","piecar/raspi/commands.json","piecar/raspi/runtime.json",
    "protocol/robo_assets.py","protocol/robo_assets.cjs","piecar/raspi/assets.json",
    "piecar/assets/voice/off.wav",
    "piecar/raspi/direct_runtime.py",
    "piecar/raspi/core.py", "piecar/raspi/update.py", "piecar/raspi/direct_radio.py",
  ].map(name=>path.resolve(__dirname,"../../..",name)),
});
