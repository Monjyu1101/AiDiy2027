@echo off
setlocal DisableDelayedExpansion
title AiDiy Gemini CLI
node "%~dp0gemini-menu.mjs" %*
exit /b %errorlevel%
