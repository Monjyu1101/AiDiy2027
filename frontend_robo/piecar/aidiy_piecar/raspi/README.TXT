AiDiy PieCar — experimental Raspberry Pi payload (not a bootable image)

Read ../README.md in the repository for the current guide. This FAT32 image is a
data volume. Use the official Raspberry Pi OS separately. Do not flash this image
over an OS SD card. Autonomous drive and video streaming are not included. --camera enables one
640x400 color JPEG per capture request, with paged BLE transfer and PC preview.

Start with the motor power disconnected. Run python3 piecar_check.py for read-only
diagnostics. With BlueZ available and the runtime requirements installed in a Pi
virtual environment, run piecar_ble.py --pairing before pairing in the host OS.
Stop it after pairing and mark that PC trusted using BlueZ on the Pi. Then start
piecar_ble.py --peer <PC Bluetooth address> (mock motor by default). Start the PC
Electron remote with aidiy_piecar. The device name is "AiDiy PieCar".
Pause the camera preview before driving. Arrow keys (or WASD) move or turn;
Q/E spin left/right in place. Space or Esc stops. Every move is a single
low-speed step (up to 250 ms). The PC and Pi programs must both be updated
for the new steering controls. Older Pi programs still support spins.

Only OSOYOO V4.0 Model X + PWM HAT V1.0 is mapped for physical control. Check
the actual HAT, wiring and GPIO voltages first; keep the wheels off the ground
during initial checks. Sensors can be enabled separately with --sensors osoyoo-v4.
Only after verification use --drive osoyoo-v4 together with --sensors osoyoo-v4.
A software 2 cm threshold is not a physical guarantee or an emergency stop.
