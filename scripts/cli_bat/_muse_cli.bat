@echo off
setlocal
cd /d "%~dp0../.."

title Muse Code
ECHO.
ECHO ============================================================
ECHO   Muse Code
ECHO   %~nx0
ECHO ============================================================

set "UPDATE="
set /p "UPDATE=update [N]/y: "
if /I "%UPDATE%"=="y" (
    ECHO Install/update Muse Code
    powershell -NoProfile -Command "irm https://dev.meta.ai/install.ps1 | iex"
    if errorlevel 1 goto INSTALL_FAILED
)

node "%~dp0muse-launch.mjs" %*
exit /b %ERRORLEVEL%

:INSTALL_FAILED
ECHO Muse Code installation failed.
endlocal & exit /b 1
