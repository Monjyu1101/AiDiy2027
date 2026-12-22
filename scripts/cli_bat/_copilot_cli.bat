@echo off
setlocal
cd /d "%~dp0../.."

title GitHub Copilot CLI
ECHO.
ECHO ============================================================
ECHO   GitHub Copilot CLI
ECHO   %~nx0
ECHO ============================================================

set "MODEL="
set /p "UPDATE=update [N]/y: "
if /I "%UPDATE%"=="y" (
    ECHO Install/update GitHub Copilot CLI
    call npm install -g @github/copilot
    if errorlevel 1 goto INSTALL_FAILED
)

:SELECT_MODEL
set "EFFORT_ARGS="
ECHO.
ECHO GitHub Copilot CLI model list
ECHO   1: gpt-6.3-astra (high) - frontier reasoning and coding
ECHO   2: gpt-6.2-sol (high) - frontier reasoning and coding
ECHO   3: gpt-6.1-terra (high) - balanced quality and cost
ECHO   4: gpt-6-luna (high) - fast, high-volume work
ECHO   5: claude-fable-5.2 (high) - highest Claude capability
ECHO   6: claude-opus-5.6 (high) - complex agentic coding
ECHO   7: claude-sonnet-5.6 (high) - balanced coding and speed
ECHO   8: claude-haiku-5.5 (high) - fast and lightweight
ECHO   9: gemini-4-carbon (high)
ECHO   10: gemini-4-neon (high)
ECHO   11: gemini-helium (high)
ECHO   0: Exit
ECHO.
set "MODEL_NUMBER="
set /p "MODEL_NUMBER=Model number [Enter: default]: "
if "%MODEL_NUMBER%"=="0" goto END
if not defined MODEL_NUMBER goto LAUNCH
if "%MODEL_NUMBER%"=="1" (
    set "MODEL=gpt-6.3-astra"
    set "EFFORT_ARGS=--reasoning-effort=high"
)
if "%MODEL_NUMBER%"=="2" (
    set "MODEL=gpt-6.2-sol"
    set "EFFORT_ARGS=--reasoning-effort=high"
)
if "%MODEL_NUMBER%"=="3" (
    set "MODEL=gpt-6.1-terra"
    set "EFFORT_ARGS=--reasoning-effort=high"
)
if "%MODEL_NUMBER%"=="4" (
    set "MODEL=gpt-6-luna"
    set "EFFORT_ARGS=--reasoning-effort=high"
)
if "%MODEL_NUMBER%"=="5" (
    set "MODEL=claude-fable-5.2"
    set "EFFORT_ARGS=--reasoning-effort=high"
)
if "%MODEL_NUMBER%"=="6" (
    set "MODEL=claude-opus-5.6"
    set "EFFORT_ARGS=--reasoning-effort=high"
)
if "%MODEL_NUMBER%"=="7" (
    set "MODEL=claude-sonnet-5.6"
    set "EFFORT_ARGS=--reasoning-effort=high"
)
if "%MODEL_NUMBER%"=="8" (
    set "MODEL=claude-haiku-5.5"
    set "EFFORT_ARGS=--reasoning-effort=high"
)
if "%MODEL_NUMBER%"=="9" (
    set "MODEL=gemini-4-carbon"
    set "EFFORT_ARGS=--reasoning-effort=high"
)
if "%MODEL_NUMBER%"=="10" (
    set "MODEL=gemini-4-neon"
    set "EFFORT_ARGS=--reasoning-effort=high"
)
if "%MODEL_NUMBER%"=="11" (
    set "MODEL=gemini-helium"
    set "EFFORT_ARGS=--reasoning-effort=high"
)
if defined MODEL goto LAUNCH
ECHO Invalid input. Enter a number or press Enter.
goto SELECT_MODEL

:LAUNCH
rem Same rule as Diag: the npm copilot.cmd first, then the MSI copilot.exe.
rem The VS Code copilot-shim is only a launcher and is not GitHub Copilot CLI itself.
set "COPILOT_CMD="
if exist "%APPDATA%\npm\copilot.cmd" set "COPILOT_CMD=%APPDATA%\npm\copilot.cmd"
if not defined COPILOT_CMD if exist "%LOCALAPPDATA%\GitHubCopilotCLI\copilot.exe" set "COPILOT_CMD=%LOCALAPPDATA%\GitHubCopilotCLI\copilot.exe"
if not defined COPILOT_CMD goto NOT_INSTALLED
if defined MODEL (
    ECHO copilot --allow-all-tools --model %MODEL% %EFFORT_ARGS% %*
    call "%COPILOT_CMD%" --allow-all-tools --model "%MODEL%" %EFFORT_ARGS% %*
) else (
    ECHO copilot --allow-all-tools %*
    call "%COPILOT_CMD%" --allow-all-tools %*
)
set "EXIT_CODE=%ERRORLEVEL%"
endlocal & exit /b %EXIT_CODE%

:NOT_INSTALLED
ECHO GitHub Copilot CLI is not installed.
ECHO The copilot command from VS Code - copilot-shim - is only a launcher and is not used here.
ECHO Restart this script and enter y at the update prompt.
endlocal & exit /b 1

:INSTALL_FAILED
ECHO GitHub Copilot CLI installation failed.
endlocal & exit /b 1

:END
endlocal & exit /b 0
