const fs = require('fs');
const path = require('path');
const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { jsonSchemaToZodShape } = require('../utils/schema_converter.js');
const { executeUiSteps } = require('./ui_executor.js');
const { executeRestCall } = require('./rest_executor.js');

/**
 * Creates and configures an MCP server from an APIna application specification.
 */
function createMcpServerFromSpec(spec) {
  const server = new McpServer({
    name: spec.app.id || 'apina-mcp-server',
    version: spec.version || '0.1.0'
  });

  const appUrl = spec.app.url;

  for (const capability of spec.capabilities || []) {
    const toolName = capability.id;
    const toolDescription = capability.description;
    const zodShape = jsonSchemaToZodShape(capability.parameters);

    server.tool(toolName, toolDescription, zodShape, async (args) => {
      const primaryStrategy = capability.strategy_recommendation?.primary;

      try {
        if (primaryStrategy === 'ui_automation' && capability.discovery_findings?.ui_automation?.supported) {
          const steps = capability.discovery_findings.ui_automation.steps || [];
          const result = await executeUiSteps(steps, args, appUrl);
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify(result, null, 2)
              }
            ]
          };
        } else if (primaryStrategy === 'rest' && capability.discovery_findings?.rest?.supported) {
          const restConfig = capability.discovery_findings.rest;
          const result = await executeRestCall(restConfig, args);
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify(result, null, 2)
              }
            ]
          };
        } else {
          return {
            isError: true,
            content: [
              {
                type: 'text',
                text: `No supported executor found for strategy: ${primaryStrategy}`
              }
            ]
          };
        }
      } catch (err) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: `Execution failed: ${err.message}`
            }
          ]
        };
      }
    });
  }

  return server;
}

/**
 * Starts the MCP server on stdio from a spec file path.
 */
async function startMcpServer(specPath) {
  const resolvedPath = path.resolve(specPath);
  const raw = fs.readFileSync(resolvedPath, 'utf-8');
  const spec = JSON.parse(raw);

  const server = createMcpServerFromSpec(spec);
  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error(`[APIna] MCP server started for "${spec.app.name}" (${spec.capabilities.length} tools registered)`);
}

module.exports = { createMcpServerFromSpec, startMcpServer };
