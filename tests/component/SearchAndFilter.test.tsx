import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SearchAndFilter from '@/components/SearchAndFilter';
import { testCategories, testProducts, testSite } from './fixtures';

describe('SearchAndFilter', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ products: [] }), { status: 404 }),
    );
  });

  it('shows the 3 main categories and reveals subcategories when selected', async () => {
    const user = userEvent.setup();
    render(
      <SearchAndFilter
        initialProducts={testProducts}
        initialCategories={testCategories}
        initialSite={testSite}
      />,
    );

    expect(screen.getByRole('button', { name: /All Categories/i })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /^Women\s*2$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Men\s*2$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Kids\s*1$/i })).toBeInTheDocument();

    // Subcategory bar is hidden until a main category is chosen
    expect(screen.queryByRole('group', { name: /Filter Women subcategories/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Women\s*2$/i }));
    const subGroup = screen.getByRole('group', { name: /Filter Women subcategories/i });
    expect(subGroup).toBeInTheDocument();
    expect(within(subGroup).getByRole('button', { name: 'All Women' })).toHaveAttribute('aria-pressed', 'true');

    // Main category selection keeps every Women subcategory in its own separate carousel grid
    expect(screen.getByRole('region', { name: 'Women Jacket carousel' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Women Corduroy Palazzo carousel' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Men Shirt carousel' })).not.toBeInTheDocument();

    await user.click(within(subGroup).getByRole('button', { name: /Women Corduroy Palazzo/i }));
    expect(screen.getByText(/in Women Corduroy Palazzo/i)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Women Corduroy Palazzo carousel' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Women Jacket carousel' })).not.toBeInTheDocument();
    expect(screen.getByText('SW-WM-104')).toBeInTheDocument();
    expect(window.location.search).toContain('category=women-corduroy-palazzo');
  });

  it('renders all 3 main categories with a separate carousel grid for every subcategory by default', () => {
    render(
      <SearchAndFilter
        initialProducts={testProducts}
        initialCategories={testCategories}
        initialSite={testSite}
      />,
    );

    const womenHeading = screen.getByRole('heading', { level: 2, name: 'Women' });
    const menHeading = screen.getByRole('heading', { level: 2, name: 'Men' });
    const kidsHeading = screen.getByRole('heading', { level: 2, name: 'Kids' });
    expect(womenHeading).toBeInTheDocument();
    expect(menHeading).toBeInTheDocument();
    expect(kidsHeading).toBeInTheDocument();
    expect(womenHeading.closest('.text-center')).toBeInTheDocument();
    expect(menHeading.closest('.text-center')).toBeInTheDocument();
    expect(kidsHeading.closest('.text-center')).toBeInTheDocument();

    // Every subcategory sits inside its own carousel region with matching attributes
    expect(screen.getByRole('region', { name: 'Women Jacket carousel' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Women Corduroy Palazzo carousel' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Men Shirt carousel' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Men Cargo Pant carousel' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Kids T-Shirt carousel' })).toBeInTheDocument();
  });

  it('expands search on button click or "/" shortcut, filters by alias tag, and clears/collapses on Escape', async () => {
    const user = userEvent.setup();
    render(
      <SearchAndFilter
        initialProducts={testProducts}
        initialCategories={testCategories}
        initialSite={testSite}
      />,
    );

    const expandBtn = screen.getByRole('button', { name: 'Expand search bar' });
    expect(expandBtn).toHaveAttribute('aria-expanded', 'false');

    // Expand using "/" shortcut
    fireEvent.keyDown(window, { key: '/' });
    const input = screen.getByLabelText(/Search products by name/i);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Focus search input' })).toHaveAttribute('aria-expanded', 'true');
    });

    // Search via colloquial alias tag "cotrise"
    await user.type(input, 'cotrise');
    expect(screen.getByText('SW-WM-104')).toBeInTheDocument();
    expect(screen.getByText(/matching “cotrise”/i)).toBeInTheDocument();

    // First Escape clears query; second collapses search bar
    await user.keyboard('{Escape}');
    expect(input).toHaveValue('');
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Expand search bar' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('switches between Deck carousel and Rate List table view and resets empty results', async () => {
    const user = userEvent.setup();
    render(
      <SearchAndFilter
        initialProducts={testProducts}
        initialCategories={testCategories}
        initialSite={testSite}
      />,
    );

    // Toggle to Rate List table view
    await user.click(screen.getByRole('button', { name: 'Rate List' }));
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'SKU' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Rate (₹/INR)' })).toBeInTheDocument();
    expect(window.location.search).toContain('view=table');

    // Sort by Price Low to High puts Kids T-Shirt (₹120) before Women Corduroy Palazzo (₹220)
    await user.selectOptions(screen.getByLabelText('Sort'), 'price-asc');
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows[0]).toHaveTextContent('SW-KD-305');
    expect(rows[1]).toHaveTextContent('SW-WM-104');

    // Filter to zero matches and reset via pill venom button
    await user.click(screen.getByRole('button', { name: 'Expand search bar' }));
    await user.type(screen.getByLabelText(/Search products by name/i), 'zzzz-nonexistent');
    expect(screen.getByRole('heading', { name: 'No matching wholesale items' })).toBeInTheDocument();

    const clearBtn = screen.getByRole('button', { name: /Clear Search & Filters/i });
    expect(clearBtn).toHaveClass('venom-btn', 'rounded-full');
    await user.click(clearBtn);
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('hydrates updated catalog items returned by /api/catalog', async () => {
    const liveProducts = [
      {
        sku: 'SW-LIVE-901',
        name: 'Fresh Surplus Linen Shirt',
        category: 'men-shirt',
        moq: 15,
        moqUnit: 'pcs',
        priceInr: 450,
        priceUnit: 'pc',
        image: '',
      },
    ];
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          products: liveProducts,
          categories: testCategories,
          site: testSite,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    render(
      <SearchAndFilter
        initialProducts={testProducts}
        initialCategories={testCategories}
        initialSite={testSite}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Fresh Surplus Linen Shirt')).toBeInTheDocument();
    });
    expect(screen.getByText('₹450')).toBeInTheDocument();
  });
});
