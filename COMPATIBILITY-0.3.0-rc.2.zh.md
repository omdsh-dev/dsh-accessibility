# DSH 0.3.0-rc.2 无障碍验证

[English](COMPATIBILITY-0.3.0-rc.2.md)

插件 `0.1.4-alpha.3` 保留 npm 发布锁。核心基于上游 `dsh-v0.3.0-rc.2`，验证须使用 omdsh-dev/dsh-accessibility-core 的补丁提交 [36d015e5a8f6f18fbe5fcf29bbf2759ae0554c61](https://github.com/omdsh-dev/dsh-accessibility-core/commit/36d015e5a8f6f18fbe5fcf29bbf2759ae0554c61)。原版 npm 包与补丁版的版本号相同，验证前会核对 Git 提交和工作区状态。

## 复现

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
- [创作回放](AUTHORING-AGENT-LAB.zh.md)和[创作审批](AUTHORING-AT-LAB.zh.md)需要六个本地包，其中五个依赖 DSH 的包为 `0.1.0-alpha.3`，testkit 保持 `0.1.0-alpha.0`。启动器会拒绝同版本的未打补丁核心。请分开验证允许一次和拒绝写入。
- [上一候选版](COMPATIBILITY-0.3.0-rc.1.zh.md)的记录仅适用于其原始提交。当前验证须使用[本轮证据格式](AUTHORING-AGENT-LAB-0.3.0-rc.2.schema.json)。
- 在 320 CSS 像素宽度下，用 Tab 和 Shift+Tab 双向遍历阅读视图的所有按钮，确认焦点可见且没有被输入区提示遮住。在 macOS WebKit 中加按 Option。用 Control+C 中断临时 Chrome 实验后，检查是否清除了临时配置。
- [DSH 0.3.0-rc.2 自动回放](automated-evidence/authoring-agent/2026-12-14-dsh-0.3.0-rc.2-36d015e5a8-lab-722bf2423f.json)。修复示例页上的按钮名称和图片替代文本后，自动检查发现的问题从 2 项降到 0 项。11 项人工复核仍未完成。

## 真人验证

使用[独立读屏环境](AT-LAB.zh.md)和[核心任务清单](AT-CORE-LAB.zh.md)记录实际语音或盲文、焦点和任务结果。VoiceOver、NVDA 及残障开发者的结果仍待采集。请勿提交登录地址、令牌、个人路径或真实会话。
