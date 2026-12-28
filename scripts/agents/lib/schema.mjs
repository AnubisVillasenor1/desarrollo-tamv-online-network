// JSON Schema (2020-12) subset validator for genesis/contracts/*.schema.json.
//
// Only the keywords listed below are evaluated. A schema that uses any other
// keyword is rejected instead of silently ignored, so a contract change cannot
// weaken validation without an explicit update to this validator.

const ANNOTATION_KEYWORDS = new Set(["$schema", "$id", "$comment", "title", "description", "default", "examples"]);
const SUPPORTED_KEYWORDS = new Set([
  "type",
  "required",
  "properties",
  "additionalProperties",
  "items",
  "enum",
  "const",
  "pattern",
  "minLength",
  "maxLength",
  "minimum",
  "maximum",
  "minItems",
  "maxItems",
  "uniqueItems",
  "oneOf",
  "anyOf",
  "$defs",
  "$ref",
]);

export class SchemaDefinitionError extends Error {
  constructor(message) {
    super(message);
    this.name = "SchemaDefinitionError";
  }
}

export function assertSupportedSchema(schema, path = "$") {
  if (schema === null || typeof schema !== "object" || Array.isArray(schema)) {
    throw new SchemaDefinitionError(`${path}: schema node must be an object`);
  }
  for (const keyword of Object.keys(schema)) {
    if (ANNOTATION_KEYWORDS.has(keyword) || SUPPORTED_KEYWORDS.has(keyword)) continue;
    throw new SchemaDefinitionError(`${path}: unsupported schema keyword "${keyword}"`);
  }
  if (schema.type === undefined && schema.$ref === undefined && schema.oneOf === undefined && schema.anyOf === undefined
    && schema.enum === undefined && schema.const === undefined && schema.properties === undefined
    && schema.additionalProperties === undefined && schema.items === undefined) {
    throw new SchemaDefinitionError(`${path}: schema node has no validation keyword`);
  }
  for (const [name, definition] of Object.entries(schema.$defs ?? {})) {
    assertSupportedSchema(definition, `${path}.$defs.${name}`);
  }
  for (const [name, definition] of Object.entries(schema.properties ?? {})) {
    assertSupportedSchema(definition, `${path}.properties.${name}`);
  }
  if (schema.items !== undefined) assertSupportedSchema(schema.items, `${path}.items`);
  if (schema.additionalProperties && typeof schema.additionalProperties === "object") {
    assertSupportedSchema(schema.additionalProperties, `${path}.additionalProperties`);
  }
  for (const [index, branch] of (schema.oneOf ?? []).entries()) assertSupportedSchema(branch, `${path}.oneOf[${index}]`);
  for (const [index, branch] of (schema.anyOf ?? []).entries()) assertSupportedSchema(branch, `${path}.anyOf[${index}]`);
}

export function resolveRef(root, ref) {
  if (typeof ref !== "string" || !ref.startsWith("#/")) {
    throw new SchemaDefinitionError(`Only local JSON Pointer refs are supported: "${ref}"`);
  }
  let node = root;
  for (const rawSegment of ref.slice(2).split("/")) {
    const segment = rawSegment.replace(/~1/gu, "/").replace(/~0/gu, "~");
    if (node === null || typeof node !== "object" || !(segment in node)) {
      throw new SchemaDefinitionError(`Unresolvable $ref "${ref}"`);
    }
    node = node[segment];
  }
  return node;
}

function typeOf(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  return typeof value;
}

function matchesType(value, expected) {
  const actual = typeOf(value);
  if (expected === "number") return actual === "number" || actual === "integer";
  return actual === expected;
}

export function validateAgainstSchema(schema, data, { root = schema, path = "$" } = {}) {
  const errors = [];
  if (schema.$ref !== undefined) {
    const target = resolveRef(root, schema.$ref);
    return validateAgainstSchema(target, data, { root, path });
  }
  if (schema.type !== undefined) {
    const expectedTypes = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!expectedTypes.some((expected) => matchesType(data, expected))) {
      errors.push(`${path}: expected ${expectedTypes.join("|")}, received ${typeOf(data)}`);
      return errors;
    }
  }
  if (schema.const !== undefined && !deepEqual(schema.const, data)) {
    errors.push(`${path}: must equal ${JSON.stringify(schema.const)}`);
  }
  if (schema.enum !== undefined && !schema.enum.some((entry) => deepEqual(entry, data))) {
    errors.push(`${path}: value ${JSON.stringify(data)} is not in enum`);
  }
  if (typeof data === "string") {
    if (schema.minLength !== undefined && data.length < schema.minLength) errors.push(`${path}: shorter than ${schema.minLength}`);
    if (schema.maxLength !== undefined && data.length > schema.maxLength) errors.push(`${path}: longer than ${schema.maxLength}`);
    if (schema.pattern !== undefined && !new RegExp(schema.pattern, "u").test(data)) {
      errors.push(`${path}: does not match pattern ${schema.pattern}`);
    }
  }
  if (typeof data === "number") {
    if (schema.minimum !== undefined && data < schema.minimum) errors.push(`${path}: below minimum ${schema.minimum}`);
    if (schema.maximum !== undefined && data > schema.maximum) errors.push(`${path}: above maximum ${schema.maximum}`);
  }
  if (Array.isArray(data)) {
    if (schema.minItems !== undefined && data.length < schema.minItems) errors.push(`${path}: fewer than ${schema.minItems} items`);
    if (schema.maxItems !== undefined && data.length > schema.maxItems) errors.push(`${path}: more than ${schema.maxItems} items`);
    if (schema.uniqueItems) {
      const seen = new Set();
      for (const item of data) {
        const key = JSON.stringify(item);
        if (seen.has(key)) errors.push(`${path}: items must be unique`);
        seen.add(key);
      }
    }
    if (schema.items !== undefined) {
      data.forEach((item, index) => {
        errors.push(...validateAgainstSchema(schema.items, item, { root, path: `${path}[${index}]` }));
      });
    }
  }
  if (data !== null && typeof data === "object" && !Array.isArray(data)) {
    for (const key of schema.required ?? []) {
      if (!Object.prototype.hasOwnProperty.call(data, key)) errors.push(`${path}: missing required property "${key}"`);
    }
    const properties = schema.properties ?? {};
    for (const [key, value] of Object.entries(data)) {
      if (Object.prototype.hasOwnProperty.call(properties, key)) {
        errors.push(...validateAgainstSchema(properties[key], value, { root, path: `${path}.${key}` }));
        continue;
      }
      if (schema.additionalProperties === false) {
        errors.push(`${path}: unknown property "${key}"`);
      } else if (schema.additionalProperties && typeof schema.additionalProperties === "object") {
        errors.push(...validateAgainstSchema(schema.additionalProperties, value, { root, path: `${path}.${key}` }));
      }
    }
  }
  if (schema.oneOf !== undefined) {
    const matches = schema.oneOf.filter((branch) => validateAgainstSchema(branch, data, { root, path }).length === 0);
    if (matches.length !== 1) errors.push(`${path}: must match exactly one of oneOf branches (matched ${matches.length})`);
  }
  if (schema.anyOf !== undefined) {
    const matches = schema.anyOf.some((branch) => validateAgainstSchema(branch, data, { root, path }).length === 0);
    if (!matches) errors.push(`${path}: must match at least one anyOf branch`);
  }
  return errors;
}

function deepEqual(left, right) {
  if (left === right) return true;
  if (typeOf(left) !== typeOf(right)) return false;
  if (Array.isArray(left)) {
    return left.length === right.length && left.every((item, index) => deepEqual(item, right[index]));
  }
  if (left && typeof left === "object") {
    const leftKeys = Object.keys(left);
    const rightKeys = Object.keys(right);
    if (leftKeys.length !== rightKeys.length) return false;
    return leftKeys.every((key) => Object.prototype.hasOwnProperty.call(right, key) && deepEqual(left[key], right[key]));
  }
  return false;
}
