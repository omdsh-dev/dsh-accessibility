# DSH 0.3.0-rc.1 无障碍验证

[English](COMPATIBILITY-0.3.0-rc.1.md)

插件 `0.1.4-alpha.2` 保留 npm 发布锁。核心基于上游 `dsh-v0.3.0-rc.1`，验证须使用 omdsh-dev/dsh-accessibility-core 的补丁提交 [e8e70f16fad2bd37b8d1415030f178ef67ac5fc4](https://github.com/omdsh-dev/dsh-accessibility-core/commit/e8e70f16fad2bd37b8d1415030f178ef67ac5fc4)。原版 npm 包与补丁版的版本号相同，验证前会核对 Git 提交和工作区状态。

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

## 已验证的范围

- 官方构建通过 11 项检查。59 个受影响的网页测试文件共通过 325 项，跳过 5 项。
- Chromium、Firefox、WebKit 的组装测试共通过 5 项。Chromium 验证了设置页的 17 项诊断、脱敏导出和阅读视图的加载与清除。三个引擎都验证了 320 和 640 CSS 像素宽度、焦点遮挡与减少动画。
- CLI 使用本地模拟服务验证成功、失败、错误参数、JSON 和终端输出。完成、停止、失败、提问、计划与审批六个实验环境通过启动和清理检查。
- [内容创作回放](automated-evidence/authoring-agent/2026-12-14-dsh-0.3.0-rc.1-e8e70f16fa-lab-255e835f92.json) 使用本地打包的六个包。另一次浏览器验证中，用键盘允许一次编辑后，修复与预期一致。拒绝编辑时文件保持原样。五个依赖 DSH 的创作包是本地候选版，当前没有公开安装地址。

## 证据范围

浏览器检查使用合成会话，覆盖键盘选取和阅读视图。实验室启动检查只验证环境能否建立和清理。命令行检查使用本地模拟服务。VoiceOver、NVDA 和残障开发者的真实任务记录仍待采集。请勿提交登录链接、令牌、个人路径或真实会话。内容创作工具链采用独立的版本和证据记录。
