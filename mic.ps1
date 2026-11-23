# server.ps1 loads this. If one mic is plugged into the laptop by USB (not a
# part of the laptop, not Bluetooth), it becomes the laptop's default
# recording device while the game runs, because the browser listens to the
# default one. Restore-Mic puts the old one back. That mic is also turned all
# the way up, and if its USB part has taken over the sound out, the sound out
# moves back to the one used before. Each step is written to mic-log.txt
# ($micLog, named by server.ps1).

$gameMicCode = @'
using System.Runtime.InteropServices;

[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
  int EnumAudioEndpoints();
  [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice device);
  [PreserveSig] int GetDevice([MarshalAs(UnmanagedType.LPWStr)] string id, out IMMDevice device);
}

[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
  [PreserveSig] int Activate(ref System.Guid iid, int context, System.IntPtr options, [MarshalAs(UnmanagedType.IUnknown)] out object item);
  int OpenPropertyStore();
  [PreserveSig] int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
}

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
class MMDeviceEnumerator {}

// Not documented by Microsoft; the Sound control panel sets the default with it.
[ComImport, Guid("F8679F50-850A-41CF-9C72-430F290290C8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IPolicyConfig {
  int GetMixFormat(); int GetDeviceFormat(); int ResetDeviceFormat(); int SetDeviceFormat();
  int GetProcessingPeriod(); int SetProcessingPeriod(); int GetShareMode(); int SetShareMode();
  int GetPropertyValue(); int SetPropertyValue();
  [PreserveSig] int SetDefaultEndpoint([MarshalAs(UnmanagedType.LPWStr)] string id, int role);
}

[ComImport, Guid("870AF99C-171D-4F9E-AF0D-E63DF40C2BC9")]
class PolicyConfigClient {}

// Only the methods up to the one used, in the order Windows has them.
[ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  int RegisterControlChangeNotify(); int UnregisterControlChangeNotify(); int GetChannelCount(); int SetMasterVolumeLevel();
  [PreserveSig] int SetMasterVolumeLevelScalar(float level, System.IntPtr context);
}

public static class GameMic {
  // Flow 0 is playback, 1 is recording. Role 0 is console, 1 is multimedia,
  // 2 is communications.
  public static string GetDefault(int flow, int role) {
    IMMDevice device;
    Marshal.ThrowExceptionForHR(((IMMDeviceEnumerator)new MMDeviceEnumerator()).GetDefaultAudioEndpoint(flow, role, out device));
    string id;
    Marshal.ThrowExceptionForHR(device.GetId(out id));
    return id;
  }

  public static void SetDefault(string id, int role) {
    Marshal.ThrowExceptionForHR(((IPolicyConfig)new PolicyConfigClient()).SetDefaultEndpoint(id, role));
  }

  // Level 0 to 1, the slider on the Levels tab of the Sound control panel.
  public static void SetLevel(string id, float level) {
    IMMDevice device;
    Marshal.ThrowExceptionForHR(((IMMDeviceEnumerator)new MMDeviceEnumerator()).GetDevice(id, out device));
    System.Guid iid = typeof(IAudioEndpointVolume).GUID;
    object volume;
    // 23 is CLSCTX_ALL.
    Marshal.ThrowExceptionForHR(device.Activate(ref iid, 23, System.IntPtr.Zero, out volume));
    Marshal.ThrowExceptionForHR(((IAudioEndpointVolume)volume).SetMasterVolumeLevelScalar(level, System.IntPtr.Zero));
  }
}
'@

# Names of the laptop's sound devices by id, for the log.
$micNames = @{}

function Write-MicLog($line) { Add-Content -LiteralPath $micLog -Value $line -Encoding UTF8 }

function Get-MicName($id) { if ($micNames[$id]) { $micNames[$id] } else { $id } }

function Get-ContainerId($instanceId) {
  (Get-PnpDeviceProperty -InstanceId $instanceId -KeyName DEVPKEY_Device_ContainerId -ErrorAction SilentlyContinue).Data
}

# The one recording device plugged in by USB that is not part of the laptop
# (a laptop's own webcam mic is), or nothing.
function Find-CableMic {
  $laptop = [guid]'00000000-0000-0000-ffff-ffffffffffff'
  $usb = @{}
  foreach ($d in Get-PnpDevice -Class MEDIA -PresentOnly -ErrorAction Stop) {
    if ($d.InstanceId -notlike 'USB\*') { continue }
    $c = Get-ContainerId $d.InstanceId
    if ($c -and [guid]"$c" -ne $laptop) { $usb["$c"] = $d.FriendlyName }
  }
  Write-MicLog "USB sound devices: $($usb.Values -join ', ')"
  $mics = @()
  foreach ($e in Get-PnpDevice -Class AudioEndpoint -PresentOnly -ErrorAction Stop) {
    if ($e.InstanceId -notlike 'SWD\MMDEVAPI\*') { continue }
    $micNames[$e.InstanceId.Substring(13).ToLower()] = $e.FriendlyName
    if ($e.InstanceId -notlike 'SWD\MMDEVAPI\{0.0.1.*') { continue }
    $byUsb = $e.Status -eq 'OK' -and $usb.ContainsKey("$(Get-ContainerId $e.InstanceId)")
    Write-MicLog "Mic: $($e.FriendlyName), $($e.Status)$(if ($byUsb) { ', by USB' })"
    if ($byUsb) { $mics += $e }
  }
  if ($mics.Count -eq 1) { return $mics[0] }
  Write-MicLog "Mics by USB: $($mics.Count), so no switch"
}

# When a sound out was last made the default, as text that sorts by time, or
# '' if never. Windows keeps that time in the registry as Role:0.
function Get-LastDefault($id) {
  $key = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\MMDevices\Audio\Render\' + $id.Split('.')[-1]
  $t = (Get-ItemProperty -LiteralPath $key -ErrorAction SilentlyContinue).'Role:0'
  if ($t.Length -ne 16) { return '' }
  # A SYSTEMTIME: year, month, day of week, day, hour, minute, second, ms.
  (0, 2, 6, 8, 10, 12, 14 | ForEach-Object { '{0:D5}' -f [BitConverter]::ToUInt16($t, $_) }) -join ''
}

# A USB part with a headphone jack can take over the sound out, and then the
# host goes quiet, since nothing is plugged into that jack. If it has, the
# sound out moves back to the one used before it (or else the laptop's own
# speakers) and stays there after the game. $usbBox is the USB part's container.
function Move-SoundOut($usbBox) {
  $laptop = [guid]'00000000-0000-0000-ffff-ffffffffffff'
  $old = @(0, 1, 2 | ForEach-Object { [GameMic]::GetDefault(0, $_) })
  Write-MicLog "Sound out: $(($old | ForEach-Object { Get-MicName $_ }) -join ' / ')"
  $onUsb = @()
  $others = @()
  foreach ($e in Get-PnpDevice -Class AudioEndpoint -PresentOnly -ErrorAction Stop) {
    if ($e.InstanceId -notlike 'SWD\MMDEVAPI\{0.0.0.*') { continue }
    $id = $e.InstanceId.Substring(13).ToLower()
    $box = "$(Get-ContainerId $e.InstanceId)"
    if ($box -eq $usbBox) { $onUsb += $id }
    elseif ($e.Status -eq 'OK') {
      $others += [pscustomobject]@{ Id = $id; Last = Get-LastDefault $id; Laptop = $box -and [guid]$box -eq $laptop }
    }
  }
  $roles = @(0, 1, 2 | Where-Object { $old[$_] -in $onUsb })
  if ($roles.Count -eq 0) { return }
  $to = ($others | Sort-Object Last, Laptop -Descending | Select-Object -First 1).Id
  if (-not $to) { Write-MicLog 'No other sound out is on, so no move'; return }
  foreach ($role in $roles) { [GameMic]::SetDefault($to, $role) }
  Write-MicLog "Sound out now: $((0, 1, 2 | ForEach-Object { Get-MicName ([GameMic]::GetDefault(0, $_)) }) -join ' / ')"
}

# Make that mic the default recording device, turn it all the way up, and
# keep the sound out off its USB part. Returns the old mic defaults to put
# back, or nothing if no mic was switched.
function Use-CableMic {
  $mic = Find-CableMic
  if (-not $mic) { return }
  $id = $mic.InstanceId.Substring(13).ToLower()
  Add-Type -TypeDefinition $gameMicCode -IgnoreWarnings
  $old = @(0, 1, 2 | ForEach-Object { [GameMic]::GetDefault(1, $_) })
  Write-MicLog "Before: $(($old | ForEach-Object { Get-MicName $_ }) -join ' / ')"
  try {
    foreach ($role in 0, 1, 2) { [GameMic]::SetDefault($id, $role) }
    Write-MicLog "Now: $(Get-MicName ([GameMic]::GetDefault(1, 0)))"
  } catch { Write-MicLog "Error: $_" }
  # A stage mic is quieter than a laptop's own, so it goes all the way up and
  # stays there.
  try { [GameMic]::SetLevel($id, 1); Write-MicLog 'Mic level: 100%' } catch { Write-MicLog "Error: $_" }
  try { Move-SoundOut "$(Get-ContainerId $mic.InstanceId)" } catch { Write-MicLog "Error: $_" }
  $old
}

function Restore-Mic($old) {
  for ($role = 0; $role -lt 3; $role++) {
    try { [GameMic]::SetDefault($old[$role], $role) } catch { Write-MicLog "Error: $_" }
  }
  try { Write-MicLog "Put back: $(Get-MicName ([GameMic]::GetDefault(1, 0)))" } catch { Write-MicLog "Error: $_" }
}
