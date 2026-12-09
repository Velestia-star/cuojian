; ============================================================================
; 错笺 CuoJian —— Windows 安装包（NSIS 3）
;
; 由 scripts/build-desktop.mjs 调用：
;   1) npm run build                → dist/（Vite 产物）
;   2) electron-builder --win dir   → release/win-unpacked/（Electron 运行时 + app.asar）
;   3) makensis installer/cuojian.nsi → release/CuoJian-<version>-Setup.exe
;
; 构建期变量由 installer/generated-config.nsh 提供（脚本生成，不进仓库）：
;   APP_VERSION / APP_VERSION4 / PAYLOAD_DIR / OUT_FILE / ICON_FILE / APP_EXE
; ============================================================================

Unicode true

!include "generated-config.nsh"
!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "FileFunc.nsh"

; ---------------------------------------------------------------------------
; 产品信息（改这里即可换名字/发布者/主页）
; ---------------------------------------------------------------------------
!define PRODUCT_NAME        "错笺"
!define PRODUCT_FULL_NAME   "错笺 CuoJian"
!define PRODUCT_PUBLISHER   "Velestia-star"
!define PRODUCT_WEB_SITE    "https://github.com/Velestia-star/cuojian"
!define UNINST_KEY          "Software\Microsoft\Windows\CurrentVersion\Uninstall\错笺"
!define UNINST_EXE          "Uninstall 错笺.exe"

Name "${PRODUCT_FULL_NAME} ${APP_VERSION}"
OutFile "${OUT_FILE}"

; 按当前用户安装：不需要管理员权限，普通用户双击就能装完。
; 想装到 Program Files、对全机生效：把 RequestExecutionLevel 改成 admin，
; InstallDir 改成 "$PROGRAMFILES64\错笺"，并把下面所有 HKCU 换成 HKLM。
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\错笺"
InstallDirRegKey HKCU "${UNINST_KEY}" "InstallLocation"
BrandingText "${PRODUCT_FULL_NAME} ${APP_VERSION}"

ShowInstDetails show
ShowUninstDetails show
SetCompressor /SOLID lzma
SetCompressorDictSize 64
SetDatablockOptimize on
CRCCheck on
XPStyle on

; ---------------------------------------------------------------------------
; setup.exe 自身的文件属性：右键 → 属性 → 详细信息 能看到名称/版本/发布者
; ---------------------------------------------------------------------------
VIProductVersion "${APP_VERSION4}"
VIAddVersionKey /LANG=2052 "ProductName"     "${PRODUCT_FULL_NAME}"
VIAddVersionKey /LANG=2052 "FileDescription" "${PRODUCT_FULL_NAME} 安装程序"
VIAddVersionKey /LANG=2052 "CompanyName"     "${PRODUCT_PUBLISHER}"
VIAddVersionKey /LANG=2052 "LegalCopyright"  "Copyright © 2026 ${PRODUCT_PUBLISHER}"
VIAddVersionKey /LANG=2052 "FileVersion"     "${APP_VERSION}"
VIAddVersionKey /LANG=2052 "ProductVersion"  "${APP_VERSION}"

; ---------------------------------------------------------------------------
; 安装向导外观与文案
; ---------------------------------------------------------------------------
!define MUI_ICON   "${ICON_FILE}"
!define MUI_UNICON "${ICON_FILE}"
!define MUI_ABORTWARNING

!define MUI_WELCOMEPAGE_TITLE "欢迎安装 ${PRODUCT_FULL_NAME}"
!define MUI_WELCOMEPAGE_TEXT "安装程序会把 ${PRODUCT_FULL_NAME} ${APP_VERSION} 装到你的电脑上。$\r$\n$\r$\n错笺是本地优先的错题本：数据只存在本机，不联网、无账号。$\r$\n$\r$\n点击「下一步」继续。"

!define MUI_DIRECTORYPAGE_TEXT_TOP "请选择安装位置。默认装在当前用户目录下，不需要管理员权限。"

!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP_EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "立即运行 ${PRODUCT_NAME}"
!define MUI_FINISHPAGE_LINK "打开项目主页"
!define MUI_FINISHPAGE_LINK_LOCATION "${PRODUCT_WEB_SITE}"

!define MUI_UNCONFIRMPAGE_TEXT_TOP "将卸载 ${PRODUCT_FULL_NAME}。$\r$\n$\r$\n你的题库数据保存在 %APPDATA%\CuoJian，卸载不会删除它；需要彻底清理时请手动删除该目录。"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "SimpChinese"

; ---------------------------------------------------------------------------
; 安装前检查：程序正在运行时文件会被占用，先让用户退出，避免装到一半失败
; ---------------------------------------------------------------------------
Function .onInit
  ${If} ${FileExists} "$INSTDIR\${APP_EXE}"
    ClearErrors
    FileOpen $0 "$INSTDIR\${APP_EXE}" a
    ${If} ${Errors}
      ${IfNot} ${Silent}
        MessageBox MB_OK|MB_ICONSTOP "${PRODUCT_NAME} 正在运行，请先退出程序，再重新安装/升级。"
      ${EndIf}
      Abort
    ${Else}
      FileClose $0
    ${EndIf}
  ${EndIf}
FunctionEnd

; ---------------------------------------------------------------------------
; 安装
; ---------------------------------------------------------------------------
Section "安装" SEC_INSTALL
  SectionIn RO
  SetShellVarContext current
  SetOutPath "$INSTDIR"

  ; Electron 运行时 + app.asar 全在这里，装完不依赖浏览器/WebView2/任何环境
  File /r "${PAYLOAD_DIR}\*.*"

  WriteUninstaller "$INSTDIR\${UNINST_EXE}"

  CreateShortCut "$SMPROGRAMS\${PRODUCT_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_EXE}" 0
  CreateShortCut "$DESKTOP\${PRODUCT_NAME}.lnk"   "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_EXE}" 0

  ; 控制面板「应用和功能」里的条目（HKCU = 只对当前用户可见）
  WriteRegStr   HKCU "${UNINST_KEY}" "DisplayName"          "${PRODUCT_FULL_NAME}"
  WriteRegStr   HKCU "${UNINST_KEY}" "DisplayVersion"       "${APP_VERSION}"
  WriteRegStr   HKCU "${UNINST_KEY}" "Publisher"            "${PRODUCT_PUBLISHER}"
  WriteRegStr   HKCU "${UNINST_KEY}" "DisplayIcon"          "$INSTDIR\${APP_EXE},0"
  WriteRegStr   HKCU "${UNINST_KEY}" "InstallLocation"      "$INSTDIR"
  WriteRegStr   HKCU "${UNINST_KEY}" "UninstallString"      '"$INSTDIR\${UNINST_EXE}"'
  WriteRegStr   HKCU "${UNINST_KEY}" "QuietUninstallString" '"$INSTDIR\${UNINST_EXE}" /S'
  WriteRegStr   HKCU "${UNINST_KEY}" "URLInfoAbout"         "${PRODUCT_WEB_SITE}"
  WriteRegStr   HKCU "${UNINST_KEY}" "HelpLink"             "${PRODUCT_WEB_SITE}"
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoRepair" 1

  ; 「应用和功能」里显示的占用大小（KB）
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKCU "${UNINST_KEY}" "EstimatedSize" $0
SectionEnd

; ---------------------------------------------------------------------------
; 卸载：删快捷方式、注册表项与整个安装目录；用户数据（%APPDATA%\CuoJian）保留
; ---------------------------------------------------------------------------
Section "Uninstall"
  SetShellVarContext current

  Delete "$DESKTOP\${PRODUCT_NAME}.lnk"
  Delete "$SMPROGRAMS\${PRODUCT_NAME}.lnk"
  DeleteRegKey HKCU "${UNINST_KEY}"

  RMDir /r "$INSTDIR"
SectionEnd
