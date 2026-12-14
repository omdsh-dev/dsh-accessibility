# DSH 0.3.0-rc.1 无障碍验证

[English](COMPATIBILITY-0.3.0-rc.1.md)

插件 `0.1.4-alpha.2` 保留 npm 发布锁。核心基于上游 `dsh-v0.3.0-rc.1`，验证须使用 omdsh-dev/deepseek-harness 的补丁提交 [c70305efab33255d4970498892a4f2497d0ca460](https://github.com/omdsh-dev/deepseek-harness/commit/c70305efab33255d4970498892a4f2497d0ca460)。原版 npm 包与补丁版的版本号相同，验证前会核对 Git 提交和工作区状态。

## 复现

使用 Node.js `^24.22.3 || >=26.13.1` 和 pnpm `11.28.5`。将两个仓库放在同一目录中，保持工作区干净。先在核心目录检出上述提交，依次运行 `pnpm install --frozen-lockfile`、`pnpm run build:official` 和 `pnpm --dir apps/web exec playwright install chromium firefox webkit`。然后在插件目录依次执行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm run check:peers
pnpm run typecheck
pnpm test
pnpm run build
node scripts/verify-assembled-baseline.mjs ../deepseek-harness .
pnpm run test:assembled ../deepseek-harness . chromium,firefox,webkit
pnpm run lab:at ../deepseek-harness . none 500
pnpm run lab:cli ../deepseek-harness
```

## 证据范围

浏览器检查使用合成会话，覆盖键盘选取和阅读视图。实验室启动检查只验证环境能否建立和清理。命令行检查使用本地模拟服务。VoiceOver、NVDA 和残障开发者的真实任务记录仍待采集。请勿提交登录链接、令牌、个人路径或真实会话。内容创作工具链采用独立的版本和证据记录。
