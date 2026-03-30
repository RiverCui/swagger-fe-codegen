/**
 * API 请求函数生成器
 *
 * 按 tag 分模块，每个 operation 生成一个 async 函数
 * 使用 Handlebars 模板渲染
 */

const fs = require('fs');
const path = require('path');
const Handlebars = require('handlebars');

// 加载模板
const templateSrc = fs.readFileSync(
  path.join(__dirname, '../templates/api-module.hbs'),
  'utf-8'
);
const template = Handlebars.compile(templateSrc);

/**
 * 将 path 参数模板转为 TS 模板字符串
 * "/pets/{petId}" => "`/pets/${params.petId}`"
 */
function buildUrlTemplate(pathStr) {
  return pathStr.replace(/\{(\w+)\}/g, '${params.$1}');
}

/**
 * 生成函数参数签名
 */
function buildSignature(operation) {
  const parts = [];
  const pathParams = operation.parameters.filter((p) => p.in === 'path');
  const queryParams = operation.parameters.filter((p) => p.in === 'query');
  const hasParams = pathParams.length > 0 || queryParams.length > 0;

  if (hasParams) {
    const fields = [];
    for (const p of pathParams) {
      const tsType = resolveParamType(p.schema);
      fields.push(`  ${p.name}: ${tsType};`);
    }
    for (const p of queryParams) {
      const opt = p.required ? '' : '?';
      const tsType = resolveParamType(p.schema);
      fields.push(`  ${p.name}${opt}: ${tsType};`);
    }
    parts.push(`params: {\n${fields.join('\n')}\n}`);
  }

  // requestBody
  if (operation.requestBody) {
    const bodyType = resolveBodyType(operation.requestBody.schema);
    parts.push(`data: ${bodyType}`);
  }

  return parts.join(', ');
}

/**
 * 解析参数 schema 的 TS 类型
 */
function resolveParamType(schema) {
  if (!schema) return 'any';
  if (schema.type === 'ref') return schema.refName;
  if (schema.enum) return schema.enum.map((v) => `'${v}'`).join(' | ');
  const map = { integer: 'number', number: 'number', string: 'string', boolean: 'boolean' };
  return map[schema.type] || 'any';
}

/**
 * 解析 requestBody 的 TS 类型
 */
function resolveBodyType(schema) {
  if (!schema) return 'any';
  if (schema.type === 'ref') return schema.refName;
  if (schema.type === 'array') {
    const itemType = schema.items?.type === 'ref' ? schema.items.refName : 'any';
    return `${itemType}[]`;
  }
  return 'any';
}

/**
 * 解析 response 的 TS 类型
 */
function resolveResponseType(schema) {
  if (!schema) return 'void';
  if (schema.type === 'ref') return schema.refName;
  if (schema.type === 'array') {
    const itemType = schema.items?.type === 'ref' ? schema.items.refName : 'any';
    return `${itemType}[]`;
  }
  if (schema.type === 'object' && schema.properties) {
    const lines = Object.entries(schema.properties).map(([key, val]) => {
      const opt = val.required ? '' : '?';
      let tsType = 'any';
      if (val.type === 'ref') tsType = val.refName;
      else if (val.type === 'array') {
        tsType = val.items?.type === 'ref' ? `${val.items.refName}[]` : 'any[]';
      } else {
        const map = { integer: 'number', number: 'number', string: 'string', boolean: 'boolean' };
        tsType = map[val.type] || 'any';
      }
      return `  ${key}${opt}: ${tsType};`;
    });
    return `{\n${lines.join('\n')}\n}`;
  }
  return 'void';
}

/**
 * 生成函数体代码
 */
function buildBodyCode(operation) {
  const lines = [];
  const method = operation.method;
  const hasPathParams = operation.parameters.some((p) => p.in === 'path');
  const queryParams = operation.parameters.filter((p) => p.in === 'query');
  const hasQuery = queryParams.length > 0;
  const hasBody = !!operation.requestBody;
  const responseType = resolveResponseType(operation.responseSchema);

  // URL
  const urlExpr = hasPathParams
    ? `\`${buildUrlTemplate(operation.path)}\``
    : `'${operation.path}'`;

  // 构建 axios 请求配置
  const configLines = [];
  configLines.push(`    method: '${method}',`);
  configLines.push(`    url: ${urlExpr},`);

  if (hasQuery) {
    configLines.push(`    params: {`);
    for (const qp of queryParams) {
      configLines.push(`      ${qp.name}: params.${qp.name},`);
    }
    configLines.push(`    },`);
  }

  if (['POST', 'PUT', 'PATCH'].includes(method) && hasBody) {
    configLines.push(`    data,`);
  }

  lines.push(`  return request<${responseType}>({`);
  lines.push(...configLines);
  lines.push(`  });`);

  return lines.join('\n');
}

/**
 * 收集一组 operations 引用的所有类型名
 */
function collectTypeRefs(operations) {
  const refs = new Set();

  const walk = (schema) => {
    if (!schema) return;
    if (schema.type === 'ref') refs.add(schema.refName);
    if (schema.items) walk(schema.items);
    if (schema.properties) {
      Object.values(schema.properties).forEach(walk);
    }
  };

  for (const op of operations) {
    for (const param of op.parameters) walk(param.schema);
    if (op.requestBody) walk(op.requestBody.schema);
    if (op.responseSchema) walk(op.responseSchema);
  }

  return refs;
}

/**
 * 生成所有 API 模块（按 tag）
 */
function generateApiModules(operationsByTag) {
  const modules = {};

  for (const [tag, operations] of Object.entries(operationsByTag)) {
    const typeRefs = collectTypeRefs(operations);
    const typeImports = [...typeRefs].sort().join(', ');

    const functions = operations.map((op) => ({
      name: op.operationId,
      summary: op.summary || op.operationId,
      method: op.method,
      path: op.path,
      signature: buildSignature(op),
      responseType: resolveResponseType(op.responseSchema),
      bodyCode: buildBodyCode(op),
    }));

    modules[tag] = template({ tag, typeImports, functions });
  }

  return modules;
}

module.exports = { generateApiModules };
