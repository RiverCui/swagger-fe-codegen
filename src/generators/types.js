/**
 * TypeScript 类型生成器
 *
 * 将 OpenAPI schemas（已解引用）转换为 TypeScript interface
 * 支持按 tag 拆分为多个文件，公共类型放入 common.ts
 * 使用 Handlebars 模板渲染
 */

const fs = require('fs');
const path = require('path');
const Handlebars = require('handlebars');

// 加载模板
const templateSrc = fs.readFileSync(
  path.join(__dirname, '../templates/types.hbs'),
  'utf-8'
);
const template = Handlebars.compile(templateSrc);

/**
 * 将 OpenAPI schema 映射为 TypeScript 类型字符串
 */
function mapToTSType(schema, topLevelSchemas) {
  if (!schema) return 'any';

  // 检查是否是顶层 schema 的引用（通过对象引用相等性）
  if (topLevelSchemas) {
    for (const [name, topSchema] of Object.entries(topLevelSchemas)) {
      if (schema === topSchema) return name;
    }
  }

  // 枚举 → 联合类型
  if (schema.enum) {
    return schema.enum.map((v) => `'${v}'`).join(' | ');
  }

  // 数组
  if (schema.type === 'array' && schema.items) {
    const itemType = mapToTSType(schema.items, topLevelSchemas);
    return `${itemType}[]`;
  }

  // 内联对象
  if ((schema.type === 'object' || schema.properties) && schema.properties) {
    const lines = Object.entries(schema.properties).map(([key, val]) => {
      const optional = (schema.required || []).includes(key) ? '' : '?';
      const type = mapToTSType(val, topLevelSchemas);
      return `  ${key}${optional}: ${type};`;
    });
    return `{\n${lines.join('\n')}\n}`;
  }

  // 基础类型
  const typeMap = {
    integer: 'number',
    number: 'number',
    string: 'string',
    boolean: 'boolean',
  };
  return typeMap[schema.type] || 'any';
}

/**
 * 构建单个 interface 的模板数据
 */
function buildInterface(name, schema, schemas) {
  const fields = [];

  for (const [fieldName, fieldSchema] of Object.entries(schema.properties || {})) {
    const isRequired = (schema.required || []).includes(fieldName);
    const tsType = mapToTSType(fieldSchema, schemas);

    const commentParts = [];
    if (fieldSchema.description) commentParts.push(fieldSchema.description);
    if (fieldSchema.format) commentParts.push(`@format ${fieldSchema.format}`);
    if (fieldSchema.default !== undefined && fieldSchema.default !== null) {
      commentParts.push(`@default ${JSON.stringify(fieldSchema.default)}`);
    }

    fields.push({
      name: fieldName,
      tsType,
      optional: isRequired ? '' : '?',
      comment: commentParts.length ? commentParts.join(' | ') : '',
    });
  }

  return {
    name,
    description: schema.description || name,
    fields,
  };
}

/**
 * 收集一个 schema 直接引用的其他顶层 schema 名称
 */
function collectSchemaDeps(schema, schemas) {
  const deps = new Set();

  const walk = (s) => {
    if (!s) return;
    // 检查是否是顶层 schema 的引用
    for (const [name, topSchema] of Object.entries(schemas)) {
      if (s === topSchema) {
        deps.add(name);
        return;
      }
    }
    if (s.type === 'array' && s.items) walk(s.items);
    if (s.properties) {
      Object.values(s.properties).forEach(walk);
    }
  };

  for (const fieldSchema of Object.values(schema.properties || {})) {
    walk(fieldSchema);
  }

  return deps;
}

/**
 * 从已解引用的 schemas 生成单个 types.ts（兼容旧逻辑）
 */
function generateTypes(schemas) {
  const interfaces = [];

  for (const [name, schema] of Object.entries(schemas)) {
    interfaces.push(buildInterface(name, schema, schemas));
  }

  return template({
    generatedAt: new Date().toISOString(),
    interfaces,
  });
}

/**
 * 按 tag 拆分生成多个类型文件
 * @param {object} schemas - spec.components.schemas
 * @param {object} operationsByTag - 按 tag 分组的 operations
 * @returns {{ [filename]: string }} 文件名 → 代码内容
 */
function generateTypesByTag(schemas, operationsByTag) {
  // 第一步：收集每个 tag 直接引用的 schema 名
  const tagSchemaRefs = {};
  for (const [tag, operations] of Object.entries(operationsByTag)) {
    const refs = new Set();

    const walk = (schema) => {
      if (!schema) return;
      if (schema.type === 'ref') {
        refs.add(schema.refName);
        // 递归收集该 schema 的依赖（如 Pet 引用了 Category）
        if (schemas[schema.refName]) {
          const deps = collectSchemaDeps(schemas[schema.refName], schemas);
          deps.forEach((d) => refs.add(d));
        }
      }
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

    tagSchemaRefs[tag] = refs;
  }

  // 第二步：统计每个 schema 被几个 tag 引用
  const schemaRefCount = {};
  for (const refs of Object.values(tagSchemaRefs)) {
    for (const name of refs) {
      schemaRefCount[name] = (schemaRefCount[name] || 0) + 1;
    }
  }

  // 第三步：分类 — 被多个 tag 引用的放 common，只被一个 tag 引用的放对应 tag
  const commonSchemas = [];
  const tagSchemas = {};

  for (const [name, schema] of Object.entries(schemas)) {
    const count = schemaRefCount[name] || 0;

    if (count === 0) {
      // 没有被任何 tag 引用，也放 common（避免丢失）
      commonSchemas.push(name);
    } else if (count > 1) {
      commonSchemas.push(name);
    } else {
      // 只被一个 tag 引用，找到那个 tag
      for (const [tag, refs] of Object.entries(tagSchemaRefs)) {
        if (refs.has(name)) {
          if (!tagSchemas[tag]) tagSchemas[tag] = [];
          tagSchemas[tag].push(name);
          break;
        }
      }
    }
  }

  // 第四步：生成文件
  const modules = {};
  const generatedAt = new Date().toISOString();

  // common.ts
  if (commonSchemas.length > 0) {
    const interfaces = commonSchemas.map((name) =>
      buildInterface(name, schemas[name], schemas)
    );
    modules['common'] = template({ generatedAt, interfaces });
  }

  // 每个 tag 的类型文件
  for (const [tag, schemaNames] of Object.entries(tagSchemas)) {
    const interfaces = schemaNames.map((name) =>
      buildInterface(name, schemas[name], schemas)
    );

    // 检查是否需要从 common 导入依赖类型
    const commonImports = new Set();
    for (const name of schemaNames) {
      const deps = collectSchemaDeps(schemas[name], schemas);
      for (const dep of deps) {
        if (commonSchemas.includes(dep)) {
          commonImports.add(dep);
        }
      }
    }

    let code = '';
    if (commonImports.size > 0) {
      code += `import type { ${[...commonImports].sort().join(', ')} } from './common';\n\n`;
    }
    code += template({ generatedAt, interfaces });

    modules[tag] = code;
  }

  return modules;
}

module.exports = { generateTypes, generateTypesByTag, mapToTSType };
