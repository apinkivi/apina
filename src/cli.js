#!/usr/bin/env node

const path = require('path');
const { startMcpServer } = require('./engine/runner.js');

const specArg = process.argv[2] || path.join(__dirname, '../test/google-tasks/spec.json');

startMcpServer(specArg).catch((err) => {
  console.error('[APIna] Fatal error starting MCP server:', err);
  process.exit(1);
});
