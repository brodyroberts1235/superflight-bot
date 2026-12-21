@echo off
rem Double-click: checks every file for personal / secret info, then uploads to the private GitHub repo.
cd /d "%~dp0"
python publish.py
pause
