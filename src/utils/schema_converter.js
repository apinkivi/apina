const { z } = require('zod');

/**
 * Converts a JSON Schema object to a Zod schema map suitable for McpServer.tool().
 */
function jsonSchemaToZodShape(jsonSchema) {
  if (!jsonSchema || !jsonSchema.properties) {
    return {};
  }

  const shape = {};
  const requiredFields = new Set(jsonSchema.required || []);

  for (const [key, prop] of Object.entries(jsonSchema.properties)) {
    let zodProp = convertProperty(prop);
    if (!requiredFields.has(key)) {
      zodProp = zodProp.optional();
    }
    shape[key] = zodProp;
  }

  return shape;
}

function convertProperty(prop) {
  if (!prop) return z.any();

  let schema;
  if (prop.enum && Array.isArray(prop.enum) && prop.enum.length > 0) {
    schema = z.enum(prop.enum);
  } else {
    switch (prop.type) {
      case 'string':
        schema = z.string();
        break;
      case 'number':
      case 'integer':
        schema = z.number();
        break;
      case 'boolean':
        schema = z.boolean();
        break;
      case 'array':
        schema = z.array(prop.items ? convertProperty(prop.items) : z.any());
        break;
      case 'object':
        if (prop.properties) {
          const innerShape = {};
          const reqSet = new Set(prop.required || []);
          for (const [innerK, innerV] of Object.entries(prop.properties)) {
            let innerProp = convertProperty(innerV);
            if (!reqSet.has(innerK)) {
              innerProp = innerProp.optional();
            }
            innerShape[innerK] = innerProp;
          }
          schema = z.object(innerShape);
        } else {
          schema = z.record(z.any());
        }
        break;
      default:
        schema = z.any();
        break;
    }
  }

  if (prop.description) {
    schema = schema.describe(prop.description);
  }

  return schema;
}

module.exports = { jsonSchemaToZodShape, convertProperty };
