@echo off
title Smart Brand Fusion Launcher
echo Starting FastAPI Backend (Port 5000)...
start "SmartBrandFusion-Backend" cmd /k "cd /d %~dp0\backend && python main.py"
echo Starting Frontend Vite (Port 5173)...
start "SmartBrandFusion-Frontend" cmd /k "cd /d %~dp0\fontend && npm.cmd run dev"
echo Done! Open http://localhost:5173 in your browser.
