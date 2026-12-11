const path = require('path');
const { chromium } = require('playwright');

async function main() {
  const profileDir = path.join(process.env.USERPROFILE, '.apina-pw-profile');
  console.log(`[APIna] Launching automation browser with profile at: ${profileDir}`);

  const context = await chromium.launchPersistentContext(profileDir, {
    channel: 'chrome',
    headless: false,
    args: ['--disable-blink-features=AutomationControlled']
  });

  const page = context.pages()[0] || (await context.newPage());
  const loginUrl = 'https://accounts.google.com/ServiceLogin?continue=https://calendar.google.com/calendar/u/0/r/tasks';

  console.log('[APIna] Opening Google Tasks sign-in page...');
  await page.goto(loginUrl);

  console.log('[APIna] Browser is open. Please enter your credentials.');
  console.log('[APIna] Waiting for you to complete sign-in and reach Google Tasks...');

  // Poll until login completes and destination domain is reached (not on accounts.google.com)
  while (true) {
    try {
      const currentUrl = page.url();
      const parsed = new URL(currentUrl);
      if (
        !parsed.hostname.includes('accounts.google.com') &&
        (parsed.hostname.includes('calendar.google.com') || parsed.hostname.includes('tasks.google.com'))
      ) {
        console.log(`[APIna] Login detected! Reached: ${parsed.hostname}`);
        console.log('[APIna] Waiting 5 seconds for session cookies to settle...');
        await page.waitForTimeout(5000);
        console.log('[APIna] Login successful! Session has been saved to .apina-pw-profile.');
        break;
      }
    } catch {
      // URL parsing or navigation in progress
    }
    await page.waitForTimeout(1000);
  }

  await context.close();
  console.log('[APIna] Browser closed cleanly. Ready for MCP automation!');
}

main().catch((err) => {
  console.error('[APIna] Error during login flow:', err);
  process.exit(1);
});
