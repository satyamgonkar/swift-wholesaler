import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProductDetailLive from '@/components/ProductDetailLive';
import { testCategories, testProducts, testSite } from './fixtures';

describe('ProductDetailLive', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/product/');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({}), { status: 404 }),
    );
  });

  it('renders priced product specs, estimated MOQ lot value, WhatsApp CTA, copy SKU, and print', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});

    render(
      <ProductDetailLive
        initialProduct={testProducts[1]}
        initialProducts={testProducts}
        initialCategories={testCategories}
        initialSite={testSite}
      />,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Women Corduroy Palazzo' })).toBeInTheDocument();
    expect(screen.getByText('₹220')).toBeInTheDocument();
    expect(screen.getByText('30 pcs')).toBeInTheDocument();
    // 30 pcs * ₹220 = ₹6,600
    expect(screen.getByText('₹6,600')).toBeInTheDocument();

    const waBtn = screen.getByRole('link', { name: 'Order or Enquire on WhatsApp' });
    expect(waBtn.getAttribute('href')).toContain('https://wa.me/919215160786?text=');
    expect(waBtn).toHaveClass('venom-btn', 'rounded-full');

    const copyBtn = screen.getByRole('button', { name: /Copy SKU: SW-WM-104/i });
    expect(copyBtn).toHaveClass('venom-btn', 'rounded-full');
    await user.click(copyBtn);
    expect(writeText).toHaveBeenCalledWith('SW-WM-104');
    expect(await screen.findByText('SKU Copied')).toBeInTheDocument();

    const printBtn = screen.getByRole('button', { name: 'Print Spec' });
    await user.click(printBtn);
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it('renders truthful blank-slot fallbacks when photo, MOQ, and price are unset', () => {
    render(
      <ProductDetailLive
        initialProduct={testProducts[0]}
        initialProducts={testProducts}
        initialCategories={testCategories}
        initialSite={testSite}
      />,
    );

    expect(screen.getByText('No photo uploaded yet')).toBeInTheDocument();
    expect(screen.getAllByText('Rate on WhatsApp')).toHaveLength(2); // main ledger + sticky mobile bar
    expect(screen.getByText('On inquiry')).toBeInTheDocument();
    expect(screen.getByText('MOQ on inquiry')).toBeInTheDocument();
    expect(screen.queryByText('Estimated MOQ Lot Value')).not.toBeInTheDocument();
  });

  it('shows a not-found state when the live catalog no longer contains the SKU', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          products: [testProducts[2]],
          categories: testCategories,
          site: testSite,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    render(
      <ProductDetailLive
        initialProduct={null}
        initialProducts={testProducts}
        initialCategories={testCategories}
        initialSite={testSite}
        skuParam="SW-REMOVED-999"
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Product not available in catalog' })).toBeInTheDocument();
    });
    expect(screen.getByRole('link', { name: 'Back to Catalog' })).toHaveClass('venom-btn', 'rounded-full');
  });
});
