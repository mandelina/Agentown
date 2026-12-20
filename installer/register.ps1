# Per-user registration only. Do not start the installed app.
$ErrorActionPreference = 'Stop'
$edition = $env:AGENTOWN_EDITION
if ($edition -notin 'Personal','Standard') { throw 'Unexpected edition' }
$name = "Agentown $edition"
$programs = [Environment]::GetFolderPath('Programs')
$shortcut = Join-Path $programs "$name.lnk"
$key = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Agentown-$edition"
# Use only fixed product paths. User settings and sessions survive uninstall.
$remove = @'
$ErrorActionPreference='Stop';
$dir=Join-Path $env:LOCALAPPDATA 'Programs\Agentown-EDITION';
$file=Join-Path $dir 'Agentown.exe';
$link=Join-Path ([Environment]::GetFolderPath('Programs')) 'Agentown EDITION.lnk';
if (Test-Path -LiteralPath $file) {Remove-Item -LiteralPath $file};
if (Test-Path -LiteralPath $link) {Remove-Item -LiteralPath $link};
if ((Test-Path -LiteralPath $dir) -and !(Get-ChildItem -Force -LiteralPath $dir)) {[IO.Directory]::Delete($dir)};
Remove-Item -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Agentown-EDITION'
'@
$uninstall = '"'+$PSHOME+'\powershell.exe" -NoProfile -NonInteractive -Command "'+($remove.Replace('EDITION',$edition) -replace '[\r\n]+',' ')+'"'
$shell = New-Object -ComObject WScript.Shell
$link = $shell.CreateShortcut($shortcut)
$link.TargetPath = $env:AGENTOWN_TARGET
$link.WorkingDirectory = Split-Path -Parent $env:AGENTOWN_TARGET
$link.Save()
New-Item -Path $key -Force | Out-Null
$values = @{ DisplayName=$name; DisplayVersion=$env:AGENTOWN_VERSION; DisplayIcon=$env:AGENTOWN_TARGET; UninstallString=$uninstall }
foreach ($property in $values.Keys) {
    New-ItemProperty -Path $key -Name $property -Value $values[$property] -PropertyType String -Force | Out-Null
}
