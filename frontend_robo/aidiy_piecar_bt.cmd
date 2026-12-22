@echo off
setlocal DisableDelayedExpansion
where node.exe >nul 2>nul
if errorlevel 1 (echo Node.js 24 is required. Run python _setup.py & pause & exit /b 1)
node.exe "%~dp0piecar_bt\aidiy_piecar_bt\remote\launch.cjs" %*
exit /b %errorlevel%
