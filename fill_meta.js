const { chromium } = require('@playwright/test');
const profile = require('./profiles/my_profile.json');

const JOB_URL = 'https://www.metacareers.com/profile/job_details/34138980215746375';

(async () => {
  const browser = await chromium.launch({
    headless: false,
    slowMo: 120,
    args: ['--start-maximized']
  });

  const context = await browser.newContext({
    viewport: null, // use full window size
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  });

  const page = await context.newPage();

  try {
    console.log('Opening Meta Careers job page...');
    await page.goto(JOB_URL, { waitUntil: 'networkidle', timeout: 30000 });

    // --- Check if login is required ---
    const isLoginPage = await page.locator('input[name="email"], input[type="email"], [data-testid="login"]').count() > 0;
    const isLoggedIn = await page.locator('[aria-label="Your account"], [data-testid="header-account"]').count() > 0;

    if (isLoginPage || !isLoggedIn) {
      console.log('\n⚠️  Please log in to Meta Careers in the browser window.');
      console.log('   Once logged in, click Resume in the Playwright inspector to continue.\n');
      await page.pause(); // user logs in manually
    }

    // --- Navigate to job if redirected away ---
    if (!page.url().includes('34138980215746375')) {
      await page.goto(JOB_URL, { waitUntil: 'networkidle', timeout: 30000 });
    }

    console.log('Looking for Apply button...');
    // Try clicking Apply / Apply Now button
    const applyBtn = page.locator('a:has-text("Apply"), button:has-text("Apply"), a:has-text("Apply Now"), button:has-text("Apply Now")').first();
    if (await applyBtn.isVisible({ timeout: 5000 })) {
      await applyBtn.click();
      await page.waitForLoadState('networkidle');
      console.log('Clicked Apply.');
    } else {
      console.log('No Apply button found — may already be on the application form.');
    }

    await page.waitForTimeout(2000);

    // --- Fill standard fields ---
    console.log('Filling form fields...');

    // First / Last name
    await tryFill(page, 'input[name="first_name"], input[placeholder*="First"], input[aria-label*="First name" i]', profile.firstName);
    await tryFill(page, 'input[name="last_name"], input[placeholder*="Last"], input[aria-label*="Last name" i]', profile.lastName);

    // Email
    await tryFill(page, 'input[name="email"], input[type="email"]', profile.email);

    // Phone
    await tryFill(page, 'input[name="phone"], input[type="tel"], input[placeholder*="Phone" i]', profile.phone);

    // LinkedIn
    await tryFill(page, 'input[name*="linkedin" i], input[placeholder*="linkedin" i], input[aria-label*="linkedin" i]', profile.linkedIn);

    // Location / City
    await tryFill(page, 'input[name*="location" i], input[placeholder*="location" i], input[aria-label*="location" i], input[name*="city" i]', profile.city + ', ' + profile.state);

    // Years of experience
    await tryFill(page, 'input[name*="experience" i], input[placeholder*="years" i]', profile.yearsExperience);

    // Work auth dropdowns / radios
    await trySelectOrClick(page, 'select[name*="auth" i], select[name*="work_auth" i]', profile.workAuth);
    await trySelectOrClick(page, 'select[name*="sponsor" i]', profile.requireSponsorship);

    // Resume upload
    console.log('Uploading resume...');
    const fileInput = page.locator('input[type="file"]').first();
    if (await fileInput.count() > 0) {
      await fileInput.setInputFiles(profile.resumePath);
      console.log('✅ Resume uploaded.');
      await page.waitForTimeout(2000); // wait for upload to process
    } else {
      // Some Meta forms have a drag-drop zone — try clicking it
      const uploadZone = page.locator('[data-testid*="upload"], label:has-text("Upload"), button:has-text("Upload resume"), div:has-text("Upload your resume")').first();
      if (await uploadZone.isVisible({ timeout: 3000 })) {
        const [fileChooser] = await Promise.all([
          page.waitForEvent('filechooser'),
          uploadZone.click()
        ]);
        await fileChooser.setFiles(profile.resumePath);
        console.log('✅ Resume uploaded via file chooser.');
        await page.waitForTimeout(2000);
      } else {
        console.log('⚠️  Could not find resume upload field — upload manually.');
      }
    }

    // Cover letter / additional info
    const clField = page.locator('textarea[name*="cover" i], textarea[placeholder*="cover letter" i], textarea[aria-label*="cover letter" i], textarea[name*="additional" i]').first();
    if (await clField.isVisible({ timeout: 3000 })) {
      await clField.fill(profile.coverLetter);
    }

    console.log('\n✅ All fields filled. Review the form carefully.');
    console.log('   Answer any custom questions (why Meta?, etc.) then click Submit.\n');
    await page.pause(); // user reviews & submits manually

  } catch (err) {
    console.error('❌ Error:', err.message);
    await page.pause();
  }
})();

async function tryFill(page, selector, value) {
  try {
    const el = page.locator(selector).first();
    if (await el.isVisible({ timeout: 3000 })) {
      await el.click();
      await el.fill(value);
    }
  } catch {}
}

async function trySelectOrClick(page, selector, value) {
  try {
    const el = page.locator(selector).first();
    if (await el.isVisible({ timeout: 2000 })) {
      const tag = await el.evaluate(n => n.tagName.toLowerCase());
      if (tag === 'select') {
        await el.selectOption({ label: value });
      } else {
        await el.click();
      }
    }
  } catch {}
}
