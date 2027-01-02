@echo off
setlocal DisableDelayedExpansion
where node.exe >nul 2>nul
if errorlevel 1 (echo Node.js 24 is required. Run python "%~dp0..\..\_setup.py" --target tinybit & pause & exit /b 1)
node.exe "%~dp0..\aidiy_tinybit\remote\launch.cjs" %*
exit /b %errorlevel%
