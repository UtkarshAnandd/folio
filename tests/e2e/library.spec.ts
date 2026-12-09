import { expect, test, type Page } from '@playwright/test';
import { makePdf } from './pdfs';

async function addFiles(page: Page, files: Awaited<ReturnType<typeof makePdf>>[]) {
  await page.getByTestId('file-input').setInputFiles(files);
}

test.beforeEach(async ({ page }, info) => {
  // Most flows are tested in the list view; the hall has its own tests below.
  if (!info.title.startsWith('hall:')) await page.addInitScript(() => localStorage.setItem('folio:surface', 'list'));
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

test('opens a book, saves progress and restores it after a reload', async ({ page }) => {
  await addFiles(page, [await makePdf({ fileName: 'algo.pdf', title: 'Introduction to Algorithms', pages: 20, marker: 'algo' })]);
  await expect(page.getByRole('status')).toContainText('1 book added');
  await page.getByRole('button', { name: 'Open Introduction to Algorithms' }).click();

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

test('hall: new books wait on the desk, Continue reading opens the book and Back puts it away', async ({ page }) => {
  const hall = page.getByTestId('hall');
  await expect(hall.locator('canvas')).toBeVisible();
  await page.getByRole('button', { name: /^College/ }).click();
  await expect(page.getByRole('button', { name: 'Level 1: Semester 5' })).toBeVisible();
  await expect(page.getByText('Your hall is ready')).toBeVisible();

  await addFiles(page, [await makePdf({ fileName: 'os.pdf', title: 'Operating Systems', pages: 8, marker: 'os' })]);
  await expect(hall).toHaveAttribute('data-books', '1');

  // Read a little in the list view, then go back to the hall.
  await page.getByRole('button', { name: 'List view' }).click();
  await page.getByRole('button', { name: 'Open Operating Systems' }).click();
  await expect(page.locator('[data-page="1"][data-rendered]')).toBeVisible();
  await page.getByLabel('Page number').fill('4');
  await page.getByLabel('Page number').press('Enter');
  await expect(page.locator('[data-page="4"][data-rendered]')).toBeVisible();
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: 'Back to library' }).click();
  await page.getByRole('button', { name: 'Hall', exact: true }).click();

  await expect(page.getByRole('region', { name: 'Continue reading' })).toContainText('page 4 of 8');
  await page.getByRole('button', { name: 'Continue reading' }).click();
  await expect(page).toHaveURL(/#\/read\/[0-9a-f]{64}$/);
  await expect(page.getByLabel('Page number')).toHaveValue('4');

  await page.getByRole('button', { name: 'Back to library' }).click();
  await expect(page).not.toHaveURL(/#\/read\//);
  await expect(hall).not.toHaveClass(/reading/);
  await expect(page.getByRole('button', { name: 'Add books' }).first()).toBeVisible();
});

test('hall: the catalogue finds a book, flies to it, and Move to can be undone', async ({ page }) => {
  await page.getByRole('button', { name: /^Research/ }).click();
  await page.getByTestId('file-input').setInputFiles([await makePdf({ fileName: 'attn.pdf', title: 'Attention Is All You Need', pages: 3 })]);
  await expect(page.getByTestId('hall')).toHaveAttribute('data-books', '1');

  await page.keyboard.press('/');
  const catalogue = page.getByRole('complementary', { name: 'Catalogue' });
  await expect(catalogue).toContainText('1 book waiting to be placed');
  await expect(catalogue).toContainText('Level 2: Thesis');
  await catalogue.getByLabel('Search books and subjects').fill('attention');
  await catalogue.getByRole('button', { name: /Attention Is All You Need/ }).click();
  await expect(catalogue).toBeHidden();

  const caption = page.locator('.hall-caption');
  await expect(caption).toContainText('Attention Is All You Need');
  await expect(caption).toContainText('Reading desk');
  await caption.getByRole('button', { name: 'Move to…' }).click();
  await page.getByRole('combobox', { name: 'To' }).selectOption({ label: 'To read' });
  await page.getByRole('button', { name: 'Move', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Moved to Papers › To read › Shelf 1' })).toBeVisible();

  await page.getByRole('button', { name: 'Undo' }).click();
  await page.keyboard.press('/');
  await expect(page.getByRole('complementary', { name: 'Catalogue' })).toContainText('1 book waiting to be placed');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('complementary', { name: 'Catalogue' })).toBeHidden();
});
