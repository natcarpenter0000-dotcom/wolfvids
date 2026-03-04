@echo off
echo ==============================================
echo Instalando herramientas para compilar...
echo ==============================================
pip install -r requirements.txt

echo.
echo ==============================================
echo Compilando aplicacion a .exe con PyInstaller..
echo ==============================================
:: Se incluye la carpeta templates/ y static/ adentro del EXE
pyinstaller --noconfirm --onedir --windowed --name "VidsDownloader" --add-data "templates;templates/" --add-data "static;static/"  "app.py"

echo.
echo ==============================================
echo COMPILACION TERMINADA
echo Tu programa ahora vive en la carpeta "dist\VidsDownloader"
echo Para crear el instalador, abre "Installer.iss" con Inno Setup y dale a Compile!
echo ==============================================
pause
