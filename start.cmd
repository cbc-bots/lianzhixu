@echo off
cd /d "%~dp0"
start "" /min node service.cjs
timeout /t 1 >nul
start "" http://127.0.0.1:5180/
