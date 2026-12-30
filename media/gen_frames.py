# -*- coding: utf-8 -*-
"""Terminal-style re-enactment frames for the skydive speed demo.

All lines/timings come from the real session logs (2026-12-30):
  old path: PS COM interop x2  -> FAIL E_NOINTERFACE, 3.9s
  new path: python set-volume.py 50 -> 1.0s;  -> 30 -> 0.6s (read-back verified)
"""
import os
from PIL import Image, ImageDraw, ImageFont

W, H = 1920, 1080
BG = (12, 17, 22)
BAR = (22, 30, 38)
FG = (232, 236, 241)
GRAY = (140, 150, 160)
GREEN = (78, 201, 176)
RED = (240, 96, 96)
YELLOW = (230, 200, 100)
BLUE = (110, 170, 245)

REG = "C:/Windows/Fonts/msyh.ttc"
BOLD = "C:/Windows/Fonts/msyhbd.ttc"

def font(sz, bold=False):
    return ImageFont.truetype(BOLD if bold else REG, sz)

OUT = "frames"
os.makedirs(OUT, exist_ok=True)

TITLE = "Skydive式操控提速实测"
SUB = "旧路径 vs 缓存剧本热路径 | 2026-12-30 | 基于真实日志与真实耗时的过程重演"

FS = font(40)
def draw_line(d, y, parts):
    x = 40
    for txt, color in parts:
        d.text((x, y), txt, font=FS, fill=color)
        x += d.textlength(txt, font=FS) + 16

def base(header, hcolor):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 90], fill=BAR)
    d.text((40, 20), TITLE, font=font(40, True), fill=FG)
    d.text((40, 130), header, font=font(54, True), fill=hcolor)
    d.text((40, H - 52), SUB, font=font(26), fill=GRAY)
    return img, d

FRAMES = []  # (filename, duration)

def snap(dur):
    name = "f%02d.png" % (len(FRAMES) + 1)
    path = os.path.join(OUT, name)
    return name, dur

def save(img, dur):
    name = "f%02d.png" % (len(FRAMES) + 1)
    img.save(os.path.join(OUT, name))
    FRAMES.append((name, dur))

# ---- f01 title card ----
img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)
d.rectangle([0, 0, W, 90], fill=BAR)
d.text((W / 2, H / 2 - 80), TITLE, font=font(92, True), fill=FG, anchor="mm")
d.text((W / 2, H / 2 + 60), SUB, font=font(30), fill=GRAY, anchor="mm")
save(img, 4.0)

# ---- section 1: first-run replay ----
lines = []
def push(parts):
    lines.append(parts)

def render(header, hcolor, dur):
    img, d = base(header, hcolor)
    y = 240
    for parts in lines:
        draw_line(d, y, parts)
        y += 70
    save(img, dur)

push([("15:2x  ", YELLOW), ("目标下达: 把音量调到 30%", FG)])
render("① 真实首跑复盘（2026-12-30 实录）", YELLOW, 2.2)

push([("回合1  PowerShell COM 直调 IMMDeviceEnumerator", FG),
      ("  -> E_NOINTERFACE 失败", RED)])
render("① 真实首跑复盘（2026-12-30 实录）", YELLOW, 2.4)

push([("回合2  INPROC + 顶层接口重写重试", FG),
      ("  -> 仍 E_NOINTERFACE 失败", RED)])
render("① 真实首跑复盘（2026-12-30 实录）", YELLOW, 2.4)

push([("回合3  排查 TreatAs 劫持 -> 无劫持；", FG),
      ("pip install pycaw", GREEN)])
render("① 真实首跑复盘（2026-12-30 实录）", YELLOW, 2.6)

push([("回合4  pycaw: 23% -> 30%", FG),
      ("  回读验证通过", GREEN)])
render("① 真实首跑复盘（2026-12-30 实录）", YELLOW, 2.4)

push([("小结: 首跑全程 ≈10 分钟", YELLOW),
      ("  = 5 轮 LLM 往返 + pip 下载 + COM 试错", GRAY)])
render("① 真实首跑复盘（2026-12-30 实录）", YELLOW, 3.2)

# ---- section 2: hot path ----
lines = []
push([("[15:57:17] ", YELLOW), ("旧路径模拟 x2", FG), ("  -> FAIL 3.9s/次", RED)])
render("② 优化后热路径实测（单回合单调用）", GREEN, 2.6)

push([("[15:57:19] $ ", YELLOW), ("python set-volume.py 50", GREEN)])
push([("           -> before=30% after=50%", FG), ("   1.0s", BLUE)])
render("② 优化后热路径实测（单回合单调用）", GREEN, 2.6)

push([("[15:57:20] $ ", YELLOW), ("python set-volume.py 30", GREEN)])
push([("           -> before=50% after=30%", FG), ("   0.6s", BLUE)])
render("② 优化后热路径实测（单回合单调用）", GREEN, 2.6)

push([("回读验证: 30% 到位 ✓", GREEN)])
render("② 优化后热路径实测（单回合单调用）", GREEN, 2.2)

# ---- section 3: result card ----
img, d = base("③ 结论", BLUE)
d.text((40, 250), "旧路径  3.9s/次 且失败", font=font(60, True), fill=RED)
d.text((40, 350), "新路径  0.6s/次 且回读通过", font=font(60, True), fill=GREEN)
d.text((40, 470), "10 分钟 -> 1 回合 1 调用（提速 ~60 倍）", font=font(52), fill=FG)
d.text((40, 560), "固化: skydive 技能 §8 缓存剧本直选 + 脚本\\脚本\\set-volume.py + 记忆库", font=font(40), fill=GRAY)
save(img, 6.0)

# ---- write concat list ----
with open("frames.txt", "w", encoding="utf-8") as f:
    for name, dur in FRAMES:
        f.write("file '%s'\nduration %s\n" % (name, dur))
    f.write("file '%s'\n" % FRAMES[-1][0])

print("frames:", len(FRAMES), "total:", sum(d for _, d in FRAMES), "s")
