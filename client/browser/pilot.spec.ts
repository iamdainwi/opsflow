import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { TOTP } from 'otpauth';
const password = 'Local-Only-Password-2026';
const admin = 'admin@pilot.test';
const employee = 'user@pilot.test';
async function credentials(page: Page, email: string) {
  await page.getByRole('textbox', { name: /email/i }).fill(email);
  await page.locator('input[name=password]:visible').fill(password);
}
test('install, enroll, invite and deliver access', async ({
  page,
  browser,
}) => {
  test.skip(
    !process.env.SETUP_TOKEN,
    'Run only against a disposable unconfigured instance',
  );
  await page.goto('/login');
  await page.getByLabel('Setup token').fill(process.env.SETUP_TOKEN!);
  await page.getByLabel('Company name').fill('Example IT');
  await page.getByLabel('Your name').fill('IT Admin');
  await credentials(page, admin);
  await page.getByRole('button', { name: 'Create workspace' }).click();
  await page.getByRole('link', { name: 'Set up authenticator' }).click();
  await credentials(page, admin);
  await page.getByRole('button', { name: 'Get setup key' }).click();
  const secret = await page.locator('code').innerText();
  const otp = new TOTP({ secret });
  await page.getByLabel('Six-digit code').fill(otp.generate());
  await page.getByRole('button', { name: 'Verify code' }).click();
  const recovery = (await page.locator('pre').innerText()).split('\n')[0];
  await page.getByRole('link', { name: 'Return to sign in' }).click();
  await credentials(page, admin);
  await page.getByLabel('Authenticator or recovery code').fill(recovery);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('link', { name: 'Users' }).click();
  await page.getByText('Invite employees').click();
  await page.getByLabel('Work emails').fill(employee);
  await page.getByRole('button', { name: 'Create invitations' }).click();
  const url = (
    await page.getByText(/user@pilot.test — http/).innerText()
  ).split(' — ')[1];
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    baseURL: process.env.PUBLIC_URL,
  });
  const other = await mobile.newPage();
  other.on('response', (r) => {
    if (r.status() >= 400) console.warn(r.status(), new URL(r.url()).pathname);
  });
  await other.goto(url);
  await other.getByLabel('Your name').fill('Jo');
  await other.getByLabel('Password', { exact: true }).fill(password);
  await other.getByRole('button', { name: 'Set password' }).click();
  await other.getByRole('link', { name: 'Return to sign in' }).click();
  await credentials(other, employee);
  await other.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(other).toHaveURL(/tickets$/);
  await other.getByText('New request', { exact: true }).click();
  await other.getByRole('button', { name: /Request access/ }).click();
  await other.getByLabel('Summary').fill('Team VPN access');
  await other.getByLabel('System', { exact: true }).fill('VPN');
  await other.getByLabel('Permission').fill('Read');
  await other.getByLabel('Required date').fill('2028-01-01');
  await other.getByLabel('Business justification').fill('Remote work');
  await other.getByRole('button', { name: 'Submit request' }).click();
  await expect(
    other.getByRole('heading', { name: 'Team VPN access' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'My approvals' }).click();
  await page.getByRole('link', { name: 'Team VPN access' }).click();
  const act = async (p: Page, name: string) => {
    await p.getByRole('button', { name, exact: true }).click();
    if (name === 'Mark fulfilled')
      await p.getByLabel('Completion note').fill('Provisioned');
    await p.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expect(p.getByRole('dialog')).toHaveCount(0);
  };
  await act(page, 'Approve');
  await act(page, 'Start fulfillment');
  await act(page, 'Mark fulfilled');
  await other.reload();
  await act(other, 'Confirm delivery');
  await expect(other.getByText('Closed', { exact: true })).toBeVisible();
  const results = await new AxeBuilder({ page: other })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(
    results.violations
      .filter((v) => ['critical', 'serious'].includes(v.impact ?? ''))
      .map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])]),
  ).toEqual([]);
  await other.goto('/tickets/new');
  await expect(
    other.getByRole('heading', { name: 'Service catalog' }),
  ).toBeVisible();
  if (process.env.CAPTURE_DEMO === '1') {
    await other.setViewportSize({ width: 1360, height: 800 });
    await expect(other.getByRole('link', { name: 'Help' })).toBeVisible();
    await other.screenshot({
      path: '../website/catalog.png',
      animations: 'disabled',
    });
  }
  const catalog = await (
    await mobile.request.get('/api/tickets/catalog')
  ).json();
  for (const policy of catalog.filter(
    (p: { kind: string }) => p.kind !== 'access',
  )) {
    const equipment = policy.kind === 'equipment';
    const answers = equipment
      ? {
          Equipment: 'Keyboard',
          Quantity: '1',
          Location: 'London',
          'Required date': '2028-01-01',
        }
      : {
          Product: 'Design suite',
          Vendor: 'Example',
          Licenses: '2',
          Cost: '250',
          Currency: 'USD',
        };
    const created = await mobile.request.post('/api/tickets', {
      data: {
        title: equipment ? 'Keyboard' : 'Design suite',
        description: 'Project team',
        category: equipment ? 'INFRASTRUCTURE' : 'PROCUREMENT',
        policyId: policy.id,
        answers,
      },
    });
    expect(created.status()).toBe(201);
    const ticket = await created.json();
    const path = '/api/tickets/' + ticket.id;
    if(equipment){
 const upload=await mobile.request.post(path+'/files',{data:{name:'proof.png',data:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='}})
 expect(upload.status()).toBe(201)
 const filePath=path+'/files/'+(await upload.json()).id
 expect((await page.request.get(filePath)).ok()).toBe(true)
 expect((await mobile.request.delete(filePath)).ok()).toBe(true)
 expect((await page.request.get(filePath)).status()).toBe(404)
 }
 const note = await page.request.post(path + '/comments', {
      data: { body: 'Private review', internal: true },
    });
    expect(note.ok()).toBe(true);
    const notes = await (await page.request.get(path + '/comments')).json();
    expect(notes[0].internal).toBe(true);
    expect(await (await mobile.request.get(path + '/comments')).json()).toEqual(
      [],
    );
    const response = await Promise.all(
      ['CHANGES_REQUESTED', 'CHANGES_REQUESTED'].map((status) =>
        page.request.patch(path + '/status', {
          data: { status, reason: 'Please clarify', version: 1 },
        }),
      ),
    );
    expect(response.map((r) => r.status()).sort()).toEqual([200, 409]);
    const revised = await mobile.request.patch(path + '/resubmit', {
      data: { description: 'New team members', version: 2 },
    });
    expect(revised.status()).toBe(200);
    const cancelled = await mobile.request.patch(path + '/status', {
      data: { status: 'CANCELLED', version: 3, reason: 'Duplicate' },
    });
    expect(cancelled.status()).toBe(200);
  }
  const active = await (await page.request.get('/api/account/sessions')).json();
  expect(active.filter((s: { current: boolean }) => s.current)).toHaveLength(1);
  const me = await (await mobile.request.get('/api/users/me')).json();
  const suspend = await page.request.patch('/api/account/users/' + me.id, {
    data: { suspended: true },
  });
  expect(suspend.ok()).toBe(true);
  expect((await mobile.request.get('/api/users/me')).status()).toBe(401);
  await mobile.close();
  await page.request.post('/api/auth/logout');
  expect((await page.request.get('/api/users/me')).status()).toBe(401);
});
