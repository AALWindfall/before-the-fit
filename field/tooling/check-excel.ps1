#requires -Version 7.2
# Run from the repository root. Only known example files are accepted.
# No user workbook is opened or saved. All changes are made on temporary copies.
[CmdletBinding()]
param(
  [string] $Examples = 'field/example',
  [string] $Report = 'native-excel.json',
  [switch] $CheckCachesOnly
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$culture = [Globalization.CultureInfo]::InvariantCulture
$tolerance = 1e-9
$rootDir = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Examples)
$reportPath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Report)
$scratch = [IO.Path]::GetDirectoryName($reportPath)
$pins = [ordered]@{
  '../../trials.csv'      = '5d3dc896dec313b645d2d8de33109ab174fed7b55e2db9f1754a0f8c48f54366'
  'Decisions.json'        = 'd04dd96368511d01a1447e79fba98249510523f237647624bae9bc4ad9077f32'
  'Repeat-receipt.json'   = '6df49bd662e1721b64d4f1f352978c11c6bf549c262a173a562bdd159b4e0284'
  'Before-the-Fit.xlsx'   = '8a1df3d34200d8cf2a50003777706cc609d3488e17d01b6cf786fb9aa5bf3c93'
  'After-repeats.xlsx'    = '13b9bc17324bbb7d9b6ddb3e18b67b144a617619dcc8837219acbd22b9cfc5a2'
}
function Confirm-AuditCondition($Condition,[string]$Message) {
  if (-not $Condition) {throw $Message}
}
function Get-AuditHash([string]$Path) {
  return (Get-FileHash -Algorithm SHA256 -LiteralPath $Path).Hash.ToLowerInvariant()
}
function Confirm-AuditInputs {
  foreach ($name in $pins.Keys) {
    $actual = Get-AuditHash (Join-Path $rootDir $name)
    Confirm-AuditCondition ($actual -ceq $pins[$name]) "Expected a different revision of $name"
  }
}
function Compare-AuditValue($Expected,$Actual,[string]$Location) {
  if ($null -eq $Expected -or ($Expected -is [string] -and $Expected.Length -eq 0)) {
    Confirm-AuditCondition ($null -eq $Actual -or ($Actual -is [string] -and $Actual.Length -eq 0)) "Expected a blank at $Location"
    return 0.0
  }
  if ($Expected -is [string]) {
    Confirm-AuditCondition ($Actual -is [string] -and $Actual -ceq $Expected) "Text mismatch at $Location"
    return 0.0
  }
  Confirm-AuditCondition ($null -ne $Actual -and $Actual -isnot [string] -and $Actual -isnot [bool]) "Expected a number at $Location"
  $delta = [Math]::Abs([double]$Expected - [double]$Actual)
  Confirm-AuditCondition ($delta -le $tolerance) "Number mismatch at $Location (expected $Expected, found $Actual)"
  return $delta
}
function Read-AuditCache([string]$Path,[int]$SheetCount) {
  $archive = [IO.Compression.ZipFile]::OpenRead($Path)
  try {
    foreach ($index in 1..$SheetCount) {
      $entry = $archive.GetEntry("xl/worksheets/sheet$index.xml")
      $stream = [IO.StreamReader]::new($entry.Open())
      try {[xml]$xml = $stream.ReadToEnd()} finally {$stream.Dispose()}
      foreach ($node in $xml.SelectNodes("//*[local-name()='c'][*[local-name()='f']]")) {
        Confirm-AuditCondition ($index -le 2) 'Unexpected formula outside Plan or Trials'
        $address = $node.GetAttribute('r')
        $sheetName = if ($index -eq 1) {'Plan'} else {'Trials'}
        $raw = $node.SelectSingleNode("*[local-name()='v']").InnerText
        $value = if ($node.GetAttribute('t') -eq 'n') {[double]::Parse($raw,$culture)} else {$raw}
        [pscustomobject]@{
          Sheet=$index; Key="$sheetName!$address"; Address=$address; Value=$value
          Row=[int]$address.Substring(1); Column=([int][char]$address[0] - 64)
        }
      }
    }
  } finally {$archive.Dispose()}
}

# Independent, equal-weight fit. For each length, take the mean squared
# period. The slope is sum(delta x * delta y) / sum(delta x ^ 2) over all
# unordered pairs of length groups. These two fixtures are well conditioned.
function Get-AuditFit([array]$Points) {
  $k = $Points.Count
  if ($k -lt 3) {return @{k=$k; slope=$null; intercept=$null; g=$null}}
  $xy=0.0; $xx=0.0; $sumX=0.0; $sumY=0.0
  for ($i=0; $i -lt $k; $i++) {
    $p=$Points[$i]
    $sumX+=$p.x; $sumY+=$p.y
    for ($j=0; $j -lt $i; $j++) {
      $dx=$p.x-$Points[$j].x
      $xy+=$dx*($p.y-$Points[$j].y); $xx+=$dx*$dx
    }
  }
  $slope=$xy/$xx
  $g=if ($slope -gt 0) {4.0*[Math]::PI*[Math]::PI/$slope} else {$null}
  return @{k=$k; slope=$slope; intercept=(($sumY-$slope*$sumX)/$k); g=$g}
}
function Get-AuditTruth($Fixture,$Changes) {
  $target=if ($Changes.ContainsKey('Target')) {$Changes['Target']} else {3}
  $validTarget=$null -ne $target -and $target -isnot [string] -and $target -ge 1 -and $target -le 10 -and $target -eq [Math]::Floor($target)
  $values=@{}; $bins=@{}; $kept=0; $complete=0; $decided=0; $blocked=0; $gap=0
  foreach ($r in $Fixture.Rows) {
    $n=$r.Number; $mm=$r.Length
    $cycles=if ($Changes.ContainsKey("C$n")) {$Changes["C$n"]} else {$r.Cycles}
    $time=if ($Changes.ContainsKey("D$n")) {$Changes["D$n"]} else {$r.Seconds}
    $choice=if ($Changes.ContainsKey("I$n")) {$Changes["I$n"]} else {$r.Choice}
    if (-not $bins.ContainsKey($mm)) {
      $bins[$mm]=@{total=0; allN=0; allSum=0.0; workingN=0; workingSum=0.0}
    }
    $b=$bins[$mm]; $b.total++
    $square=$null
    if ($null -ne $cycles -and $null -ne $time -and $cycles -gt 0 -and $time -gt 0 -and $cycles -eq [Math]::Floor($cycles)) {
      $square=($time*$time)/($cycles*$cycles)
      $b.allN++; $b.allSum+=$square; $complete++
    }
    if ($r.Blocked -or $null -eq $square) {$effective='Block'; $blocked++}
    elseif ($choice -ceq 'Use') {$effective='Use'; $kept++; $b.workingN++; $b.workingSum+=$square}
    else {$effective='Hold'}
    if ($effective -ne 'Block' -and $choice -ceq $effective) {$decided++}
    $values["Trials!J$n"]=$effective
    $values["Trials!K$n"]=$square
  }
  $allPoints=@(); $workingPoints=@(); $row=11
  foreach ($mm in ($bins.Keys | Sort-Object)) {
    $row++; $b=$bins[$mm]; $x=$mm/1000.0
    $yAll=if ($b.allN) {$b.allSum/$b.allN} else {$null}
    $yUse=if ($b.workingN) {$b.workingSum/$b.workingN} else {$null}
    if ($b.allN) {$allPoints+=@{x=$x;y=$yAll}}
    if ($b.workingN) {$workingPoints+=@{x=$x;y=$yUse}}
    $short=if ($validTarget) {[Math]::Max(0,[int]$target-$b.workingN)} else {$null}
    $gap+=$short
    $values["Plan!B$row"]=$x; $values["Plan!C$row"]=$b.allN; $values["Plan!D$row"]=$yAll
    $values["Plan!E$row"]=$b.workingN; $values["Plan!F$row"]=$yUse
    $values["Plan!G$row"]=$b.total-$b.workingN; $values["Plan!H$row"]=$short
  }
  $values['Plan!D5']=$Fixture.Rows.Count-$kept; $values['Plan!F5']=$decided; $values['Plan!H5']=$blocked
  $values['Plan!B8']=$complete; $values['Plan!B9']=$kept; $values['Plan!G9']=$Fixture.Rows.Count-$kept
  $values['Plan!H9']=if ($validTarget) {$gap} else {$null}
  foreach ($index in 8,9) {
    $fit=if ($index -eq 8) {Get-AuditFit $allPoints} else {Get-AuditFit $workingPoints}
    $values["Plan!C$index"]=$fit.k; $values["Plan!D$index"]=$fit.slope
    $values["Plan!E$index"]=$fit.intercept; $values["Plan!F$index"]=$fit.g
  }
  return $values
}

function New-AuditFixture([bool]$After) {
  $name=if ($After) {'After-repeats.xlsx'} else {'Before-the-Fit.xlsx'}
  $path=Join-Path $rootDir $name
  $snapshot=if ($After) {$returnPacket.ledger[0]} else {$original}
  $source=@(Import-Csv -LiteralPath (Join-Path $rootDir '../../trials.csv') -Encoding utf8)
  Confirm-AuditCondition ($source.Count -eq 30) 'Expected 30 original trials'
  if ($After) {$source+=@($returnPacket.readings)}
  $rows=for ($i=0; $i -lt $source.Count; $i++) {
    $s=$source[$i]; $d=$snapshot.draft.items[$i]
    Confirm-AuditCondition ($s.id -ceq $d.id) "Source ID at offset $i differs"
    $choice=switch ($d.choice) {'use' {'Use'} 'hold' {'Hold'} 'block' {$null} default {throw 'Unknown decision'}}
    $cycles=if ($s.cycles) {[double]::Parse($s.cycles,$culture)} else {$null}
    $seconds=if ($s.seconds) {[double]::Parse($s.seconds,$culture)} else {$null}
    $mm=if ($i -lt 30) {[int]$s.length_mm} else {[int]$s.length}
    $missing=($null -eq $cycles -or $null -eq $seconds)
    Confirm-AuditCondition ($missing -eq ($d.choice -ceq 'block')) "Blocked state at offset $i differs"
    if ($i -lt 30) {
      $prev=$original.draft.items[$i]
      Confirm-AuditCondition ($prev.id -ceq $d.id -and $prev.choice -ceq $d.choice -and $prev.reason -ceq $d.reason) "Inherited decision at offset $i differs"
    }
    [pscustomobject]@{
      Number=($i+5); Id=$s.id; Length=$mm; Cycles=$cycles; Seconds=$seconds; Note=$s.note
      Choice=$choice; Blocked=$missing; State=$d.choice; Reason=$d.reason
    }
  }
  $initial=@{Target=3}
  foreach ($r in $rows) {
    $n=$r.Number; $initial["I$n"]=$r.Choice; $initial["C$n"]=$r.Cycles; $initial["D$n"]=$r.Seconds
  }
  $sheets=if ($After) {4} else {5}
  $expectedCount=if ($After) {123} else {117}
  $coordinates=@(Read-AuditCache $path $sheets)
  $fixture=[pscustomobject]@{
    Name=$name; Path=$path; Hash=$pins[$name]; After=$After; Sheets=$sheets; Rows=$rows; Snapshot=$snapshot
    Coordinates=$coordinates; Initial=$initial; MaxCacheError=0.0
  }
  $truth=Get-AuditTruth $fixture @{}
  Confirm-AuditCondition ($coordinates.Count -eq $expectedCount -and $truth.Count -eq $expectedCount) "Unexpected formula count in $name"
  $seen=@{}
  foreach ($c in $coordinates) {
    Confirm-AuditCondition ($truth.ContainsKey($c.Key) -and -not $seen.ContainsKey($c.Key)) "Unexpected formula at $($c.Key)"
    $seen[$c.Key]=$true
    $delta=Compare-AuditValue $truth[$c.Key] $c.Value "$name cache $($c.Key)"
    $fixture.MaxCacheError=[Math]::Max($fixture.MaxCacheError,$delta)
  }
  foreach ($pair in @(@('B9','accepted'),@('C9','k'),@('F9','g'),@('H9','gap'))) {
    $key=$pair[1]
    $null=Compare-AuditValue $truth["Plan!$($pair[0])"] $snapshot.result.$key "$name saved $key"
  }
  return $fixture
}
function New-AuditCase([string]$Name,[hashtable]$Changes) {
  return [pscustomobject]@{Name=$Name;Changes=$Changes}
}
function Get-AuditCases($Fixture) {
  New-AuditCase 'baseline' @{}
  foreach ($r in $Fixture.Rows) {
    if ($r.Blocked) {continue}
    $next=if ($r.Choice -eq 'Use') {'Hold'} else {'Use'}
    New-AuditCase ("flip-"+$r.Id) @{"I$($r.Number)"=$next}
  }
  New-AuditCase 'blocked-B4' @{I13='Use'}
  New-AuditCase 'blocked-E2' @{I26='Use'}
  New-AuditCase 'blocked-both' @{I13='Use';I26='Use'}
  foreach ($k in 0..3) {
    $changes=@{}
    foreach ($r in $Fixture.Rows) {
      $rank=[array]::IndexOf(@(350,550,850),$r.Length)
      if ($r.Choice -eq 'Use' -and ($rank -lt 0 -or $rank -ge $k)) {
        $changes["I$($r.Number)"]='Hold'
      }
    }
    New-AuditCase "active-lengths-$k" $changes
  }
  foreach ($target in 1,4,10,0,11,2.5,'invalid') { New-AuditCase ('target-'+[string]$target) @{Target=$target} }
  New-AuditCase 'target-cleared' @{Target=$null}
  if ($Fixture.After) {
    # All eight subsets are covered by the baseline, three single flips and these four cases.
    New-AuditCase 'returns-none' @{I35='Hold';I36='Hold';I37='Hold'}
    New-AuditCase 'returns-only-R001' @{I36='Hold';I37='Hold'}
    New-AuditCase 'returns-only-R002' @{I35='Hold';I37='Hold'}
    New-AuditCase 'returns-only-R003' @{I35='Hold';I36='Hold'}
    New-AuditCase 'return-cleared-choice' @{I35=$null}
    New-AuditCase 'return-missing-time' @{D35=$null}
    New-AuditCase 'return-fractional-cycles' @{C36=20.5}
    New-AuditCase 'return-zero-time' @{D37=0}
  }
  New-AuditCase 'restored' @{}
}

function Release-AuditReference($Reference) {
  if ($null -ne $Reference -and [Runtime.InteropServices.Marshal]::IsComObject($Reference)) {
    [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($Reference)
  }
}
function Read-AuditGrid($Sheet,[string]$Address) {
  $range=$Sheet.Range($Address)
  try {$matrix=$range.Value2; return ,$matrix} finally {Release-AuditReference $range}
}
function Set-AuditCell($Plan,$Trials,[string]$Address,$Value) {
  if ($Address -ceq 'Target') {$cell=$Plan.Range('B5')}
  else {
    Confirm-AuditCondition ($Address -cmatch '^[ICD][0-9]+$') 'Only a designed choice, cycle or time can be changed'
    $cell=$Trials.Range($Address)
  }
  try {
    if ($null -eq $Value) {[void]$cell.ClearContents()}
    elseif ($Value -is [string]) {$cell.Value2=$Value}
    else {$cell.Value2=[double]$Value}
  } finally {Release-AuditReference $cell}
}
function Confirm-AuditFormulas($Fixture,$Plan,$Trials) {
  foreach ($sheetIndex in 1,2) {
    if ($sheetIndex -eq 1) {$used=$Plan.UsedRange; $count=57}
    else {$used=$Trials.UsedRange; $count=2*$Fixture.Rows.Count}
    try {
      $found=$used.SpecialCells(-4123)
      try {Confirm-AuditCondition ($found.Count -eq $count) "Excel formula total differs on sheet $sheetIndex"}
      finally {Release-AuditReference $found}
    } finally {Release-AuditReference $used}
  }
  foreach ($coord in $Fixture.Coordinates) {
    if ($coord.Sheet -eq 1) {$cell=$Plan.Range($coord.Address)}
    else {$cell=$Trials.Range($coord.Address)}
    try {
      Confirm-AuditCondition $cell.HasFormula "Excel did not recognize $($coord.Key) as a formula"
      Confirm-AuditCondition ($cell.Text -notmatch '^#') "Clipped or error value at $($coord.Key)"
    } finally {Release-AuditReference $cell}
  }
}
function Confirm-AuditSource($Fixture,$Grid,$Log,$Version) {
  $snapshot=$Fixture.Snapshot
  foreach ($r in $Fixture.Rows) {
    $row=$r.Number; $idx=$row-3
    $null=Compare-AuditValue $r.Id $Grid[$row,1] "Trials!A$row"
    $null=Compare-AuditValue $r.Length $Grid[$row,2] "Trials!B$row"
    $null=Compare-AuditValue $r.Cycles $Grid[$row,3] "Trials!C$row"
    $null=Compare-AuditValue $r.Seconds $Grid[$row,4] "Trials!D$row"
    $null=Compare-AuditValue $r.Note $Grid[$row,5] "Trials!E$row"
    $null=Compare-AuditValue $r.Choice $Grid[$row,9] "Trials!I$row"
    $null=Compare-AuditValue $r.Id $Log[$idx,2] "Review log!B$idx"
    $null=Compare-AuditValue $r.State $Log[$idx,3] "Review log!C$idx"
    $null=Compare-AuditValue $r.Reason $Log[$idx,4] "Review log!D$idx"
    $null=Compare-AuditValue $snapshot.seal $Log[$idx,10] "Review log!J$idx"
    if ($row -gt 34) {
      $null=Compare-AuditValue 'manual' $Grid[$row,6] "Trials!F$row"
      $null=Compare-AuditValue 'manual' $Log[$idx,5] "Review log!E$idx"
      foreach ($column in 6..9) {$null=Compare-AuditValue $null $Log[$idx,$column] "New row $row model evidence"}
    }
  }
  $expected=@($snapshot.revision,3,$snapshot.result.accepted,0,$snapshot.result.gap,$snapshot.result.g,$snapshot.seal,'First',$snapshot.source)
  foreach ($i in 1..9) {$null=Compare-AuditValue $expected[$i-1] $Version[2,$i] "Revisions row 2, column $i"}
  if ($Fixture.After) {
    Confirm-AuditCondition ($Grid[3,5].Contains($original.seal.Substring(0,12)) -and $Grid[3,5].Contains('simulated')) 'Missing link to original exercise'
  }
}
function ConvertTo-AuditSnapshot($Log,$Version) {
  # Compare the entire native value grids after every edit. Do not record note contents.
  return (ConvertTo-Json -InputObject $Log -Depth 4 -Compress)+(ConvertTo-Json -InputObject $Version -Depth 4 -Compress)
}
function Invoke-AuditCalculation($App,$Books) {
  Confirm-AuditCondition (-not $App.Visible -and -not $App.UserControl -and $Books.Count -eq 1) 'Excel isolation changed'
  [void]$App.CalculateFullRebuild()
  $timer=[Diagnostics.Stopwatch]::StartNew()
  while ($App.CalculationState -ne 0) {
    if ($timer.Elapsed.TotalSeconds -gt 20) {throw 'Excel did not finish calculation'}
    Start-Sleep -Milliseconds 50
  }
}
function Invoke-AuditBook($App,$Books,$Fixture) {
  $copy=Join-Path $scratch ('isolated-'+[guid]::NewGuid().ToString('N')+'.xlsx')
  [IO.File]::Copy($Fixture.Path,$copy,$false)
  $book=$sheets=$plan=$trials=$review=$versions=$camera=$null
  $results=[ordered]@{
    file=$Fixture.Name; sha256=$Fixture.Hash; sheets=$Fixture.Sheets; readOnly=$false
    formulaCount=$Fixture.Coordinates.Count; maxCacheVsReference=$Fixture.MaxCacheError
    maxExcelVsReference=0.0; maxExcelVsCache=0.0; initialFormulaValues=[ordered]@{}
    cases=@(); clippedFormulaCells=0; flipCount=0; flipsCloserToReference=0
    snapshotsUnchanged=$false; copyUnchanged=$false; copyRemoved=$false
  }
  try {
    Confirm-AuditCondition ((Get-AuditHash $copy) -ceq $Fixture.Hash) 'Copy did not match source'
    Confirm-AuditCondition ($Books.Count -eq 0 -and -not $App.Visible -and -not $App.UserControl) 'Expected an empty hidden Excel instance'
    # UpdateLinks = 0, ReadOnly = true. The original file is never passed to Excel.
    $book=$Books.Open($copy,0,$true)
    Confirm-AuditCondition ($book.ReadOnly -and $book.FullName -eq $copy -and $Books.Count -eq 1) 'The isolated copy did not open read-only'
    $results.readOnly=$true
    $sheets=$book.Worksheets
    Confirm-AuditCondition ($sheets.Count -eq $Fixture.Sheets) 'Unexpected Excel worksheet count'
    $plan=$sheets.Item('Plan'); $trials=$sheets.Item('Trials')
    $review=$sheets.Item('Review log'); $versions=$sheets.Item('Revisions')
    if (-not $Fixture.After) {
      $camera=$sheets.Item('Camera')
      $cg=Read-AuditGrid $camera 'A1:K3'
      $null=Compare-AuditValue 'short' $cg[2,7] 'Camera!G2'
      $null=Compare-AuditValue 19 $cg[2,8] 'Camera!H2'
      $null=Compare-AuditValue $null $cg[2,9] 'Camera!I2'
      $null=Compare-AuditValue $null $cg[2,10] 'Camera!J2'
      $null=Compare-AuditValue 'available' $cg[3,7] 'Camera!G3'
      $null=Compare-AuditValue 12.318836811 $cg[3,9] 'Camera!I3'
      $null=Compare-AuditValue 1.231883681 $cg[3,10] 'Camera!J3'
      $null=Compare-AuditValue '35, 36, 400, 401' $cg[3,11] 'Camera!K3'
      $results.camera=[ordered]@{rises=$cg[2,8];twentySeconds=$cg[2,9];tenSeconds=$cg[3,9];brackets=$cg[3,11]}
    }
    $end=$Fixture.Rows.Count+4; $logEnd=$Fixture.Rows.Count+1
    $initialSnapshot=$null; $baselineGravity=0.0
    foreach ($case in (Get-AuditCases $Fixture)) {
      $label=$case.Name
      $expected=Get-AuditTruth $Fixture $case.Changes
      try {
        foreach ($edit in $case.Changes.GetEnumerator()) {Set-AuditCell $plan $trials $edit.Key $edit.Value}
        Invoke-AuditCalculation $App $Books
        $pg=Read-AuditGrid $plan 'A1:H17'
        $tg=Read-AuditGrid $trials "A1:M$end"
        $lg=Read-AuditGrid $review "A1:J$logEnd"
        $vg=Read-AuditGrid $versions 'A1:I2'
        $snapshot=ConvertTo-AuditSnapshot $lg $vg
        if ($label -eq 'baseline') {
          $initialSnapshot=$snapshot; $baselineGravity=$pg[9,6]
          Confirm-AuditFormulas $Fixture $plan $trials
          Confirm-AuditSource $Fixture $tg $lg $vg
        }
        if ($label -eq 'restored') {Confirm-AuditSource $Fixture $tg $lg $vg}
        Confirm-AuditCondition ($initialSnapshot -ceq $snapshot) "Snapshot changed during $label"
        foreach ($edit in $case.Changes.GetEnumerator()) {
          $cell=$edit.Key
          if ($cell -eq 'Target') {$entered=$pg[5,2]}
          else {$entered=$tg[[int]$cell.Substring(1),([int][char]$cell[0]-64)]}
          $null=Compare-AuditValue $edit.Value $entered "$label input $cell"
        }
        $caseMax=0.0
        foreach ($coord in $Fixture.Coordinates) {
          if ($coord.Sheet -eq 1) {$actual=$pg[$coord.Row,$coord.Column]}
          else {$actual=$tg[$coord.Row,$coord.Column]}
          $delta=Compare-AuditValue $expected[$coord.Key] $actual "$($Fixture.Name) $label $($coord.Key)"
          $caseMax=[Math]::Max($caseMax,$delta)
          if ($label -eq 'baseline') {
            $fromCache=Compare-AuditValue $coord.Value $actual "$label cached $($coord.Key)"
            $results.maxExcelVsCache=[Math]::Max($results.maxExcelVsCache,$fromCache)
            $results.initialFormulaValues[$coord.Key]=$actual
          }
        }
        $results.maxExcelVsReference=[Math]::Max($results.maxExcelVsReference,$caseMax)
        $lengths=[ordered]@{}
        foreach ($i in 12..17) {$lengths[[string]$pg[$i,1]]=$pg[$i,8]}
        $state=[ordered]@{
          name=$label; edits=$case.Changes; used=$pg[9,2]; lengths=$pg[9,3]; g=$pg[9,6]
          gap=$pg[9,8]; gapsByLength=$lengths; blocked=$pg[5,8]; maxAbsError=$caseMax
        }
        if ($label.StartsWith('flip-')) {
          $results.flipCount++
          $state.closer=[Math]::Abs($pg[9,6]-9.80665) -lt [Math]::Abs($baselineGravity-9.80665)
          if ($state.closer) {$results.flipsCloserToReference++}
        }
        $results.cases+=$state
      } finally {
        foreach ($key in $case.Changes.Keys) {Set-AuditCell $plan $trials $key $Fixture.Initial[$key]}
      }
    }
    Confirm-AuditCondition ($results.flipCount -eq ($Fixture.Rows.Count-2)) 'Missing a one-row flip'
    if (-not $Fixture.After) {Confirm-AuditCondition ($results.flipsCloserToReference -eq 13) 'Expected 13 closer estimates'}
    $results.snapshotsUnchanged=$true
    $results.formulaComparisons=$results.cases.Count*$results.formulaCount
  } finally {
    try {
      if ($null -ne $book) {[void]$book.Close($false)}
    } finally {
      Release-AuditReference $camera
      Release-AuditReference $versions
      Release-AuditReference $review
      Release-AuditReference $trials
      Release-AuditReference $plan
      Release-AuditReference $sheets
      Release-AuditReference $book
    }
    Confirm-AuditCondition ((Get-AuditHash $copy) -ceq $Fixture.Hash) 'Copy was changed on disk'
    $results.copyUnchanged=$true
    Remove-Item -LiteralPath $copy -Force
    $results.copyRemoved=-not (Test-Path -LiteralPath $copy)
    Confirm-AuditCondition $results.copyRemoved 'Temporary workbook still present'
  }
  return $results
}

Confirm-AuditInputs
$original=@(Get-Content -LiteralPath (Join-Path $rootDir 'Decisions.json') -Raw -Encoding utf8 | ConvertFrom-Json)[0]
$returnPacket=Get-Content -LiteralPath (Join-Path $rootDir 'Repeat-receipt.json') -Raw -Encoding utf8 | ConvertFrom-Json
Confirm-AuditCondition ($returnPacket.parent.seal -ceq $original.seal -and $returnPacket.parent.source -ceq $original.source) 'Return came from another decision'
Confirm-AuditCondition ($returnPacket.parent.mode -ceq 'practice' -and $returnPacket.readings.Count -eq 3) 'Expected the practice returns'
$fixtures=@((New-AuditFixture $false),(New-AuditFixture $true))
if ($CheckCachesOnly) {
  foreach ($item in $fixtures) {
    $scenarios=@(Get-AuditCases $item)
    foreach ($scenario in $scenarios) {$null=Get-AuditTruth $item $scenario.Changes}
    Write-Output ("Cache only | {0} | {1} formulas | max abs error {2:G4} | {3} planned states" -f $item.Name,$item.Coordinates.Count,$item.MaxCacheError,$scenarios.Count)
  }
  return
}
Confirm-AuditCondition ($IsWindows -and [Threading.Thread]::CurrentThread.GetApartmentState() -eq 'STA') 'Start PowerShell 7 with -STA on Windows.'
Confirm-AuditCondition ([IO.Directory]::Exists($scratch) -and [IO.Path]::GetExtension($reportPath) -eq '.json' -and -not (Test-Path -LiteralPath $reportPath)) 'Choose a new JSON report path in an existing directory.'
if (-not ('BeforeFitWindowOwner' -as [type])) {
  Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class BeforeFitWindowOwner {
  [DllImport("user32.dll")]
  public static extern uint GetWindowThreadProcessId(IntPtr window, out int processId);
}
'@
}

# Only process IDs are sampled. No attached instances, workbook inventories,
# window titles or user paths are read from existing applications.
$existing=@([Diagnostics.Process]::GetProcessesByName('EXCEL') | ForEach-Object {
  try {$_.Id} finally {$_.Dispose()}
})
$app=$books=$ownerProcess=$null
$owns=$false; $exited=$false
$summary=[ordered]@{
  schema='before-the-fit/desktop-excel-1'; utc=[DateTime]::UtcNow.ToString('yyyy-MM-ddTHH:mm:ssZ')
  engine='Microsoft Excel desktop'; operation='CalculateFullRebuild'; tolerance=$tolerance
  independentFit='Mean squared period by length, pairwise differences with free intercept'
  sourceCsv=$pins['../../trials.csv']; decisions=$pins['Decisions.json']; returns=$pins['Repeat-receipt.json']
  books=@()
}
try {
  $activated=[DateTime]::UtcNow
  $app=New-Object -ComObject Excel.Application
  [int]$ownerId=0
  [void][BeforeFitWindowOwner]::GetWindowThreadProcessId([IntPtr]$app.Hwnd,[ref]$ownerId)
  Confirm-AuditCondition ($ownerId -gt 0 -and $existing -notcontains $ownerId) 'Excel did not provide a separate process. Aborting without changing its settings.'
  $ownerProcess=[Diagnostics.Process]::GetProcessById($ownerId)
  Confirm-AuditCondition ($ownerProcess.ProcessName -eq 'EXCEL' -and $ownerProcess.StartTime.ToUniversalTime() -ge $activated -and -not $app.Visible -and -not $app.UserControl) 'Expected a freshly activated hidden Excel server'
  $books=$app.Workbooks
  Confirm-AuditCondition ($books.Count -eq 0) 'Expected a new empty Excel instance'
  $owns=$true
  $app.AutomationSecurity=3
  $app.EnableEvents=$false
  $app.DisplayAlerts=$false
  $app.ScreenUpdating=$false
  $summary.version=[string]$app.Version; $summary.build=[string]$app.Build
  $summary.isolatedHiddenProcess=$true
  foreach ($item in $fixtures) {
    $out=Invoke-AuditBook $app $books $item
    $summary.books+=$out
    Write-Output ("PASS | {0} | {1} formulas x {2} states | {3} flips | max abs error {4:G4}" -f $out.file,$out.formulaCount,$out.cases.Count,$out.flipCount,$out.maxExcelVsReference)
  }
} finally {
  try {
    if ($owns) {
      # Never quit an instance if its ownership or use changed during the run.
      Confirm-AuditCondition ($books.Count -eq 0 -and -not $app.Visible -and -not $app.UserControl) 'Unexpected user activity. Refusing to quit that application.'
      [void]$app.Quit()
    }
  } finally {
    Release-AuditReference $books
    Release-AuditReference $app
    $app=$books=$null
    [GC]::Collect(); [GC]::WaitForPendingFinalizers()
    [GC]::Collect(); [GC]::WaitForPendingFinalizers()
    if ($null -ne $ownerProcess) {
      try {if ($owns) {$exited=$ownerProcess.WaitForExit(15000)}}
      finally {$ownerProcess.Dispose()}
    }
    Confirm-AuditInputs
    if ($owns) {
      Confirm-AuditCondition $exited 'The private Excel process did not exit promptly. No process was force-terminated.'
      Write-Output 'CLEAN | Private Excel process exited and all five input hashes still match.'
    }
  }
}
$summary.isolatedProcessExited=$exited
$summary.sourceFilesUnchanged=$true
$summary.formulaComparisons=0
foreach ($checked in $summary.books) {$summary.formulaComparisons+=$checked.formulaComparisons}
$text=ConvertTo-Json -InputObject $summary -Depth 12
$file=[IO.File]::Open($reportPath,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
try {
  $encoded=[Text.UTF8Encoding]::new($false).GetBytes($text+[Environment]::NewLine)
  $file.Write($encoded,0,$encoded.Length)
} finally {$file.Dispose()}
