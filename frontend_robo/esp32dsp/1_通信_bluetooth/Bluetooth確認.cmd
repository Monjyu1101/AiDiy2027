@echo off
setlocal
node "%~dp0check.cjs"
set result=%errorlevel%
if /i not "%~1"=="--no-pause" pause
exit /b %result%
