AiDiy PieCar Wi-Fi Direct - DATA ONLY (not a bootable OS image).
Install the official Raspberry Pi OS separately.
Use matching AiDiy Robo 0.10.0 software on the PC and the Pi.
Copy every file in PIECAR-DIRECT into a dedicated folder on the Pi.
Keep commands.json, robo_protocol.py and direct_methods.py together with serve.py.
Open README.md for initial pairing and credentials. Then use start-direct.py
to wait and launch DHCP and the Direct server; do not start them separately.
The Bluetooth image is not for this version. No secrets or network configuration are included.
The dedicated SD setup provisions a per-PC update verification key. The signed
application combines device translators, direct_app.py and the display program on the PC. The fixed
ST7789V driver uses SPI0 CE0, BCM 17 and 25 on the Pi. See README.md for details.
