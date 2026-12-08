import { expect, test, type Page } from '@playwright/test';
import { makePdf } from './pdfs';

async function addFiles(page: Page, files: Awaited<ReturnType<typeof makePdf>>[]) {
  await page.getByTestId('file-input').setInputFiles(files);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('imports PDFs, skips duplicates and rejects files that are not PDFs', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Your shelf is empty' })).toBeVisible();

  const ostep = await makePdf({ fileName: 'ostep.pdf', title: 'Operating Systems: Three Easy Pieces', author: 'Remzi Arpaci-Dusseau; Andrea Arpaci-Dusseau', pages: 12 });
  const cn = await makePdf({ fileName: 'computer_networks_notes.pdf', pages: 3 });
  await addFiles(page, [ostep, cn]);
  await expect(page.getByRole('status')).toContainText('2 books added');

  await page.getByRole('button', { name: 'grid view' }).click();
  await expect(page.getByText('Operating Systems: Three Easy Pieces')).toBeVisible();
  // No title metadata: the title comes from the file name.
  await expect(page.getByText('Computer Networks Notes')).toBeVisible();

  await addFiles(page, [ostep, { name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.from('<html>nope</html>') }]);
  const status = page.getByRole('status');
  await expect(status).toContainText('0 books added');
  await expect(status).toContainText('1 already on your shelf');
  await expect(status).toContainText('notes.pdf: This is not a PDF file.');
});

test('opens a book from the 3D shelf, saves progress and restores it after a reload', async ({ page }) => {
  await addFiles(page, [await makePdf({ fileName: 'algo.pdf', title: 'Introduction to Algorithms', pages: 20, marker: 'algo' })]);
  await expect(page.getByRole('status')).toContainText('1 book added');

  await page.getByRole('button', { name: 'shelf view' }).click();
  const shelf = page.getByTestId('shelf-scene');
  await expect(shelf).toHaveAttribute('data-books', '1');
  await expect(shelf.locator('canvas')).toBeVisible();
  await shelf.focus();
  await expect(page.getByText('Introduction to Algorithms').first()).toBeVisible();
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(/#\/read\/[0-9a-f]{64}$/);
  const first = page.locator('[data-page="1"][data-rendered]');
  await expect(first).toBeVisible();
  // The text layer makes page text selectable and searchable.
  await expect(page.locator('[data-page="1"] .textLayer')).toContainText('Marker algo 1');

  await page.getByLabel('Page number').fill('9');
  await page.getByLabel('Page number').press('Enter');
  await expect(page.locator('[data-page="9"][data-rendered]')).toBeVisible();
  await expect(page.getByLabel('Page number')).toHaveValue('9');
  await page.waitForTimeout(900); // progress saves shortly after scrolling stops

  await page.reload();
  await expect(page.locator('[data-page="9"][data-rendered]')).toBeInViewport();
  await expect(page.getByLabel('Page number')).toHaveValue('9');

  await page.getByRole('button', { name: 'Back to library' }).click();
  await page.getByRole('button', { name: 'grid view' }).click();
  await expect(page.getByText('45%')).toBeVisible();
});

test('reader zoom, themes and keyboard navigation', async ({ page }) => {
  await addFiles(page, [await makePdf({ fileName: 'net.pdf', title: 'Networks', pages: 6 })]);
  await page.getByRole('button', { name: 'grid view' }).click();
  await page.getByRole('button', { name: 'Open Networks' }).click();
  await expect(page.locator('[data-page="1"][data-rendered]')).toBeVisible();

  const zoomLabel = page.locator('header').getByText(/^\d+%$/);
  const before = Number((await zoomLabel.textContent())?.replace('%', ''));
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(zoomLabel).not.toHaveText(`${before}%`);

  await page.getByLabel('Reading theme').selectOption('dark');
  await expect(page.locator('[data-page="1"] canvas')).toHaveCSS('filter', /invert/);

  await page.locator('[role="document"]').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('ArrowRight');
  await expect(page.getByLabel('Page number')).toHaveValue('2');

  await page.keyboard.press('Escape');
  await expect(page).not.toHaveURL(/#\/read\//);
});

test('subjects, metadata editing and removal', async ({ page }) => {
  await addFiles(page, [await makePdf({ fileName: 'db.pdf', title: 'Database Systems', pages: 2 })]);
  await page.getByRole('button', { name: 'grid view' }).click();

  await expect(page.getByRole('button', { name: /^Reading desk 1$/ })).toBeVisible();
  await page.getByRole('button', { name: '+ New subject' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Databases');
  await page.getByLabel('New floor name').fill('Semester 5');
  await page.getByRole('button', { name: 'Create subject' }).click();
  await expect(page.getByRole('button', { name: /^Databases \d+$/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('No books match')).toBeVisible();

  await page.getByRole('button', { name: /All books/ }).click();
  await page.getByRole('button', { name: 'Edit Database Systems' }).click();
  await page.getByLabel('Title').fill('Database System Concepts');
  await page.getByRole('combobox', { name: 'Place' }).selectOption({ label: 'Databases' });
  await page.getByRole('button', { name: 'Save' }).click();

  await page.getByRole('button', { name: /^Databases \d+$/ }).click();
  await expect(page.getByText('Database System Concepts')).toBeVisible();

  await page.getByPlaceholder('Search titles and authors').fill('concepts');
  await expect(page.getByText('Database System Concepts')).toBeVisible();
  await page.getByPlaceholder('Search titles and authors').fill('physics');
  await expect(page.getByText('No books match')).toBeVisible();
  await page.getByPlaceholder('Search titles and authors').fill('');

  await page.getByRole('button', { name: 'Edit Database System Concepts' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('button', { name: 'Remove from Folio' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Your shelf is empty' })).toBeVisible();
});
