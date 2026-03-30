# swagger-fe-codegen

从 OpenAPI 3.0 文档自动生成前端 TypeScript 代码骨架：类型定义、API 请求函数、统一的 fetch 封装，可选用 AI 生成 Vue 后台管理页面。

## 特性

- 解析 OpenAPI 3.0 文档（JSON / YAML，本地路径或 URL 都行）
- 按 `tag` 自动分模块生成请求函数与类型定义
- 生成统一的 fetch 封装，内置超时、204 处理和错误类
- 可选：调用 OpenAI 兼容格式的 LLM，基于生成的 API 自动产出 Vue 3 后台管理页面（Element Plus + 自定义 `<Grid>` 组件）
- Handlebars 模板渲染，逻辑与模板分离，便于定制

## 安装

### 从 GitHub 直接安装

```bash
npm install git+https://github.com/RiverCui/swagger-fe-codegen.git --save-dev
```

然后在 `package.json` 里加一条 script：

```json
{
  "scripts": {
    "codegen": "swagger-fe-codegen -i ./swagger.json -o ./src/api"
  }
}
```

之后 `npm run codegen` 即可。

### 克隆到本地体验

```bash
git clone https://github.com/RiverCui/swagger-fe-codegen.git
cd swagger-fe-codegen
npm install

# 用自带的 petstore 示例跑一把
npm run generate

# 或者手动传参
node src/index.js -i ./petstore.json -o ./generated --validate

# 想本地测试 bin 命令，先 link 一下
npm link
swagger-fe-codegen -i ./petstore.json -o ./generated
```

## CLI 参数

```
swagger-fe-codegen -i <spec> [options]

必填:
  -i, --input <path>        OpenAPI 3.0 文档路径 (JSON/YAML，本地路径或 URL)

可选:
  -o, --output <dir>        输出目录 (默认: ./generated)
  --validate                严格校验 spec 是否符合 OpenAPI 规范
  --base-url <url>          覆盖 spec 中的 baseURL
  --pages                   使用 AI 生成 Vue 页面组件（需要配合 --ai-* 参数）
  --ai-base-url <url>       AI API base URL   (或环境变量 AI_BASE_URL)
  --ai-api-key <key>        AI API key        (或环境变量 AI_API_KEY)
  --ai-model <model>        AI 模型名称        (或环境变量 AI_MODEL)
  -V, --version             显示版本号
  -h, --help                显示帮助
```

## 配置文件

除了通过 CLI 传参，还可以在项目根目录放一个 `codegen.config.json`。CLI 参数优先级高于配置文件。

参考 [`codegen.config.example.json`](./codegen.config.example.json)：

```json
{
  "input": "./swagger.json",
  "output": "./generated",
  "aiBaseUrl": "https://api.openai.com/v1",
  "aiApiKey": "sk-xxx",
  "aiModel": "gpt-4o-mini"
}
```

> ⚠️ `codegen.config.json` 已加入 `.gitignore`，避免把 API key 提交到仓库。请把 `codegen.config.example.json` 作为模板，实际配置复制成 `codegen.config.json` 再填敏感信息。

## AI 生成 Vue 页面（`--pages`）

加上 `--pages` 开关后，会在基础代码生成之外额外调用 LLM，为每个 `tag` 生成一个 `.vue` 后台管理页面。

- 技术栈：Vue 3 `<script setup lang="ts">` + Element Plus + 自定义 `<Grid>` 表格组件
- 每个页面包含：列表（含分页、搜索栏）、新建/编辑弹窗、删除确认
- 生成器会把已生成的 API 函数和类型定义作为上下文喂给模型，保证引用的函数名、参数签名一致

兼容任意 OpenAI `chat/completions` 格式的服务（OpenAI、各类第三方网关、开源兼容实现等），只要配好 `baseURL + apiKey + model` 就能切换。

示例：

```bash
# 方式一：命令行直接传
swagger-fe-codegen -i ./swagger.json -o ./generated --pages \
  --ai-base-url https://api.openai.com/v1 \
  --ai-api-key  sk-xxx \
  --ai-model    gpt-4o-mini

# 方式二：环境变量
export AI_BASE_URL=https://api.openai.com/v1
export AI_API_KEY=sk-xxx
export AI_MODEL=gpt-4o-mini
swagger-fe-codegen -i ./swagger.json -o ./generated --pages

# 方式三：写到 codegen.config.json
npm run generate:pages
```

## 生成结果

```
generated/
├── request.ts          # 通用 fetch 封装（baseURL、超时、错误处理）
├── types/              # 按 tag 拆分的 TypeScript 类型
│   ├── index.ts
│   ├── pet.ts
│   ├── store.ts
│   └── user.ts
├── api/                # 按 tag 拆分的请求函数
│   ├── index.ts
│   ├── pet.ts
│   ├── store.ts
│   └── user.ts
└── pages/              # （可选，仅在 --pages 时生成）
    ├── pet.vue
    ├── store.vue
    └── user.vue
```

## 项目结构

```
src/
├── index.js              # CLI 入口 (commander)
├── parser.js             # 从已解引用的 spec 提取 operations
├── ai-client.js          # OpenAI 兼容协议的 chat completions 客户端
├── generators/
│   ├── types.js          # schema → TypeScript interface
│   ├── api.js            # operations → 请求函数（按 tag 分模块）
│   ├── request.js        # 生成通用 fetch 封装
│   └── pages.js          # AI 驱动的 Vue 页面生成器
└── templates/
    ├── types.hbs         # interface 模板
    └── api-module.hbs    # API 模块模板
```

## 技术栈

| 依赖 | 作用 | 选型理由 |
|------|------|---------|
| `@apidevtools/swagger-parser` | OpenAPI 解析、`$ref` 解引用、spec 校验 | 业界标准，处理了循环引用、跨文件 `$ref`、YAML 等边界情况 |
| `handlebars` | 代码模板渲染 | 模板和逻辑分离，扩展新模板不需要改生成器 |
| `commander` | CLI 参数解析 | Node.js CLI 事实标准，自动生成 help/version |
| `chalk` | 终端彩色输出 | 区分成功/错误/信息，提升 DX |

## 核心实现思路

### 1. 解析层：交给 swagger-parser

- 用 `SwaggerParser.dereference()` 把所有 `$ref` 就地展开为实际对象
- 用 `SwaggerParser.validate()` 做 spec 合法性校验（可选）
- 解析后的 spec 里没有任何 `$ref`，后续处理逻辑大幅简化

### 2. 中间表示

- `parser.js` 遍历 `paths`，把每个 `path + method` 提取为标准化的 operation 对象
- 通过 **对象引用相等性**（`===`）判断一个内联 schema 是否实际引用了顶层 schema —— 因为 dereference 后 `$ref` 消失了，但被引用的对象仍是同一个内存对象

### 3. 代码生成：Handlebars 模板

- 类型和 API 函数分别用 `.hbs` 模板文件定义
- 生成器负责把 operation 转换为模板数据（函数签名、URL 构建、import 收集）
- 模板只负责排版，要支持其他风格只需新增模板文件

### 4. 请求封装

- 从 spec 的 `servers[0].url` 提取 baseURL（可通过 `--base-url` 覆盖）
- 封装 fetch：`AbortController` 超时、204 处理、统一错误类

### 5. AI 页面生成（可选）

- 按 `tag` 分组，把该模块已生成的 API 代码和类型定义一起作为上下文交给 LLM
- System prompt 约束技术栈（Vue 3 + Element Plus + `<Grid>`）和输出格式
- 流式读取响应、实时显示字符计数，对 5xx/429 自动重试一次
- 对返回内容做清洗：剔除思考模型的 `<think>` 块、去除 markdown 代码块包裹、校验是否为有效的 Vue SFC

## FAQ

**Q：没有 `operationId` 的接口怎么办？**
A：自动 fallback 到 `method + path` 拼接。例如 `GET /users/{id}` 会生成 `get_users__id_`。不太优雅，建议规范化 spec 要求必须写 `operationId`。

**Q：支持 YAML 格式的 spec 吗？**
A：支持。`swagger-parser` 原生支持 YAML，直接把 `--input` 指向 `.yaml` 文件即可。

**Q：怎么保证生成出来的代码能跑？**
A：三步：(1) 用 `--validate` 在生成前校验 spec 合法性；(2) 生成后在你的前端项目里跑 `tsc --noEmit` 做类型检查；(3) CI 里加一步"重新生成 + git diff"，保证 spec 和代码不漂移。

**Q：为什么选 Handlebars 而不是 EJS？**
A：Handlebars 的 logic-less 理念更适合代码生成场景 —— 模板里只会出现 `{{#each}}`、`{{#if}}` 这种简单控制流，不会混入复杂的 JS 逻辑。EJS 太灵活反而容易写成意大利面条。

## License

MIT
