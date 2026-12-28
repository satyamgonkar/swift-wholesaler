import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GarmentSilhouette, resolveCategoryIcon } from '@/components/GarmentSilhouette';

describe('resolveCategoryIcon', () => {
  it('maps Women, Men, and Kids subcategories to garment icons', () => {
    expect(resolveCategoryIcon('women-jacket')).toBe('hoodie');
    expect(resolveCategoryIcon('women-top')).toBe('tshirt');
    expect(resolveCategoryIcon('women-dress')).toBe('kurta');
    expect(resolveCategoryIcon('women-corduroy-palazzo')).toBe('trouser');
    expect(resolveCategoryIcon('women-baggy-jeans')).toBe('trouser');
    expect(resolveCategoryIcon('men-shirt')).toBe('shirt');
    expect(resolveCategoryIcon('men-cargo-pant')).toBe('trouser');
    expect(resolveCategoryIcon('men-lower')).toBe('trouser');
    expect(resolveCategoryIcon('kids-tshirt')).toBe('tshirt');
    expect(resolveCategoryIcon('kids-sweater')).toBe('hoodie');
    expect(resolveCategoryIcon('unknown-item')).toBe('garment');
  });
});

describe('GarmentSilhouette', () => {
  it('renders placeholder label and decorative SVG in default mode', () => {
    const { container } = render(<GarmentSilhouette icon="shirt" />);
    expect(screen.getByText('Photo pending')).toBeInTheDocument();
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
  });

  it('supports custom label and hides label in compact mode', () => {
    const { rerender } = render(<GarmentSilhouette icon="trouser" label="No photo uploaded yet" />);
    expect(screen.getByText('No photo uploaded yet')).toBeInTheDocument();

    rerender(<GarmentSilhouette icon="trouser" compact />);
    expect(screen.queryByText('Photo pending')).not.toBeInTheDocument();
  });
});
