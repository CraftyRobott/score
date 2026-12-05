@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Install Node.js 22 LTS from https://nodejs.org/
  pause
  exit /b 1
)
if not exist "node_modules" (
  echo Installing College Scores and Menu Studio dependencies...
  call npm.cmd install
  if errorlevel 1 (
    echo Dependency installation failed.
    pause
    exit /b 1
  )
)
echo Starting Menu Studio at http://localhost:4174
start "" "http://localhost:4174"
call npm.cmd run dev:studio
