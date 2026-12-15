# KNOCKNIGHT · AI 生图提示词包

给没有美术团队的开发者用。目标：**一套风格统一的插图**，出图后直接丢进
`prototype/assets/art/`，改 `js/art.js` 就能替换掉现在的内联 SVG。

---

## 0. 先定调子（只做一次）

所有图共用一个"风格锚"，**每次都粘同一段**，这是各图看起来像同一套东西的唯一办法。

**STYLE ANCHOR**（复制这段，永远放在 prompt 开头或结尾）

```
dark folk-horror illustration, 1970s Eastern European printmaking meets gouache,
limited palette: soot black, bone grey, dried-blood red, one warm sodium-lamp
highlight, heavy chiaroscuro, deep crushed blacks, film grain, hand-printed paper
texture, matte finish, no outlines, no rim glow, cinematic low-key lighting,
oppressive stillness, muted desaturated
```

**NEGATIVE**（负面词，每张都带）

```
text, letters, watermark, logo, signature, frame, border, cartoon, anime, chibi,
cute, kawaii, glossy 3d render, plastic skin, oversaturated, vivid colors,
modern streetwear, neon, cyberpunk, blurry, lowres, jpeg artifacts, extra fingers,
fused fingers, deformed hands, symmetrical face, smiling
```

**技术参数**

| 项 | 值 | 原因 |
|---|---|---|
| 比例 | 5:4（如 1280×1024） | 画框是 750×600，同比例不裁切 |
| 步骤 / steps | 28–35 | 风格化够了，再多只涨时间 |
| CFG / guidance | 5.5–7 | 高了会塑料、过饱和 |
| Seed | 先随便出一张满意的，之后**全部锁定这个 seed** | 风格漂移最小的手段 |

**一致性工作流（重要）**

1. 先只生成第 1 张（门缝主画面），出 20 张挑 1 张。
2. 记下那张的 seed。
3. 其余图全部用同一 seed + 同一 style anchor（Midjourney 用 `--sref <图1的图>`；SD 用 IP-Adapter / 参考图）。
4. 手脚崩了不要重生成整张，用**局部重绘（inpaint）**只修手/脚——重生成会破坏风格一致性。

---

## 1. 主画面 · 夜里从门缝往外看

文件名：`night-door.png`（用在「夜里」主界面背景）

```
view from inside a pitch-black apartment hallway, looking out through a narrow
gap of a chained wooden door, a stranger standing still on the landing outside,
only a sliver of them visible, one bare 40W bulb far down the stairwell,
dust motes in the light shaft, peeling paint, worn brass door chain in foreground
out of focus, 5:4
```

要点：**人物只露出一部分**。全露就没悬念了，也避开了脸崩。

---

## 2. 访客特写 · 门缝里的脸

文件名：`visitor-face.png`

```
extreme close-up of a stranger's face pressed close to a door gap, lit from below
by a weak warm light, upper half of the face in total shadow, only cheekbone and
mouth catching light, eyes barely visible as two dark hollows, skin texture with
pores and old scars, utterly neutral expression, unsettling calm, 5:4
```

要点：**上半个脸埋在暗部**。这是最省事也最有效的恐怖打光，同时规避 AI 画眼睛的短板。
做变体时只改最后一句：`a row of too-even teeth showing` / `one eye slightly lower than the other`。

---

## 3. 门缝下的脚

文件名：`visitor-feet.png`

```
low angle at a door threshold at night, two pairs of feet standing outside on a
cold concrete floor, one pair in worn leather shoes, one pair bare and dirty,
motionless, a thin line of warm light across the threshold, dust, 5:4
```

要点：**两双脚**——玩家数人数是本作核心动作，图要能一眼数清。

---

## 4. 贴在门上的手

文件名：`visitor-hand.png`

```
a hand pressed flat against a door's wire-mesh window from the outside, backlit by
a dim warm bulb, fingers spread, dirty nails, condensation on the mesh, the rest of
the corridor black, 5:4
```

要点：手是最容易崩的。生成 10 张挑 1 张，或直接拿 `visitor-feet.png` 的 seed 出。

---

## 5. 空走廊

文件名：`hall-empty.png`

```
a long dim apartment corridor at night, single hanging bulb halfway down, peeling
green paint, four closed doors, no people, deep perspective, dust, cold and warm
light mixing, 5:4
```

---

## 6. 走廊尽头有人

文件名：`hall-figure.png`

```
same long dim apartment corridor at night, a human silhouette standing at the far
end, motionless, too far to make out, single hanging bulb between viewer and figure,
deep shadow, 5:4
```

要点：和第 5 张用**同一 seed / 同一构图描述**，只加一句"远端有人影"，玩家会立刻察觉"同一个走廊，多了个东西"。

---

## 7. 天亮

文件名：`dawn.png`（用在「天亮结算」页头）

```
morning light coming through an open apartment door, empty landing outside, dust
in the sunbeam, the inside of the room still dark, a chair pushed against the wall,
cold blue shadow against warm sunlight, quiet, 5:4
```

---

## 8. 工棚 / 商店

文件名：`workshop.png`

```
a cramped improvised workshop inside a dark apartment, workbench with hand tools,
a radio, a bare bulb, cans and jars on shelves, a folding cot, warm single light
source, everything worn and repaired many times, 5:4
```

---

## 9. 主角（背影）

文件名：`you.png`

```
a person seen from behind in a dark doorway, hand resting on a door chain, only
their silhouette and the edge of their shoulder lit, face never visible, 5:4
```

要点：**永远不给主角正脸**。省掉角色设定，也让玩家自己代入。

---

## 10. 结局（三种，改最后一句）

`ending-stay.png` / `ending-leave.png` / `ending-open.png`

```
a dark apartment doorway at dawn, [见下], dust in the air, 5:4
```

- stay：`the door closed and chained from the inside, the room behind still dark`
- leave：`the door standing open onto an empty stairwell, a packed bag on the floor`
- open：`the door wide open, warm light flooding in from outside, the room behind empty`

---

## 11. 出图后怎么接

1. SenseNova 输出的水印固定在右下角，先跑 `python3 tools/ai-art/crop_watermark.py 原图.png 成品.png`（1280×1024 → 1150×920，仍是 5:4），再放进 `prototype/assets/art/`。
2. 全部转成 **750×600 或 1125×900（1.5×）** 的 PNG，放 `prototype/assets/art/`。
3. 命名严格按上表，别改。
4. 告诉我一声，我把 `js/art.js` 里的 `face()/hand()/feet()/hall()` 改成读这些图，
   保留 SVG 作为图片缺失时的兜底。
5. 首屏建议加一层 CSS 暗角 + 颗粒，把照片感和矢量 UI 拉齐（`.kn-svg` 已有颗粒滤镜可复用）。

---

## 12. 丑话说在前面

- **AI 出图的一致性靠 seed 和参考图，不靠描述。** 描述只能保证"气质像"，保证不了"同一个世界"。
- **手、脚、牙齿、耳朵**是四个必崩点。这四张图要么多出多挑，要么就用剪影/背光/暗部遮掉——上面每张 prompt 的构图都是按这个原则写的。
- 如果嫌逐张挑图太慢：先生成 3 张（第 1、2、7），够跑通全流程，剩下的用现在的程序化渲染顶替，不阻塞开发。
