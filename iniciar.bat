@echo off
cd /d "%~dp0"
if not exist node_modules call npm install --omit=dev
start "" cmd /c "timeout /t 3 >nul & start http://localhost:3000"
call npm start
pause
