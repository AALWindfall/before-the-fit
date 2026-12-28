# Before the Fit · 先看备注，再拟合

单摆实验快下课了。搭档已经走了，桌上还剩一条带问号的计时和一条“差点碰到尺子”的记录。**现在该补测哪几个摆长？** 如果先看到拟合值，接近标准值的那一组可能显得更可信。这套复核台让你先留下决定，再看它对结果的影响。

[打开中文复核台](https://aalwindfall.github.io/before-the-fit/?lang=zh) · [观看 2 分 31 秒演示](https://aalwindfall.github.io/before-the-fit/watch.html?lang=zh) · [示例工作簿](field/example/Before-the-Fit.xlsx) · [复现指南](RUN.md)

## 三步试用

1. **看原文。** 先判断 F3，再看 B3。点“查看原话”，可以核对同一个本地星火模型为什么给出了两个不同意见。另有 26 条完整记录按首轮建议预填演示决定，B4 和 E2 缺测，不能强行采纳。你也可以清空重做。
2. **封存决定。** 点“封存决定，查看拟合”。每个摆长默认要 3 次有效测量。点“补测单”可以打印，或下载带新编号、没有预填读数的 CSV。
3. **留下凭据。** 下载工作簿和复核记录。关闭页面前请先保存。修改判断会产生新版本，旧版仍可查看。哈希能核对文件是否一致，无法证明操作者身份或可信时间。

离线使用时下载[单文件复核台](https://raw.githubusercontent.com/AALWindfall/before-the-fit/main/docs/index.html)，用近期 Chromium 浏览器打开再点“中文”。网页内的星火回答来自本机推理存档。页面不会上传输入，也不会为新输入调用在线模型。

<details>
<summary><strong>展开核对示例答案</strong></summary>

F3 的问号无法解释，暂缓采纳。B3 写的是“第二圈差点撞上尺子，但没有接触，之后也正常。”首轮星火判为 `incident`，换个问法后返回“可用”。两次都摘录了原句。选择采纳 B3。

| 对 F3 的决定 | 纳入条数 | 拟合 g（m/s²） | 各需补测一次的摆长 |
| --- | ---: | ---: | --- |
| 暂缓 | 15 | 9.828014 | 450、750、850 mm |
| 采纳 | 16 | 9.806502 | 450、750 mm |

第二种结果更接近约定的标准重力加速度 9.80665 m/s²，但原始证据没有变。在 28 种只改一个决定的错误里，有 13 种反而更接近该参考值。这是看过数据后挑出的教学案例。参考值无法证明测量无误，也无法替代当地重力测定。

每个摆长先求各次（总时间 / 完整周期数）² 的平均值，再以米为单位对摆长做等权、带截距的直线拟合。至少三个摆长且斜率为正时，g = 4π² / 斜率。模型假定小摆角和正确的有效摆长。

</details>

## 工作簿里该看哪里

| 位置 | 可以核对什么 |
| --- | --- |
| Trials!E12、E32、I32 | B3 和 F3 原话、F3 的选择 |
| Plan!F9、H9、H13、H16、H17 | 拟合值、补测总数、各摆长缺口 |
| Review log、Revisions | 示例决定和手动决定、原文摘录、请求摘要、版本历史 |
| Camera!G2:K3 | 真实摄像轨迹的计时是否可用、区间时长和端点行号 |

故障测试在副本中进行。只有表头的工作簿触发了 SparkACEHarness 的原路径修复要求。只改 `Trials!I32` 时，通用交付检查未发现异常。宿主按复核记录重建 12 个文件部件，核对时发现第二张表已改变，随后重新生成并复查。[原始交付报告](field/example/Delivery.json) · [逐格独立核验](field/EXPORT_CHECK.md)

## 真实数据与模拟题分开看

[实测曲线](https://aalwindfall.github.io/before-the-fit/?lang=zh#camera)来自 Marco Polo Moreno de Souza 于 2025 年公开的 [SimuFísica 单摆数据](https://doi.org/10.5281/zenodo.15569631)，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 许可。本项目保留 19 份原导出，完成查重、过零插值、作图和对照，得到 16 条不同的数值轨迹。中文请求是另写的模拟指令，摄像数据不混入前面的课堂拟合。

37.3 cm 的 715 个样本只有 19 次向上过零，最多支持 18 个完整周期。要求 20 个时，计时栏保持空白。改取 10 个周期，首尾分别来自[原文件](field/camera/raw/dados-quarto-esfera-37.3cm.txt)第 35–36 行和第 400–401 行。区间约为 **12.31884 秒**。程序保留的位数超过仪器精度。

[备注评测](https://aalwindfall.github.io/before-the-fit/?lang=zh#study)和[计数试验](https://aalwindfall.github.io/before-the-fit/?lang=zh#count)都采用隔离的同系统 AI 上下文编写和标注的模拟样例，未经真人标注。三项预设改进目标均未达到。

- A 组 132 条，扩展检查仍漏掉 H102，还额外暂缓了 41 条正常记录。此后 A 组转作开发材料。
- B 组 201 条，复议建议重开 12 条，11 条确实正常，但 U066 起表就报“一”，喊到“二十”只过了 19 个整周期。复议仅供人复核。
- 计数专项 72 条，直接判断答对 20 条，按模型摘出的字段重算答对 43 条。增加来源检查后答对 34 条，其中 56 道结论明确的题只答对 21 道。C029 把草稿数当成实交数字，算式正确也会得出错结论。

## 换成自己的记录

从[空白 CSV](docs/trials-template.csv)开始，保留首行 `id,length_mm,cycles,seconds,note`。每行填写唯一编号、有效摆长（毫米）、完整周期数、总时间（秒）、原始备注。用 UTF-8 保存。点击“CSV 与文件”导入后从空白人工复核开始。使用真实学生记录时先去掉姓名、学号等个人信息。

如果要在本机对新备注运行星火，先按 [RUN.md](RUN.md#optional-local-spark-inference) 配好已核验的本地权重与运行时，再运行以下命令。输出目录必须是新目录。新页面和日志会包含你的输入，应留在本机。

~~~sh
node field/local-desk.mjs my-trials.csv private-review
~~~

在 `private-review/review.html` 里完成判断，下载 `Decisions.json`，再用同一份 CSV 和推理存档重建并检查。

~~~sh
node field/finish.mjs checked-private Decisions.json my-trials.csv private-review/capture
~~~

只核对公开样例可直接运行以下命令，无需下载模型。

~~~sh
node field/replay.mjs
node field/counting/replay.mjs
python -B field/check_export.py .
python -B field/test_export.py .
~~~

[AALWindfall](https://github.com/AALWindfall) 个人参赛，负责项目方向、试用反馈和授权。OpenAI Codex 完成程序、模拟材料、实验检查、说明及演示，含合成英文旁白。本机 Spark-X2.6-1.7B 提供实录中的推理结果。[依赖与署名](README.md#credits) · [投稿原帖](https://huggingface.co/XHToken/Spark-X2.6-1.7B-GGUF/discussions/36)
