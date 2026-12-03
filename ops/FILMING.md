# Filming the phone

The phone page is half the demo. Mirror the Android phone onto the laptop so one screen recording
holds the console, the pipeline and the phone, with the phone's audio (Gemini's voice) in it.

## Mirror with scrcpy

[scrcpy](https://github.com/Genymobile/scrcpy) mirrors an Android screen over USB. Audio forwarding
needs scrcpy 2.0 or newer and Android 11 or newer. Installing it is your call:

```bash
brew install scrcpy          # also pulls adb (android-platform-tools)
```

On the phone: Settings > About phone > tap Build number 7 times, then Developer options > USB
debugging on. Plug in, accept the prompt, then:

```bash
adb devices                                   # the phone is listed as "device"
scrcpy --version                              # 2.0 or newer for audio

# Mirror with audio, phone stays awake, screen keeps showing on the phone too
scrcpy --audio-source=output --stay-awake --window-title "Ship Gate phone" \
       --max-size 1280 --video-bit-rate 8M

# Record the mirror straight to a file as well (keeps audio)
scrcpy --audio-source=output --stay-awake --record phone-take1.mkv
```

Notes:

- With audio forwarding on, the sound plays on the laptop, not the phone speaker. Wear headphones or
  keep the laptop volume low, or the phone mic hears Gemini and barge-in misfires. Test barge-in
  (talk over Gemini) before the real take: it must be audible in the recording.
- If audio fails (Android 10 or older), add `--no-audio` and record the phone's sound with the
  camera shot below instead.
- Wireless, once paired over USB: `adb tcpip 5555`, unplug, `adb connect <phone-ip>:5555`, then
  `scrcpy ...` as above. USB is steadier for a take.
- Microphone permission for the Ship Gate page or app is on the phone; scrcpy does not forward the
  laptop mic.

## One camera shot

One take of a hand holding the phone, to show it is a real phone and a real voice.

- Camera on a stand, at chest height, looking slightly down at the phone held in one hand. Phone
  screen fills about a third of the frame; the laptop screen out of shot or dark (no reflections).
- Brightness on the phone at about 70 percent, auto-brightness off, Do Not Disturb on, battery
  and clock visible but no notifications.
- Lock focus and exposure on the phone screen (tap and hold on most camera apps).
- Speak at normal volume, about 30 cm from the phone. Room quiet; fan off.
- Record this shot and the scrcpy mirror at the same time, then clap once at the start so the two
  can be lined up in the edit.
