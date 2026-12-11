# [QWEN3] Cai dat toan bo 11 tac vu tu dong local NurseFlow vao Windows Task Scheduler
# - 100% duong dan dong ($PSScriptRoot), khong hardcode C:\Users\...
# - 100% chay ngam qua wscript.exe //B //NoLogo (khong chop cua so console)
# - Tu dong pin .env.local tren OneDrive tranh loi Cloud-Only (0x8007016A)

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

# Pin .env.local va thu muc scripts tren OneDrive de tranh loi Cloud-Only 0x8007016A
$ownerConfigPath = Join-Path $scriptDir "cron-host-owner.json"
$ownerPayload = [ordered]@{
  ownerHostname = $env:COMPUTERNAME
  updatedAt     = (Get-Date).ToString("dd/MM/yyyy, HH:mm:ss")
  note          = "Toan bo 11 tac vu NurseFlow_* chi chay tap trung tren may $($env:COMPUTERNAME). Cac may khac dong bo qua OneDrive se tu dong bo qua va go bo task trung."
} | ConvertTo-Json -Depth 2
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

$settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -StartWhenAvailable `
  -MultipleInstances IgnoreNew `
  -ExecutionTimeLimit (New-TimeSpan -Minutes 15)
$settings.Priority = 4

function Register-SilentTask {
  param(
    [string]$TaskName,
    [string]$TaskKey,
    [string]$Description,
    [string]$ScheduleType, # Daily | Weekly | Monthly
    [string]$Time,         # HH:mm
    [string[]]$DaysOfWeek = @(),
    [int]$DayOfMonth = 1
  )

  $argString = "//B //NoLogo `"$vbsPath`" $TaskKey"

  $action = New-ScheduledTaskAction -Execute "wscript.exe" -Argument $argString -WorkingDirectory $projectRoot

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
  @{ Name = "NurseFlow_Survey_Pregenerate_Fri1645";  Key = "survey-pregenerate";     Type = "Weekly";  Time = "16:45:00"; Days = @("Friday");                                      Day = 0;  Desc = "NurseFlow: Sinh san bo khao sat nang luc cuoi tuan (16:45 Thu Sau)" },
  @{ Name = "NurseFlow_Survey_Review_Email_Fri1700"; Key = "survey-review-email";    Type = "Weekly";  Time = "17:00:00"; Days = @("Friday");                                      Day = 0;  Desc = "NurseFlow: Gui email nhac duyet khao sat (17:00 Thu Sau)" },
  @{ Name = "NurseFlow_Survey_Saturday_Invite_0700"; Key = "survey-saturday-invite"; Type = "Weekly";  Time = "07:00:00"; Days = @("Saturday");                                    Day = 0;  Desc = "NurseFlow: Gui email moi lam khao sat cuoi tuan (07:00 Thu Bay)" },
  @{ Name = "NurseFlow_Survey_Sunday_Reminder_2000"; Key = "survey-sunday-push";     Type = "Weekly";  Time = "20:00:00"; Days = @("Sunday");                                      Day = 0;  Desc = "NurseFlow: PWA Web Push nhac khao sat chua hoan thanh (20:00 Chu Nhat, khong gui email)" },
  @{ Name = "NurseFlow_Survey_Weekly_Eval_Mon1130";  Key = "survey-weekly-eval";     Type = "Weekly";  Time = "11:30:00"; Days = @("Monday");                                      Day = 0;  Desc = "NurseFlow: Tong hop & tham dinh 6 chuyen gia 2 bang danh gia tuan (11:30 Thu Hai)" },
  @{ Name = "NurseFlow_VTYT_HIS_Sync_1130";          Key = "vtyt-his-sync";          Type = "Weekly";  Time = "11:30:00"; Days = @("Monday","Tuesday","Wednesday","Thursday","Friday"); Day = 0; Desc = "NurseFlow: Dong bo VTYT tieu hao & ton tu truc tu HIS (11:30 T2-T6)" },
  @{ Name = "NurseFlow_VTYT_HIS_Sync_1630";          Key = "vtyt-his-sync";          Type = "Weekly";  Time = "16:30:00"; Days = @("Monday","Tuesday","Wednesday","Thursday","Friday"); Day = 0; Desc = "NurseFlow: Dong bo VTYT tieu hao & ton tu truc tu HIS (16:30 T2-T6)" }
)

foreach ($d in $definitions) {
  Register-SilentTask `
    -TaskName $d.Name `
    -TaskKey $d.Key `
    -Description $d.Desc `
    -ScheduleType $d.Type `
    -Time $d.Time `
    -DaysOfWeek $d.Days `
    -DayOfMonth $d.Day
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
