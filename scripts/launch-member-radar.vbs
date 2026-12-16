Option Explicit
' Member Radar - desktop launcher (ASCII only for WSH compatibility)
' 1) Start the local Node live server (auto price refresh + SSE) if it is not running
' 2) Open the app in Chrome/Edge app mode for a native-like window
Dim sh, fso, root, scriptPath, liveScript, url, nodeExe, chrome, edge, i, ready
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
liveScript = root & "\scripts\live-server.mjs"
If fso.FileExists(liveScript) Then
  scriptPath = liveScript
Else
  scriptPath = root & "\scripts\serve.mjs"
End If
url = "http://127.0.0.1:4173/"
nodeExe = "C:\Program Files\nodejs\node.exe"
chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

Function IsUp(u)
  Dim x
  On Error Resume Next
  Set x = CreateObject("MSXML2.XMLHTTP")
  x.Open "GET", u, False
  x.Send
  If Err.Number = 0 Then
    IsUp = (x.Status = 200)
  Else
    IsUp = False
  End If
  Err.Clear
  On Error GoTo 0
End Function

sh.CurrentDirectory = root
If Not IsUp(url) Then
  If Not fso.FileExists(nodeExe) Then
    MsgBox "Node.js not found: C:\Program Files\nodejs\node.exe" & vbCrLf & "Please install Node.js or run pnpm preview manually.", 16, "Member Radar"
    WScript.Quit 1
  End If
  sh.Run """" & nodeExe & """ """ & scriptPath & """", 0, False
  ready = False
  For i = 1 To 40
    WScript.Sleep 250
    If IsUp(url) Then
      ready = True
      Exit For
    End If
  Next
  If Not ready Then
    MsgBox "Local server failed to start. Run scripts\serve.mjs to see details.", 16, "Member Radar"
    WScript.Quit 1
  End If
End If

If fso.FileExists(chrome) Then
  sh.Run """" & chrome & """ --app=" & url & " --window-size=480,940", 1, False
ElseIf fso.FileExists(edge) Then
  sh.Run """" & edge & """ --app=" & url & " --window-size=480,940", 1, False
Else
  sh.Run """" & url & """", 1, False
End If
