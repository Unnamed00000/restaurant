@echo off
setlocal

cd /d "%~dp0"
set "PORT=3002"

set "NODE_EXE=C:\Users\Unnamed\AppData\Local\OpenAI\Codex\bin\node.exe"
if not exist "%NODE_EXE%" set "NODE_EXE=node"

echo Starting restaurant QR menu on http://127.0.0.1:%PORT%
echo.
echo Open these links:
echo   Client menu: http://127.0.0.1:%PORT%/menu?table=1
echo   Admin:       http://127.0.0.1:%PORT%/admin.html
echo   Waiter:      http://127.0.0.1:%PORT%/waiter.html
echo   Kitchen:     http://127.0.0.1:%PORT%/kitchen.html
echo   QR codes:    http://127.0.0.1:%PORT%/qr.html
echo.
echo Keep this window open while using the site.
echo Press Ctrl+C here to stop the site.
echo.

start "" "http://127.0.0.1:%PORT%/menu?table=1"
"%NODE_EXE%" server.js

pause
