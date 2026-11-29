@echo off
title Balaji Garments Management System
cls
echo =========================================================
echo    BALAJI GARMENTS BUSINESS MANAGEMENT SYSTEM
echo =========================================================
echo.

where node >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Node.js is not found on your system!
    echo Please install Node.js from https://nodejs.org/
    echo.
    pause
    exit /b 1
)

if not exist ".env" (
    echo [SETUP] Creating .env file from .env.example...
    copy .env.example .env >nul
)

if not exist "node_modules" (
    echo [SETUP] Installing required dependencies...
    call npm install
)

if not exist "backend\storage\balaji_garments.sqlite" (
    echo [SETUP] Initializing database and default owner account...
    call node backend\database\seed.js
)

echo.
echo Starting Balaji Garments Server...
echo =========================================================
node server.js
pause
