@echo off
rem Starts the game. The server runs hidden and opens the game window.
start "" /min powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0server.ps1"
