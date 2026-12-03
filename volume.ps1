# Set the projector's sound to one normal level and unmute it at each launch,
# so the host is never too quiet or too loud. The projector is every sound out
# on HDMI, the same name rule game.js uses to pick the speaker.

# Windows' own volume scale, 0 to 1.
$projectorLevel = 0.8

# In its own namespace so it can sit beside the GameMic code in mic.ps1.
$volumeCode = @'
using System.Runtime.InteropServices;

namespace SurveyGame {
  [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDeviceEnumerator {
    int EnumAudioEndpoints(); int GetDefaultAudioEndpoint();
    [PreserveSig] int GetDevice([MarshalAs(UnmanagedType.LPWStr)] string id, out IMMDevice device);
  }

  [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDevice {
    [PreserveSig] int Activate(ref System.Guid iid, int context, System.IntPtr options, [MarshalAs(UnmanagedType.IUnknown)] out object item);
  }

  [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
  class MMDeviceEnumerator {}

  // Only the methods up to the last one used, in the order Windows has them.
  [ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioEndpointVolume {
    int RegisterControlChangeNotify(); int UnregisterControlChangeNotify(); int GetChannelCount(); int SetMasterVolumeLevel();
    [PreserveSig] int SetMasterVolumeLevelScalar(float level, System.IntPtr context);
    int GetMasterVolumeLevel();
    [PreserveSig] int GetMasterVolumeLevelScalar(out float level);
    int SetChannelVolumeLevel(); int SetChannelVolumeLevelScalar(); int GetChannelVolumeLevel(); int GetChannelVolumeLevelScalar();
    [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool mute, System.IntPtr context);
    [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool mute);
  }

  public static class Volume {
    static IAudioEndpointVolume Open(string id) {
      IMMDevice device;
      Marshal.ThrowExceptionForHR(((IMMDeviceEnumerator)new MMDeviceEnumerator()).GetDevice(id, out device));
      System.Guid iid = typeof(IAudioEndpointVolume).GUID;
      object item;
      Marshal.ThrowExceptionForHR(device.Activate(ref iid, 23, System.IntPtr.Zero, out item));
      return (IAudioEndpointVolume)item;
    }

    public static float GetLevel(string id) {
      float level;
      Marshal.ThrowExceptionForHR(Open(id).GetMasterVolumeLevelScalar(out level));
      return level;
    }

    public static bool GetMute(string id) {
      bool mute;
      Marshal.ThrowExceptionForHR(Open(id).GetMute(out mute));
      return mute;
    }

    public static void Set(string id, float level) {
      IAudioEndpointVolume volume = Open(id);
      Marshal.ThrowExceptionForHR(volume.SetMute(false, System.IntPtr.Zero));
      Marshal.ThrowExceptionForHR(volume.SetMasterVolumeLevelScalar(level, System.IntPtr.Zero));
    }
  }
}
'@

function Set-ProjectorVolume {
  Add-Type -TypeDefinition $volumeCode -IgnoreWarnings
  $found = $false
  foreach ($e in Get-PnpDevice -Class AudioEndpoint -PresentOnly -ErrorAction Stop) {
    if ($e.InstanceId -notlike 'SWD\MMDEVAPI\{0.0.0.*' -or $e.Status -ne 'OK' -or $e.FriendlyName -notmatch 'HDMI|Display Audio') { continue }
    $id = $e.InstanceId.Substring(13).ToLower()
    $was = "$([math]::Round([SurveyGame.Volume]::GetLevel($id) * 100))%"
    if ([SurveyGame.Volume]::GetMute($id)) { $was += ', muted' }
    Add-Content -LiteralPath $micLog -Value "Projector sound: $($e.FriendlyName) at $was" -Encoding UTF8
    [SurveyGame.Volume]::Set($id, $projectorLevel)
    Add-Content -LiteralPath $micLog -Value "Projector sound now: $([math]::Round([SurveyGame.Volume]::GetLevel($id) * 100))%" -Encoding UTF8
    $found = $true
  }
  if (-not $found) { Add-Content -LiteralPath $micLog -Value 'Projector sound: no HDMI sound out is on, so no change' -Encoding UTF8 }
}
