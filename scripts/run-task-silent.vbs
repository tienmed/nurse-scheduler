' [QWEN3] Trinh boc chay ngam 100% khong chop cua so console ([P0-NO-CONSOLE-FLASH])
' Cach goi tu Windows Task Scheduler:
'   wscript.exe //B //NoLogo "<duong-dan-dong>\scripts\run-task-silent.vbs" <task-key> [extra-args...]
Option Explicit

Dim fso, shell, scriptDir, runnerPath, nodeExe, pfNode, argList, i, cmd, exitCode
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
runnerPath = fso.BuildPath(scriptDir, "local-task-runner.mjs")

nodeExe = "node.exe"
pfNode = fso.BuildPath(shell.ExpandEnvironmentStrings("%ProgramFiles%"), "nodejs\node.exe")
If fso.FileExists(pfNode) Then
  nodeExe = pfNode
End If

argList = ""
For i = 0 To WScript.Arguments.Count - 1
  argList = argList & " """ & WScript.Arguments(i) & """"
Next

cmd = """" & nodeExe & """ """ & runnerPath & """" & argList
exitCode = shell.Run(cmd, 0, True)
WScript.Quit exitCode
