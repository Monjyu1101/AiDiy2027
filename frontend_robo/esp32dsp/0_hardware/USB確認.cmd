@echo off
setlocal
set "runner=%~dp0..\.esp32dsp\venv\Scripts\python.exe"
if not exist "%runner%" (
  echo Run python _setup.py --target esp32dsp in frontend_robo.
  if /i not "%~1"=="--no-pause" pause
  exit /b 1
)
"%runner%" -I -B -X utf8 "%~dp0..\usb_transfer.py" diagnose
set result=%errorlevel%
if /i not "%~1"=="--no-pause" pause
exit /b %result%
