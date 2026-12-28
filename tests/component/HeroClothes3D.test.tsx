import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import HeroClothes3D from '@/components/HeroClothes3D';
import type { HeroGarmentItem } from '@/components/HeroClothes3D';

const sampleItems: HeroGarmentItem[] = [
  {
    sku: 'SW-WM-101',
    name: 'Women Olive Puffer Jacket',
    image: '/images/sw-wm-101.webp',
    categoryLabel: 'Women Jacket',
    fabric: 'Matte Shell / Quilted',
  },
  {
    sku: 'SW-WM-103',
    name: 'Women Terracotta Midi Dress',
    image: '/images/sw-wm-103.webp',
    categoryLabel: 'Women Dress',
    fabric: 'Cotton',
  },
  {
    sku: 'SW-WM-104',
    name: 'Women Rust Corduroy Palazzo',
    image: '/images/sw-wm-104.webp',
    categoryLabel: 'Women Corduroy Palazzo',
    fabric: 'Corduroy',
  },
];

describe('HeroClothes3D', () => {
  it('returns nothing when no safe garment images are provided', () => {
    const { container } = render(
      <HeroClothes3D
        items={[{ sku: 'BAD', name: 'Bad Img', image: 'javascript:alert(1)', categoryLabel: 'Test' }]}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('renders orbiting garment images with explicit dimensions and rotates on prev/next and pause', async () => {
    const user = userEvent.setup();
    render(<HeroClothes3D items={sampleItems} />);

    expect(screen.getByRole('region', { name: '3D surplus garment preview' })).toBeInTheDocument();
    expect(screen.getByText('01 / 03')).toBeInTheDocument();
    expect(screen.getByText('Women Olive Puffer Jacket')).toBeInTheDocument();

    const activeImg = screen.getByRole('img', { name: 'Women Olive Puffer Jacket' });
    expect(activeImg).toHaveAttribute('width', '320');
    expect(activeImg).toHaveAttribute('height', '400');

    // Pause / Resume toggle
    const pauseBtn = screen.getByRole('button', { name: 'Pause 3D rotation' });
    expect(pauseBtn).toHaveAttribute('aria-pressed', 'false');
    await user.click(pauseBtn);
    const resumeBtn = screen.getByRole('button', { name: 'Resume 3D rotation' });
    expect(resumeBtn).toHaveAttribute('aria-pressed', 'true');

    // Rotate next & previous
    await user.click(screen.getByRole('button', { name: 'Next garment' }));
    expect(screen.getByText('02 / 03')).toBeInTheDocument();
    expect(screen.getByText('Women Terracotta Midi Dress')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Previous garment' }));
    expect(screen.getByText('01 / 03')).toBeInTheDocument();

    // Active garment links to product page
    expect(screen.getByRole('link', { name: /Women Olive Puffer Jacket/i })).toHaveAttribute(
      'href',
      '/products/sw-wm-101/',
    );
  });

  it('supports ArrowLeft, ArrowRight, Space pause, and side-card click focus', async () => {
    const user = userEvent.setup();
    render(<HeroClothes3D items={sampleItems} />);
    const region = screen.getByRole('region', { name: '3D surplus garment preview' });

    fireEvent.keyDown(region, { key: 'ArrowRight' });
    expect(screen.getByText('02 / 03')).toBeInTheDocument();

    fireEvent.keyDown(region, { key: 'ArrowLeft' });
    expect(screen.getByText('01 / 03')).toBeInTheDocument();

    fireEvent.keyDown(region, { key: ' ' });
    expect(screen.getByRole('button', { name: 'Resume 3D rotation' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(
      screen.getByRole('button', { name: 'Inspect Women Rust Corduroy Palazzo', hidden: true }),
    );
    expect(screen.getByText('03 / 03')).toBeInTheDocument();
  });
});
