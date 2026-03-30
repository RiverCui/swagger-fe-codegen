/**
 * OpenAPI 3.0 解析器
 *
 * 注意：此模块接收的 spec 已经被 swagger-parser 做过 dereference，
 * 所有 $ref 已被内联展开。所以这里不再需要手动解引用。
 *
 * 职责：
 *   - 遍历 paths，提取每个 operation 的元信息
 *   - 按 tag 分组
 *   - 标准化 schema 结构（供类型生成器使用）
 */

/**
 * 检查一个 schema 是否是某个顶层 schema 的引用
 * dereference 之后 $ref 消失了，但我们可以通过对象引用相等性判断
 */
function findSchemaName(schema, topLevelSchemas) {
  if (!schema || typeof schema !== 'object') return null;
  for (const [name, topSchema] of Object.entries(topLevelSchemas)) {
    if (schema === topSchema) return name;
  }
  return null;
}

/**
 * 标准化 schema，转换为中间表示
 * @param {object} schema - 已解引用的 schema
 * @param {object} topLevelSchemas - spec.components.schemas（用于识别引用）
 */
function normalizeSchema(schema, topLevelSchemas) {
  if (!schema) return { type: 'any' };

  // 通过对象引用判断是否是顶层 schema 的引用
  const refName = findSchemaName(schema, topLevelSchemas);
  if (refName) {
    return { type: 'ref', refName };
  }

  // 数组
  if (schema.type === 'array') {
    return {
      type: 'array',
      items: normalizeSchema(schema.items, topLevelSchemas),
    };
  }

  // 对象（内联定义）
  if (schema.type === 'object' || schema.properties) {
    const properties = {};
    for (const [key, val] of Object.entries(schema.properties || {})) {
      properties[key] = {
        ...normalizeSchema(val, topLevelSchemas),
        required: (schema.required || []).includes(key),
        description: val.description || '',
        format: val.format || null,
        enum: val.enum || null,
        default: val.default ?? null,
      };
    }
    return { type: 'object', properties };
  }

  // 枚举
  if (schema.enum) {
    return {
      type: schema.type || 'string',
      enum: schema.enum,
    };
  }

  // 基础类型
  return {
    type: schema.type || 'any',
    format: schema.format || null,
    default: schema.default ?? null,
  };
}

/**
 * 解析一个 operation（某个 path + method 的组合）
 */
function parseOperation(pathStr, method, operation, topLevelSchemas) {
  // 提取 query / path 参数
  const parameters = (operation.parameters || []).map((param) => ({
    name: param.name,
    in: param.in,
    required: param.required || false,
    schema: normalizeSchema(param.schema, topLevelSchemas),
    description: param.description || '',
  }));

  // 提取 requestBody
  let requestBody = null;
  if (operation.requestBody) {
    const content = operation.requestBody.content?.['application/json'];
    if (content?.schema) {
      requestBody = {
        required: operation.requestBody.required || false,
        schema: normalizeSchema(content.schema, topLevelSchemas),
      };
    }
  }

  // 提取 response（只取第一个 2xx）
  let responseSchema = null;
  const responses = operation.responses || {};
  for (const statusCode of Object.keys(responses)) {
    if (statusCode.startsWith('2')) {
      const content = responses[statusCode]?.content?.['application/json'];
      if (content?.schema) {
        responseSchema = normalizeSchema(content.schema, topLevelSchemas);
        break;
      }
    }
  }

  return {
    path: pathStr,
    method: method.toUpperCase(),
    operationId: operation.operationId || `${method}${pathStr.replace(/[^a-zA-Z]/g, '_')}`,
    summary: operation.summary || '',
    tags: operation.tags || ['default'],
    parameters,
    requestBody,
    responseSchema,
  };
}

/**
 * 从已解引用的 spec 中提取所有 operations
 */
function extractOperations(spec) {
  const topLevelSchemas = spec.components?.schemas || {};
  const operations = [];
  const paths = spec.paths || {};

  for (const [pathStr, pathItem] of Object.entries(paths)) {
    for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
      if (pathItem[method]) {
        operations.push(
          parseOperation(pathStr, method, pathItem[method], topLevelSchemas)
        );
      }
    }
  }

  // 按 tag 分组
  const operationsByTag = {};
  for (const op of operations) {
    const tag = op.tags[0] || 'default';
    if (!operationsByTag[tag]) operationsByTag[tag] = [];
    operationsByTag[tag].push(op);
  }

  return { operations, operationsByTag };
}

module.exports = { extractOperations, normalizeSchema };
