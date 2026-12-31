"""Smoke test for an isolated Android emulator with an empty media library."""
import re
import subprocess
import tempfile
import time
import wave
import xml.etree.ElementTree as ET
from pathlib import Path

PACKAGE = "in.mohan.mymusic.player"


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
            f.writeframes(bytes(2*16000*35))
        dest = "/sdcard/Music/" + path.name
        adb("push", str(path), dest)
        shell("am", "broadcast", "-a", "android.intent.action.MEDIA_SCANNER_SCAN_FILE", "-d", "file://" + dest)
wait_for("Five local tracks indexed", lambda: shell("content", "query", "--uri", "content://media/external/audio/media", "--projection", "title").count("MyMusicSample") >= 5)
wait_for("Media durations ready", lambda: len(re.findall(r"duration=[1-9]\d+",shell("content", "query", "--uri", "content://media/external/audio/media", "--projection", "duration"))) >= 5)
shell("am", "start", "-W", "-n", PACKAGE + "/in.mohan.mymusic.MainActivity")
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
shell("am", "start", "-W", "-n", PACKAGE + "/in.mohan.mymusic.MainActivity")
time.sleep(1)
print("Session after reopening",playing())
# Playback changes the progress bar every 600 ms. UIAutomator's idle wait
# can now return a stale dump. Locate the solid accent button in a fresh
# screenshot and check the result through Android's own MediaSession.
img = screen("mini")
w,h = img.size
candidates = []
for y in range(int(h*.69),int(h*.827)):
    xs = [x for x in range(int(w*.61),int(w*.87)) if sum(abs(a-b) for a,b in zip(img.getpixel((x,y)),(255,100,130))) < 62]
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
time.sleep(2.0)
screen("full")
tap("Collapse")
time.sleep(.6)
# Run with a live clock too. Android must keep the same active audio session.
tap("Now playing "+track)
time.sleep(.7)
shell("input","keyevent","KEYCODE_MEDIA_PLAY")
wait_for("Playing before minimize",playing)
shell("input","swipe",str(w//2),str(int(h*.37)),str(w//2),str(int(h*.81)),"310")
time.sleep(.7)
screen("playing-minimized")
assert playing()==track
shell("input","keyevent","KEYCODE_MEDIA_PAUSE")
time.sleep(.65)
shell("dumpsys","gfxinfo",PACKAGE,"reset")
tap("Options for MyMusicSample1")
time.sleep(.45)
screen("track-sheet")
print("Song menu frame report", [line.strip() for line in shell("dumpsys","gfxinfo",PACKAGE).splitlines() if "percentile" in line or "Janky frames" in line][:6])
tap("Audio details")
time.sleep(.45)
screen("details")
tap("Close")
tap("Settings")
tap("Black")
time.sleep(.6)
mono=screen("black")
def check_mono(img):
    rgb=img.crop((0,int(h*.055),w,int(h*.91))).getextrema()
    chroma=max(max(px)-min(px) for px in img.crop((0,int(h*.055),w,int(h*.91))).resize((200,350)).getdata())
    print("Black mode channel spread",chroma,rgb)
    assert chroma<5
check_mono(mono)
tap("Library")
time.sleep(.6)
check_mono(screen("black-library"))
tap("Now playing "+track)
time.sleep(1.2)
check_mono(screen("black-full"))
shell("input","swipe",str(w//2),str(int(h*.38)),str(w//2),str(int(h*.79)),"320")
time.sleep(.7)
check_mono(screen("minimized"))
tap("Settings")
tap("Ocean")
time.sleep(.7)
on = screen("glass-on")
from PIL import ImageChops, ImageStat
intensity = []
for effect in ("Subtle", "Vivid", "Balanced"):
    tap("Glass intensity")
    tap(effect)
    time.sleep(.8)
    intensity.append(screen("glass-"+effect.lower()))
for lhs, rhs in [(0,2),(2,1)]:
    diff=sum(ImageStat.Stat(ImageChops.difference(intensity[lhs],intensity[rhs])).mean)
    print("Glass intensity delta",lhs,rhs,diff)
    assert diff > 9
tap("Switch glass")
time.sleep(.7)
off = screen("glass-off")
from PIL import ImageChops, ImageStat
delta = ImageStat.Stat(ImageChops.difference(on, off)).mean
print("Glass pixel difference", delta)
assert sum(delta)>15
tap("Switch glass")
tap("Switch dark mode")
time.sleep(.7)
screen("light")
tap("Library")
time.sleep(.7)
screen("light-library")
tap("Albums")
time.sleep(.45)
screen("albums")
tap("Songs")
tap("Home")
time.sleep(.6)
screen("home")
tap("Queue")
time.sleep(.6)
screen("queue")
tap("Library")
tap("Settings")
time.sleep(.6)
shell("input","swipe",str(w//2),str(int(h*.69)),str(w//2),str(int(h*.34)),"500")
time.sleep(.7)
tap("Sound & automation")
time.sleep(.45)
screen("sound")
tap("Volume normalization")
tap("Skip edge silence")
tap("Close")
tap("Transitions")
tap("Crossfade · 2 seconds")
time.sleep(.8)
shell("input","keyevent","KEYCODE_MEDIA_PLAY")
wait_for("Resumed with crossfade", playing)
for _ in range(4):
    shell("input","keyevent","KEYCODE_MEDIA_NEXT")
    track=wait_for("Next with crossfade",lambda:playing(track),15)
assert track==seen[4]
first=wait_for("Natural transition across round",lambda:playing(track),45)
assert first==seen[0]
print("Playback order after natural round transition",track,first)
# MediaSession publishes the incoming deck's position when it takes over.
sessions = shell("dumpsys","media_session")
print("Handoff", [l.strip() for l in sessions.splitlines() if "state=PlaybackState" in l][:2])
shell("input","keyevent","KEYCODE_MEDIA_PAUSE")
time.sleep(.8)
shell("am","force-stop",PACKAGE)
shell("am","start","-W","-n",PACKAGE + "/in.mohan.mymusic.MainActivity")
time.sleep(2)
tap("Settings")
time.sleep(.9)
restored = screen("restored")
# Confirm the Ocean selection and both switches after a cold launch.
shell("uiautomator","dump","/data/local/tmp/mymusic-ui.xml")
root=ET.fromstring(shell("cat","/data/local/tmp/mymusic-ui.xml"))
states={n.get("content-desc"):n.get("checked") for n in root.iter("node") if n.get("checkable")=="true"}
print("Restored appearance",states)
assert states.get("Switch glass")=="true" and states.get("Switch dark mode")=="false"
assert any(n.get("text")=="Ocean" for n in root.iter("node"))
