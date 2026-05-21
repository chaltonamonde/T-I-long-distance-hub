@echo off
set PORT=5500
echo Starting local web server for long-distance-hub...
echo.
echo Open this site on your computer at: http://localhost:%PORT%/
echo Then use your phone on the same Wi-Fi network with your PC's IP address:
echo http://<YOUR-PC-IP>:%PORT%/
echo.
echo Current Wi-Fi IP address details:
ipconfig | findstr /i "IPv4"
echo.
echo If port %PORT% is already in use, close VS Code Live Server or stop the other server first.
echo.
start "" "http://localhost:%PORT%/index.html"
python -m http.server %PORT% --bind 0.0.0.0
pause
