@echo off
chcp 65001 >nul
title CryoVerse — National Polar Science Portal of India
echo ===================================================================
echo ❄️ CryoVerse: National Polar Science Portal of India
echo Operated under NCPOR / Ministry of Earth Sciences (MoES)
echo ===================================================================
echo.
echo Starting CryoVerse Server on port 8080...
echo Access locally: http://localhost:8080
echo Access on Wi-Fi: http://10.238.156.201:8080
echo.
python server.py
pause
