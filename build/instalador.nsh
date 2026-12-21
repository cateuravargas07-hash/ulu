; Ulu · añadidos al instalador NSIS de electron-builder (scripts/empaquetar.js).
;
; El .exe es el electron.exe sin modificar (signAndEditExecutable: false): Windows lo reconoce y Smart App
; Control lo deja arrancar. Por eso su icono es el de Electron, y los accesos directos se rehacen aquí con
; el del búho (resources\icono.ico) justo después de que electron-builder los cree.
!macro customInstall
  ${if} ${FileExists} "$newStartMenuLink"
    CreateShortCut "$newStartMenuLink" "$appExe" "" "$INSTDIR\resources\icono.ico" 0 "" "" "${APP_DESCRIPTION}"
    ClearErrors
    WinShell::SetLnkAUMI "$newStartMenuLink" "${APP_ID}"
  ${endIf}
  ${ifNot} ${isNoDesktopShortcut}
  ${andIf} ${FileExists} "$newDesktopLink"
    CreateShortCut "$newDesktopLink" "$appExe" "" "$INSTDIR\resources\icono.ico" 0 "" "" "${APP_DESCRIPTION}"
    ClearErrors
    WinShell::SetLnkAUMI "$newDesktopLink" "${APP_ID}"
  ${endIf}
!macroend

; Al desinstalar se quita "Abrir con Windows" (lo escribe la app con setLoginItemSettings): si no, quedaría
; una entrada de inicio apuntando a un .exe que ya no existe. Electron la nombra con el AppUserModelId
; (el actual y el de cuando se llamaba «Descansa la Vista»).
!macro customUnInstall
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.adrian.ulu"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.adrian.descansa-vista"
!macroend
