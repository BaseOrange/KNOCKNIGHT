# KNOCKNIGHT

> **Every knock is a lie until proven otherwise.**
> 中文副标：《敲门夜 · 伪人末世》

基于小说《伪人末世，开局带校花宿舍求生！》（作者：究极香蕉皮怪）改编的 H5 休闲策略游戏。

---

## 一句话

**每晚 60 秒，你只有一扇门和一把霰弹枪，要判断门外那个人是不是人类。**

## 核心循环

```
秒级   观察 → 对话 → 开门 / 拒绝 / 开枪
  ↓
分钟级 一夜 2–5 位访客 → 天明结算（金币 · 食物 · 伤亡 · 信誉）
  ↓
小时级 升级门/床位/炮塔 → 解锁新特征、新伪人、实体夜 → 迁入新楼层
  ↓
天级   图鉴收集 · 夜数排行 · 赛季重置
```

**设计铁律：决策在门口，数字在后台。**

## 项目标识

| 项 | 值 |
|---|---|
| 代号 | `knocknight` |
| 中文名 | 敲门夜 |
| 包名 | `com.knocknight.h5` |
| 仓库 | `knocknight` |
| 域名（预留） | knocknight.game |
| 画幅 | 竖屏 750 × 1334 |

## 文档

| 文件 | 内容 |
|---|---|
| [docs/GDD.md](docs/GDD.md) | 完整策划案（玩法 · 数值 · 内容 · 变现 · 技术 · 排期） |
| [docs/config/*.json](docs/config) | 可直接落代码的配置表（特征、夜晚、升级、经济） |

## 目录约定（新建工作区后直接照搬）

```
knocknight/
├── README.md
├── docs/
│   ├── GDD.md
│   └── config/
│       ├── features.json      # 伪人特征权重表
│       ├── nights.json        # 夜晚节奏表
│       ├── upgrades.json      # 房屋升级树
│       └── economy.json       # 经济与结算参数
├── client/                    # Cocos Creator 3.8 工程
├── server/                    # NestJS
└── assets-src/                # 美术源文件
```

## 当前状态

`v0.1 · 立项文档` — 玩法框架与数值初稿，等待原型验证。
