; VidsDownloader Pro - Inno Setup Script
; Requiere compilar primero usando build_app.bat

[Setup]
AppName=VidsDownloader Pro
AppVersion=1.0
AppPublisher=NatWolf Studios
MinVersion=10.0
DefaultDirName={autopf}\VidsDownloader Pro
DefaultGroupName=VidsDownloader Pro
OutputDir=Output
OutputBaseFilename=Instalar_VidsDownloader
Compression=lzma2/ultra64
SolidCompression=yes
ArchitecturesInstallIn64BitMode=x64
DisableWelcomePage=no
SetupIconFile=compiler:SetupClassicIcon.ico

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
; Directorio principal de la aplicación compilada
Source: "dist\VidsDownloader\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\VidsDownloader Pro"; Filename: "{app}\VidsDownloader.exe"
Name: "{autodesktop}\VidsDownloader Pro"; Filename: "{app}\VidsDownloader.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\VidsDownloader.exe"; Description: "{cm:LaunchProgram,VidsDownloader Pro}"; Flags: nowait postinstall skipifsilent
