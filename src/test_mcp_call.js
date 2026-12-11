const path = require('path');
const { executeUiSteps } = require('./engine/ui_executor.js');
const spec = require('../test/google-tasks/spec.json');

async function testMcpTool() {
  const capability = spec.capabilities.find(c => c.id === 'create_recurring_task');
  const steps = capability.discovery_findings.ui_automation.steps;
  const appUrl = spec.app.url;

  const testParams = {
    title: '[apina-test] MCP Generated Recurring Task',
    recurrence: {
      frequency: 'weekly'
    }
  };

  console.log('[Test] Calling create_recurring_task with params:', JSON.stringify(testParams, null, 2));
  console.log('[Test] Executing UI automation steps via Playwright...');

  const isHeadless = process.env.HEADLESS !== 'false';
  const result = await executeUiSteps(steps, testParams, appUrl, {
    headless: isHeadless,
    autoClose: true
  });

  console.log('[Test] Execution result:', JSON.stringify(result, null, 2));
}

testMcpTool().catch((err) => {
  console.error('[Test] Execution failed:', err);
  process.exit(1);
});
