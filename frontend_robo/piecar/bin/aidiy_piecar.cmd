@echo off
setlocal DisableDelayedExpansion
node.exe "%~dp0..\aidiy_piecar\remote\launch.cjs" %*
exit /b %errorlevel%
