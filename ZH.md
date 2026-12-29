# Before the Fit · 先看备注，再拟合

**两次都计了 23.74 秒，为什么只有一次能用？** 和搭档一起用单摆测重力加速度时，摆球如果蹭到支架，这次就要先放一边。只要看清备注说的是上一次还是这一次，就能做第一题。不用记公式，也可以点“还不确定”。

[**先试一题**](https://aalwindfall.github.io/before-the-fit/?lang=zh#start) · [**60 秒静音速览**](https://aalwindfall.github.io/before-the-fit/minute.html?lang=zh) · [**2 分 31 秒讲解**](https://aalwindfall.github.io/before-the-fit/watch.html?lang=zh) · [复现指南](RUN.md)

[![单摆实验的两次计时](docs/minute.png)](https://aalwindfall.github.io/before-the-fit/?lang=zh#start)

快下课了，同伴马上要离开，支架也要拆了。先把缺少的细节问清，再决定哪些数据可以参加计算。最后打印一张写明摆长和次数的补测单，把新测的数填回来。原来的备注、取舍和结果都能保留。

## 同伴只能回答三个问题

[打开追问清单](https://aalwindfall.github.io/before-the-fit/?lang=zh#ask)调节名额，检查原话和星火引用的片段。**确定撞架**已经知道需要处理。**可能晚按了秒表**还有机会请计时人说清楚。追问清单只帮你排先后，问题来自固定模板，采纳或暂缓仍由你决定。

[查看排序评测](https://aalwindfall.github.io/before-the-fit/?lang=zh#queue)。十页各 12 条模拟备注，一共 30 条需要追问、31 条已确定异常、59 条疑点已排除或记录正常。每页给三个名额，统计能找到多少条需要追问的记录。

| 如何排序 | 原顺序 | 关键词 | 原筛查规则 | 专项疑问规则 | 星火首问 | 仅用追问 | 两问加专项规则 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 30 个名额中命中 | 6 | 8 | 8 | 16 | 16 | 10 | **21** |

方法在旧样例上确定，正式推理前[公开了判据与 16 项文件摘要](https://github.com/AALWindfall/before-the-fit/blob/898d29bd42f0855ceb061082342387d303d0cd2f/field/QUEUE-PLAN.md)。每条备注单独发给同一台电脑上的星火。专项规则给 0、1、2 或 4 分。首问“情况不确定”加 4 分，第二问“还要问本人”加 3 分，模型每次都要连续照抄原文才得分。同分按记录原序排列。分值只表示优先顺序。

- 四项预设条件均通过。相较专项规则，组合排序在 6 页多找到、3 页持平、1 页少找到。若同分随机打破，期望命中分别为 22.000 和 16.567。两轮本机运行各 240 次，请求摘要、可见回答、结束原因和排序一致。
- 仍漏了 9 条。看第 L03 页，手机预览卡顿的 Q036 已由原片排除疑点，两个问法却都把它排在停表时机仍待确认的 Q031 前面。即使知道全部标签，每页三个名额也最多找到 27 条。Q002 的追问漏抄右引号，这一问不得分。
- [事后成本实验](field/queue/SPARSE.md)仍用这十页。首问 120 条，再按需要追问 41 条，共 161 次，比 240 次少 79 次。十页前三顺序和截止同分组都保留了。这个做法不能给出全部名次。
- [原始记录和复算](field/queue/)只衡量模拟备注的排序。样例和标签由同一 AI 系统的隔离上下文生成。课堂节时、问题是否好用及真实场景效果尚未测量。

## 先取舍，再看拟合

1. **看原文。** [打开记录本](https://aalwindfall.github.io/before-the-fit/?lang=zh#notes)，先判断 F3，再看 B3。点“查看原话”，可以核对同一个本地星火模型为什么给出了两个不同意见。另有 26 条完整记录按首轮建议预填演示决定，B4 和 E2 缺测，不能强行采纳。你也可以清空重做。
2. **封存决定。** 点“封存决定，查看拟合”。每个摆长默认要 3 次有效测量。点“补测单”可以打印，或下载带新编号、没有预填读数的 CSV。
3. **留下凭据。** 下载工作簿和复核记录。关闭页面前请先保存。修改判断会产生新版本，旧版仍可查看。哈希能核对文件是否一致，无法证明操作者身份或可信时间。

4. **补测回填。** 填写新测量，再逐条选采纳或暂缓。保存补测后的工作簿与回执。原记录不变。[回填与恢复方法](field/RETURN.md#中文步骤)

离线使用时下载[单文件复核台](https://raw.githubusercontent.com/AALWindfall/before-the-fit/main/docs/index.html)，用近期 Chromium 浏览器打开再点“中文”。若要离线播放视频，保留整个 `docs` 目录。网页内的星火回答来自本机推理存档。页面不会上传输入，也不会为新输入调用在线模型。

<details>
<summary><strong>展开核对示例答案</strong></summary>

F3 的问号无法解释，暂缓采纳。B3 写的是“第二圈差点撞上尺子，但没有接触，之后也正常。”首轮星火判为 `incident`，换个问法后返回“可用”。两次都摘录了原句。选择采纳 B3。

| 对 F3 的决定 | 纳入条数 | 拟合 g（m/s²） | 各需补测一次的摆长 |
| --- | ---: | ---: | --- |
| 暂缓 | 15 | 9.828014 | 450、750、850 mm |
| 采纳 | 16 | 9.806502 | 450、750 mm |

第二种结果更接近约定的标准重力加速度 9.80665 m/s²，但原始证据没有变。在 28 种只改一个决定的错误里，有 13 种反而更接近该参考值。这是看过数据后挑出的教学案例。参考值无法证明测量无误，也无法替代当地重力测定。

每个摆长先求各次（总时间 / 完整周期数）² 的平均值，再以米为单位对摆长做等权、带截距的直线拟合。至少三个摆长且正斜率通过[数值精度检查](field/EXPORT_CHECK.md)时，g = 4π² / 斜率。模型假定小摆角和正确的有效摆长。

暂缓 F3、采纳 B3 后载入三条模拟补测。逐一核对并采纳，采纳数由 15 增至 18，缺口由 3 降至 0，拟合值为 9.824512 m/s²。若暂缓 R003，850 mm 还缺一次。[原工作簿](field/example/Before-the-Fit.xlsx) · [补测后工作簿](field/example/After-repeats.xlsx) · [补测回执](field/example/Repeat-receipt.json)

</details>

## 工作簿里该看哪里

| 位置 | 可以核对什么 |
| --- | --- |
| Trials!E12、E32、I32 | B3 和 F3 原话、F3 的选择 |
| Plan!F9、H9、H13、H16、H17 | 拟合值、补测总数、各摆长缺口 |
| Review log、Revisions | 示例决定和手动决定、原文摘录、请求摘要、版本历史 |
| Camera!G2:K3 | 真实摄像轨迹的计时是否可用、区间时长和端点行号 |

故障测试在副本中进行。只有表头的工作簿触发了 SparkACEHarness 的原路径修复要求。只改 `Trials!I32` 时，通用交付检查未发现异常。宿主按复核记录重建 12 个文件部件，核对时发现第二张表已改变，随后重新生成并复查。[原始交付报告](field/example/Delivery.json) · [逐格独立核验](field/EXPORT_CHECK.md)

[试着互换两格](https://aalwindfall.github.io/before-the-fit/?lang=zh#proof)。把 `Trials!I12` 和 `I32` 的决定对调，仍是采纳 15 条、补测 3 次。旧缓存显示 450、750、850 mm，按当前选择重算却是 450、450、750 mm。照着旧计划做就会漏测一个缺口。还原后可以核对原文件摘要。

[官方执行器](field/handoff/)负责检查参数、授权、执行和出具回执。项目自写的只读核对程序比对原表、两轮引文、复核记录和工作簿。三次实际执行均授权读五个文件，写入目标为零。另在 [Windows 桌面 Excel](field/DESKTOP_EXCEL.md) 中对两份示例工作簿完整重算 101 次，共核对 12,153 个公式结果。

## 真实数据与模拟题分开看

[实测曲线](https://aalwindfall.github.io/before-the-fit/?lang=zh#camera)来自 Marco Polo Moreno de Souza 于 2025 年公开的 [SimuFísica 单摆数据](https://doi.org/10.5281/zenodo.15569631)，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 许可。本项目保留 19 份原导出，完成查重、过零插值、作图和对照，得到 16 条不同的数值轨迹。中文请求是另写的模拟指令，摄像数据不混入前面的课堂拟合。

37.3 cm 的 715 个样本只有 19 次向上过零，最多支持 18 个完整周期。要求 20 个时，计时栏保持空白。改取 10 个周期，首尾分别来自[原文件](field/camera/raw/dados-quarto-esfera-37.3cm.txt)第 35–36 行和第 400–401 行。区间约为 **12.31884 秒**。程序保留的位数超过仪器精度。

[把实测计时表送入复核](https://aalwindfall.github.io/before-the-fit/?lang=zh#bench)。在指定子集的 12 条轨迹中，10 周期能计出 12 条，20 周期只能计出 11 条。C04 留空且锁定。**所有 23 个有效计时窗口的观测角度峰值都超过教学假设的 5°**，文件名给出的名义摆长也未核实。两组窗口相互嵌套，不能合并当成独立重复测量。拟合只供演练。[逐条核查表](field/camera/BRIDGE.md)

## 早期三项测试都未达标

[备注评测](https://aalwindfall.github.io/before-the-fit/?lang=zh#study)和[计数试验](https://aalwindfall.github.io/before-the-fit/?lang=zh#count)都采用隔离的同系统 AI 上下文编写和标注的模拟样例，未经真人标注。三项预设改进目标均未达到。

- A 组 132 条，扩展检查仍漏掉 H102，还额外暂缓了 41 条正常记录。此后 A 组转作开发材料。
- B 组 201 条，只用关键词漏 53 条、误拦 37 条，较强的原规则漏 10 条、误拦 35 条。星火首问漏 3 条、误拦 36 条。复议建议重开 12 条，11 条确实正常，但 U066 起表就报“一”，喊到“二十”只过了 19 个整周期。复议仅供人复核。
- 计数专项 72 条，直接判断答对 20 条，按模型摘出的字段重算答对 43 条。增加来源检查后答对 34 条，其中 56 道结论明确的题只答对 21 道。C029 把草稿数当成实交数字，算式正确也会得出错结论。

现在可以选择 C029，点[核实原话](field/counting/CONFIRM.md)，分别指定起号、方向、末号和实填数字。对照两处“32”和草稿上的“16”，无法确定的字段可以留为未知。练习不会改写原有成绩。

## 换成自己的记录

从[空白 CSV](docs/trials-template.csv)开始，保留首行 `id,length_mm,cycles,seconds,note`。每行填写唯一编号、有效摆长（毫米）、完整周期数、总时间（秒）、原始备注。用 UTF-8 保存。点击“CSV 与文件”导入后从空白人工复核开始。此时追问清单仅用文字规则。使用真实学生记录时先去掉姓名、学号等个人信息。

如果要在本机对新备注运行星火，先按 [RUN.md](RUN.md#optional-local-spark-inference) 配好已核验的本地权重与运行时，再运行以下命令。输出目录必须是新目录。新页面和日志会包含你的输入，应留在本机。

~~~sh
node field/local-desk.mjs my-trials.csv private-review
~~~

在 `private-review/review.html` 里完成判断，下载 `Decisions.json`，再用同一份 CSV 和推理存档重建并检查。

~~~sh
node field/finish.mjs checked-private Decisions.json my-trials.csv private-review/capture
~~~

在完整仓库根目录运行第一条命令即可核对八项公开证据，只需 Node.js 24.11 或更新版本。后续几条使用 Python 标准库独立核对，不用下载模型。

~~~sh
node field/quick.mjs
python -B field/queue/check.py --self-test --explore
python -B field/check_export.py .
python -B field/camera/check_bridge.py --details
~~~

[AALWindfall](https://github.com/AALWindfall) 个人参赛，负责项目方向、呈现选择和授权。OpenAI Codex 完成程序、模拟材料与标签、评测、说明、投稿操作及两段演示，长版使用合成英文旁白。本机 Spark-X2.6-1.7B 提供实录中的推理结果。[依赖与署名](README.md#credits) · [投稿原帖](https://huggingface.co/XHToken/Spark-X2.6-1.7B-GGUF/discussions/36)
