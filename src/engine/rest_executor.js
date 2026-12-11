const { resolveTemplate } = require('./ui_executor.js');

/**
 * Executes a REST/HTTP request defined in a capability specification.
 */
async function executeRestCall(restConfig, params, options = {}) {
  const url = resolveTemplate(restConfig.endpoint, params);
  const method = restConfig.method || 'GET';
  const headers = { ...restConfig.headers };

  let body = undefined;
  if (method !== 'GET' && method !== 'HEAD' && restConfig.request_body_template) {
    body = resolveTemplate(restConfig.request_body_template, params);
  }

  const response = await fetch(url, {
    method,
    headers,
    body
  });

  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }

  return {
    success: response.ok,
    status: response.status,
    data
  };
}

module.exports = { executeRestCall };
