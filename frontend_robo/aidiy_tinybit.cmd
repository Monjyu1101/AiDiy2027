@echo off
setlocal DisableDelayedExpansion
where node.exe >nul 2>nul
if errorlevel 1 (echo Node.js 24 is required. Run python _setup.py & pause & exit /b 1)
node.exe "%~dp0tinybit_plus\aidiy_tinybit\remote\launch.cjs" %*
if errorlevel 1 (pause & exit /b 1)
exit /b 0
