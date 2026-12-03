# Local server for the game. Play.cmd starts it hidden. It opens the game
# window, then quits once the page has stopped pinging for 90 seconds.
$root = $PSScriptRoot
$types = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.woff2' = 'font/woff2'; '.mp3' = 'audio/mpeg' }

function Open-Game($url) {
  # The mic is allowed without asking. --test-type hides the warning bar
  # the browser would otherwise show for that.
  $flags = "--app=$url --start-fullscreen --autoplay-policy=no-user-gesture-required " +
           "--use-fake-ui-for-media-stream --test-type " +
           "--no-first-run --no-default-browser-check"
  # With a TV or monitor plugged in as a second screen, the game opens on that screen.
  try {
    Add-Type -AssemblyName System.Windows.Forms
    $tv = [System.Windows.Forms.Screen]::AllScreens | Where-Object { -not $_.Primary } | Select-Object -First 1
    if ($tv) { $flags += " --window-position=$($tv.Bounds.X + 50),$($tv.Bounds.Y + 50)" }
  } catch {}
  # Chrome first: its listening is the one tested with the stand mic. Each browser keeps its own profile.
  foreach ($browser in 'chrome', 'msedge') {
    $profileDir = Join-Path $env:LOCALAPPDATA "SurveyGameProfile-$browser"
    try { Start-Process $browser -ArgumentList "$flags `"--user-data-dir=$profileDir`"" -ErrorAction Stop; return } catch {}
  }
  Start-Process $url
}

function Send-File($ctx) {
  $res = $ctx.Response
  $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
  if ($path -eq '/ping') { $res.AddHeader('X-Survey-Game', '1'); $res.StatusCode = 204; return }
  if ($path -eq '/') { $path = '/index.html' }
  $base = $root.TrimEnd('\', '/') + [IO.Path]::DirectorySeparatorChar
  $file = [IO.Path]::GetFullPath((Join-Path $base $path.TrimStart('/')))
  if (-not $file.StartsWith($base, [StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path -LiteralPath $file -PathType Leaf)) {
    $res.StatusCode = 404; return
  }
  $type = $types[[IO.Path]::GetExtension($file).ToLower()]
  if (-not $type) { $type = 'application/octet-stream' }
  $bytes = [IO.File]::ReadAllBytes($file)
  $res.ContentType = $type
  $res.AddHeader('Cache-Control', 'no-cache')
  $res.ContentLength64 = $bytes.Length
  $res.OutputStream.Write($bytes, 0, $bytes.Length)
}

# Take the first free port from 47321 up. If a copy of this server is still
# running on one, reuse it so the game keeps the same address.
$listener = $null
for ($p = 47321; $p -le 47340 -and -not $listener; $p++) {
  $l = New-Object System.Net.HttpListener
  $l.Prefixes.Add("http://localhost:$p/")
  try { $l.Start(); $listener = $l; $port = $p }
  catch {
    $l.Close()
    try {
      $r = Invoke-WebRequest "http://localhost:$p/ping" -UseBasicParsing -TimeoutSec 2
      if ($r.Headers['X-Survey-Game']) { Open-Game "http://localhost:$p/"; exit }
    } catch {}
  }
}
# No port worked: open the page straight from the folder instead.
if (-not $listener) { Open-Game ([Uri](Join-Path $root 'index.html')).AbsoluteUri; exit 1 }
# A mic plugged into the laptop by cable is the one the game listens to while
# it runs (mic.ps1). If a step there goes wrong, it is skipped, and the error
# goes in mic-log.txt.
$micBack = $null
$micLog = Join-Path $root 'mic-log.txt'
Set-Content -LiteralPath $micLog -Value "Game started $(Get-Date -Format 'yyyy-MM-dd HH:mm')" -Encoding UTF8
$Error.Clear()
# The projector's sound is set to one normal level first (volume.ps1).
try { . (Join-Path $root 'volume.ps1'); Set-ProjectorVolume }
catch { "Error: $_" | Add-Content -LiteralPath $micLog -Encoding UTF8; $Error.Clear() }
try { . (Join-Path $root 'mic.ps1'); $micBack = Use-CableMic }
catch { $Error | ForEach-Object { "Error: $_" } | Add-Content -LiteralPath $micLog -Encoding UTF8 }
Open-Game "http://localhost:$port/"

$last = Get-Date
$next = $listener.GetContextAsync()
while (((Get-Date) - $last).TotalSeconds -lt 90) {
  try { if (-not $next.Wait(1000)) { continue } } catch { break }
  $ctx = $next.Result
  $next = $listener.GetContextAsync()
  $last = Get-Date
  try { Send-File $ctx; $ctx.Response.Close() } catch { $ctx.Response.Abort() }
}
$listener.Stop()
if ($micBack) { Restore-Mic $micBack }
