$ErrorActionPreference='Stop'
Add-Type -AssemblyName UIAutomationClient
$a=[Windows.Automation.AutomationElement]
$tree=[Windows.Automation.PropertyCondition]::new($a::ControlTypeProperty,[Windows.Automation.ControlType]::TreeItem)
$items=[Windows.Automation.PropertyCondition]::new($a::ControlTypeProperty,[Windows.Automation.ControlType]::ListItem)
$desc=[Windows.Automation.TreeScope]::Descendants
function WorkspaceSelected {
 return $item.GetCurrentPattern([Windows.Automation.SelectionItemPattern]::Pattern).Current.IsSelected
}
function InWorkspace($row) {
 for ($i=0; $i -lt 6 -and $null -ne $row; $i++) {
  $row=[Windows.Automation.TreeWalker]::ControlViewWalker.GetParent($row)
  if ($row.Current.AutomationId -like 'worktree-list-option-*') {
   return [uri]::UnescapeDataString($row.Current.AutomationId).EndsWith(('local|'+$workspace),[StringComparison]::OrdinalIgnoreCase)
  }
 }
 return $false
}
function FindChatRow {
 $item.FindAll($desc,$tree) | Where-Object { $_.Current.ClassName -like 'compact-agent-row *' -and $_.Current.Name -cmatch $pattern }
}
function ExpandWorkspace {
  $item.FindAll($desc,[Windows.Automation.Condition]::TrueCondition) | Where-Object {
   $_.Current.ClassName -like 'compact-agent-summary-button *'
  } | ForEach-Object {
   $expand=$_.GetCurrentPattern([Windows.Automation.ExpandCollapsePattern]::Pattern)
   if ($expand.Current.ExpandCollapseState -eq 'Collapsed') { $expand.Expand() }
  }
}
function FindTab {
 # Filter inside UI Automation so the helper needn't fetch every button's
 # name and class across process boundaries.
 $names=foreach ($suffix in @(' 탭 닫기 ',' Close tab ')) {
  foreach ($prefix in @('','작업 중 ','입력 대기 중 ','Working ','Waiting for input ','Waiting ','Blocked ')) {
   [Windows.Automation.PropertyCondition]::new($a::NameProperty,($prefix+$title+$suffix+$title))
  }
 }
 $condition=[Windows.Automation.OrCondition]::new([Windows.Automation.Condition[]]$names)
 $win.FindAll($desc,$condition) | Where-Object {
  $_.Current.ControlType -eq [Windows.Automation.ControlType]::Button -and $_.Current.ClassName -like 'w-full group relative *h-pill *'
 }
}
function ShowChat($workspace,$title,$allowSwitch) {
 $apps=@(Get-Process -Name Orca | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero -and $_.Path -eq "$env:LOCALAPPDATA\Programs\orca\Orca.exe" })
 if ($apps.Count -ne 1) {return 'miss'}
 $win=$a::FromHandle($apps[0].MainWindowHandle)
 $found=@($win.FindAll($desc,$items) | Where-Object {
  [uri]::UnescapeDataString($_.Current.AutomationId).EndsWith(('local|'+$workspace),[StringComparison]::OrdinalIgnoreCase)
 })
 if ($found.Count -eq 0) {return 'hidden'}
 if ($found.Count -ne 1) {return 'miss'}
 $item=$found[0]
 if (!(WorkspaceSelected)) {
  if ($allowSwitch) {return 'miss'}
  $item.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
 }
 $pattern='^(?:작업 중|완료|입력 대기 중|대기 중|확인 대기|Working|Done|Waiting for input|Waiting|Blocked)(?: · 읽지 않음| · Unread)? '+[regex]::Escape($title)+'(?: - |$)'
 $invoked=$false
 for ($i=0; $i -lt 9; $i++) {
  if (!$invoked -and !(WorkspaceSelected)) {Start-Sleep -Milliseconds 20; continue}
  $rows=@(FindChatRow)
  if ($rows.Count -gt 1) {return 'miss'}
  if ($rows.Count -eq 0 -and $i -ge 1) {ExpandWorkspace}
  if ($rows.Count -eq 1) {
   if ($rows[0].Current.ClassName -match 'bg-worktree-sidebar-accent') {
    if ($a::FocusedElement.Current.ProcessId -eq $apps[0].Id -and (InWorkspace $rows[0])) {
     if (WorkspaceSelected) {return 'ok'}
     # Selecting a tab can clear the list's keyboard selection. In that
     # case require both the scoped active row and the active tab button.
     $selected=@(FindTab | Where-Object { $_.Current.ClassName -match ' bg-pill-active-bg ' })
     if ($invoked -and $selected.Count -eq 1) {return 'ok'}
    }
    $rows[0].SetFocus()
   } elseif ($i -ge 1 -and !$invoked) {
    if (!$allowSwitch) {return 'switch'}
    $tabs=@(FindTab)
    if ($tabs.Count -eq 1) {
     # A tab button has no workspace ID. Recheck the selected sidebar
     # workspace immediately before invoking it, including after a view change.
     $active=@($win.FindAll([Windows.Automation.TreeScope]::Descendants,$tree) | Where-Object {
      $_.Current.ClassName -like 'compact-agent-row *' -and $_.Current.ClassName -match 'bg-worktree-sidebar-accent'
     })
     if ($active.Count -ne 1 -or !(InWorkspace $active[0]) -or !(WorkspaceSelected)) {return 'miss'}
     $tabs[0].GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
     $invoked=$true
    }
   }
  }
  Start-Sleep -Milliseconds 20
 }
 # A workspace redraw can replace the UIA list item while we wait.
 # Only the initial probe can be repeated, never a tab invocation.
 if (!$allowSwitch) {return 'refresh'}
 return 'miss'
}
while ($null -ne ($line=[Console]::ReadLine())) {
 try {
  $pair=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($line)) | ConvertFrom-Json
  $reply=ShowChat $pair[0] $pair[1] $pair[2]
  [Console]::WriteLine($reply)
 } catch [Windows.Automation.ElementNotAvailableException] {
  [Console]::WriteLine('refresh')
 } catch { [Console]::WriteLine('miss') }
}
