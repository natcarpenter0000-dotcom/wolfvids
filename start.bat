@echo off
echo Instalando dependencias necesarias...
pip install -r requirements.txt
echo.
echo Iniciando VidsDownloader Pro...
start http://127.0.0.1:5000
python app.py
pause
