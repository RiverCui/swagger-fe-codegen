#!/usr/bin/env node

/**
 * swagger-fe-codegen
 * 从 OpenAPI 3.0 文档自动生成前端代码骨架
 *
 * 生成内容：
 *   1. TypeScript 类型定义 (types.ts)
 *   2. API 请求函数 (api/*.ts)  — 按 tag 分模块
 *   3. 通用请求封装 (request.ts)
 *
 * 用法：
 *   node src/index.js -i ./petstore.json -o ./generated
 */

const fs = require('fs');
const path = require('path');
const { program } = require('commander');
const chalk = require('chalk');
const SwaggerParser = require('@apidevtools/swagger-parser');
const { extractOperations } = require('./parser');
const { generateTypes, generateTypesByTag } = require('./generators/types');
const { generateApiModules } = require('./generators/api');
const { generateRequestClient } = require('./generators/request');

// ============================================================
// CLI 定义 (commander)
// ============================================================
program
  .name('swagger-fe-codegen')
  .description('从 OpenAPI 3.0 文档自动生成前端 TypeScript 代码')
  .version('1.0.0')
  .option('-i, --input <path>', 'OpenAPI 3.0 文档路径 (JSON/YAML)')
  .option('-o, --output <dir>', '输出目录', './generated')
  .option('--validate', '严格校验 spec 合法性', false)
  .option('--base-url <url>', '覆盖 spec 中的 baseURL')
  .option('--pages', '使用 AI 生成 Vue 页面组件', false)
  .option('--ai-base-url <url>', 'AI API base URL (或环境变量 AI_BASE_URL)', process.env.AI_BASE_URL)
  .option('--ai-api-key <key>', 'AI API key (或环境变量 AI_API_KEY)', process.env.AI_API_KEY)
  .option('--ai-model <model>', 'AI 模型名称 (或环境变量 AI_MODEL)', process.env.AI_MODEL)
  .parse();

const opts = program.opts();

// 读取配置文件，CLI 参数优先级高于配置文件
const configPath = path.resolve('codegen.config.json');
if (fs.existsSync(configPath)) {
  try {
    const fileConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    // 只有 CLI 没传的参数才从配置文件补
    if (!opts.input && fileConfig.input) opts.input = fileConfig.input;
    if (!opts.output && fileConfig.output) opts.output = fileConfig.output;
    if (fileConfig.pages && !opts.pages) opts.pages = fileConfig.pages;
    if (!opts.aiBaseUrl && fileConfig.aiBaseUrl) opts.aiBaseUrl = fileConfig.aiBaseUrl;
    if (!opts.aiApiKey && fileConfig.aiApiKey) opts.aiApiKey = fileConfig.aiApiKey;
    if (!opts.aiModel && fileConfig.aiModel) opts.aiModel = fileConfig.aiModel;
  } catch (err) {
    console.error(chalk.red(`❌ 读取 codegen.config.json 失败: ${err.message}`));
    process.exit(1);
  }
}

// 校验必填项
if (!opts.input) {
  console.error(chalk.red('❌ 请指定 OpenAPI 文档路径：-i <path> 或在 codegen.config.json 中配置 input'));
  process.exit(1);
}

// 校验 AI 配置
if (opts.pages) {
  if (!opts.aiBaseUrl) {
    console.error(chalk.red('❌ 使用 --pages 需要指定 --ai-base-url 或设置环境变量 AI_BASE_URL'));
    process.exit(1);
  }
  if (!opts.aiApiKey) {
    console.error(chalk.red('❌ 使用 --pages 需要指定 --ai-api-key 或设置环境变量 AI_API_KEY'));
    process.exit(1);
  }
  if (!opts.aiModel) {
    console.error(chalk.red('❌ 使用 --pages 需要指定 --ai-model 或设置环境变量 AI_MODEL'));
    process.exit(1);
  }
}

// ============================================================
// 主流程
// ============================================================
async function main() {
  const isUrl = /^https?:\/\//i.test(opts.input);
  const inputPath = isUrl ? opts.input : path.resolve(opts.input);

  // 1. 用 swagger-parser 解析 + 解引用 + 校验
  console.log(chalk.cyan(`\n📄 读取 OpenAPI 文档: ${opts.input}`));

  let spec;
  try {
    if (opts.validate) {
      // validate() = 完整校验 + 解引用
      console.log(chalk.gray('   (--validate 模式: 严格校验 spec 合法性)'));
      spec = await SwaggerParser.validate(inputPath);
    } else {
      // dereference() = 只做 $ref 解引用，不严格校验
      spec = await SwaggerParser.dereference(inputPath);
    }
  } catch (err) {
    console.error(chalk.red(`\n❌ OpenAPI 文档解析失败:`));
    console.error(chalk.red(`   ${err.message}`));
    if (err.details) {
      err.details.forEach((d) => console.error(chalk.yellow(`   - ${d.message}`)));
    }
    process.exit(1);
  }

  console.log(chalk.white(`   标题: ${spec.info?.title || '未知'}`));
  console.log(chalk.white(`   版本: ${spec.info?.version || '未知'}`));
  console.log(chalk.green('   ✓ spec 解析成功'));

  // 2. 提取 schemas + operations（$ref 已被 swagger-parser 展开）
  console.log(chalk.cyan('\n🔍 提取 schemas 和 API 路径...'));
  const schemas = spec.components?.schemas || {};
  const { operations, operationsByTag } = extractOperations(spec);

  console.log(chalk.white(`   发现 ${Object.keys(schemas).length} 个 schema`));
  console.log(chalk.white(`   发现 ${operations.length} 个 API 接口`));
  console.log(chalk.white(`   按 tag 分组: [${Object.keys(operationsByTag).join(', ')}]`));

  // 3. 确保输出目录存在
  const outputDir = path.resolve(opts.output);
  const apiDir = path.join(outputDir, 'api');
  fs.mkdirSync(apiDir, { recursive: true });

  // 4. 生成 request.ts
  console.log(chalk.cyan('\n⚙️  生成代码...'));
  const baseUrl = opts.baseUrl || spec.servers?.[0]?.url || '/api';
  const requestCode = generateRequestClient(baseUrl);
  fs.writeFileSync(path.join(outputDir, 'request.ts'), requestCode);
  console.log(chalk.green('   ✅ request.ts'));

  // 5. 生成 types（按 tag 拆分到 types/ 目录）
  const typesDir = path.join(outputDir, 'types');
  fs.mkdirSync(typesDir, { recursive: true });

  const typeModules = generateTypesByTag(schemas, operationsByTag);
  for (const [name, code] of Object.entries(typeModules)) {
    const filename = `${name}.ts`;
    fs.writeFileSync(path.join(typesDir, filename), code);
    console.log(chalk.green(`   ✅ types/${filename}`));
  }

  // types/index.ts
  const typeIndexLines = Object.keys(typeModules).map(
    (name) => `export * from './${name}';`
  );
  fs.writeFileSync(path.join(typesDir, 'index.ts'), typeIndexLines.join('\n') + '\n');
  console.log(chalk.green('   ✅ types/index.ts'));

  // 6. 生成 api/*.ts
  const apiModules = generateApiModules(operationsByTag);
  for (const [tag, code] of Object.entries(apiModules)) {
    const filename = `${tag}.ts`;
    fs.writeFileSync(path.join(apiDir, filename), code);
    console.log(chalk.green(`   ✅ api/${filename}`));
  }

  // 7. 生成 api/index.ts
  const indexLines = Object.keys(apiModules).map(
    (tag) => `export * from './${tag}';`
  );
  fs.writeFileSync(path.join(apiDir, 'index.ts'), indexLines.join('\n') + '\n');
  console.log(chalk.green('   ✅ api/index.ts'));

  // 8. (可选) AI 生成 Vue 页面组件
  let pageCount = 0;
  if (opts.pages) {
    console.log(chalk.cyan('\n🤖 AI 生成 Vue 页面组件...'));
    const { generatePages } = require('./generators/pages');
    const pagesDir = path.join(outputDir, 'pages');
    fs.mkdirSync(pagesDir, { recursive: true });

    const aiConfig = {
      baseURL: opts.aiBaseUrl,
      apiKey: opts.aiApiKey,
      model: opts.aiModel,
    };

    const pages = await generatePages(operationsByTag, schemas, apiModules, typeModules, aiConfig);
    for (const [tag, code] of Object.entries(pages)) {
      const filename = `${tag}.vue`;
      fs.writeFileSync(path.join(pagesDir, filename), code);
      console.log(chalk.green(`   ✅ pages/${filename}`));
      pageCount++;
    }
  }

  // 汇总
  const typeFileCount = Object.keys(typeModules).length + 1; // +1 for index.ts
  const apiFileCount = Object.keys(apiModules).length + 1;  // +1 for index.ts
  const totalFiles = 1 + typeFileCount + apiFileCount + pageCount; // 1 = request.ts
  console.log(
    chalk.cyan(`\n✨ 代码生成完成！共 ${totalFiles} 个文件 → ${outputDir}\n`)
  );
}

main().catch((err) => {
  console.error(chalk.red(`\n💥 未知错误: ${err.message}`));
  process.exit(1);
});
