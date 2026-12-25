/**
 * Browser test for building a post: section box, duplicate / insert, saved sections, per-post page design,
 * the live preview, and saving without shifting dates.
 * Needs the API (:5000, seeded users), this admin panel (:3001) and the public site (:3000).
 *   npm run test:e2e:design          (SHOTS=<dir> saves screenshots, TZ defaults to Asia/Kolkata)
 * It creates posts and a saved section named "zz-design ..." and deletes them at the end.
 */
import { chromium } from 'playwright-core';

const API = process.env.API_URL || 'http://localhost:5000/api';
const ADMIN = process.env.ADMIN_URL || 'http://localhost:3001';
const SITE = process.env.SITE_URL || 'http://localhost:3000';
const SHOTS = process.env.SHOTS || '';
const shot = (page, name) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png` }) : undefined);
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  ' + extra}`); };
const unwrap = (j) => (j && j.meta && 'data' in j ? j.data : j);

const j = async (path, init) => unwrap(await (await fetch(API + path, init)).json());
const { access_token: token } = await j('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: process.env.ADMIN_EMAIL || 'admin@rojgarresult.com', password: process.env.ADMIN_PASSWORD || 'Admin@123' }) });
const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
const profile = await j('/auth/profile', { headers: auth });
const user = JSON.stringify({ id: profile.id, email: profile.email, name: profile.name, role: profile.role });

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 1400, height: 1000 }, timezoneId: process.env.TZ || 'Asia/Kolkata' });
await context.addInitScript(([t, u]) => { localStorage.setItem('admin_token', t); localStorage.setItem('admin_user', u); }, [token, user]);
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error' && /hydrat|same key|unique "key"|Maximum update/i.test(m.text())) errors.push(m.text().slice(0, 200)); });
const dialogs = [];
let answer = 'zz-design Fee section';
page.on('dialog', (d) => { dialogs.push(d.message()); d.type() === 'prompt' ? d.accept(answer) : d.accept(); });

const stamp = Date.now();
const title = `zz-design Post ${stamp}`;
const slug = `zz-design-post-${stamp}`;
const find = async () => (await j(`/jobs/admin/list?search=${encodeURIComponent(title)}`, { headers: auth })).jobs[0];
const cards = () => page.locator('[data-block-type]');
const types = () => cards().evaluateAll((els) => els.map((e) => e.getAttribute('data-block-type')));
const palette = (label) => page.locator('button', { hasText: new RegExp(`^\\s*${label}\\s*$`) }).last().click();
const field = (label) => page.locator(`label:has-text("${label}") input`).first();

try {
  await page.goto(`${ADMIN}/admin/jobs/create`, { waitUntil: 'domcontentloaded' });
  await page.getByText('Structured content').waitFor({ timeout: 90000 });
  await page.locator('select:has(option:text("Select a post type"))').selectOption({ label: (await j('/job-categories/active')).find((c) => c.slug === 'job').name });
  await page.getByPlaceholder('Enter job title').fill(title);
  await page.locator('input[type="datetime-local"]').first().fill('2027-03-15T18:30');

  // a section box with a paragraph inside
  await palette('Section box');
  await page.getByPlaceholder('Section heading (optional)').fill('How to apply safely');
  await page.getByLabel('Add a block inside this section').selectOption('paragraph');
  await page.getByPlaceholder('Write a paragraph…').fill('Use only the official website.');

  // insert below, then duplicate
  await cards().first().getByLabel('Insert a block below').selectOption('callout');
  await cards().nth(1).locator('textarea').fill('Fees are not refunded.');
  await cards().nth(1).getByLabel('Duplicate block').click();
  ok('insert-below and duplicate give the expected blocks', (await types()).join() === 'group,callout,callout', (await types()).join());

  // text colour must reach the block's children
  await cards().first().locator('button[title="Customize Section Styles & CSS"]').click();
  await cards().first().getByTitle('Red', { exact: true }).click();

  // save for reuse, then insert the saved copy
  await cards().nth(1).getByLabel('Save for reuse').click();
  await page.getByRole('button', { name: '+ zz-design Fee section' }).click({ timeout: 20000 });
  ok('a saved section can be inserted again', (await types()).join() === 'group,callout,callout,callout', (await types()).join());

  // half-filled block is pointed out
  await palette('Button');
  await page.getByPlaceholder('Button text').fill('Apply here');
  ok('incomplete block is flagged', await page.getByText('Needs both a label and a link.').isVisible());
  await cards().last().getByPlaceholder('https://…').fill('https://example.gov.in/apply');

  // per-post design
  await page.getByText('Page design', { exact: false }).first().click();
  await page.getByLabel('Accent Green').click();
  await page.getByLabel('Tags box').uncheck();
  await field('Heading of the main content').fill('Read before applying');

  // live preview is drawn by the public site
  await page.getByRole('button', { name: 'Preview Live Post' }).click();
  const frame = page.frameLocator('iframe[title="Post preview"]');
  await frame.getByText('Read before applying').waitFor({ timeout: 90000 });
  ok('preview shows the section box', await frame.getByText('Use only the official website.').isVisible());
  ok('preview shows the button block', await frame.getByRole('link', { name: 'Apply here' }).isVisible());
  ok('preview honours the hidden tags box', (await frame.getByText('Tags & Categories').count()) === 0 && (await frame.getByText('No tags').count()) === 0);
  await shot(page, 'preview');
  await page.keyboard.press('Escape');
  await shot(page, 'editor');

  await page.getByRole('button', { name: 'Create Job' }).click();
  await page.waitForURL(/\/admin\/jobs$/, { timeout: 60000 });
  const row = await find();
  ok('post was saved, slug made from the title', row?.slug === slug, row?.slug);
  let saved = await j(`/jobs/id/${row._id}`, { headers: auth });
  ok('no qualification/experience is invented', !saved.qualification && !saved.experience);
  ok('design stored', saved.display?.accentColor === '#15803d' && saved.display?.hide?.[0] === 'tags', JSON.stringify(saved.display));
  ok('section box stored with its child', saved.sections[0].type === 'group' && saved.sections[0].blocks[0].type === 'paragraph');
  ok('date stored as entered (IST)', saved.lastDate === '2027-03-15T13:00:00.000Z', saved.lastDate);

  // edit: the date must not move, and emptied fields must really be cleared
  await j(`/jobs/id/${row._id}`, { method: 'PATCH', headers: auth, body: JSON.stringify({ updateNote: 'Old note', salary: '₹25,500 – ₹81,100 per month' }) });
  await page.goto(`${ADMIN}/admin/jobs/${row._id}/edit`, { waitUntil: 'domcontentloaded' });
  const note = page.getByPlaceholder('e.g. Last date extended to 30 June');
  await note.waitFor({ timeout: 90000 });
  ok('edit form shows the local time', (await page.locator('input[type="datetime-local"]').first().inputValue()) === '2027-03-15T18:30');
  await note.fill('');
  await page.locator('select:has(option[value="published"])').selectOption('published');
  await page.getByRole('button', { name: 'Update Job' }).click();
  await page.waitForURL(/\/admin\/jobs$/, { timeout: 60000 });
  saved = await j(`/jobs/id/${row._id}`, { headers: auth });
  ok('date unchanged after an edit', saved.lastDate === '2027-03-15T13:00:00.000Z', saved.lastDate);
  ok('emptied update note is removed', !saved.updateNote, saved.updateNote);

  // public page
  const pub = await context.newPage();
  const res = await pub.goto(`${SITE}/jobs/${saved.slug}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  ok('public page is 200', res.status() === 200, String(res.status()));
  ok('public page uses the custom heading', await pub.getByRole('heading', { name: 'Read before applying' }).isVisible());
  const colour = await pub.getByText('Use only the official website.').evaluate((e) => getComputedStyle(e).color);
  ok('block text colour applies inside the section box', colour === 'rgb(185, 28, 28)', colour);
  const marker = await pub.getByRole('heading', { name: 'Read before applying' }).locator('span').evaluate((e) => getComputedStyle(e).backgroundColor);
  ok('accent colour applies', marker === 'rgb(21, 128, 61)', marker);
  const graph = JSON.parse(await pub.locator('script[type="application/ld+json"]').first().textContent())['@graph'];
  const posting = graph.find((g) => g['@type'] === 'JobPosting');
  ok('JobPosting salary is numeric', posting?.baseSalary?.value?.minValue === 25500 && posting.baseSalary.value.maxValue === 81100, JSON.stringify(posting?.baseSalary));
  await shot(pub, 'public');
  const hidden = await (await fetch(`${SITE}/preview`)).text();
  ok('preview page is noindex', /name="robots" content="noindex/.test(hidden));
  ok('no page errors', errors.length === 0, errors.join(' | '));
} catch (e) {
  ok('test ran to the end', false, e.message.slice(0, 400));
  await shot(page, 'failure');
} finally {
  const row = await find().catch(() => null);
  if (row) await fetch(`${API}/jobs/id/${row._id}`, { method: 'DELETE', headers: auth });
  for (const t of await j('/section-templates', { headers: auth }).catch(() => [])) if (t.name.startsWith('zz-design')) await fetch(`${API}/section-templates/${t._id}`, { method: 'DELETE', headers: auth });
  await browser.close();
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
