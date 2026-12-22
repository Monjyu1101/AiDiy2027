@echo off
cd /d "%~dp0"
python -B -X utf8 "%~dp0tinybit_plus.py"
if errorlevel 1 pause
