# OLD-PATH simulation: PowerShell Add-Type COM interop (what the 1st run tried).
# On this box this cast always fails with E_NOINTERFACE - that IS the point of the demo.
$cs = @"
using System;
using System.Runtime.InteropServices;
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E4"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
    int EnumAudioEndpoints(int d, int m, IntPtr p);
    int GetDefaultAudioEndpoint(int d, int r, out IMMDevice dev);
}
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
    int Activate(ref Guid iid, int clsCtx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o);
}
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
class MMDeviceEnumeratorComObject {}
public static class Probe {
    public static string Run() {
        var x = (IMMDeviceEnumerator)(new MMDeviceEnumeratorComObject());
        return "ok";
    }
}
"@
Add-Type -TypeDefinition $cs
try {
    [Probe]::Run() | Out-Null
    "OLD-PATH: OK"
} catch {
    "OLD-PATH: FAIL -> E_NOINTERFACE (0x80004002)"
}
