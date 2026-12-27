@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 未检测到 Node.js，请先安装 Node 18 及以上版本。
  pause
  exit /b 1
)
echo 正在启动饷店前端（http://localhost:5173）...
start "饷店前端服务" cmd /k "node server.js"
timeout /t 2 >nul
start "" http://localhost:5173
exit /b 0