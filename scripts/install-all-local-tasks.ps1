# [QWEN3] Cai dat toan bo 15 tac vu tu dong local NurseFlow vao Windows Task Scheduler
# - 100% duong dan dong ($PSScriptRoot), khong hardcode C:\Users\...
# - 100% chay ngam qua wscript.exe //B //NoLogo (khong chop cua so console)
# - Tu dong pin .env.local tren OneDrive tranh loi Cloud-Only (0x8007016A)
# - Ho tro Primary + Backup failover: mac dinh giu nguyen ownerHostname neu may hien tai da la backup; truyen -Role Backup hoac -SetAsPrimary de chi dinh ro.

param(
  [ValidateSet("Auto", "Primary", "Backup")]
  [string]$Role = "Auto",
  [string]$PrimaryTailscaleIp = ""
)

$ErrorActionPreference = "Stop"

$scriptDir = $PSScriptRoot
$projectRoot = Split-Path -Parent $scriptDir
$vbsPath = Join-Path $scriptDir "run-task-silent.vbs"
$envLocalPath = Join-Path $projectRoot ".env.local"

if (-not (Test-Path $vbsPath)) {
  throw "Khong tim thay runner silent: $vbsPath"
}

if (-not (Test-Path $envLocalPath)) {
  throw "Khong tim thay .env.local tai thu muc du an: $projectRoot"
}

# Cap nhat cau hinh Primary + Backup trong cron-host-owner.json (giu nguyen backupHostnames hien co)
$ownerConfigPath = Join-Path $scriptDir "cron-host-owner.json"
$existingCfg = $null
if (Test-Path $ownerConfigPath) {
  try { $existingCfg = Get-Content -Path $ownerConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json } catch { $existingCfg = $null }
}
$currentHost = $env:COMPUTERNAME
$existingOwner = if ($existingCfg -and $existingCfg.ownerHostname) { [string]$existingCfg.ownerHostname } else { $currentHost }
$existingBackups = @()
if ($existingCfg -and $existingCfg.backupHostnames) {
  $existingBackups = @($existingCfg.backupHostnames | ForEach-Object { [string]$_ } | Where-Object { $_ })
}
$effectiveRole = $Role
if ($effectiveRole -eq "Auto") {
  if (($existingBackups -contains $currentHost) -and ($existingOwner -ne $currentHost)) {
    $effectiveRole = "Backup"
  } else {
    $effectiveRole = "Primary"
  }
}

$finalOwner = if ($effectiveRole -eq "Backup") { $existingOwner } else { $currentHost }
$finalBackups = @($existingBackups | Where-Object { $_ -ne $finalOwner })
if ($effectiveRole -eq "Backup" -and ($finalBackups -notcontains $currentHost)) {
  $finalBackups += $currentHost
}
$finalPrimaryIp = $PrimaryTailscaleIp
if (-not $finalPrimaryIp -and $existingCfg -and $existingCfg.primaryTailscaleIp) {
  $finalPrimaryIp = [string]$existingCfg.primaryTailscaleIp
}
if ($effectiveRole -eq "Primary" -and (-not $finalPrimaryIp -or $existingOwner -ne $currentHost)) {
  try {
    $tsIp = (& tailscale ip -4 2>$null | Select-Object -First 1)
    if ($tsIp) { $finalPrimaryIp = $tsIp.Trim() }
  } catch {}
}

$ownerPayload = [ordered]@{
  ownerHostname      = $finalOwner
  primaryTailscaleIp = $finalPrimaryIp
  backupHostnames    = @($finalBackups)
  updatedAt          = (Get-Date).ToString("dd/MM/yyyy, HH:mm:ss")
  note               = "Chay chinh tren $finalOwner ($finalPrimaryIp), backup tu dong tren [$($finalBackups -join ', ')] khi may chinh offline. Cac may khac dong bo qua OneDrive se tu dong bo qua va go bo task trung."
} | ConvertTo-Json -Depth 3
[System.IO.File]::WriteAllText(
  $ownerConfigPath,
  $ownerPayload + "`n",
  (New-Object System.Text.UTF8Encoding($false))
)

try {
  & attrib -U +P "$envLocalPath" | Out-Null
  & attrib -U +P "$vbsPath" | Out-Null
  & attrib -U +P (Join-Path $scriptDir "local-task-runner.mjs") | Out-Null
  & attrib -U +P "$ownerConfigPath" | Out-Null
} catch {
  Write-Warning "Khong the cap nhat thuoc tinh pin OneDrive (bo qua neu khong dung Files On-Demand): $_"
}

# Don cac task cu (Nusres_* va NurseFlow_*) de tranh chay trung lap
$existing = Get-ScheduledTask -ErrorAction SilentlyContinue | Where-Object {
  $_.TaskName -match '^(Nusres_|NurseFlow_)'
}
foreach ($t in $existing) {
  Unregister-ScheduledTask -TaskName $t.TaskName -Confirm:$false -ErrorAction SilentlyContinue
}

function New-SilentTaskSettings {
  param(
    [int]$ExecutionTimeLimitMinutes = 30,
    [int]$RestartCount = 2,
    [int]$RestartIntervalMinutes = 5
  )
  $s = New-ScheduledTaskSettingsSet `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -StartWhenAvailable `
    -MultipleInstances IgnoreNew `
    -RestartCount $RestartCount `
    -RestartInterval (New-TimeSpan -Minutes $RestartIntervalMinutes) `
    -ExecutionTimeLimit (New-TimeSpan -Minutes $ExecutionTimeLimitMinutes)
  $s.Priority = 4
  return $s
}

function Register-SilentTask {
  param(
    [string]$TaskName,
    [string]$TaskKey,
    [string]$Description,
    [string]$ScheduleType, # Daily | Weekly | Monthly
    [string]$Time,         # HH:mm
    [string[]]$DaysOfWeek = @(),
    [int]$DayOfMonth = 1,
    [int]$RepetitionIntervalMinutes = 0,
    [int]$RepetitionDurationMinutes = 0,
    [int]$ExecutionTimeLimitMinutes = 30
  )

  $argString = "//B //NoLogo `"$vbsPath`" $TaskKey"

  $action = New-ScheduledTaskAction -Execute "wscript.exe" -Argument $argString -WorkingDirectory $projectRoot
  $settings = New-SilentTaskSettings -ExecutionTimeLimitMinutes $ExecutionTimeLimitMinutes

  if ($ScheduleType -eq "Monthly") {
    # PowerShell ScheduledTasks khong co -Monthly cho New-ScheduledTaskTrigger -> tao trigger bang schtasks roi gan Action + Settings chuan
    & schtasks.exe /create /tn $TaskName /tr "wscript.exe" /sc monthly /d $DayOfMonth /st $Time /f | Out-Null
    if ($LASTEXITCODE -ne 0) {
      throw "Dang ky task hang thang that bai: $TaskName"
    }
    Set-ScheduledTask -TaskName $TaskName -Action $action -Settings $settings | Out-Null
  } else {
    if ($ScheduleType -eq "Daily") {
      $trigger = New-ScheduledTaskTrigger -Daily -At $Time
    } elseif ($ScheduleType -eq "Weekly") {
      $trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek $DaysOfWeek -At $Time
    } else {
      throw "ScheduleType khong hop le: $ScheduleType"
    }
    if ($RepetitionIntervalMinutes -gt 0 -and $RepetitionDurationMinutes -gt 0) {
      $repHelper = New-ScheduledTaskTrigger `
        -Once `
        -At $Time `
        -RepetitionInterval (New-TimeSpan -Minutes $RepetitionIntervalMinutes) `
        -RepetitionDuration (New-TimeSpan -Minutes $RepetitionDurationMinutes)
      $trigger.Repetition = $repHelper.Repetition
    }
    Register-ScheduledTask `
      -TaskName $TaskName `
      -Action $action `
      -Trigger $trigger `
      -Settings $settings `
      -Description $Description `
      -Force | Out-Null
  }
}

$definitions = @(
  @{ Name = "NurseFlow_Weekly_Schedule_Email";       Key = "weekly-schedule-email";  Type = "Weekly";  Time = "09:30:00"; Days = @("Sunday");                                      Day = 0;  Desc = "NurseFlow: Gui email lich tuan goi y (09:30 Chu Nhat)" },
  @{ Name = "NurseFlow_Generate_Weekly_Schedule";    Key = "generate-week";          Type = "Weekly";  Time = "18:00:00"; Days = @("Sunday");                                      Day = 0;  Desc = "NurseFlow: Tu dong sinh/chot lich tuan moi (18:00 Chu Nhat)" },
  @{ Name = "NurseFlow_Daily_Leave_Email";           Key = "daily-leave-email";      Type = "Weekly";  Time = "19:00:00"; Days = @("Sunday","Monday","Tuesday","Wednesday","Thursday"); Day = 0; Desc = "NurseFlow: Gui email nghi phep ngay mai (19:00 CN-T5)" },
  @{ Name = "NurseFlow_Monthly_Timesheet";           Key = "monthly-timesheet";      Type = "Monthly"; Time = "08:00";    Days = @();                                              Day = 1;  Desc = "NurseFlow: Xuat va gui email bang cham cong thang (08:00 ngay 1)" },
  @{ Name = "NurseFlow_Magazine_Broadcast_Day01";    Key = "magazine-broadcast";     Type = "Monthly"; Time = "11:00";    Days = @();                                              Day = 1;  Desc = "NurseFlow: Phat hanh Tap san Dieu duong (11:00 ngay 1)" },
  @{ Name = "NurseFlow_Magazine_Broadcast_Day15";    Key = "magazine-broadcast";     Type = "Monthly"; Time = "11:00";    Days = @();                                              Day = 15; Desc = "NurseFlow: Phat hanh Tap san Dieu duong (11:00 ngay 15)" },
  @{ Name = "NurseFlow_Survey_Pregenerate_Thu1800_Free";     Key = "survey-pregenerate-local";    Type = "Weekly";  Time = "18:00:00"; Days = @("Thursday");                                    Day = 0;  RepInt = 240; RepDur = 240;  ExecLimit = 120; Desc = "NurseFlow: Sinh nen som & cham CVI 6/6 bang Strict Free 0d (18:00 & 22:00 Thu Nam)" },
  @{ Name = "NurseFlow_Survey_Pregenerate_Fri1200_Free";     Key = "survey-pregenerate-local";    Type = "Weekly";  Time = "12:00:00"; Days = @("Friday");                                      Day = 0;  RepInt = 300; RepDur = 600;  ExecLimit = 120; Desc = "NurseFlow: Don CVI 100% & cap bu bang Strict Free 0d (12:00, 17:00, 22:00 Thu Sau)" },
  @{ Name = "NurseFlow_Survey_Pregenerate_Sat0200_Free";     Key = "survey-pregenerate-fallback"; Type = "Weekly";  Time = "02:00:00"; Days = @("Saturday");                                    Day = 0;  RepInt = 180; RepDur = 180;  ExecLimit = 90;  Desc = "NurseFlow: Nhip vet chot CVI 100% truoc 07:00 T7 bang Strict Free 0d (02:00 & 05:00 Thu Bay)" },
  @{ Name = "NurseFlow_Survey_Saturday_Invite_0700"; Key = "survey-saturday-invite";   Type = "Weekly";  Time = "07:00:00"; Days = @("Saturday");                                    Day = 0;  RepInt = 0;  RepDur = 0;   Desc = "NurseFlow: Gui email moi lam khao sat cuoi tuan (07:00 Thu Bay)" },
  @{ Name = "NurseFlow_Survey_Weekend_AutoEval_30m"; Key = "survey-weekend-auto-eval"; Type = "Weekly";  Time = "07:30:00"; Days = @("Saturday","Sunday");                           Day = 0;  RepInt = 30; RepDur = 990; Desc = "NurseFlow: Tu dong cham bu Hoi dong 6 CG bai hoan tat 100% cuoi tuan (moi 30 phut T7-CN - 100% Local)" },
  @{ Name = "NurseFlow_Survey_Sunday_Reminder_2000"; Key = "survey-sunday-push";       Type = "Weekly";  Time = "20:00:00"; Days = @("Sunday");                                      Day = 0;  RepInt = 0;  RepDur = 0;   Desc = "NurseFlow: PWA Web Push nhac khao sat chua hoan thanh (20:00 Chu Nhat, khong gui email)" },
  @{ Name = "NurseFlow_Survey_Weekly_Eval_Mon0015";  Key = "survey-weekly-eval";     Type = "Weekly";  Time = "00:15:00"; Days = @("Monday");                                      Day = 0;  Desc = "NurseFlow: Tong hop & tham dinh 6 CG 2 bang danh gia tuan + To tu van 3 CG (00:15 Thu Hai - 100% Local)" },
  @{ Name = "NurseFlow_VTYT_HIS_Sync_1130";          Key = "vtyt-his-sync";          Type = "Weekly";  Time = "11:30:00"; Days = @("Monday","Tuesday","Wednesday","Thursday","Friday"); Day = 0; Desc = "NurseFlow: Dong bo VTYT tieu hao & ton tu truc tu HIS (11:30 T2-T6)" },
  @{ Name = "NurseFlow_VTYT_HIS_Sync_1630";          Key = "vtyt-his-sync";          Type = "Weekly";  Time = "16:30:00"; Days = @("Monday","Tuesday","Wednesday","Thursday","Friday"); Day = 0; Desc = "NurseFlow: Dong bo VTYT tieu hao & ton tu truc tu HIS (16:30 T2-T6)" }
)

foreach ($d in $definitions) {
  $repInt = if ($d.ContainsKey("RepInt")) { [int]$d.RepInt } else { 0 }
  $repDur = if ($d.ContainsKey("RepDur")) { [int]$d.RepDur } else { 0 }
  $execLimit = if ($d.ContainsKey("ExecLimit")) { [int]$d.ExecLimit } else { 30 }
  Register-SilentTask `
    -TaskName $d.Name `
    -TaskKey $d.Key `
    -Description $d.Desc `
    -ScheduleType $d.Type `
    -Time $d.Time `
    -DaysOfWeek $d.Days `
    -DayOfMonth $d.Day `
    -RepetitionIntervalMinutes $repInt `
    -RepetitionDurationMinutes $repDur `
    -ExecutionTimeLimitMinutes $execLimit
}

Write-Output "=== DA DANG KY THANH CONG $($definitions.Count) TAC VU NURSEFLOW (Priority=4) ==="
Get-ScheduledTask | Where-Object { $_.TaskName -like "NurseFlow_*" } | ForEach-Object {
  $info = $_ | Get-ScheduledTaskInfo
  $act = $_.Actions[0]
  [PSCustomObject]@{
    NextRunSort = if ($info.NextRunTime) { $info.NextRunTime } else { [datetime]::MaxValue }
    NextRun     = if ($info.NextRunTime) { $info.NextRunTime.ToString("dd/MM/yyyy, HH:mm:ss") } else { "-" }
    TaskName    = $_.TaskName
    State       = $_.State
    Priority    = $_.Settings.Priority
    Execute     = $act.Execute
  }
} | Sort-Object NextRunSort | Select-Object NextRun,TaskName,State,Priority,Execute | Format-Table -AutoSize
