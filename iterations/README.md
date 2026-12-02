# 小球世界 · 各轮试玩归档

这里存放 Tin 在本地改 Prototype C 时，每一轮交给组员/自己试玩的 HTML：试玩页、改动说明预览页，以及当时的玩法提案。给组员看的需求说明放在 [`notes/`](notes/)。

- 时间均为新加坡时间（Asia/Singapore，UTC+8），取自各文件在本机上的修改时间。
- 「对应代码提交」是本地分支 `tinho-ux-revamp` 上的提交，**当时还没有推送到 GitHub**。它们记录的是这一轮游戏改动，方便以后对照，不是本分支上的提交。
- 本分支 `iterations` 从上游 `main` 的 `0ed9204`（*Archive Prototype B and add the playable Prototype C exhibition*）分出，只加归档，不含 `tinho-ux-revamp` 的游戏代码改动。
- 没有改 `design_diary/`，也没有向 `EmyakeLin/UCUG1505-FinalProject` 推送。

## 第 1 轮（v1）

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-01（提案 17:55，试玩与预览 18:15） |
| 这一轮改了什么 | 探索优先的操作界面；世界球可以持续操控；慢 / 中 / 快速度档；界面更容易读；绒球抚摸和音效 |
| 对应代码提交 | `d3f5c19`（2026-12-01 18:12）《Prototype C: explore-first player UI, continuous world-ball control, pace controls, readability, pom-pom petting and sounds》 |
| 本文件夹里的文件 | [试玩.html](v1/试玩.html)、[预览.html](v1/预览.html)、[玩法提案.html](v1/玩法提案.html) |

**文件来源：** `小球世界-改版试玩.html`、`prototype-c-preview.html`、`gameplay-proposal.html`（第一份游戏分析提案，比试玩文件早约 20 分钟）。

## 第 2 轮（v2）

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-01 19:43 |
| 这一轮改了什么 | 加入跳跃；互动提示放到画面中间；大黄箭头改成圆点建议路线，空手时也会出现；小球（尤其是世界球）有更多表情 |
| 对应代码提交 | `118ffca`（2026-12-01 19:44）《Prototype C: jump, centered prompts, dotted suggested route, ball expressions》 |
| 本文件夹里的文件 | [试玩.html](v2/试玩.html)、[预览.html](v2/预览.html) |

**文件来源：** `小球世界-改版试玩-v2.html`、`prototype-c-preview-v2.html`。

**说明：** 第 2 轮没有单独再写一份玩法提案，当时仍沿用第 1 轮的游戏分析。下一份提案（玩法提案 v2）是第 3 轮时写的，放在 `v3/`。

## 第 3 轮（v3）

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-02（提案 03:12，试玩 03:17，预览 03:18） |
| 这一轮改了什么 | 动作提示更醒目；特写会写明「谁在做什么」；世界日志上移到更显眼的位置；投放和展示屏文字减少；镜头按钮收成一条，保留「看正脸」和鼠标锁定提示 |
| 对应代码提交 | `74733ce`（2026-12-02 03:18）《Prototype C: stronger prompts, descriptive close-ups, raised log, less copy, compact camera》 |
| 本文件夹里的文件 | [试玩.html](v3/试玩.html)、[预览.html](v3/预览.html)、[玩法提案.html](v3/玩法提案.html) |

**文件来源：** `小球世界-改版试玩-v3.html`、`prototype-c-preview-v3.html`、`小球世界-玩法提案-v2.html`。

## 第 4 轮（v4）

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-02（试玩与预览 14:49，玩法提案第三版 14:58） |
| 这一轮改了什么 | 动作提示挪到屏幕下方，不再挡住小球；普通小球也会跳；「视角」改成「远近」（F 拉近 / 拉远）；建议路线会锁定一个目标，不会有人靠近就改道；表情不再全员一模一样；表情栏加了「和附近小球互动」的说明；建造与经营页重新分组 |
| 对应代码提交 | `7691d2a`（2026-12-02 14:50）《Prototype C: move prompts off the ball, resident hops, lock routes, varied emotes》 |
| 本文件夹里的文件 | [试玩.html](v4/试玩.html)、[预览.html](v4/预览.html)、[玩法提案.html](v4/玩法提案.html) |

**文件来源：** `小球世界-改版试玩-v4.html`、`prototype-c-preview-v4.html`、`小球世界-玩法提案-v3.html`。玩法提案第三版写于第 4 轮试玩之后、第 5 轮开始之前（比 v4 代码提交晚约 8 分钟），里面加入了「手上的东西会自己变」。

## 第 5 轮（v5）

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-02（试玩与预览 15:40；玩法提案仍是第三版，14:58） |
| 这一轮改了什么 | 表情主要影响面前那只小球，并连带改变它的心情，旁边的球不会再一起跳；团团屋、工坊、菜园、巨碑里可以做事；居民会按规则自己拆建筑；只有亲手操控时才会留下脚印、小花和碎屑，其他小球会去互动；展示屏声波会跟着游戏里的动作波动，居民群像改成带名字和心情颜色的点 |
| 对应代码提交 | `1cd64b2`（2026-12-02 15:41）《Prototype C round 5: target-focused faces, building interactions, demolition rules, footprints, live sound and labelled residents on the display》 |
| 本文件夹里的文件 | [试玩.html](v5/试玩.html)、[预览.html](v5/预览.html)、[玩法提案.html](v5/玩法提案.html) |

**文件来源：** `小球世界-改版试玩-v5.html`、`prototype-c-preview-v5.html`；玩法提案是第三版的同一份副本（第 5 轮没有再出新的提案文件）。提案里已把「养宠物」标成保留、暂不做。

## 第 6 轮（v6）：已被退回

> **Tin 没有采用这一版**：bug 多、容易卡顿、脚印不好看。文件留在这里只作记录。对应代码只在 `tinho-ux-revamp` 仓库的本地分支 `v6-rejected-backup` 里，没有推送。第 7 轮不是接在它后面，而是回到第 5 轮（`1cd64b2`）重新做。

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-02（试玩与预览 22:08） |
| 这一轮改了什么 | 展示屏的声场和居民群像退回第 5 轮之前的样子，只加淡淡的心情色（蓝＝低落，金＝开心）；界面和小球附近不再有 emoji；动作并排显示，各有按键也能直接点，不再用 Q 轮换；新增放下和捡起；脚印改成小圆点，小花更少见，居民能摘来戴在头上；10 秒没操作交还 AI，主动选「慢」时 60 秒；经营页换成四季小图，图例和图鉴合成单独的「图鉴」页；世界球能回家睡觉，每种建筑多了新动作；不再穿模 |
| 对应代码提交 | `0b42335`（2026-12-02 22:09）《Prototype C round 6: revert display art (mood tint only), no emoji, side-by-side actions, drop/pick, dot prints and wearable flowers, sleep and more building chores, 10s/60s AI grace, season art and 图鉴 tab, no clipping》 |
| 本文件夹里的文件 | [试玩.html](v6/试玩.html)、[预览.html](v6/预览.html)、[玩法提案.html](v6/玩法提案.html) |

**文件来源：** `小球世界-改版试玩-v6.html`、`prototype-c-preview-v6.html`、`小球世界-玩法提案-v4.html`。预览页最后附有这一轮的问答（哪些功能原本就有、坐标含义、形状规则等）。玩法提案第四版写于第 6 轮试玩之后（2026-12-02 22:12，新加坡时间），针对「规则偏普通、缺短时可见的成果、又不想要又长又多的成就系统」，提出几条一两分钟内能看见结果的短循环玩法。

## 第 7 轮（v7）：在第 5 轮（v5）的基础上重做

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-02（提交 22:58，试玩与预览约 23:00） |
| 基础 | 第 5 轮提交 `1cd64b2`；没有带回第 6 轮的任何改动 |
| 这一轮改了什么 | 新增单独的「图鉴」页（建筑与物件的用途，整齐的卡片格子），不再叫图例；投放组合表改名「投放组合」，放在「投放物件」页；经营页的季节写成「当前世界」，只配一个小图标；科技树不变；能做的动作并排显示，各有按键 E / Q / T，也能点，取消「Q 换下一个动作」；所有建议统一成「💡 去哪里」的写法；保留表情栏的表情符号；加载时预编译着色器，并和第 5 轮做了帧率对照（无退步） |
| 对应代码提交 | `94f4733`（2026-12-02 22:58）《Prototype C round 7 (on v5): separate 图鉴 page, 投放组合 in drop page, 当前世界 season label, side-by-side actions, unified 💡 去哪里 suggestions, shader precompile》 |
| 本文件夹里的文件 | [试玩.html](v7/试玩.html)、[预览.html](v7/预览.html) |

**文件来源：** `小球世界-改版试玩-v7.html`、`prototype-c-preview-v7.html`。第 7 轮没有新的玩法提案，玩法提案仍是 `v6/玩法提案.html`（第四版）。

## 给组员的说明（notes/）

这些是整理给组员看的文字，不是某一轮试玩文件，所以单独放在 [`notes/`](notes/)。

| 文件 | 日期 | 说明 |
| --- | --- | --- |
| [小球世界-需求与功能想法-给组员.md](notes/小球世界-需求与功能想法-给组员.md) | 2026-12-02 00:29 | 较详细的需求与功能想法 |
| [小球世界-需求简表-给组员.txt](notes/小球世界-需求简表-给组员.txt) | 2026-12-02 00:32 | 用几个字概括每条需求的简表 |
| [小球世界-新方向-给组员.txt](notes/小球世界-新方向-给组员.txt) | 2026-12-02 03:09 | 第 3 轮时确认的新方向：从随机投放建造，转向小球探索；同时保留「人的干预不一定达到预期效果」 |

（同内容的 `.txt` 版需求长文 `小球世界-需求与功能想法-给组员.txt` 没有重复收录，这里只保留 Markdown 版。）
