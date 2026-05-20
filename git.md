以下是关于 Git 设置远程仓库地址和推送代码的常用操作：

### 1. **设置远程仓库地址**
- **添加远程仓库地址**：
  ```bash
  git remote add origin <远程仓库地址>
  ```
  示例：
  ```bash
  git remote add origin https://github.com/username/repo.git
  ```

- **查看远程仓库地址**：
  ```bash
  git remote -v
  ```

- **修改远程仓库地址**：
  ```bash
  git remote set-url origin <新的远程仓库地址>
  ```
  示例：
  ```bash
  git remote set-url origin https://github.com/username/new-repo.git
  ```

- **删除远程仓库地址**：
  ```bash
  git remote remove origin
  ```

---

### 2. **推送代码到远程仓库**
- **初始化本地仓库**（如果还未初始化）：
  ```bash
  git init
  ```

- **添加文件到暂存区**：
  ```bash
  git add .
  ```

- **提交更改**：
  ```bash
  git commit -m "提交信息"
  ```

- **推送到远程仓库**：
  ```bash
  git push -u origin <分支名>
  ```
  示例：
  ```bash
  git push -u origin main
  ```

---

### 3. **常用操作**
- **克隆远程仓库**：
  ```bash
  git clone <远程仓库地址>
  ```
  示例：
  ```bash
  git clone https://github.com/username/repo.git
  ```

- **查看当前分支**：
  ```bash
  git branch
  ```

- **切换分支**：
  ```bash
  git checkout <分支名>
  ```

- **创建新分支并切换**：
  ```bash
  git checkout -b <新分支名>
  ```

- **拉取远程代码**：
  ```bash
  git pull origin <分支名>
  ```

- **查看提交历史**：
  ```bash
  git log
  ```

- **查看文件状态**：
  ```bash
  git status
  ```

---

如果需要进一步操作或帮助，请告诉我！