"""Smoke test for an isolated Android emulator with an empty media library."""
import re
import subprocess
import tempfile
import time
import wave
import xml.etree.ElementTree as ET
from pathlib import Path

PACKAGE = "in.mohan.mymusic"


def adb(*args):
    return subprocess.check_output(["adb", *args], timeout=40, text=True)


def shell(*args):
    return adb("shell", *args)


def wait_for(description, check, seconds=90):
    until = time.monotonic() + seconds
    while time.monotonic() < until:
        result = check()
        if result:
            print(description, flush=True)
            return result
        time.sleep(2)
    raise AssertionError(description)


def screen(name):
    from PIL import Image
    from io import BytesIO
    raw = subprocess.check_output(["adb", "exec-out", "screencap", "-p"])
    Path(name+".png").write_bytes(raw)
    return Image.open(BytesIO(raw)).convert("RGB")


def tap(label):
    def locate():
        # A React Native Pressable can expose its text as an accessibility label.
        screen("search-"+label.replace(" ", "-"))
        shell("rm","-f","/data/local/tmp/mymusic-ui.xml")
        print(shell("uiautomator", "dump", "/data/local/tmp/mymusic-ui.xml"), flush=True)
        xml = shell("sh", "-c", "'cat /data/local/tmp/mymusic-ui.xml 2>/dev/null || true'")
        if "<hierarchy" not in xml:
            return False
        root = ET.fromstring(xml)
        for node in root.iter("node"):
            if label in (node.get("text", ""), node.get("content-desc", "")) or (label=="Pause" and node.get("resource-id","").endswith("transportToggle")):
                x, y, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds")))
                shell("input", "tap", str((x+x2)//2), str((y+y2)//2))
                return True
        if label=="Shuffle all":
            for node in root.iter("node"):
                if node.get("text")=="Scan again":
                    x, y, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds")))
                    shell("input", "tap", str((x+x2)//2), str((y+y2)//2))
                    return False
        print([node.get("text") or node.get("content-desc")
               for node in root.iter("node") if node.get("text") or node.get("content-desc")][-30:])
        return False
    wait_for("Tapped "+label, locate, 25)


def playing(except_track=""):
    sessions = shell("dumpsys", "media_session")
    names = re.findall(r"MyMusicSample[1-5]", sessions)
    if PACKAGE in sessions and re.search(r"state=(?:PLAYING|3)", sessions) and names:
        if names[0] != except_track:
            return names[0]
    print("\n".join(line for line in sessions.splitlines() if "state=" in line or "metadata:" in line))
    return False


assert any(shell("getprop", prop).strip() == "1" for prop in ("ro.kernel.qemu","ro.boot.qemu")), "Only run on an emulator"
with tempfile.TemporaryDirectory() as work:
    for i in range(1, 6):
        path = Path(work) / f"MyMusicSample{i}.wav"
        with wave.open(str(path), "wb") as f:
            f.setparams((1, 2, 16000, 0, "NONE", ""))
            f.writeframes(bytes(2*16000*90))
        dest = "/sdcard/Music/" + path.name
        adb("push", str(path), dest)
        shell("am", "broadcast", "-a", "android.intent.action.MEDIA_SCANNER_SCAN_FILE", "-d", "file://" + dest)
wait_for("Five local tracks indexed", lambda: shell("content", "query", "--uri", "content://media/external/audio/media", "--projection", "title").count("MyMusicSample") >= 5)
wait_for("Media durations ready", lambda: len(re.findall(r"duration=[1-9]\d+",shell("content", "query", "--uri", "content://media/external/audio/media", "--projection", "duration"))) >= 5)
shell("am", "start", "-W", "-n", PACKAGE + "/.MainActivity")
time.sleep(4)
tap("Shuffle all")
track = wait_for("Playing", playing)
shell("input", "keyevent", "KEYCODE_HOME")
time.sleep(2)
seen = [track]
for _ in range(5):
    shell("input", "keyevent", "KEYCODE_MEDIA_NEXT")
    track = wait_for("Advanced in background", lambda: playing(seen[-1]), 15)
    seen.append(track)
print("Playback order", seen)
assert len(set(seen[:5])) == 5 and seen[0] == seen[-1]
shell("am", "start", "-W", "-n", PACKAGE + "/.MainActivity")
time.sleep(1)
print("Session after reopening",playing())
# Playback changes the progress bar every 600 ms. UIAutomator's idle wait
# can now return a stale dump. Locate the solid accent button in a fresh
# screenshot and check the result through Android's own MediaSession.
img = screen("mini")
w,h = img.size
candidates = []
for y in range(int(h*.60),int(h*.94)):
    xs = [x for x in range(w//2,w) if sum(abs(a-b) for a,b in zip(img.getpixel((x,y)),(193,171,255))) < 20]
    if len(xs)>w*.036:
        candidates.append((len(xs), (xs[0]+xs[-1])//2, y))
assert candidates, "No visible transport button"
_, x, _ = max(candidates)
y = candidates[len(candidates)//2][2]
print("Tapping the mini player's accent button", x, y, w, h)
shell("input","tap",str(x),str(y))
time.sleep(1)
screen("paused")
wait_for("Pause reflected in Android session", lambda: re.search(r"state=(?:PAUSED|2)", shell("dumpsys", "media_session")), 15)
print("Player resumed and paused from the mini player")

tap("Now playing "+track)
time.sleep(1)
screen("full")
