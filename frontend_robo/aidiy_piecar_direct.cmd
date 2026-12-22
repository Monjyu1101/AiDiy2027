@echo off
setlocal DisableDelayedExpansion
node.exe "%~dp0piecar_direct\aidiy_piecar_direct\remote\launch.cjs" %*
exit /b %errorlevel%
