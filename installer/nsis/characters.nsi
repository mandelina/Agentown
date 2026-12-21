Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
Name "Agentown Personal"
OutFile "..\..\dist\Agentown-Personal-Windows-x64-Chiikawa-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\Agentown-Personal"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetOverwrite on
VIProductVersion "0.16.0.0"
VIAddVersionKey "ProductName" "Agentown Personal"
VIAddVersionKey "FileDescription" "Agentown Personal Windows x64 Setup"
VIAddVersionKey "FileVersion" "0.16.0"
VIAddVersionKey "ProductVersion" "0.16.0"
VIAddVersionKey "LegalCopyright" "Agentown"
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Agentown-Personal"
!define MUI_ICON "chiikawa.ico"
!define MUI_UNICON "hachiware.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "wizard.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_BITMAP "header.bmp"
!define MUI_HEADERIMAGE_UNBITMAP "header.bmp"
!define MUI_WELCOMEPAGE_TITLE "Agentown Personal 설치"
!define MUI_WELCOMEPAGE_TEXT "현재 사용자 계정에 Agentown Personal을 설치합니다.$\r$\n$\r$\n기존 버전이 실행 중이면 종료한 후 계속해 주세요. 설정과 대화 기록은 유지됩니다.$\r$\n$\r$\n설치 후 시작 메뉴에서 Agentown Personal을 실행하세요."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Korean"
Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "64비트 Windows에서 설치해 주세요."
    Abort
  ${EndIf}
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\Agentown-Personal"
FunctionEnd
Section
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  File "Agentown.exe"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Agentown Personal.lnk" "$INSTDIR\Agentown.exe" "" "$INSTDIR\Agentown.exe" 0
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "Agentown Personal"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "0.16.0"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\Agentown.exe"
  WriteRegStr HKCU "${UNKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UNKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNKEY}" "NoRepair" 1
SectionEnd
Section "Uninstall"
  SetShellVarContext current
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\Agentown-Personal"
  Delete "$INSTDIR\Agentown.exe"
  IfFileExists "$INSTDIR\Agentown.exe" 0 +3
    MessageBox MB_ICONSTOP "Agentown을 종료한 후 다시 시도해 주세요." /SD IDOK
    Abort
  Delete "$SMPROGRAMS\Agentown Personal.lnk"
  DeleteRegKey HKCU "${UNKEY}"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
