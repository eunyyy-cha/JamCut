; 탐색기에서 영상·음원 파일을 우클릭하면 "JamCut으로 열기"가 나오도록 등록한다.
; 기본 연결 프로그램은 바꾸지 않는다. 확장자 목록은 src/main/launch-file.ts와 맞춘다.
; SHCTX: 현재 사용자 설치면 HKCU, 모든 사용자 설치면 HKLM

!macro jamcutAddVerb EXT
  WriteRegStr SHCTX "Software\Classes\SystemFileAssociations\${EXT}\shell\JamCut" "" "JamCut으로 열기"
  WriteRegStr SHCTX "Software\Classes\SystemFileAssociations\${EXT}\shell\JamCut" "Icon" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}",0'
  WriteRegStr SHCTX "Software\Classes\SystemFileAssociations\${EXT}\shell\JamCut" "MultiSelectModel" "Single"
  WriteRegStr SHCTX "Software\Classes\SystemFileAssociations\${EXT}\shell\JamCut\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" "%1"'
!macroend

!macro jamcutRemoveVerb EXT
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\${EXT}\shell\JamCut"
!macroend

!macro customInstall
  !insertmacro jamcutAddVerb ".mp4"
  !insertmacro jamcutAddVerb ".mov"
  !insertmacro jamcutAddVerb ".avi"
  !insertmacro jamcutAddVerb ".mkv"
  !insertmacro jamcutAddVerb ".mp3"
  !insertmacro jamcutAddVerb ".wav"
!macroend

!macro customUnInstall
  !insertmacro jamcutRemoveVerb ".mp4"
  !insertmacro jamcutRemoveVerb ".mov"
  !insertmacro jamcutRemoveVerb ".avi"
  !insertmacro jamcutRemoveVerb ".mkv"
  !insertmacro jamcutRemoveVerb ".mp3"
  !insertmacro jamcutRemoveVerb ".wav"
!macroend
