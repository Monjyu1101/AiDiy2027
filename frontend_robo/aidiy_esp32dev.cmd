@echo off
setlocal DisableDelayedExpansion
where node.exe >nul 2>nul
if errorlevel 1 (echo Node.js 24 is required. Run python _setup.py --target esp32dev & exit /b 1)
node.exe "%~dp0esp32dev\aidiy_esp32dev\remote\launch.cjs" %*
exit /b %errorlevel%
