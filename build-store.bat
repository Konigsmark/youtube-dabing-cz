@echo off
chcp 65001 >nul
cd /d "%~dp0"
where python >nul 2>nul && ( python build-store.py & goto :done )
where py >nul 2>nul && ( py build-store.py & goto :done )
echo Nenalezen Python. Nainstaluj Python 3 z https://python.org a spust znovu.
:done
echo.
pause
