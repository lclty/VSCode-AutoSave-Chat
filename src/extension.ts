import * as vscode from 'vscode';
import * as fs from 'fs/promises';
import * as fsSync from 'fs';
import * as path from 'path';
import * as os from 'os';
import { exec } from 'child_process';
import { promisify } from 'util';

const execP = promisify(exec);

interface AutoSaveConfig {
  name?: string;
  gitset?: string; // project | on | off
  gitremote?: string;
  gitbranch?: string;
  gitproxy?: string;
  gitemail?: string;
  gitusername?: string;
  gitcommitmsg?: string;
  gitforcepush?: string; // True | Ask | False
  gitforcepull?: string; // True | Ask | False
}

function parseAutosave(content: string): AutoSaveConfig {
  const res: AutoSaveConfig = {};
  const lines = content.split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = line.match(/^([a-zA-Z0-9_]+)\s*=\s*\[(.*?)\]\s*$/);
    if (m) {
      const key = m[1].trim();
      const val = m[2].trim();
      (res as any)[key] = val;
    }
  }
  return res;
}

async function readAutosaveFromFolder(folderPath: string): Promise<AutoSaveConfig | null> {
  const p = path.join(folderPath, '.vscautosave');
  try {
    const content = await fs.readFile(p, 'utf8');
    return parseAutosave(content);
  } catch (err) {
    return null;
  }
}

function defaultFileNameFromConfig(cfg?: AutoSaveConfig) {
  return cfg?.name || 'chat.json';
}

function createGitEnv(config?: AutoSaveConfig) {
  const env: NodeJS.ProcessEnv = {};
  if (config?.gitproxy) {
    env['HTTP_PROXY'] = config.gitproxy;
    env['HTTPS_PROXY'] = config.gitproxy;
  }
  return env;
}

async function runGitCommand(cmd: string, cwd: string, env?: NodeJS.ProcessEnv) {
  const options: any = { cwd, env: { ...process.env, ...(env || {}) } };
  return execP(cmd, options);
}

async function pullSingleFile(repoPath: string, config: AutoSaveConfig) {
  const fileName = defaultFileNameFromConfig(config);
  const branch = config.gitbranch || 'main';
  const remote = config.gitremote || 'origin';
  try {
    await runGitCommand(`git fetch ${remote} ${branch}`, repoPath, createGitEnv(config));
    await runGitCommand(`git checkout FETCH_HEAD -- "${fileName}"`, repoPath, createGitEnv(config));
    vscode.window.showInformationMessage(`已从 ${remote}/${branch} 拉取 ${fileName}`);
  } catch (err: any) {
    vscode.window.showWarningMessage(`拉取文件失败: ${err.message || err}`);
  }
}

async function exportChatToFile(targetPath: string): Promise<boolean> {
  try {
    const uri = vscode.Uri.file(targetPath);
    // 尝试以 URI 作为参数调用导出（若命令支持）
    try {
      await vscode.commands.executeCommand('workbench.action.chat.export', uri);
    } catch (e) {
      // ignore, 继续尝试不带参数的导出
    }

    // 等待文件出现
    for (let i = 0; i < 15; i++) {
      await new Promise((r) => setTimeout(r, 200));
      if (fsSync.existsSync(targetPath)) return true;
    }

    // 作为回退，再次调用导出（可能会弹出保存对话框）
    try {
      await vscode.commands.executeCommand('workbench.action.chat.export');
    } catch (e) {
      // ignore
    }

    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 300));
      if (fsSync.existsSync(targetPath)) return true;
    }
  } catch (err) {
    // ignore
  }
  return false;
}

async function gitAddCommitPush(repoPath: string, relativeFile: string, config?: AutoSaveConfig) {
  const branch = config?.gitbranch || 'main';
  const remote = config?.gitremote || 'origin';
  try {
    await runGitCommand('git --version', repoPath, createGitEnv(config));

    const status = await runGitCommand(`git status --porcelain -- "${relativeFile}"`, repoPath, createGitEnv(config));
    if (!status.stdout.trim()) {
      vscode.window.showInformationMessage(`文件 ${relativeFile} 无改动，跳过提交`);
      return;
    }

    const commitMsg = config?.gitcommitmsg || new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 14);
    const userOpts = (config?.gitusername || config?.gitemail) ? `-c user.name="${config?.gitusername || ''}" -c user.email="${config?.gitemail || ''}"` : '';

    await runGitCommand(`git add -- "${relativeFile}"`, repoPath, createGitEnv(config));
    await runGitCommand(`git ${userOpts} commit -m "${commitMsg}" -- "${relativeFile}"`, repoPath, createGitEnv(config));

    const force = config?.gitforcepush === 'True';
    try {
      await runGitCommand(`git push ${remote} ${branch} ${force ? '--force' : ''}`, repoPath, createGitEnv(config));
      vscode.window.showInformationMessage(`已推送 ${relativeFile} 到 ${remote}/${branch}`);
    } catch (pushErr: any) {
      // push 失败处理
      if (config?.gitforcepush === 'Ask') {
        const pick = await vscode.window.showWarningMessage('推送失败，是否使用强制推送？', 'Force Push', 'Skip');
        if (pick === 'Force Push') {
          await runGitCommand(`git push ${remote} ${branch} --force`, repoPath, createGitEnv(config));
          vscode.window.showInformationMessage('已强制推送');
        }
      } else {
        // 尝试按 gitforcepull 处理
        if (config?.gitforcepull === 'True' || config?.gitforcepull === 'Ask') {
          if (config?.gitforcepull === 'Ask') {
            const pick = await vscode.window.showWarningMessage('推送失败，是否先拉取再重试？', 'Pull and Retry', 'Skip');
            if (pick !== 'Pull and Retry') throw pushErr;
          }
          await runGitCommand(`git pull ${remote} ${branch} --no-edit`, repoPath, createGitEnv(config));
          await runGitCommand(`git add -- "${relativeFile}"`, repoPath, createGitEnv(config));
          await runGitCommand(`git ${userOpts} commit -m "${commitMsg}" -- "${relativeFile}"`, repoPath, createGitEnv(config));
          await runGitCommand(`git push ${remote} ${branch}`, repoPath, createGitEnv(config));
        } else {
          throw pushErr;
        }
      }
    }
  } catch (err: any) {
    vscode.window.showWarningMessage(`git 操作失败: ${err.message || err}`);
  }
}

export function activate(context: vscode.ExtensionContext) {
  let enabled = context.globalState.get<boolean>('autosaveChat.enabled', true);

  const setEnabled = (v: boolean) => {
    enabled = v;
    context.globalState.update('autosaveChat.enabled', v);
    vscode.window.showInformationMessage(`Autosave Chat ${v ? '已启用' : '已禁用'}`);
  };

  // on activation: 若打开了工作区并且存在 .vscautosave 则拉取最新 json
  (async () => {
    const folders = vscode.workspace.workspaceFolders;
    if (!folders || folders.length === 0) return;
    const root = folders[0].uri.fsPath;
    const cfg = await readAutosaveFromFolder(root);
    if (cfg && (cfg.gitset === 'on' || cfg.gitset === 'project')) {
      await pullSingleFile(root, cfg);
    }
  })();

  let chatOpenFlag = false;

  const tryAutosave = async () => {
    if (!enabled) return;
    const folders = vscode.workspace.workspaceFolders;
    const workspaceRoot = folders && folders.length > 0 ? folders[0].uri.fsPath : undefined;

    let cfg: AutoSaveConfig | null = null;
    if (workspaceRoot) cfg = await readAutosaveFromFolder(workspaceRoot);

    const fileName = defaultFileNameFromConfig(cfg || undefined);
    const targetPath = workspaceRoot ? path.join(workspaceRoot, fileName) : path.join(os.homedir(), fileName);

    const ok = await exportChatToFile(targetPath);
    if (!ok) {
      vscode.window.showWarningMessage('导出聊天失败或需要您在弹出对话框中手动选择保存位置。');
      return;
    }

    // 如果需要 git 操作
    const gitset = cfg?.gitset || 'off';
    if (workspaceRoot && (gitset === 'on' || gitset === 'project')) {
      const relative = path.relative(workspaceRoot, targetPath) || fileName;
      await gitAddCommitPush(workspaceRoot, relative, cfg || undefined);
    }
  };

  // 监听命令执行，尝试检测 Chat 打开/关闭
  const execListener = vscode.commands.onDidExecuteCommand(async (e) => {
    try {
      if (!e || !e.command) return;
      const cmd = String(e.command);
      // 若命令中包含 chat 则认为聊天被打开或交互过
      if (cmd.toLowerCase().includes('chat')) {
        chatOpenFlag = true;
      }

      // 这是近似检测：当面板被关闭且之前有 chat 活动时触发保存
      if ((cmd === 'workbench.action.closePanel' || cmd === 'workbench.action.closeEditor' || cmd === 'workbench.action.closeActiveEditor') && chatOpenFlag) {
        chatOpenFlag = false;
        await tryAutosave();
      }
    } catch (err) {
      // ignore
    }
  });

  const exportNow = vscode.commands.registerCommand('autosaveChat.exportNow', async () => {
    await tryAutosave();
  });

  const toggleCmd = vscode.commands.registerCommand('autosaveChat.toggleEnable', () => {
    setEnabled(!enabled);
  });

  context.subscriptions.push(execListener, exportNow, toggleCmd);
}

export function deactivate() {}
