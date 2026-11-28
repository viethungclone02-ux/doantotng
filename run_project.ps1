# SmartMealVN - Script khởi động nhanh (Port 3000)
Write-Host "====================================================================" -ForegroundColor Cyan
Write-Host "          SMARTMEAL VN - KHỞI ĐỘNG SQL & LOCALHOST:3000             " -ForegroundColor Yellow
Write-Host "====================================================================" -ForegroundColor Cyan
Write-Host ""

# 1. Bật dịch vụ SQL Server
Write-Host "[1/3] Đang kiểm tra và kích hoạt dịch vụ SQL Server..." -ForegroundColor Green
try {
    Start-Service -Name MSSQLSERVER -ErrorAction SilentlyContinue
} catch {}
try {
    Start-Service -Name 'MSSQL$SQLEXPRESS' -ErrorAction SilentlyContinue
} catch {}

# 2. Khởi động Backend NestJS
Write-Host "[2/3] Đang khởi động Backend NestJS (http://localhost:5000/api)..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot/backend'; npm run start:dev"

# 3. Khởi động Frontend Vite (Port 3000)
Write-Host "[3/3] Đang khởi động Frontend React Vite (http://localhost:3000)..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot'; npm run dev"

# 4. Mở trình duyệt
Start-Sleep -Seconds 3
Start-Process "http://localhost:3000"

Write-Host "====================================================================" -ForegroundColor Cyan
Write-Host " Hoàn tất! Đã mở trình duyệt tại: http://localhost:3000" -ForegroundColor Green
Write-Host "====================================================================" -ForegroundColor Cyan
