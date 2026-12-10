# 校医院门诊服务系统 · 后端（患者端 A1–A17）

Django + DRF 实现，严格对齐《接口字段字典 v1.md》：camelCase、状态字符串枚举、`yyyy-MM-dd HH:mm:ss`、DECIMAL(10,2)、统一 `{code,message,data}` 外壳。

## 零、PyCharm 里怎么跑（推荐）

1. **打开工程**：PyCharm → File → Open → 选 `D:\毕设\backend`（注意选 backend 这一层，不是 D:\毕设）。
2. **解释器用项目自带的 venv，不用改**：工程里已经有 `.venv`（基于 Python 3.14.0），而且 Django 6.1.4 / DRF / PyMySQL / channels 等依赖都已装好。  
   File → Settings → Project: backend → Python Interpreter → 下拉框选 **Python 3.14 (backend)**（即 `D:\毕设\backend\.venv\Scripts\python.exe`）。  
   如果下拉框里没有，点 Add Interpreter → Existing → 浏览到 `D:\毕设\backend\.venv\Scripts\python.exe`。  
   **不需要**新增 System Interpreter，也不需要改系统 PATH。
3. **确认依赖**（通常已装好，可跳过）：PyCharm 底部 Terminal 里执行：
   ```
   D:\毕设\backend\.venv\Scripts\python.exe -m pip list
   ```
   看到 Django 6.1.4、djangorestframework、PyMySQL 即可。若缺包才执行：
   ```
   D:\毕设\backend\.venv\Scripts\python.exe -m pip install -r requirements.txt
   ```

4. **一键运行**：右上角运行配置下拉框里已经预置了 6 个（在工程 `.idea/runConfigurations/`），按顺序点绿色三角：
   - `1 Django服务 SQLite` → 启动 8000 端口（先用这个验证）
   - `2 初始化数据库 migrate` → 建表（首次必须跑一次）
   - `3 灌入种子数据 seed` → 灌演示数据（首次必须跑一次）
   - `4 接口自测 test_api` → 跑 22 项断言
   - `5 刷新号源 refresh_schedules` → 答辩前跑一次，把号源续到未来 7 天
   - `6 追加科室医生 seed_extra` → 追加儿科/皮肤科/眼科/中医科共 10 名医生（幂等，已执行过可再点，不会重复）
   顺序：先 2 → 再 3 → 再 1 → 最后 4（4 和 1 可以同时跑，不冲突）。新增科室医生时点 6，再点 5 补号源。
5. **验证**：浏览器打开 `http://localhost:8000/health`，看到 `{"code":200,...,"data":{"status":"UP"}}` 即成功。

> **号源过期怎么办**：种子号源是静态生成的，只在初始化当天起 7 天内有效。过几天后小程序选号源页会没有日期。此时不要 `flush`+`seed`（会清空你手动加的科室医生和挂号单），直接跑配置 `5 刷新号源`：它给所有医生补齐「今天起 7 天 × 上午/下午」的号源，已存在的跳过，不删任何旧数据，幂等可重复跑。命令行等价写法：`manage.py refresh_schedules`（可加 `--days 14` 续两周）。

> 常见坑：
>
> - 如果运行配置里显示红色 `SDK`，说明第 2 步解释器没选对，回到 Settings 选 `.venv\Scripts\python.exe`。
> - 如果报 `No module named rest_framework`，说明当前用的不是项目 venv，或依赖没装到 venv 里。检查 Settings → Python Interpreter 是不是 `Python 3.14 (backend)`，再用第 3 步的命令补装。
> - 如果 8000 端口被占，把运行配置里 `PARAMETERS` 改成 `runserver 8001 --noreload`。

## 一、命令行快速启动（本机已验证）

```bash
cd D:/毕设/backend
# 用项目自带 venv（依赖已装好）：
.venv/Scripts/python.exe manage.py migrate
.venv/Scripts/python.exe manage.py seed
.venv/Scripts/python.exe manage.py runserver 8000
# 若缺依赖才需要：.venv/Scripts/python.exe -m pip install -r requirements.txt
```

启动后访问 `http://localhost:8000/health` 应返回 `{"code":200,...,"data":{"status":"UP"}}`。

默认 SQLite（文件 `db.sqlite3`），无需配置数据库即可演示。

## 二、连 MySQL 5.7 + Navicat（你本机环境）

本机 MySQL 是 5.7.36，root 有密码；**Django 4.2 起就要求 MySQL 8+**（源码 `minimum_database_version=(8,)`），  
Django 6.x 更是如此。真正最后一个支持 MySQL 5.7 的是 **Django 4.1**（`(5,7)`）。所以有两条路：

### 路线 A（Django 4.1 兼容组合，连现有 MySQL 5.7）

1. **在项目 venv 里装兼容依赖**（一次，会把当前的 Django 6.1 降级）：  
   依赖之间有版本约束，一次性 `pip install -r` 会报 `ResolutionImpossible`，按下面顺序逐行执行：
   ```
   D:\毕设\backend\.venv\Scripts\python.exe -m pip install --no-deps Django==4.1.13 djangorestframework==3.14.0 django-cors-headers==4.3.1 PyMySQL==1.1.1 channels==4.1.0
   D:\毕设\backend\.venv\Scripts\python.exe -m pip install asgiref==3.7.2 sqlparse pytz tzdata
   ```
   注意：降级后 runConfigurations 仍指向同一个 venv，不用改路径；想恢复 Django 6 + SQLite 就执行  
   `D:\毕设\backend\.venv\Scripts\python.exe -m pip install -r requirements.txt`。  
   **本机已验证**：Django 4.1.13 在 Python 3.14 上可导入，`manage.py check` 通过。  
   但该组合未经接口全量实测（test_api.py 是在 Django 6 下跑的），若接口测试报错请先切回 `requirements.txt`。
2. **Navicat 建库**：
   - 打开 Navicat → 连接 MySQL：主机 `127.0.0.1`，端口 `3306`，用户 `root`，密码你的 MySQL 密码 → 测试连接。
   - 右键连接 → 新建数据库：库名 `hospital`，字符集 `utf8mb4`，排序规则 `utf8mb4_general_ci` → 确定。
3. **让 Django 连这个库**：右上角运行配置下拉 → Edit Configurations → 每个配置都加两个环境变量：
   - `DB_ENGINE` = `mysql`
   - `DB_PASSWORD` = 你的 MySQL 密码
   > 注意：如果你点的是右上角绿色三角，就必须用上面的 Edit Configurations 方式，
   > 下面这个命令行写法**不会**传给运行配置。

   仅当你改在 PowerShell 里手动敲 `python manage.py ...` 时，才在**同一个窗口**先执行：
   ```powershell
   $env:DB_ENGINE="mysql"
   $env:DB_PASSWORD="你的MySQL密码"
   ```
   这是会话级临时变量，关掉窗口失效；它不是系统全局变量，也不会影响其他程序和 PyCharm。
   （若要用户级永久变量用 `setx`，但本项目不建议——切回 SQLite 时还得删。）
4. **按顺序重跑**：`2 初始化数据库` → `3 灌入种子数据` → `6 追加科室医生 seed_extra` → `1 Django服务`。
5. **Navicat 里看数据**：连接 → `hospital` 库 → 表，能看到 `sys_user / patient / department / doctor / schedule / registration / payment / report / message / medical_record` 共 10 张表，双击 `doctor` 就是 6 位医生的种子数据。

> 常见坑：
>
> - 报 `Access denied for user 'root'`：密码填错，或 Navicat 里连的是另一个 MySQL 实例（确认端口 3306）。
> - 报 `Unknown database 'hospital'`：第 2 步没建库。
> - 报 `NotSupportedError: MySQL 8 or later is required (found 5.7.36)`：说明 Django 还是 4.2+ 或 6.x，必须降到 4.1（第 1 步）。
> - 想切回 SQLite：把 `DB_ENGINE` 环境变量删掉即可（默认 sqlite）。

### 路线 B（升级 MySQL 到 8.0）

不折腾 Python 版本的话，升级 MySQL 到 8.0.11+ 后用默认 `requirements.txt` 即可，环境变量同上。

### 两种数据库的关系

SQLite 和 MySQL 是**同一套表结构**（模型定义在 `*/models.py`，迁移文件自动生成）。答辩演示用 SQLite 完全够用，Navicat 也能直接连 SQLite 看 `db.sqlite3` 文件；用 MySQL 更贴近生产环境。

## 三、与小程序对接

修改 `E:/微信小程序储存/mp-hospital/utils/config.js`：

```js
useMock: false,
baseUrl: 'http://localhost:8000/api',
wsHost: 'ws://localhost:8000'
```

开发者工具勾选「不校验合法域名」。真机/上线用 HTTPS 域名 + wss，并在微信公众平台配置合法域名。

## 四、微信登录说明

- **当前项目已切真实模式**：运行配置 `1` 带 `MOCK_WECHAT=0` + `WECHAT_APPID` + `WECHAT_SECRET`，后端调微信 `jscode2session` 把真实 code 换成 openid。**同一个微信号 = 同一个用户**（openid 固定），换微信号就是另一个用户，各自数据隔离。
  - 前端 `login.js` 的 `onWxLogin` 直接把 `wx.login()` 返回的真实 code 传给后端；`stableCode()` 设备码仅在 `useMock=true` 的演示模式使用。
  - appid/secret 只在后端运行配置里，不进小程序代码。**换电脑/重新导入项目时，secret 需重新填入配置 1**；重置过 AppSecret 后也要同步更新这里。
- 演示模式 `MOCK_WECHAT=1`：code 直接当 openid，任何 code 都能进。运行配置 `4 接口自测` 故意不带这个变量，保持演示模式，这样测试脚本的假 code 才能跑通 22 项断言。**不要给配置 4 加 `MOCK_WECHAT=0`**。
- 身份绑定：首次登录 `isBound=false` → 跳绑定页填学号/工号+姓名，绑定时自动把本人信息写入就诊人表（幂等），无需重复填写。

## 五、接口清单

| #     | 方法       | 路径                                        | 说明         |
| ----- | -------- | ----------------------------------------- | ---------- |
| A1    | POST     | `/api/auth/login`                         | 微信登录       |
| A2    | POST     | `/api/auth/bind`                          | 绑定学号/工号    |
| A3    | GET      | `/api/user/profile`                       | 当前用户       |
| A4/A5 | GET/POST | `/api/patients`                           | 就诊人列表 / 新增 |
| A6    | DELETE   | `/api/patients/{id}`                      | 删除就诊人      |
| A7    | GET      | `/api/departments`                        | 科室列表       |
| A8    | GET      | `/api/doctors`                            | 医生列表       |
| A9    | GET      | `/api/doctors/{id}`                       | 医生详情       |
| A10   | GET      | `/api/schedules`                          | 号源查询       |
| A11   | POST     | `/api/registrations`                      | 创建挂号（事务扣号） |
| A12   | GET      | `/api/registrations`                      | 挂号单列表      |
| A13   | GET      | `/api/registrations/{id}`                 | 挂号单详情      |
| A14   | POST     | `/api/registrations/{id}/cancel`          | 退号         |
| A15   | POST     | `/api/payments`                           | 模拟支付（幂等）   |
| A16   | GET      | `/api/reports`                            | 报告列表       |
| A17   | GET      | `/api/reports/{id}`                       | 报告详情       |
| 扩展    | GET/PUT  | `/api/messages`、`/api/messages/{id}/read` | 消息         |
| 扩展    | GET      | `/api/records`                            | 就诊记录       |
| WS    | —        | `/ws/queue/{departmentId}?token=`         | 候诊队列推送     |

**B1–B9（医生端）不在本项目内**，由队友实现，但共用同一套表结构（`clinical.models`）。叫号 B5 改 `registration.status` 为 `CALLING` 后，可用 `common.consumers` 的 group 推送机制通知患者端。

## 六、关键实现点

- **A11 事务扣号**：`select_for_update()` 行锁 + `F('booked_slots')+1`，含「同一就诊人当天同医生不可重复挂号」校验。
- **A15 支付幂等**：同 `regId` 已有 PAID 支付单直接返回原单号，不重复扣款；支付后 `PENDING_PAY → BOOKED`。
- **A14 退号**：回退号源，已支付改 REFUNDED；`CALLING/IN_CONSULT/COMPLETED` 不可退。
- **A17 报告**：`status=PENDING` 时 `fileUrl=null`，不提前暴露文件地址。
- **鉴权**：自实现 HS256 JWT（无额外依赖），payload 带 `userId/role`，7 天有效；401 由前端自动清 token 跳登录。
- **错误码**：业务错误也走 HTTP 200 + body `code`，前端 `request.js` 只读 `body.code` 统一处理。

## 七、重建数据库

```bash
E:/tools/Python/Python314/python.exe manage.py flush --noinput
E:/tools/Python/Python314/python.exe manage.py seed
```
