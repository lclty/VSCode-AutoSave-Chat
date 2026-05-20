# VSCode Autosave Chat

这是一个用于 VS Code 的扩展（骨架实现），用于在关闭 Chat 面板时自动导出聊天为 JSON 并按项目根目录或用户主目录保存，支持通过 `.vscautosave` 配置进行 Git 提交并推送。

主要功能（实现说明）
- 在打开包含 `.vscautosave` 的工作区时，会尝试从远程拉取配置中指定的 JSON 文件（仅拉取该文件）。
- 近似检测 Chat 面板的打开/关闭（通过监听命令执行），在检测到 Chat 被关闭时尝试导出聊天并保存到目标位置。
- 若工作区有 `.vscautosave` 且启用了 Git（`gitset = on|project`），会对导出的文件执行 `git add/commit/push`，支持 `gitforcepush` 和 `gitforcepull` 的简单交互处理。

安装与调试
1. 进入扩展目录并安装依赖：

```bash
cd vsc-autosave-chat
npm install
npm run compile
```

2. 在 VS Code 中按 F5 运行扩展（打开扩展开发主机）。

使用
- 命令面板中运行 `Autosave Chat: Export Now` 可手动触发导出与（可选的）git 操作。
- 运行 `Autosave Chat: Toggle Enable` 可启用/禁用自动保存行为。

.vscautosave 文件格式示例
```
name = [string.json]
gitset = [on]
gitremote = [https://github.com/you/repo.git]
gitbranch = [main]
gitproxy = [http://127.0.0.1:7890]
gitemail = [you@example.com]
gitusername = [yourname]
gitcommitmsg = [Auto save chat]
gitforcepush = [Ask]
gitforcepull = [Ask]
```

已知限制
- VS Code 内部的 `workbench.action.chat.export` 命令在某些版本中会弹出保存对话框，扩展会尝试以目标文件 URI 调用该命令并等待文件出现；如果导出命令必须由用户在弹窗中选择保存位置，则该行为无法被完全静默化，需要用户配合保存。
- 关闭 Chat 的检测是基于观察执行命令（包含 chat 关键字）与面板关闭命令的近似方法；在极少数情况下可能无法精准捕捉所有关闭场景。

如果你希望我继续：
- 改进 Chat 关闭的检测（例如等待 VS Code 提供更稳定的 API），
- 增加更多配置项或 UI（例如在状态栏显示上次保存状态），
- 打包并发布到 Marketplace。
