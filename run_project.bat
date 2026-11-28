@echo off
chcp 65001 >nul
title SmartMealVN - Khởi Động Dự Án (Port 3000)
echo ====================================================================
echo          SMARTMEAL VN - KHỞI ĐỘNG SQL & LOCALHOST:3000
echo ====================================================================
echo.

:: 1. Khởi động dịch vụ SQL Server (Nếu chưa chạy)
echo [1/3] Đang kiểm tra và khởi động Microsoft SQL Server...
net start MSSQLSERVER 2>nul
if %errorlevel% neq 0 (
    net start "MSSQL$SQLEXPRESS" 2>nul
)
echo      -> Hoàn tất kiểm tra SQL Server.
echo.

:: 2. Khởi động Backend NestJS (Port 5000)
echo [2/3] Đang mở cửa sổ Backend NestJS API (Cổng 5000)...
start "SmartMealVN Backend API (Port 5000)" cmd /k "cd /d %~dp0backend && npm run start:dev"
echo      -> Backend API: http://localhost:5000/api
echo.

:: 3. Khởi động Frontend React Vite (Port 3000)
echo [3/3] Đang mở cửa sổ Frontend React (Cổng 3000)...
start "SmartMealVN Frontend (Port 3000)" cmd /k "cd /d %~dp0 && npm run dev"
echo      -> Frontend UI: http://localhost:3000
echo.

:: 4. Tự động mở trình duyệt đến localhost:3000
echo Đang mở trình duyệt web tại http://localhost:3000...
timeout /t 3 >nul
start http://localhost:3000

echo ====================================================================
echo  HỆ THỐNG ĐÃ ĐƯỢC BẬT THÀNH CÔNG!
echo  - Frontend Web App: http://localhost:3000
echo  - Backend API:     http://localhost:5000/api
echo ====================================================================
echo (Bạn có thể đóng cửa sổ này, 2 cửa sổ Backend và Frontend vẫn tiếp tục chạy ngầm)
pause
