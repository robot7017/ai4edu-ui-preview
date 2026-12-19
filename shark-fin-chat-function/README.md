# 问小锤云函数

网页（无头鱼翅悬案第 3 版）把学生的问题发到这个云函数，云函数再带着 DeepSeek 密钥去问 DeepSeek，把回答传回网页。

密钥只填在云平台的「环境变量」里，不写进任何代码文件，也不进网页。

## 里面有什么

- `index.js`：云函数本体，不需要安装依赖，Node.js 18 及以上，监听 9000 端口。
- `scf_bootstrap`：腾讯云 Web 函数的启动文件。
- `test.js`：本地自测（`node test.js`），不连 DeepSeek。

它做了这几件保护：

- 只接受来自 `https://robot7017.github.io` 的网页提问，别的网站调不了。
- 同一个 IP 每分钟最多 12 次，整个函数每天最多 1500 次，防止额度被刷光。
- 问题最长 200 字，只带最近 6 句对话，每次回答最多 400 token。

## 环境变量

| 名字 | 填什么 | 必填 |
| --- | --- | --- |
| `DEEPSEEK_API_KEY` | DeepSeek 后台新建的 API key | 是 |
| `DEEPSEEK_MODEL` | 模型名，不填就用 `deepseek-flash` | 否 |
| `ALLOWED_ORIGINS` | 允许提问的网页来源，逗号分隔，不填就是 `https://robot7017.github.io` | 否 |
| `PER_MINUTE` / `PER_DAY` | 限流次数，不填就是 12 / 1500 | 否 |

## 部署（二选一）

两家都需要实名认证的账号，通常有免费额度，具体以平台页面为准。下面的按钮名称可能和你看到的略有不同。

### 腾讯云 云函数 SCF

1. 打开云函数控制台，新建函数，选「从头开始」。
2. 函数类型选「Web 函数」，运行环境选 Node.js 18（或更高）。
3. 代码提交方式选「本地上传 zip 包」，上传 `shark-fin-chat-function.zip`。
4. 在「环境变量」里添加 `DEEPSEEK_API_KEY`，值填你的 key。
5. 触发器用默认的公网访问（API 网关或函数 URL），创建完成后复制访问地址。

### 阿里云 函数计算 FC

1. 打开函数计算控制台，创建函数，选「Web 函数」。
2. 运行环境选 Node.js 18（或更高），上传 `shark-fin-chat-function.zip`。
3. 启动命令填 `node index.js`，监听端口填 `9000`。
4. 在「环境变量」里添加 `DEEPSEEK_API_KEY`。
5. HTTP 触发器的认证方式选「无需认证」，复制公网访问地址。

## 部署好以后

1. 用浏览器直接打开访问地址，看到 `{"ok":true,"configured":true}` 就说明 key 配上了。
2. 把访问地址发给 Claude，它会把地址写进第 3 版网页里的 `<meta name="labmate-chat">`，网页上的问小锤就能回答了。
3. 课前用平板问几句，看看回答的语气和长度合不合适。
