import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import DepthCarousel from '@/components/DepthCarousel';
import { testCategoryMap, testProducts, testSite, testStaticSkus } from './fixtures';

describe('DepthCarousel', () => {
  it('returns nothing when products list is empty', () => {
    const { container } = render(
      <DepthCarousel
        products={[]}
        categoryMap={testCategoryMap}
        site={testSite}
        staticSkus={testStaticSkus}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('renders one active front card with blank-slot fallbacks and hides depth cards from assistive tech', () => {
    render(
      <DepthCarousel
        products={testProducts}
        categoryMap={testCategoryMap}
        site={testSite}
        staticSkus={testStaticSkus}
        label="Featured surplus lots"
      />,
    );

    const region = screen.getByRole('region', { name: 'Featured surplus lots' });
    expect(region).toBeInTheDocument();
    expect(screen.getByText('01 / 05')).toBeInTheDocument();

    // Only the active card is visible to screen readers
    const slots = Array.from(region.querySelectorAll<HTMLElement>('.depth-card-slot'));
    expect(slots).toHaveLength(5);
    expect(slots[0]).toHaveAttribute('aria-hidden', 'false');
    expect(slots[1]).toHaveAttribute('aria-hidden', 'true');

    // Active card is a blank starter-style item with no fake photo/price/MOQ
    const activeSlot = within(slots[0]);
    expect(activeSlot.getByText('Photo pending')).toBeInTheDocument();
    expect(activeSlot.getByText('On WhatsApp')).toBeInTheDocument();
    expect(activeSlot.getByText('On inquiry')).toBeInTheDocument();

    // Pill venom buttons on carousel arrows & active CTAs
    const prevBtn = screen.getByRole('button', { name: 'Previous item' });
    const nextBtn = screen.getByRole('button', { name: 'Next item' });
    expect(prevBtn).toHaveClass('venom-btn', 'rounded-full');
    expect(nextBtn).toHaveClass('venom-btn', 'rounded-full');
  });

  it('navigates via next/previous buttons, wraparound, keyboard arrows, and pagination dots', async () => {
    const user = userEvent.setup();
    render(
      <DepthCarousel
        products={testProducts}
        categoryMap={testCategoryMap}
        site={testSite}
        staticSkus={testStaticSkus}
      />,
    );

    // Next advances to priced product with image and WhatsApp deep link
    await user.click(screen.getByRole('button', { name: 'Next item' }));
    expect(screen.getByText('02 / 05')).toBeInTheDocument();
    expect(screen.getByText('₹220')).toBeInTheDocument();
    expect(screen.getByText('30 pcs')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Women Corduroy Palazzo' })).toBeInTheDocument();

    const waLink = screen.getByRole('link', { name: 'WhatsApp' });
    expect(waLink.getAttribute('href')).toContain('https://wa.me/919215160786?text=');
    expect(waLink.getAttribute('href')).toContain('SW-WM-104');
    expect(waLink).toHaveClass('venom-btn', 'rounded-full');

    // Keyboard ArrowRight / ArrowLeft
    const region = screen.getByRole('region', { name: 'Wholesale items' });
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    expect(screen.getByText('03 / 05')).toBeInTheDocument();
    fireEvent.keyDown(region, { key: 'ArrowLeft' });
    expect(screen.getByText('02 / 05')).toBeInTheDocument();

    // Pagination dot jump
    await user.click(screen.getByRole('button', { name: /Show item 4:/i }));
    expect(screen.getByText('04 / 05')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Show item 4:/i })).toHaveAttribute('aria-pressed', 'true');

    // Wraparound backward from index 0
    await user.click(screen.getByRole('button', { name: /Show item 1:/i }));
    await user.click(screen.getByRole('button', { name: 'Previous item' }));
    expect(screen.getByText('05 / 05')).toBeInTheDocument();
  });

  it('hides arrows and pagination dots for a single product', () => {
    render(
      <DepthCarousel
        products={[testProducts[0]]}
        categoryMap={testCategoryMap}
        site={testSite}
        staticSkus={testStaticSkus}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Previous item' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next item' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Select carousel item' })).not.toBeInTheDocument();
  });
});
