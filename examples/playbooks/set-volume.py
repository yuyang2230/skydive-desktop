# -*- coding: utf-8 -*-
"""Set/get Windows master volume via pycaw (pycaw+comtypes installed on this machine).

Usage: python set-volume.py [percent]   # no arg = read only
Note: new pycaw wraps the IMMDevice in AudioDevice; use ._dev before Activate.
"""
import sys
import time
from ctypes import cast, POINTER

from comtypes import CLSCTX_ALL
from pycaw.pycaw import AudioUtilities, IAudioEndpointVolume


def main():
    pct = float(sys.argv[1]) if len(sys.argv) > 1 else None
    dev = AudioUtilities.GetSpeakers()
    raw = getattr(dev, '_dev', None) or dev
    vol = cast(raw.Activate(IAudioEndpointVolume._iid_, CLSCTX_ALL, None),
               POINTER(IAudioEndpointVolume))
    before = vol.GetMasterVolumeLevelScalar()
    if pct is not None:
        vol.SetMasterVolumeLevelScalar(pct / 100.0, None)
        time.sleep(0.2)
    after = vol.GetMasterVolumeLevelScalar()
    print("before=%.0f%% after=%.0f%%" % (before * 100, after * 100))


if __name__ == '__main__':
    main()
