/**
 * AI 驱动的 Vue 页面生成器
 *
 * 将 Swagger 文档中的 CRUD 操作交给 AI，生成后台管理页面骨架
 * 技术栈：Vue 3 <script setup> + Element Plus + 自定义 <Grid> 组件
 */

const chalk = require('chalk');
const { chatCompletion } = require('../ai-client');

const SYSTEM_PROMPT = `你是一个 Vue 3 前端代码生成器，专门为后台管理平台生成页面组件。

技术栈要求：
- Vue 3，使用 <script setup lang="ts">
- Element Plus（ElMessage, ElMessageBox, ElForm, ElFormItem, ElDialog, ElButton, ElInput, ElSelect, ElOption 等）
- 自定义 <Grid> 表格组件，用法如下：
  <Grid ref="gridRef" :fetchData="fetchData" :columnDefs="columnDefs" />
  - fetchData: (params: { page: number, pageSize: number }) => Promise<{ items: T[], total: number }> 的异步函数
  - columnDefs: Array<{ field: string, headerName: string, width?: number, cellRenderer?: (params: { value: any, data: any }) => string }>
  - Grid 组件通过 ref 暴露 refresh() 方法用于刷新数据

生成规则：
1. 从相对路径 '../api/{tag}' 导入 API 函数
2. 从 '../types' 导入 TypeScript 类型
3. 使用提供的 API 代码中的 **准确的函数名和参数签名**
4. 列表页使用 <Grid> 组件，在上方放置搜索栏和操作按钮
5. 新建/编辑使用 <el-dialog> + <el-form>，共用一个弹窗（通过 isEdit 区分）
6. 删除使用 ElMessageBox.confirm 确认后调用删除 API，成功后刷新表格
7. columnDefs 最后一列为"操作"列，包含编辑和删除按钮
8. 搜索栏的输入项根据列表接口的 query 参数生成
9. 代码简洁实用，不要多余注释

输出要求：
- 只输出 .vue 文件的原始内容
- 不要用 markdown 代码块包裹
- 不要加任何解释说明`;

/**
 * 为单个 tag 构建 user prompt
 */
function buildUserPrompt(tag, operations, apiCode, typesCode) {
  const opsSummary = operations
    .map((op) => `- ${op.method} ${op.path} — ${op.operationId} — ${op.summary}`)
    .join('\n');

  return `资源模块: ${tag}

该模块的 API 函数（已生成，请直接引用）：
\`\`\`typescript
${apiCode}
\`\`\`

相关 TypeScript 类型定义：
\`\`\`typescript
${typesCode}
\`\`\`

接口列表：
${opsSummary}

请生成该模块的后台管理页面组件。`;
}

/**
 * 从 AI 响应中提取 Vue SFC 代码
 */
function extractVueSFC(text) {
  let code = text.trim();

  // 剔除思考模型的 <think>...</think> 推理块
  code = code.replace(/<think>[\s\S]*?<\/think>/g, '').trim();

  // 去除 markdown 代码块包裹
  const fenceMatch = code.match(/^```(?:vue|html|typescript)?\s*\n([\s\S]*?)\n```$/);
  if (fenceMatch) {
    code = fenceMatch[1].trim();
  }

  // 如果开头有多余文字，从 <template 或 <script 开始截取
  const startIdx = code.search(/<(?:template|script)/);
  if (startIdx > 0) {
    code = code.slice(startIdx);
  }

  // 基本校验
  if (!code.includes('<template') || !code.includes('<script')) {
    throw new Error('AI 返回的内容不是有效的 Vue SFC（缺少 <template> 或 <script>）');
  }

  return code;
}

/**
 * 生成所有 tag 的页面组件
 * @param {object} operationsByTag - 按 tag 分组的 operations
 * @param {object} schemas - 原始 schemas（未使用，留作扩展）
 * @param {object} apiModules - 已生成的 api 代码 { [tag]: string }
 * @param {object} typeModules - 已生成的类型代码 { [tag]: string, common?: string }
 * @param {{ baseURL: string, apiKey: string, model: string }} aiConfig
 * @returns {Promise<object>} { [tag]: vueSFCString }
 */
async function generatePages(operationsByTag, schemas, apiModules, typeModules, aiConfig) {
  const pages = {};
  const tags = Object.keys(operationsByTag);

  for (const tag of tags) {
    const operations = operationsByTag[tag];
    const apiCode = apiModules[tag] || '';

    // 拼接该 tag 的类型代码 + 公共类型
    const tagTypes = typeModules[tag] || '';
    const commonTypes = typeModules['common'] || '';
    const typesCode = [commonTypes, tagTypes].filter(Boolean).join('\n');

    console.log(chalk.gray(`   🤖 正在生成 ${tag} 页面...`));

    try {
      const userPrompt = buildUserPrompt(tag, operations, apiCode, typesCode);
      const messages = [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ];

      const response = await chatCompletion(aiConfig, messages);
      pages[tag] = extractVueSFC(response);
    } catch (err) {
      console.error(chalk.yellow(`   ⚠️  ${tag} 页面生成失败: ${err.message}`));
    }
  }

  return pages;
}

module.exports = { generatePages };
