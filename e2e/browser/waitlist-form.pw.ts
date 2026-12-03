import { test, expect, type Page } from './fixtures';
import handler from '../../api/contact';
import { PRE_L11_SELECT_VALUES, SEVEN_SLUGS } from '../retired-industries';
import { ACCEPTED_INDUSTRY_VALUES, BUSINESS_TYPES, EMAIL_PATTERN, INDUSTRY_VALUES } from '../../src/app/shared/contact-form/waitlist-request';
import { CONTRAST_ENGINE } from './contrast-engine';

// A36 (2026-09-25): the question form told every visitor to «check your connection», even when the
// server had answered and a retry would fail the same way — the request was lost. A server refusal
// now points to an email with the request already in it; only a request that got no answer at all
// talks about the connection. /api/contact is stubbed; the page is the real SSR build.

// The industry the tests pick is one the select offers (L11: the list lives in waitlist-request.ts; the site has no industry pages).
const INDUSTRY = { slug: BUSINESS_TYPES[0].value };

// The two things a press waits for (batch run 03.12, the «seven values» test red with a filled form, Send in focus, no request and no message).
// 1. Hydration. The form of the server's HTML is filled in by Angular when its script has run: what is typed before that is written over with the empty model.
//    Event replay takes the `jsaction` mark off the form when the page is hydrated.
// 2. A control that stands still. The site scrolls smoothly (html { scroll-behavior: smooth }). When the first try of a click finds the control moving,
//    Playwright retries by scrolling it into view another way; that scroll is smooth too and is not waited for, so the point goes stale, the button leaves
//    before mouseup and the browser gives the click to the form, not to the button: no submit. What moved the button on the first try: check() leaves the
//    cursor on the box, Send is then brought under that cursor and `:hover` lifts it (translateY, a 0.15s transition). So the cursor is parked outside the
//    form, the control is brought into view at once, and the press waits until neither the page nor the control's own box moves.
async function openForm(page: Page, path = '/pricing') {
  await page.goto(path);
  await expect(page.locator('form.cf')).toHaveCount(1);
  await expect(page.locator('form.cf')).not.toHaveAttribute('jsaction', /.*/);
}

async function atRest(page: Page, selector: string) {
  const control = page.locator(selector);
  await expect(control).toBeEnabled();
  await page.mouse.move(0, 0);
  await control.evaluate(async (el) => {
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const place = () => { const r = el.getBoundingClientRect(); return `${scrollY} ${r.x} ${r.y} ${r.width} ${r.height}`; };
    for (let still = 0, last = place(); still < 5;) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const now = place();
      if (now === last) still++;
      else { still = 0; last = now; }
    }
  });
  return control;
}

const CONSENT = 'input[name=consent]';
const SEND = '.cf button[type=submit]';
const tickConsent = async (page: Page) => (await atRest(page, CONSENT)).check();
const pressSend = async (page: Page, selector = SEND) => (await atRest(page, selector)).click();

async function fillAndSubmit(page: Page) {
  await openForm(page);
  await page.fill('#cf-email', 'owner@clinic.example');
  await page.fill('#cf-website', 'https://clinic.example');
  await page.selectOption('#cf-plan', 'pro');
  await page.selectOption('#cf-industry', INDUSTRY.slug);
  await page.fill('#cf-message', 'Two locations, about 300 bookings a month.');
  await tickConsent(page);
  await pressSend(page);
}

// TY-INSTALL (founder 26.10): /install carries the same form as /pricing («Questions before you start?»), the way «with us, for free» to the
// config of the site. It is one component, so the request goes to the same endpoint with the same body; /api/contact is stubbed.
test('the form of /install posts to /api/contact the way the form of /pricing does and thanks by email', async ({ page }) => {
  const posts: Record<string, unknown>[] = [];
  await page.route('**/api/contact', async (route) => {
    posts.push(route.request().postDataJSON());
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
  });
  await openForm(page, '/install');
  await expect(page.locator('#setup-with-us form.cf')).toHaveCount(1);
  await page.fill('#cf-email', 'owner@salon.example');
  await page.fill('#cf-website', 'https://salon.example');
  await page.fill('#cf-message', 'Hair salon, bookings by phone today. Please set up the config with us.');
  await tickConsent(page);
  await pressSend(page, '#setup-with-us .cf button[type=submit]');
  await expect(page.locator('.cf__success')).toContainText('Thanks — we’ll reply by email.');
  expect(posts).toHaveLength(1);
  expect(posts[0]).toMatchObject({ email: 'owner@salon.example', consent: true, plan: '', type: 'waitlist_request' });
});

// c8 2026-10-03 (legal + CRO verdicts on the landing release): the consent box was decorative — an
// unticked form was sent — and the plan select forced a visitor with a question to claim a paid plan.
// The box now blocks the send, the endpoint refuses a body without it, and a plan is optional.
test('the send button stays off and nothing is posted until the consent box is ticked', async ({ page }) => {
  const posts: unknown[] = [];
  await page.route('**/api/contact', async (route) => {
    posts.push(route.request().postDataJSON());
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
  });
  await openForm(page);
  await page.fill('#cf-email', 'owner@clinic.example');
  const send = page.locator('.cf button[type=submit]');
  await expect(page.locator('input[name=consent]')).not.toBeChecked();
  await expect(send).toBeDisabled();
  // Neither a forced click nor Enter in a field can send a form whose consent box is empty.
  await send.click({ force: true });
  await page.press('#cf-email', 'Enter');
  await page.waitForTimeout(300);
  expect(posts, 'a request left without the consent box ticked').toHaveLength(0);

  await tickConsent(page);
  await expect(send).toBeEnabled();
  await pressSend(page);
  await expect(page.locator('.cf__success')).toBeVisible();
  expect(posts).toHaveLength(1);
  expect(posts[0]).toMatchObject({ email: 'owner@clinic.example', consent: true, plan: '', type: 'waitlist_request' });

});

// R2-W2 (code-review r2, 2026-10-05): the email field had `required` and nothing else, so «abc» plus the box enabled Send, the
// server answered 400 and the visitor read «We couldn't send your request». The field now says what is wrong, where it is.
test('an email that is not an address is stopped at the field: the reason shows, nothing is posted, a fixed address sends', async ({ page }) => {
  const posts: unknown[] = [];
  await page.route('**/api/contact', async (route) => {
    posts.push(route.request().postDataJSON());
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
  });
  await openForm(page);
  const email = page.locator('#cf-email');
  const error = page.locator('#cf-email-error');
  const send = page.locator('.cf button[type=submit]');
  await expect(error, 'no error before the visitor has touched the field').toHaveCount(0);

  // Enter in the field is an attempt to send: with the address wrong the button is off, nothing leaves, and the reason shows at once.
  await email.fill('abc');
  await page.press('#cf-email', 'Enter');
  await expect(error).toBeVisible();
  expect(posts, 'Enter in the field sent «abc»').toHaveLength(0);

  // The input carries the endpoint's own rule, and the white space the endpoint refuses is refused at the field too (W-1): a tab, a
  // no-break space and U+2028 inside an address once passed the form and came back as a 400.
  await expect(email).toHaveAttribute('pattern', EMAIL_PATTERN);
  for (const wrong of ['abc', 'abc@def', 'a\tb@c.co', 'a\u00a0b@c.co', 'a@b.c\u2028d']) {
    await email.fill(wrong);
    await tickConsent(page); // the focus leaves the field
    await expect(error).toBeVisible();
    // GOV.UK error message: the sentence says what the format is, and a screen reader hears «Error:» before it (a visually hidden span).
    await expect(error).toHaveText('Error: Enter an email address in the correct format, like name@example.com');
    const hidden = error.locator('.cf__visually-hidden');
    await expect(hidden).toHaveText('Error:');
    expect((await hidden.boundingBox())!.width, 'the «Error:» is hidden, not shown').toBeLessThanOrEqual(1);
    await expect(error).toHaveAttribute('role', 'alert');
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    await expect(email).toHaveAttribute('aria-describedby', 'cf-email-error');
    await expect(send).toBeDisabled();
    await send.click({ force: true });
    await page.press('#cf-email', 'Enter');
    await page.waitForTimeout(200);
    expect(posts, `a request left with «${wrong}» as the address`).toHaveLength(0);
    await (await atRest(page, CONSENT)).uncheck();
  }

  await email.fill('owner@clinic.example');
  await tickConsent(page);
  await expect(error, 'the error goes as soon as the address is right').toHaveCount(0);
  await expect(email).not.toHaveAttribute('aria-invalid', /.*/);
  await expect(email).not.toHaveAttribute('aria-describedby', /.*/);
  await expect(send).toBeEnabled();
  await pressSend(page);
  await expect(page.locator('.cf__success')).toBeVisible();
  expect(posts).toHaveLength(1);
  expect(posts[0]).toMatchObject({ email: 'owner@clinic.example', consent: true });
});

// T-1 (code-review r2, 2026-10-05): C4 moved the notice links from --accent (4.48:1 on --bg-secondary) to --accent-hover (5.28:1) and
// nothing measured it. The links of the notice are measured as the browser paints them, against the surface of the notice.
// L3 (B4, F1, F2, F7): both themes, and the measure of contrast-engine.ts — the surface is composited layer by layer (so a
// semi-transparent notice is read as painted) and the link colour keeps its alpha. The old assertion that the surface is opaque
// is gone with the formula that needed it.
for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });

    test('every link in the privacy notice is 4.5:1 or better on the notice surface', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto('/pricing', { waitUntil: 'networkidle' });
      const { seen, bad } = (await page.evaluate(`(${CONTRAST_ENGINE})(${JSON.stringify({ scope: '#cf-notice a' })})`)) as { seen: number; bad: string[] };
      expect(seen, 'the notice carries its links: info@, the adequacy decision, both DPAs').toBeGreaterThanOrEqual(4);
      expect(bad).toEqual([]);
    });
  });
}

test('a visitor with only a question needs no plan, and unticking the box switches the button off again', async ({ page }) => {
  await openForm(page);
  await expect(page.locator('#cf-plan')).not.toHaveAttribute('required', /.*/);
  await expect(page.locator('label[for=cf-plan]')).not.toContainText('*');
  await page.fill('#cf-email', 'owner@clinic.example');
  await tickConsent(page);
  await expect(page.locator('.cf button[type=submit]')).toBeEnabled();
  await (await atRest(page, CONSENT)).uncheck();
  await expect(page.locator('.cf button[type=submit]')).toBeDisabled();
});

test('the privacy notice is on the form and says who, why, on what basis, to whom, how long and which rights', async ({ page }) => {
  await page.goto('/pricing');
  const notice = page.locator('#cf-notice');
  await expect(notice).toBeVisible();
  for (const part of [/Controller/, /info@webappski\.com/, /Art\. 6\(1\)\(a\)/, /Resend/, /Vercel/, /Cloudflare/, /Google/, /Standard Contractual Clauses/, /Data Privacy Framework/, /adequacy decision of 10 July 2023/, /A copy is available from info@webappski\.com/, /does not affect processing before the withdrawal/, /30 days/, /erasure/, /UODO/, /voluntary/]) {
    await expect(notice).toContainText(part);
  }
  await expect(notice.locator('a[href="https://resend.com/legal/dpa"]')).toHaveCount(1);
  await expect(notice.locator('a[href="https://www.cloudflare.com/cloudflare-customer-dpa/"]')).toHaveCount(1);
  await expect(notice.locator('a[href*="eu-us-data-transfers_en"]')).toHaveCount(1);
  await expect(notice.locator('a[href*="dpa-typelessity"]'), 'the notice does not send the visitor to the processor agreement').toHaveCount(0);
  await expect(page.locator('.cf')).not.toContainText(/waitlist/i);
  await expect(page.locator('.cf a[href*="product-privacy"]')).toHaveCount(0);
});

test('a server refusal offers an email with the request already in it', async ({ page }) => {
  await page.route('**/api/contact', (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false,"error":"not configured"}' }),
  );
  await fillAndSubmit(page);

  const error = page.locator('.cf__msg--err');
  await expect(error).toContainText('Please email us at info@webappski.com');
  await expect(error).not.toContainText(/connection/i);

  const href = await error.getByRole('link', { name: 'info@webappski.com' }).getAttribute('href');
  expect(href).toMatch(/^mailto:info@webappski\.com\?/);
  const params = new URLSearchParams(href!.slice(href!.indexOf('?') + 1));
  expect(params.get('subject')).toBe('Typelessity question — pro');
  const body = params.get('body') ?? '';
  for (const value of ['owner@clinic.example', 'https://clinic.example', 'pro', INDUSTRY.slug, 'Two locations, about 300 bookings a month.']) {
    expect(body).toContain(value);
  }
});

test('a request that gets no answer asks to check the connection', async ({ page }) => {
  await page.route('**/api/contact', (route) => route.abort('internetdisconnected'));
  await fillAndSubmit(page);

  const error = page.locator('.cf__msg--err');
  await expect(error).toContainText('check your connection');
  await expect(error.getByRole('link')).toHaveCount(0);
});

// CRO r2 (2026-10-04, R2-N1): the form still offered Hospitality / Transfers / Freight, a list from the waitlist era. L11 (2026-10-20): the site
// has no industry pages; the select is a flat list of business types kept in waitlist-request.ts, and the endpoint accepts that list and the legacy values of the old select.
test('the industry select offers the business types of waitlist-request.ts plus «Other» and the empty choice — values the endpoint accepts, flat, nothing from the waitlist era', async ({ page }) => {
  await page.goto('/pricing');
  const options = await page.locator('#cf-industry option').evaluateAll((nodes) =>
    nodes.map((n) => ({ value: (n as HTMLOptionElement).value, label: (n.textContent ?? '').trim() })),
  );
  expect(options.map((o) => o.value).sort(), 'the select and the list it is built from disagree about the values').toEqual([...INDUSTRY_VALUES].sort());
  for (const o of options) expect(ACCEPTED_INDUSTRY_VALUES.has(o.value), `the select offers ${o.value}, which the endpoint refuses`).toBe(true);
  const real = options.filter((o) => o.value && o.value !== 'other');
  expect(real, 'the order and the words of the business types').toEqual(BUSINESS_TYPES.map((t) => ({ value: t.value, label: t.label })));
  expect(options.filter((o) => o.value === 'other')).toHaveLength(1);
  expect(options.map((o) => o.label).join(' | ')).not.toMatch(/Transfers|Freight|Hospitality & Restaurants/);
  await expect(page.locator('#cf-industry optgroup'), 'the select is a flat list').toHaveCount(0);
});

// L11 (R67 п.3) and L15 (B1): the seven values the select had before L11 are still choices of the select. The other 29 of the 36 are not shown
// any more, but a tab of /pricing opened before the release still has them in its select — that tab is modelled here by adding the option to
// the live select (the form binds the raw string of a value it does not know, as the old build's select did). The route runs the REAL handler
// of api/contact.ts on the body the form posts (only the network behind it — Resend — is stubbed): the status the visitor's page gets is the
// handler's own, and the mail carries the value.
async function submitThroughRealHandler(page: Page, value: string, sent: string[]) {
  await page.route('**/api/contact', async (route) => {
    const realFetch = globalThis.fetch;
    const saved = process.env['RESEND_API_KEY'];
    process.env['RESEND_API_KEY'] = 're_test';
    globalThis.fetch = (async (_url: string, init: RequestInit) => { sent.push(String((JSON.parse(String(init.body)) as { text: string }).text)); return new Response('{}', { status: 200 }); }) as typeof fetch;
    try {
      const res = await handler(new Request('https://typelessity.com/api/contact', { method: 'POST', body: route.request().postDataBuffer() ?? '' }));
      await route.fulfill({ status: res.status, contentType: 'application/json', body: await res.text() });
    } finally {
      globalThis.fetch = realFetch;
      if (saved === undefined) delete process.env['RESEND_API_KEY']; else process.env['RESEND_API_KEY'] = saved;
    }
  });
  await openForm(page);
  await page.evaluate((v) => {
    const select = document.querySelector('#cf-industry') as HTMLSelectElement;
    if (![...select.options].some((o) => o.value === v)) select.append(new Option(v, v));
  }, value);
  await page.fill('#cf-email', 'owner@clinic.example');
  await page.selectOption('#cf-industry', value);
  await tickConsent(page);
  await pressSend(page);
}

test('the seven values the select had before L11 are still choices, and the body posted carries each one', async ({ page }) => {
  const posted: string[] = [];
  await page.route('**/api/contact', (route) => { posted.push(String(JSON.parse(route.request().postData() ?? '{}').industry)); return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  for (const value of SEVEN_SLUGS) {
    await openForm(page);
    await page.fill('#cf-email', 'owner@clinic.example');
    await page.selectOption('#cf-industry', value);
    await tickConsent(page);
    await pressSend(page);
    await expect(page.locator('.cf__success')).toBeVisible();
  }
  expect(posted).toEqual(SEVEN_SLUGS);
});

const LEGACY_VALUES = PRE_L11_SELECT_VALUES.filter((v) => !SEVEN_SLUGS.includes(v));
test('the 36 values of the old select are the seven it still shows and 29 legacy ones', () => {
  expect(PRE_L11_SELECT_VALUES).toHaveLength(36);
  expect(LEGACY_VALUES).toHaveLength(29);
});
for (const value of LEGACY_VALUES) {
  test(`a tab opened before the release: industry ${value}, no longer shown by the select, still sends and the real endpoint takes it`, async ({ page }) => {
    const sent: string[] = [];
    await submitThroughRealHandler(page, value, sent);
    await expect(page.locator('.cf__success'), `industry ${value}: the visitor must read the success, not the error`).toBeVisible();
    expect(sent, `industry ${value}: one mail`).toHaveLength(1);
    expect(sent[0]).toContain(`Industry: ${value}`);
  });
}
