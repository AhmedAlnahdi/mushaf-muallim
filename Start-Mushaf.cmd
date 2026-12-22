@echo off
cd /d "%~dp0standalone"
call npm ci --no-audit --no-fund && call npm run deploy
pause
