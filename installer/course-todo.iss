; 在仓库根目录运行 PowerShell：
; & 'C:\Users\Qwaoyin\AppData\Local\Programs\Inno Setup 6\ISCC.exe' installer\course-todo.iss
; Tauri 2 x64 依赖 WebView2 与 MSVC 动态运行库。前端和 SQLite 随应用提供，
; 用户无需安装 Node.js、Java 或 .NET Runtime。卸载保留 AppData 中的数据库与设置。
; 本机无简体中文语言文件，使用默认语言并覆盖常用向导消息。
[Setup]
AppId=com.coursetodo.app
AppName=课迹
AppVersion=1.0.0
AppPublisher=rwin11new-del
AppPublisherURL=https://github.com/rwin11new-del/CourseTodo
VersionInfoVersion=1.0.0.0
VersionInfoTextVersion=1.0.0
VersionInfoProductName=课迹
VersionInfoProductVersion=1.0.0.0
VersionInfoProductTextVersion=1.0.0
DefaultDirName={autopf}\课迹
; Inno Setup 6 equivalent of DisallowChangeDir=no
DisableDirPage=no
PrivilegesRequired=admin
PrivilegesRequiredOverridesAllowed=commandline
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
WizardStyle=modern
OutputDir=output
OutputBaseFilename=CourseTodo-Setup-1.0.0-basic
SetupIconFile=..\src-tauri\icons\icon.ico
UninstallDisplayIcon={app}\course-todo.exe
SetupLogging=yes

[Messages]
SetupAppTitle=安装程序
SetupWindowTitle=安装 %1
UninstallAppTitle=卸载程序
UninstallAppFullTitle=卸载 %1
BrowseDialogTitle=浏览文件夹
BrowseDialogLabel=请选择文件夹，然后单击“确定”。
ButtonOK=确定
DiskSpaceMBLabel=至少需要 [mb] MB 可用磁盘空间。
PreparingDesc=安装程序正在检查课迹所需的组件。
StatusCreateDirs=正在创建目录…
StatusExtractFiles=正在解压文件…
StatusCreateIcons=正在创建快捷方式…
ReadyLabel2b=单击“安装”继续。
WizardSelectDir=选择安装位置
SelectDirDesc=您希望将课迹安装到哪里？
SelectDirLabel3=课迹将安装到以下文件夹。
SelectDirBrowseLabel=单击“下一步”继续，或单击“浏览”更改安装位置。
ButtonBrowse=浏览(&B)...
ButtonNext=下一步(&N) >
ButtonBack=< 上一步(&B)
ButtonCancel=取消
ButtonInstall=安装(&I)
ButtonFinish=完成(&F)
WizardSelectTasks=选择附加任务
SelectTasksDesc=您希望安装程序执行哪些附加任务？
SelectTasksLabel2=请选择需要的快捷方式，然后单击“下一步”。
WizardReady=准备安装
ReadyLabel1=现在可以在您的电脑上安装课迹。
ReadyLabel2a=单击“安装”继续，或单击“上一步”检查设置。
ReadyMemoDir=安装位置：
ReadyMemoTasks=附加任务：
WizardPreparing=正在检查运行环境
WizardInstalling=正在安装
InstallingLabel=正在安装课迹，请稍候。
FinishedHeadingLabel=课迹安装完成
FinishedLabelNoIcons=课迹已安装到您的电脑。
FinishedLabel=课迹已安装到您的电脑，可从开始菜单启动。
ClickFinish=单击“完成”退出安装程序。

[Tasks]
Name: desktopicon; Description: "创建桌面快捷方式"; Flags: unchecked

[Files]
; PrepareToInstall extracts these once. Skip normal file copying.
Source: "redist\MicrosoftEdgeWebview2Setup.exe"; DestDir: "{tmp}\redist"; Flags: skipifsourcedoesntexist deleteafterinstall nocompression; Check: NeverCopy
Source: "redist\vc_redist.x64.exe"; DestDir: "{tmp}\redist"; Flags: skipifsourcedoesntexist deleteafterinstall nocompression; Check: NeverCopy
Source: "..\src-tauri\target\release\course-todo.exe"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\课迹"; Filename: "{app}\course-todo.exe"
Name: "{autodesktop}\课迹"; Filename: "{app}\course-todo.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\course-todo.exe"; Description: "启动课迹"; Flags: nowait postinstall skipifsilent

[Code]
const
  WebKey = 'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';
  VCKey = 'SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64';

function NeverCopy: Boolean;
begin
  Result := False;
end;

function HasWeb(Root: Integer): Boolean;
var V: String;
begin
  Result := RegQueryStringValue(Root, WebKey, 'pv', V) and
    (Trim(V) <> '') and (Trim(V) <> '0.0.0.0');
  if Result then Log('WebView2 pv=' + V);
end;

function HasVC(Root: Integer): Boolean;
var Installed: Cardinal;
begin
  Result := RegQueryDWordValue(Root, VCKey, 'Installed', Installed) and (Installed = 1);
end;

function Present(Web: Boolean): Boolean;
begin
  if Web then
    Result := HasWeb(HKLM32) or HasWeb(HKLM64) or HasWeb(HKCU32) or HasWeb(HKCU64)
  else
    Result := HasVC(HKLM64) or HasVC(HKLM32);
end;

function Execute(Path, Args: String): Integer;
begin
  Log('执行 ' + Path + ' ' + Args);
  if not Exec(Path, Args, '', SW_HIDE, ewWaitUntilTerminated, Result) then
    RaiseException('无法启动程序：' + SysErrorMessage(Result));
  Log('退出码 ' + IntToStr(Result));
end;

procedure EnsureRuntime(Web, Bundled: Boolean; Title, FileName, URL, Args: String;
  var NeedsRestart: Boolean);
var Dir, Path, Script: String;
    Code: Integer;
    Found: Boolean;
begin
  Log('检测 ' + Title);
  if Present(Web) then begin
    Log(Title + ' 已安装，跳过');
    Exit;
  end;
  try
    WizardForm.PreparingLabel.Caption := '正在准备 ' + Title + '，请稍候…';
    WizardForm.PreparingLabel.Update;
    Dir := ExpandConstant('{tmp}\redist');
    if not ForceDirectories(Dir) then RaiseException('无法创建临时目录');
    Path := Dir + '\' + FileName;
    if FileExists(Path) and not DeleteFile(Path) then RaiseException('无法更新临时文件');
    StringChangeEx(Dir, '''', '''''', True);
    Script := '$ErrorActionPreference=''Stop''; $p=''' + Dir + '\' + FileName + '''; ';
    if Bundled then begin
      Log('解压随包组件 ' + FileName);
      ExtractTemporaryFile(FileName);
      if not RenameFile(ExpandConstant('{tmp}\') + FileName, Path) then
        RaiseException('无法移动随包组件');
    end else begin
      Log('下载 ' + URL);
      Script := Script + '[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; ' +
        '(New-Object Net.WebClient).DownloadFile(''' + URL + ''',$p); ';
    end;
    Log('验证 Microsoft 数字签名');
    Script := Script + '$s=Get-AuthenticodeSignature -LiteralPath $p; ' +
      'if ($s.Status -ne ''Valid'' -or $s.SignerCertificate.Subject -notlike ''CN=Microsoft Corporation,*'') {exit 2}';
    Code := Execute(ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe'),
      '-NoProfile -NonInteractive -Command "' + Script + '"');
    if Code <> 0 then RaiseException('下载或 Microsoft 数字签名验证失败，退出码 ' + IntToStr(Code));
    Code := Execute(Path, Args);
    Found := Present(Web);
    if Found then Log(Title + ' 注册表复检通过') else Log(Title + ' 注册表复检失败');
    if (Code <> 0) and (Code <> 3010) then RaiseException('安装失败，退出码 ' + IntToStr(Code));
    if Code = 3010 then NeedsRestart := True;
    if not Found then RaiseException('安装后仍未检测到组件，请尝试重启电脑。');
  except
    RaiseException(Title + ' 未能安装。' + GetExceptionMessage + #13#10 +
      '请手动安装后重试：' + URL);
  end;
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  Result := '';
  try
    EnsureRuntime(True,
#if FileExists(AddBackslash(SourcePath) + "redist\MicrosoftEdgeWebview2Setup.exe")
      True,
#else
      False,
#endif
      'WebView2 Runtime', 'MicrosoftEdgeWebview2Setup.exe',
      'https://go.microsoft.com/fwlink/p/?LinkId=2124703', '/silent /install', NeedsRestart);
    EnsureRuntime(False,
#if FileExists(AddBackslash(SourcePath) + "redist\vc_redist.x64.exe")
      True,
#else
      False,
#endif
      'Visual C++ 2015–2022 x64', 'vc_redist.x64.exe',
      'https://aka.ms/vs/17/release/vc_redist.x64.exe', '/install /quiet /norestart', NeedsRestart);
  except
    Result := GetExceptionMessage;
    Log(Result);
  end;
end;
