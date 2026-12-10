; ============================================================================
; 错笺 CuoJian —— Windows 安装包（NSIS 3 · 极简单页）
;
; 视觉：莫奈暖纸背景 + 中央象牙白面板 + 陶土印章/一键安装，克制到只剩必要元素。
; 交互：无标题栏；左上品牌、右上最小化/关闭；中央图标 + 一键安装。
;       底部只保留 MIT 许可证勾选和「自定义安装」；安装时同一位置变为进度条。
;
; 由 scripts/build-desktop.mjs 调用：
;   1) npm run build                → dist/
;   2) electron-builder --win dir   → release/win-unpacked/
;   3) makensis installer/cuojian.nsi → release/CuoJian-<version>-Setup.exe
;
; 构建期变量：
;   generated-config.nsh   APP_VERSION / APP_VERSION4 / PAYLOAD_DIR / OUT_FILE / ICON_FILE / APP_EXE
;   generated-payload.nsh  INSTALL_PAYLOAD 宏 + 总字节数 + 百分比除数
; ============================================================================

Unicode true

!include "generated-config.nsh"
!include "generated-payload.nsh"
!include "nsDialogs.nsh"
!include "LogicLib.nsh"
!include "WinMessages.nsh"
!include "FileFunc.nsh"

; ---------------------------------------------------------------------------
; 产品信息
; ---------------------------------------------------------------------------
!define PRODUCT_NAME        "错笺"
!define PRODUCT_FULL_NAME   "错笺 CuoJian"
!define PRODUCT_PUBLISHER   "Velestia-star"
!define PRODUCT_WEB_SITE    "https://github.com/Velestia-star/cuojian"
!define PRODUCT_LICENSE_URL "https://github.com/Velestia-star/cuojian/blob/main/LICENSE"
!define UNINST_KEY          "Software\Microsoft\Windows\CurrentVersion\Uninstall\错笺"
!define UNINST_EXE          "Uninstall 错笺.exe"

; ---------------------------------------------------------------------------
; RGB 色值（SetCtlColors 用 RGB；进度条消息用 COLORREF/BGR）
; ---------------------------------------------------------------------------
!define COLOR_TOP           0xF7F2E8
!define COLOR_PANEL         0xFFFDF8
!define COLOR_INK           0x141413
!define COLOR_MUTED         0x736D63
!define COLOR_FAINT         0xA49C8F
!define COLOR_ACCENT        0xD97757
!define COLOR_PROGRESS_BAR  0x5777D9
!define COLOR_PROGRESS_BG   0xD6E1E7

Name "${PRODUCT_FULL_NAME} ${APP_VERSION}"
OutFile "${OUT_FILE}"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\错笺"
InstallDirRegKey HKCU "${UNINST_KEY}" "InstallLocation"

ShowInstDetails nevershow
ShowUninstDetails show
SetCompressor /SOLID lzma
SetCompressorDictSize 64
SetDatablockOptimize on
CRCCheck on
XPStyle on

Icon "${ICON_FILE}"
UninstallIcon "${ICON_FILE}"
WindowIcon on
BGGradient 0xE8F2F7 0xE8F2F7

; ---------------------------------------------------------------------------
; setup.exe 文件属性
; ---------------------------------------------------------------------------
VIProductVersion "${APP_VERSION4}"
VIAddVersionKey /LANG=2052 "ProductName"     "${PRODUCT_FULL_NAME}"
VIAddVersionKey /LANG=2052 "FileDescription" "${PRODUCT_FULL_NAME} 安装程序"
VIAddVersionKey /LANG=2052 "CompanyName"     "${PRODUCT_PUBLISHER}"
VIAddVersionKey /LANG=2052 "LegalCopyright"  "Copyright © 2026 ${PRODUCT_PUBLISHER}"
VIAddVersionKey /LANG=2052 "FileVersion"     "${APP_VERSION}"
VIAddVersionKey /LANG=2052 "ProductVersion"  "${APP_VERSION}"

; ---------------------------------------------------------------------------
; 页面：一个自定义空白窗口；Page instfiles 只为静默安装保留 Section 执行路径
; ---------------------------------------------------------------------------
Page custom InstallerPageCreate InstallerPageLeave
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles

UninstallText "将卸载 ${PRODUCT_FULL_NAME}。$\r$\n$\r$\n你的题库数据保存在 %APPDATA%\CuoJian，卸载不会删除它。"

; ---------------------------------------------------------------------------
; 全局量
; ---------------------------------------------------------------------------
Var hDialog
Var hBg
Var hBgImage
Var hBrand
Var hMin
Var hMinImg
Var hClose
Var hCloseImg
Var hIcon
Var hIconImg
Var hInstallBtn
Var hInstallImg
Var hCustomImg
Var hDoneBtn
Var hDoneImg
Var hAgree
Var hCustom
Var hPathInfo
Var hProgress
Var hPercent
Var hFontBrand
Var hFontBody
Var hFontSmall
Var hFontMono
Var hFontChrome
Var INSTALL_DONE
Var BYTES_DONE

; ---------------------------------------------------------------------------
; 标签工具
; ---------------------------------------------------------------------------
!macro LABEL VAR X Y W H TEXT FONT COLOR BGCOLOR
  ${NSD_CreateLabel} ${X} ${Y} ${W} ${H} "${TEXT}"
  Pop ${VAR}
  SendMessage ${VAR} ${WM_SETFONT} ${FONT} 1
  SetCtlColors ${VAR} ${COLOR} ${BGCOLOR}
!macroend

; ---------------------------------------------------------------------------
; 初始化
; ---------------------------------------------------------------------------
Function .onInit
  SetShellVarContext current
  StrCpy $INSTALL_DONE "0"
  StrCpy $BYTES_DONE "0"

  ; 程序正在运行时文件会被占用，先让用户退出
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

; 单页安装器从不离开页面；完成/关闭都由自定义按钮 Quit
Function InstallerPageLeave
  Abort
FunctionEnd

; ---------------------------------------------------------------------------
; UI 创建
; ---------------------------------------------------------------------------
Function InstallerPageCreate
  InitPluginsDir
  SetOutPath "$PLUGINSDIR"
  File "assets\bg.bmp"
  File "assets\icon.bmp"
  File "assets\btn-install.bmp"
  File "assets\btn-done.bmp"
  File "assets\chrome-min.bmp"
  File "assets\chrome-close.bmp"
  File "assets\custom.bmp"

  nsDialogs::Create 1018
  Pop $hDialog

  ; 隐藏 NSIS 自带底部按钮
  GetDlgItem $0 $HWNDPARENT 1
  ShowWindow $0 ${SW_HIDE}
  GetDlgItem $0 $HWNDPARENT 2
  ShowWindow $0 ${SW_HIDE}
  GetDlgItem $0 $HWNDPARENT 3
  ShowWindow $0 ${SW_HIDE}

  ; 去掉标题栏和边框，变成一个 800×400 的自绘窗口
  System::Call 'user32::GetWindowLong(p $HWNDPARENT, i -16)i.r0'
  IntOp $0 $0 & 0xFF30FFFF
  System::Call 'user32::SetWindowLong(p $HWNDPARENT, i -16, i $0)'

  System::Call 'user32::GetSystemMetrics(i 0)i.r0'
  System::Call 'user32::GetSystemMetrics(i 1)i.r1'
  IntOp $2 $0 - 800
  IntOp $2 $2 / 2
  IntOp $3 $1 - 400
  IntOp $3 $3 / 2
  System::Call 'user32::SetWindowPos(p $HWNDPARENT, p 0, i $2, i $3, i 800, i 400, i 0x0034)'
  System::Call 'user32::SetWindowPos(p $hDialog, p 0, i 0, i 0, i 800, i 400, i 0x0004)'
  SendMessage $HWNDPARENT ${WM_SETTEXT} 0 "STR:${PRODUCT_FULL_NAME} ${APP_VERSION} 安装"
  SetCtlColors $hDialog ${COLOR_INK} ${COLOR_TOP}

  ; Windows 11 圆角（系统不支持时静默忽略）
  System::Call 'dwmapi::DwmSetWindowAttribute(p $HWNDPARENT, i 33, *i 2, i 4)'

  ; 字体
  CreateFont $hFontBrand "SimSun" 13 600
  CreateFont $hFontBody "Microsoft YaHei UI" 9 400
  CreateFont $hFontSmall "Microsoft YaHei UI" 8 400
  CreateFont $hFontMono "Consolas" 8 400
  CreateFont $hFontChrome "Segoe UI" 12 400

  ; 背景
  ${NSD_CreateBitmap} 0 0 800 400 ""
  Pop $hBg
  ${NSD_SetStretchedImage} $hBg "$PLUGINSDIR\bg.bmp" $hBgImage

  ; 顶部：品牌 + 最小化 + 关闭（图标使用可点击位图，避免静态文字标签不触发点击）
  !insertmacro LABEL $hBrand 24 13 100 20 "错笺" $hFontBrand ${COLOR_INK} ${COLOR_TOP}
  ${NSD_CreateBitmap} 724 8 28 28 ""
  Pop $hMin
  ${NSD_SetStretchedImage} $hMin "$PLUGINSDIR\chrome-min.bmp" $hMinImg
  ${NSD_OnClick} $hMin OnMinClick
  ${NSD_CreateBitmap} 760 8 28 28 ""
  Pop $hClose
  ${NSD_SetStretchedImage} $hClose "$PLUGINSDIR\chrome-close.bmp" $hCloseImg
  ${NSD_OnClick} $hClose OnCloseClick

  ; 中央：印章图标 + 一键安装
  ${NSD_CreateBitmap} 360 88 80 80 ""
  Pop $hIcon
  ${NSD_SetStretchedImage} $hIcon "$PLUGINSDIR\icon.bmp" $hIconImg

  ${NSD_CreateBitmap} 310 204 180 46 ""
  Pop $hInstallBtn
  ${NSD_SetStretchedImage} $hInstallBtn "$PLUGINSDIR\btn-install.bmp" $hInstallImg
  ${NSD_OnClick} $hInstallBtn OnInstallClick

  ; 底部：许可证 + 自定义安装
  ${NSD_CreateCheckBox} 124 300 420 20 "阅读并同意《MIT 许可证》"
  Pop $hAgree
  SendMessage $hAgree ${WM_SETFONT} $hFontSmall 1
  SetCtlColors $hAgree ${COLOR_MUTED} ${COLOR_PANEL}
  ${NSD_Uncheck} $hAgree

  ${NSD_CreateBitmap} 566 298 110 24 ""
  Pop $hCustom
  ${NSD_SetStretchedImage} $hCustom "$PLUGINSDIR\custom.bmp" $hCustomImg
  ${NSD_OnClick} $hCustom OnCustomClick

  ; 自定义路径的轻提示，默认隐藏
  !insertmacro LABEL $hPathInfo 310 268 180 14 "" $hFontMono ${COLOR_FAINT} ${COLOR_PANEL}
  ShowWindow $hPathInfo ${SW_HIDE}

  ; 进度条与百分比，默认隐藏
  ${NSD_CreateProgressBar} 310 222 180 10
  Pop $hProgress
  SendMessage $hProgress ${PBM_SETRANGE32} 0 100
  SendMessage $hProgress ${PBM_SETBARCOLOR} 0 ${COLOR_PROGRESS_BAR}
  SendMessage $hProgress ${PBM_SETBKCOLOR} 0 ${COLOR_PROGRESS_BG}
  ShowWindow $hProgress ${SW_HIDE}

  nsDialogs::CreateControl "STATIC" "0x54000001" "0" 310 238 180 18 ""
  Pop $hPercent
  SendMessage $hPercent ${WM_SETFONT} $hFontMono 1
  SetCtlColors $hPercent ${COLOR_MUTED} ${COLOR_PANEL}
  ShowWindow $hPercent ${SW_HIDE}

  ; 完成按钮不预先创建：安装结束后再创建，确保点击事件和安装按钮一样生效

  ; 背景压到底层
  System::Call 'user32::SetWindowPos(p $hBg, p 1, i 0, i 0, i 0, i 0, i 0x0013)'

  nsDialogs::Show
FunctionEnd

; ---------------------------------------------------------------------------
; 顶部窗口控制
; ---------------------------------------------------------------------------
Function OnMinClick
  Pop $R0
  ShowWindow $HWNDPARENT ${SW_MINIMIZE}
FunctionEnd

Function OnCloseClick
  Pop $R0
  ; NSIS 自定义页里直接 Quit 有时会被页面框架吞掉；给主窗口发 WM_CLOSE 更稳
  SendMessage $HWNDPARENT ${WM_CLOSE} 0 0
FunctionEnd

; ---------------------------------------------------------------------------
; 自定义安装位置
; ---------------------------------------------------------------------------
Function OnCustomClick
  Pop $R0
  nsDialogs::SelectFolderDialog "选择安装位置" "$INSTDIR"
  Pop $R1
  ${If} $R1 != "error"
  ${AndIf} $R1 != ""
    StrCpy $INSTDIR "$R1"
    StrLen $R2 "$INSTDIR"
    StrCpy $R3 "$INSTDIR" 26
    ${If} $R2 > 26
      StrCpy $R3 "$R3…"
    ${EndIf}
    SendMessage $hPathInfo ${WM_SETTEXT} 0 "STR:$R3"
    ShowWindow $hPathInfo ${SW_SHOW}
  ${EndIf}
FunctionEnd

; ---------------------------------------------------------------------------
; 一键安装：勾选许可证 → 切进度 → 解压 → 完成按钮
; ---------------------------------------------------------------------------
Function OnInstallClick
  Pop $R0

  ${NSD_GetState} $hAgree $0
  ${If} $0 != 1
    MessageBox MB_OK|MB_ICONEXCLAMATION "请先勾选同意 MIT 许可证。"
    Return
  ${EndIf}

  ${If} $INSTDIR == ""
    MessageBox MB_OK|MB_ICONEXCLAMATION "请选择安装位置。"
    Return
  ${EndIf}

  ClearErrors
  CreateDirectory "$INSTDIR"
  IfErrors 0 install_path_ok
    MessageBox MB_OK|MB_ICONSTOP "无法创建安装目录：$INSTDIR"
    Return
  install_path_ok:

  ${If} ${FileExists} "$INSTDIR\${APP_EXE}"
    ClearErrors
    FileOpen $0 "$INSTDIR\${APP_EXE}" a
    ${If} ${Errors}
      MessageBox MB_OK|MB_ICONSTOP "${PRODUCT_NAME} 正在运行，请先退出程序，再重新安装/升级。"
      Return
    ${Else}
      FileClose $0
    ${EndIf}
  ${EndIf}

  ShowWindow $hInstallBtn ${SW_HIDE}
  ShowWindow $hAgree ${SW_HIDE}
  ShowWindow $hCustom ${SW_HIDE}
  ShowWindow $hPathInfo ${SW_HIDE}
  ShowWindow $hProgress ${SW_SHOW}
  ShowWindow $hPercent ${SW_SHOW}
  SendMessage $hPercent ${WM_SETTEXT} 0 "STR:0%"
  SendMessage $hProgress ${PBM_SETPOS} 0 0
  System::Call 'user32::UpdateWindow(p $HWNDPARENT)'

  Call InstallAll
  StrCpy $INSTALL_DONE "1"

  ShowWindow $hProgress ${SW_HIDE}
  ShowWindow $hPercent ${SW_HIDE}

  ; 安装完成后动态创建「完成」按钮
  ${NSD_CreateBitmap} 310 204 180 46 ""
  Pop $hDoneBtn
  ${NSD_SetStretchedImage} $hDoneBtn "$PLUGINSDIR\btn-done.bmp" $hDoneImg
  ${NSD_OnClick} $hDoneBtn OnDoneClick
  System::Call 'user32::SetWindowPos(p $hDoneBtn, p 0, i 0, i 0, i 0, i 0, i 0x0013)'
  System::Call 'user32::UpdateWindow(p $HWNDPARENT)'
FunctionEnd

Function OnDoneClick
  Pop $R0
  SendMessage $HWNDPARENT ${WM_CLOSE} 0 0
FunctionEnd

; ---------------------------------------------------------------------------
; 进度刷新
; ---------------------------------------------------------------------------
Function UpdateProgress
  ${If} $hProgress != 0
    IntOp $8 $BYTES_DONE / ${PAYLOAD_PERCENT_DIVISOR}
    ${If} $8 > 100
      StrCpy $8 "100"
    ${EndIf}
    SendMessage $hProgress ${PBM_SETPOS} $8 0
    SendMessage $hPercent ${WM_SETTEXT} 0 "STR:$8%"
    System::Call 'user32::UpdateWindow(p $HWNDPARENT)'
  ${EndIf}
FunctionEnd

; ---------------------------------------------------------------------------
; 真正的安装：静默安装和 UI 安装共用
; ---------------------------------------------------------------------------
Function InstallAll
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  StrCpy $BYTES_DONE "0"

  !insertmacro INSTALL_PAYLOAD

  WriteUninstaller "$INSTDIR\${UNINST_EXE}"

  CreateShortCut "$SMPROGRAMS\${PRODUCT_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_EXE}" 0
  CreateShortCut "$DESKTOP\${PRODUCT_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_EXE}" 0

  WriteRegStr   HKCU "${UNINST_KEY}" "DisplayName"         "${PRODUCT_FULL_NAME}"
  WriteRegStr   HKCU "${UNINST_KEY}" "DisplayVersion"      "${APP_VERSION}"
  WriteRegStr   HKCU "${UNINST_KEY}" "Publisher"           "${PRODUCT_PUBLISHER}"
  WriteRegStr   HKCU "${UNINST_KEY}" "DisplayIcon"         "$INSTDIR\${APP_EXE},0"
  WriteRegStr   HKCU "${UNINST_KEY}" "InstallLocation"     "$INSTDIR"
  WriteRegStr   HKCU "${UNINST_KEY}" "UninstallString"     '"$INSTDIR\${UNINST_EXE}"'
  WriteRegStr   HKCU "${UNINST_KEY}" "QuietUninstallString" '"$INSTDIR\${UNINST_EXE}" /S'
  WriteRegStr   HKCU "${UNINST_KEY}" "URLInfoAbout"         "${PRODUCT_WEB_SITE}"
  WriteRegStr   HKCU "${UNINST_KEY}" "HelpLink"            "${PRODUCT_WEB_SITE}"
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoRepair" 1

  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKCU "${UNINST_KEY}" "EstimatedSize" $0
FunctionEnd

; ---------------------------------------------------------------------------
; 安装段：静默安装走这里；UI 模式已经在页面里安装过，用 INSTALL_DONE 防重
; ---------------------------------------------------------------------------
Section "安装" SEC_INSTALL
  SectionIn RO
  ${If} $INSTALL_DONE != "1"
    Call InstallAll
    StrCpy $INSTALL_DONE "1"
  ${EndIf}
SectionEnd

; ---------------------------------------------------------------------------
; 卸载
; ---------------------------------------------------------------------------
Section "Uninstall"
  SetShellVarContext current
  Delete "$DESKTOP\${PRODUCT_NAME}.lnk"
  Delete "$SMPROGRAMS\${PRODUCT_NAME}.lnk"
  DeleteRegKey HKCU "${UNINST_KEY}"
  RMDir /r "$INSTDIR"
SectionEnd
