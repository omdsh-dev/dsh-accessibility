# DSH 0.3.0-rc.4 无障碍验证

[English](COMPATIBILITY-0.3.0-rc.4.md)

## 只用原版 DSH 和插件

准备 Node.js `^24.22.3 || >=26.13.1` 和 pnpm `11.28.5`，在插件仓库执行以下命令。此流程不需要下载核心仓库。

```sh
pnpm install --frozen-lockfile
pnpm run build
pnpm exec playwright install chromium
pnpm run test:stock
```

测试会核对实际安装包的名称和版本，并检查 DSH 版本声明和客户端依赖是否与运行中的宿主一致。完成键盘操作后会停止 Web 服务，用 CLI 卸载插件，确认依赖和启用列表都已清理。此流程验证本地打包产物。复核 npm 版本时，请使用 README 中的完整版本号。

该测试把本地构建打成压缩包，调用 npm 原版 DSH 的插件管理器安装到临时 Web 配置。它通过本机模拟模型生成合成会话，在 Chromium 检查诊断练习、键盘选会话、Esc 返回、主动加载、跳转和清除，随后删除临时目录。不会使用日常账号、密钥或会话。此结果只覆盖自动化操作，真人读屏结果仍待提交。

日常使用时，按 [README 中的本地安装步骤](README.zh.md#从本地-checkout-安装)操作。用 Tab 找到侧栏“选择会话”，按 Enter，方向键选择主会话，Tab 到“打开会话”后按 Enter。按 Esc 取消可回到入口。会话名可能含敏感文字，分享屏幕前请留意。插件只在打开选择器后列出未归档、非空的主会话，含未分组会话。列表有变时可刷新重选。

会话打开后，用 Tab 到“无障碍视图”，按 Enter，再选择“加载阅读视图”。按标题逐条浏览，或用“跳到最新一条完整助手回复”。选择“清除阅读视图并返回”后，焦点回到加载按钮。清除只影响插件视图，原会话保留。

## 需要核心补丁的检查

直接在聊天中按二级标题浏览提问和回复，按三级标题定位代码卡片。用 Tab 找到“跳到最新一条完整助手回复”，按 Enter 聚焦已加载记录中最近正常完成的回复。可以先阅读审批详情，核实范围及是否记住选择，再激活决定按钮。日常使用无需打开阅读视图。

两个版本的插件都会跳过已中断、已被取代或只有工具活动的回复，并提示旧消息加载失败。原版 DSH 保留自身的审批和键盘行为。

原生会话树的方向键操作、宿主标签页的键盘与 ARIA 关联、页面地标、分隔器、实时播报和 CLI 输出由 DSH 控制。插件通过公开接口增加操作入口，不接管宿主键盘事件。以下检查保留补丁基线要求。

插件 `0.1.4-alpha.4` 采用 npm 的 `alpha` 试用通道。核心基于上游 `dsh-v0.3.0-rc.4`，验证须使用 omdsh-dev/dsh-accessibility-core 的补丁提交 [a753b2feadda7124ed44547d4167f85ecf32d578](https://github.com/omdsh-dev/dsh-accessibility-core/commit/a753b2feadda7124ed44547d4167f85ecf32d578)。原版 npm 包与补丁版的版本号相同，验证前会核对 Git 提交和工作区状态。

在补丁版中，首次电脑操作提示正文上的回车和 Escape 都会保留提示。用 Tab 移到「知道了」，按回车或空格确认已阅读。该操作不会授权控制应用。继续核对应用、风险和记住选项，单独选择允许或拒绝。首次提示、应用访问和系统输入审批默认等待答复。在原版中，插件无法替换宿主审批逻辑。若需在原版中关闭倒计时，请将原生电脑操作提供方的 `approvalTimeoutMs` 设置为 `false`。显式设置正整数毫秒数仍会启用超时。

### 复现补丁版

使用 Node.js `^24.22.3 || >=26.13.1` 和 pnpm `11.28.5`。将两个仓库放在同一目录中，保持工作区干净。先在核心目录检出上述提交，依次运行 `pnpm install --frozen-lockfile`、`pnpm run build:official` 和 `pnpm --dir apps/web exec playwright install chromium firefox webkit`。然后在插件目录依次执行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm run check:peers
pnpm run typecheck
pnpm test
pnpm run build
node scripts/verify-assembled-baseline.mjs ../dsh-accessibility-core .
pnpm run test:assembled ../dsh-accessibility-core . chromium,firefox,webkit
pnpm run lab:at ../dsh-accessibility-core . none 500
pnpm run lab:cli ../dsh-accessibility-core
```

## 验证要求

- 在 Chromium、Firefox、WebKit 中检查键盘选取会话、阅读内容的加载与清除、焦点恢复、窄屏和减少动画。Chromium 还检查 17 项诊断及脱敏导出。阅读视图的 axe 检查排除颜色对比度。
- 使用本地模拟服务检查命令行的成功、失败、参数错误、文本与 JSON。按[实时播报规程](AT-LIVE-LAB.zh.md)分别启动完成、停止、失败、提问、计划、审批场景。限时启动只验证环境建立与清理。
- [创作回放](AUTHORING-AGENT-LAB.zh.md)和[创作审批](AUTHORING-AT-LAB.zh.md)需要六个本地包，其中五个依赖 DSH 的包为 `0.1.0-alpha.4`，testkit 保持 `0.1.0-alpha.0`。启动器会拒绝同版本的未打补丁核心。请分开验证允许一次和拒绝写入。
- [上一候选版](COMPATIBILITY-0.3.0-rc.2.zh.md)的记录仅适用于其原始提交。当前验证须使用[本轮证据格式](AUTHORING-AGENT-LAB-0.3.0-rc.4.schema.json)。
- 在 320 CSS 像素宽度下，用 Tab 和 Shift+Tab 双向遍历阅读视图的所有按钮，确认焦点可见且没有被输入区提示遮住。在 macOS WebKit 中加按 Option。用 Control+C 中断临时 Chrome 实验后，检查是否清除了临时配置。

## 真人验证

使用[独立读屏环境](AT-LAB.zh.md)和[核心任务清单](AT-CORE-LAB.zh.md)记录实际语音或盲文、焦点和任务结果。VoiceOver、NVDA 及残障开发者的结果仍待采集。请勿提交登录地址、令牌、个人路径或真实会话。
