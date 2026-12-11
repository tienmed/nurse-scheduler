' [QWEN3] Wrapper chạy ngầm hoàn toàn không chớp cửa sổ console ([P0-NO-CONSOLE-FLASH])
' cho tác vụ chấm I-CVI 6 chuyên gia độc lập từng câu một (chạy độc lập với Antigravity & Lock Screen).
' Cách gọi: wscript.exe //B //NoLogo "scripts\run-cvi-audit-silent.vbs" 2026-12-07
Option Explicit

Dim fso, shell, scriptDir, projectRoot, logDir, weekKey, logFile, cmd
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
projectRoot = fso.GetParentFolderName(scriptDir)

logDir = shell.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\NurseScheduler\logs"
If Not fso.FolderExists(shell.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\NurseScheduler") Then
  fso.CreateFolder(shell.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\NurseScheduler")
End If
If Not fso.FolderExists(logDir) Then
  fso.CreateFolder(logDir)
End If

If WScript.Arguments.Count > 0 Then
  weekKey = WScript.Arguments(0)
Else
  weekKey = ""
End If

If weekKey <> "" Then
  logFile = logDir & "\cvi-audit-" & weekKey & ".log"
  cmd = "cmd.exe /c cd /d """ & projectRoot & """ && npx.cmd --yes tsx scripts/audit-surveys-cvi-local.mjs --week=" & weekKey & " >> """ & logFile & """ 2>&1"
Else
  logFile = logDir & "\cvi-audit-current.log"
  cmd = "cmd.exe /c cd /d """ & projectRoot & """ && npx.cmd --yes tsx scripts/audit-surveys-cvi-local.mjs >> """ & logFile & """ 2>&1"
End If

' 0 = Ẩn hoàn toàn cửa sổ, False = chạy độc lập không chặn tiến trình gọi
shell.Run cmd, 0, False
