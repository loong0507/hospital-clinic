# Git + GitHub 协作操作手册

> 项目：基于微信小程序的校医院门诊服务系统  
> 仓库地址：`https://github.com/loong0507/hospital-clinic`  
> 适用：A 张铭龙（患者端）／B 朱胜伟（医生端/后台）  
> 说明：两人各存一份，所有命令在 Git Bash（或 PyCharm 内置终端）中执行



---

## 零、前置检查（两人各自做一次）

```bash
git --version
git config --global user.name
git config --global user.email
```

- A 已配置：`张铭龙` / `13592752379@163.com`
- B 需自己配置（换成自己的）：

```bash
git config --global user.name "朱胜伟"
git config --global user.email "他的邮箱@example.com"
```

---

## 一、A 建仓库（只做一次）

### 1.1 网页端

1. 登录 `github.com` → 右上角 `+` → **New repository**
2. 填写：
   - Repository name：`hospital-clinic`
   - Description：基于微信小程序的校医院门诊服务系统（选填）
   - 选 **Private**
   - **README / .gitignore / license 三个勾都不打**
3. 点 **Create repository**，复制仓库地址备用

### 1.2 本地初始化

在 `D:/毕设` 目录空白处右键 → **Git Bash Here**，按顺序执行：

```bash
cd "D:/毕设"
git init
```

**先建 `.gitignore`**（重要，避免把不该传的文件提交上去）：

```bash
cat > .gitignore << EOF
.workbuddy/
__pycache__/
*.py[cod]
venv/
.env
db.sqlite3
.idea/
.vscode/
*.log
media/
EOF
```

然后：

```bash
git add .
git commit -m "init: 初始化毕设仓库，添加文档与接口契约"
git remote add origin https://github.com/loong0507/hospital-clinic.git
git branch -M main
git push -u origin main
```

第一次 push 会弹浏览器登录 GitHub 授权（Git Credential Manager 会记住）。

### 1.3 建分支骨架

```bash
git checkout -b dev
git push -u origin dev
git checkout -b feat/patient
git push -u origin feat/patient
```

### 1.4 邀请队友

GitHub 仓库页面 → **Settings** → **Collaborators** → **Add people** → 输入队友 GitHub 用户名 → 队友邮箱点接受。

---

## 二、B 入场（只做一次）

先确保本机装了 Git for Windows，然后：

```bash
git config --global user.name "朱胜伟"
git config --global user.email "他的邮箱@example.com"

git clone https://github.com/loong0507/hospital-clinic.git
cd hospital-clinic
git checkout -b feat/doctor origin/dev
git push -u origin feat/doctor
```

---

## 三、日常开发流程（每天重复）

> 铁律：**main 不直接改，dev 是联调分支，各自只在 feat 分支写代码。**

### 3.1 开工：同步最新代码

```bash
git checkout dev
git pull origin dev
git checkout feat/patient     # B 用 feat/doctor
git merge dev                 # 把 dev 的新改动合进自己的分支
```

### 3.2 开发中：提交自己的改动

```bash
git add .
git commit -m "feat: 完成挂号页面"
git push origin feat/patient  # B 用 feat/doctor
```

commit 信息写清楚做了什么，别写 `update`、`123` 这种。

### 3.3 功能做完：合并到 dev

**方式一（推荐，有记录）**：GitHub 网页 → **Pull requests** → **New pull request** → `compare: feat/patient` → `base: dev` → 填说明 → **Create pull request** → 对方看一眼 → **Merge pull request**。

**方式二（命令行）**：

```bash
git checkout dev
git pull origin dev
git merge feat/patient
git push origin dev
```

### 3.4 第 6 周联调通过后：dev 并入 main

```bash
git checkout main
git pull origin main
git merge dev
git push origin main
```

此后 main 就是可运行的完整版本。

---

## 四、分支说明

| 分支             | 用途          | 谁可以改             |
| -------------- | ----------- | ---------------- |
| `main`         | 可运行版本，答辩用   | 只从 dev 合并，不直接提交  |
| `dev`          | 联调分支，两人最新进度 | 通过 PR 或 merge 合入 |
| `feat/patient` | A 的开发分支     | A                |
| `feat/doctor`  | B 的开发分支     | B                |

---

## 五、常见冲突处理

**冲突高发文件**：`settings.py`、`接口字段字典_v1.md`、数据库 migrations。

出现冲突时 Git 会在文件里标出：

```
<<<<<<< HEAD
你的改动
=======
对方的改动
>>>>>>> dev
```

处理方法：

1. 手动编辑文件，删掉 `<<<<<<<`、`=======`、`>>>>>>>` 标记，保留正确的最终内容
2. `git add 文件名`
3. `git commit -m "merge: 解决 settings.py 冲突"`
4. `git push`

**预防胜于治疗**：

- 每天开工先 `git pull origin dev`
- 改 `settings.py` 或接口字典前在微信里跟对方说一声
- 收工前一定 `git commit` + `git push`，别攒一堆改动

---

## 六、常用命令速查

| 命令                    | 作用               |
| --------------------- | ---------------- |
| `git status`          | 看当前改了哪些文件        |
| `git log --oneline`   | 看提交历史            |
| `git branch`          | 看本地分支            |
| `git branch -a`       | 看所有分支（含远程）       |
| `git checkout -b 分支名` | 新建并切换分支          |
| `git diff`            | 看改动内容            |
| `git pull origin dev` | 拉取并合并 dev 的最新改动  |
| `git push origin 分支名` | 推送到远程            |
| `git stash`           | 临时存起当前改动（切换分支前用） |
| `git stash pop`       | 恢复临时存起的改动        |

---

## 七、PyCharm 里的快捷操作（可选）

你用的是 PyCharm 2026.1 专业版，内置 Git 集成：

- 右上角绿色勾 = Commit，箭头向下 = Update Project（pull），箭头向上 = Push
- 左下角 **Git** 工具窗口 → **Branches** 切换/新建分支
- **Git** → **Merge Changes** 合并分支
- 但**第一次建仓库建议用命令行走一遍**，搞清楚每步在做什么，之后再用 IDE 更顺手

---

## 八、易错清单

- [ ] 建仓库时三个勾（README/.gitignore/license）都没打
- [ ] `.gitignore` 在第一次 `git add` **之前**就建好了
- [ ] 从没在 `main` 上直接写过代码
- [ ] 每天开工先 `git pull origin dev`
- [ ] commit 信息写的是人能看懂的说明
- [ ] 队友的身份配置用的是他自己的名字和邮箱，不是你的
- [ ] push 遇到身份验证弹窗时用浏览器登录 GitHub（不要手动生成 token，除非凭据管理器失效）
