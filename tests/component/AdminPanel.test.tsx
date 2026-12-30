import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import AdminPanel from '@/components/AdminPanel';
import { testCategories, testProducts, testSite } from './fixtures';

function mockJson(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('AdminPanel', () => {
  it('shows the login gate without exposing CRUD controls when unauthenticated', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      mockJson({ authenticated: false, setupRequired: true, setupEnabled: false }),
    );

    render(<AdminPanel />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Admin Sign In' })).toBeInTheDocument();
    expect(screen.getByText('No admin account exists yet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ Add Product' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sign Out' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Verify & Sign In' })).toHaveClass('venom-btn', 'rounded-full');
  });

  it('displays an alert when login returns 401', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/auth/me') {
        return mockJson({ authenticated: false, setupRequired: false, setupEnabled: false });
      }
      if (url === '/api/auth/login') {
        return mockJson({ authenticated: false, error: 'Invalid email or password.' }, 401);
      }
      return mockJson({}, 404);
    });

    render(<AdminPanel />);
    await screen.findByRole('heading', { level: 1, name: 'Admin Sign In' });

    await user.type(screen.getByLabelText('Admin Email'), 'owner@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong-password');
    await user.click(screen.getByRole('button', { name: 'Verify & Sign In' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.');
    expect(screen.queryByText('Verified Admin')).not.toBeInTheDocument();
  });

  it('signs in, loads catalog, renders Women/Men/Kids optgroups in the editor, closes on Escape, and signs out', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/auth/me') {
        return mockJson({ authenticated: false, setupRequired: false, setupEnabled: false });
      }
      if (url === '/api/auth/login') {
        return mockJson({ authenticated: true, admin: { email: 'admin@swift.test' } });
      }
      if (url === '/api/admin/products') {
        return mockJson({ products: testProducts, categories: testCategories, site: testSite });
      }
      if (url === '/api/auth/logout') {
        return mockJson({ ok: true });
      }
      return mockJson({}, 404);
    });

    render(<AdminPanel />);
    await screen.findByRole('heading', { level: 1, name: 'Admin Sign In' });

    await user.type(screen.getByLabelText('Admin Email'), 'admin@swift.test');
    await user.type(screen.getByLabelText('Password'), 'ValidPass123!');
    await user.click(screen.getByRole('button', { name: 'Verify & Sign In' }));

    expect(await screen.findByText('Verified Admin')).toBeInTheDocument();
    expect(screen.getByText('admin@swift.test')).toBeInTheDocument();
    expect(await screen.findByText('Women Winter Jacket Lot')).toBeInTheDocument();

    // Open Add Product modal and verify Women / Men / Kids optgroups
    const addBtn = screen.getByRole('button', { name: '+ Add Product' });
    expect(addBtn).toHaveClass('venom-btn', 'rounded-full');
    await user.click(addBtn);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');
    expect(screen.getByLabelText('Wholesale Price (₹/INR)')).toHaveClass('min-w-0', 'flex-1');
    expect(screen.getByLabelText('Price unit')).toHaveClass('shrink-0');
    expect(screen.getByLabelText('MOQ (Minimum Order Qty)')).toHaveClass('min-w-0', 'flex-1');
    expect(screen.getByLabelText('MOQ unit')).toHaveClass('shrink-0');
    const categorySelect = screen.getByLabelText('Category *');
    const optgroupLabels = Array.from(categorySelect.querySelectorAll('optgroup')).map((g) => g.label);
    expect(optgroupLabels).toEqual(['Women', 'Men', 'Kids']);

    // Escape closes editor modal and restores background scroll
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('');

    // Sign Out revokes session via /api/auth/logout and returns to login screen
    await user.click(screen.getByRole('button', { name: 'Sign Out' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Admin Sign In' })).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/logout',
      expect.objectContaining({ method: 'POST' }),
    );
  });
});
