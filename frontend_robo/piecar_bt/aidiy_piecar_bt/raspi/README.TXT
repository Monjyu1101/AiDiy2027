AiDiy PieCar BT — experimental Raspberry Pi payload (not a bootable image)

Read ../README.md in the repository for the current guide. This FAT32 image is a
data volume. Use the official Raspberry Pi OS separately. Do not flash this image
over an OS SD card. Autonomous drive and video streaming are not included. --camera enables one
Up to 160x100 color BLE live preview; 192x120 paged stills as fallback.
Video and driving run independently. Motion still requires current control signals.
For the optional DIANN ST7789V display, enable SPI0 and add --lcd. Use the OS
lgpio and gpiozero packages with SPI group access. See piecar/0_hardware.

Start with the motor power disconnected. Run python3 piecar_check.py for read-only
diagnostics. With BlueZ available and the runtime requirements installed in a Pi
virtual environment, run piecar_ble.py --pairing before pairing in the host OS.
Stop it after pairing and mark that PC trusted using BlueZ on the Pi. Then start
piecar_ble.py --peer <PC Bluetooth address> (mock motor by default). Start the PC
Electron remote with aidiy_piecar_bt. The device name is "AiDiy PieCar BT".
Pause the camera preview before driving. Arrow keys (or WASD) move or turn;
Q/E spin left/right in place. Space or Esc stops. Each move is a timed step. With current PC and Pi programs, choose PWM speed 1–3 and 1–5
steps. Each step lasts up to 200 ms, with a stop before the next step. Older
software uses a single low-speed step up to 250 ms. The kit uses DC gear
motors; the step count does not measure distance or angle.

Only OSOYOO V4.0 Model X + PWM HAT V1.0 is mapped for physical control. Check
the actual HAT, wiring and GPIO voltages first; keep the wheels off the ground
during initial checks. Sensors can be enabled separately with --sensors osoyoo-v4.
Only after verification use --drive osoyoo-v4 together with --sensors osoyoo-v4.
A software 2 cm threshold is not a physical guarantee or an emergency stop.

Optional camera pan: see the repository guide for --camera-pan-us and
--camera-pan-mount. These are only for a verified PWM15 camera servo with
calibrated endpoints. Never use a distance sensor that turns with the camera.
Camera-only mounting is not supported for physical drive.
