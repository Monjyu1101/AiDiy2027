@echo off
setlocal DisableDelayedExpansion
node.exe "%~dp0piecar\aidiy_piecar\remote\launch.cjs" %*
exit /b %errorlevel%
