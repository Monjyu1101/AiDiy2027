@echo off
setlocal DisableDelayedExpansion
node.exe "%~dp0piecar_wifi\aidiy_piecar_wifi\remote\launch.cjs" %*
exit /b %errorlevel%
