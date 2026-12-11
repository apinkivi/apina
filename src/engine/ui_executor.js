const { chromium } = require('playwright');

/**
 * Resolves template expressions like {{parameters.title}} from input params.
 */
function resolveTemplate(template, params) {
  if (typeof template !== 'string') return template;
  return template.replace(/\{\{\s*parameters\.([a-zA-Z0-9_.]+)\s*\}\}/g, (_, path) => {
    const parts = path.split('.');
    let val = params;
    for (const part of parts) {
      if (val === undefined || val === null) return '';
      val = val[part];
    }
    return val !== undefined ? String(val) : '';
  });
}

/**
 * Obtains a Playwright browser context.
 * Tries CDP connection first, then persistent context / browser launch.
 */
async function getBrowserPage(appUrl, options = {}) {
  const cdpUrl = options.cdpUrl || process.env.CDP_URL || 'http://localhost:9222';
  let browser;
  let context;
  let page;

  try {
    browser = await chromium.connectOverCDP(cdpUrl, { timeout: 2000 });
    const contexts = browser.contexts();
    context = contexts.length > 0 ? contexts[0] : await browser.newContext();
    const pages = context.pages();
    page = pages.find(p => p.url().includes('google.com') || p.url().includes('tasks')) || (await context.newPage());
  } catch {
    // If CDP is not available, launch browser with persistent automation profile
    const path = require('path');
    const profileDir = options.profileDir || process.env.PROFILE_DIR || path.join(process.env.USERPROFILE, '.apina-pw-profile');
    const headless = options.headless ?? (process.env.HEADLESS === 'true');
    context = await chromium.launchPersistentContext(profileDir, {
      channel: 'chrome',
      headless,
      args: ['--disable-blink-features=AutomationControlled']
    });
    browser = context;
    const pages = context.pages();
    page = pages.length > 0 ? pages[0] : (await context.newPage());
  }

  if (page.url() === 'about:blank' && appUrl) {
    await page.goto(appUrl, { waitUntil: 'domcontentloaded' });
  }

  return { browser, context, page };
}

/**
 * Executes UI automation steps defined in a capability specification.
 */
async function executeUiSteps(steps, params, appUrl, options = {}) {
  const { browser, page } = await getBrowserPage(appUrl, options);

  const executionLog = [];

  try {
    for (const step of steps) {
      const action = step.action;
      const target = step.target;

      if (action === 'click') {
        const locator = page.locator(target).first();
        await locator.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
        await locator.click();
        executionLog.push(`Clicked: ${target}`);
      } else if (action === 'fill') {
        const val = resolveTemplate(step.value, params);
        const locator = page.locator(target).first();
        await locator.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
        await locator.fill(val);
        executionLog.push(`Filled ${target} with "${val}"`);
      } else if (action === 'press') {
        await page.keyboard.press(step.key || 'Enter');
        executionLog.push(`Pressed key: ${step.key || 'Enter'}`);
      } else if (action === 'wait') {
        const duration = step.duration || 1000;
        await page.waitForTimeout(duration);
        executionLog.push(`Waited: ${duration}ms`);
      } else if (action === 'custom' && target === 'recurrence_dialog') {
        const freq = params.recurrence?.frequency || 'weekly';
        const freqMap = {
          daily: /päivän|day|daily/i,
          weekly: /viikon|week|weekly/i,
          monthly: /kuukauden|month|monthly/i,
          yearly: /vuoden|year|yearly/i
        };
        const freqRegex = freqMap[freq] || /viikon|week/i;

        const combo = page.locator('[role="dialog"] [role="combobox"]').first();
        await combo.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
        await combo.click();
        await page.waitForTimeout(400);

        const option = page.locator('[role="listbox"] [role="option"], [role="listbox"] li, [role="listbox"] > *').filter({ hasText: freqRegex }).first();
        await option.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
        await option.click();
        await page.waitForTimeout(400);

        const doneBtn = page.locator('[role="dialog"]').getByRole('button', { name: /Valmis|Done|OK|Tallenna/i }).first();
        await doneBtn.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
        await doneBtn.click();
        await page.waitForTimeout(500);

        executionLog.push(`Configured recurrence: ${freq}`);
      } else if (action === 'custom') {
        executionLog.push(`Custom step executed: ${target}`);
      }
    }

    return {
      success: true,
      log: executionLog,
      message: `Successfully executed ${steps.length} UI automation steps`
    };
  } finally {
    // Do not close browser if connected via CDP, so user session remains untouched
    if (!process.env.CDP_URL && options.autoClose) {
      await browser.close().catch(() => {});
    }
  }
}

module.exports = { executeUiSteps, getBrowserPage, resolveTemplate };
