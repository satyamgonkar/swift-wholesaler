import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  formatInr,
  formatMoq,
  getEstimatedLotValue,
  getProductCompleteness,
  hasValidMoq,
  hasValidPrice,
  isSafeImageSrc,
} from '@/lib/filter';
import { sanitizeWhatsappNumber } from '@/lib/whatsapp';
import { compressImageToWebpBlob, formatBytes } from '@/lib/store';
import { GarmentSilhouette, resolveCategoryIcon } from '@/components/GarmentSilhouette';
import type { Category, Product, SiteConfig } from '@/lib/types';

interface AuthState {
  checking: boolean;
  authenticated: boolean;
  email: string;
  setupRequired: boolean;
  setupEnabled: boolean;
  backendError: string;
}

interface EditorFormState {
  sku: string;
  originalSku: string | null;
  name: string;
  category: string;
  moq: string;
  moqUnit: string;
  priceInr: string;
  priceUnit: string;
  image: string;
  imageId: string | null;
  imageMeta: string;
  packDetails: string;
  fabric: string;
  sizes: string;
  colorsText: string;
  dispatch: string;
  description: string;
  tagsText: string;
}

function createEmptyForm(defaultCategory: string): EditorFormState {
  return {
    sku: '',
    originalSku: null,
    name: '',
    category: defaultCategory,
    moq: '',
    moqUnit: 'pcs',
    priceInr: '',
    priceUnit: 'pc',
    image: '',
    imageId: null,
    imageMeta: '',
    packDetails: '',
    fabric: '',
    sizes: '',
    colorsText: '',
    dispatch: '',
    description: '',
    tagsText: '',
  };
}

function productToForm(product: Product): EditorFormState {
  return {
    sku: product.sku,
    originalSku: product.sku,
    name: product.name,
    category: product.category,
    moq: hasValidMoq(product.moq) ? String(product.moq) : '',
    moqUnit: product.moqUnit || 'pcs',
    priceInr: hasValidPrice(product.priceInr) ? String(product.priceInr) : '',
    priceUnit: product.priceUnit || 'pc',
    image: product.image || '',
    imageId: product.imageId ?? null,
    imageMeta: product.image ? product.image : '',
    packDetails: product.packDetails || '',
    fabric: product.fabric || '',
    sizes: product.sizes || '',
    colorsText: (product.colors ?? []).join(', '),
    dispatch: product.dispatch || '',
    description: product.description || '',
    tagsText: (product.tags ?? []).join(', '),
  };
}

function formToPayload(form: EditorFormState) {
  const moqParsed = form.moq.trim() === '' ? null : Number(form.moq);
  const priceParsed = form.priceInr.trim() === '' ? null : Number(form.priceInr);
  return {
    sku: form.sku.trim(),
    name: form.name.trim(),
    category: form.category.trim(),
    moq: hasValidMoq(moqParsed) ? Math.floor(moqParsed) : null,
    moqUnit: form.moqUnit.trim() || 'pcs',
    priceInr: hasValidPrice(priceParsed) ? Math.round(priceParsed * 100) / 100 : null,
    priceUnit: form.priceUnit.trim() || 'pc',
    imageId: form.imageId,
    imagePath: !form.imageId && form.image.startsWith('/images/') ? form.image : '',
    packDetails: form.packDetails.trim(),
    fabric: form.fabric.trim(),
    sizes: form.sizes.trim(),
    colors: form.colorsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    dispatch: form.dispatch.trim(),
    description: form.description.trim(),
    tags: form.tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  };
}

function formToPreviewProduct(form: EditorFormState): Product {
  const p = formToPayload(form);
  return {
    ...p,
    image: form.image,
  };
}

const DEFAULT_SITE: SiteConfig = {
  brandName: 'JK ENTERPRISES',
  legalName: '',
  tagline: '',
  description: '',
  siteUrl: '',
  whatsappNumber: '',
  phoneDisplay: '',
  email: '',
  city: '',
  address: '',
  businessHours: '',
  gstin: '',
  currency: 'INR',
};

const countFmt = new Intl.NumberFormat('en-IN');

export default function AdminPanel() {
  const [auth, setAuth] = useState<AuthState>({
    checking: true,
    authenticated: false,
    email: '',
    setupRequired: false,
    setupEnabled: false,
    backendError: '',
  });

  // Login / setup form state
  const [mode, setMode] = useState<'login' | 'setup'>('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [setupKey, setSetupKey] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');

  // Authenticated catalog state (loaded strictly from /api/admin/products)
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [siteForm, setSiteForm] = useState<SiteConfig>(DEFAULT_SITE);
  const [loadingData, setLoadingData] = useState(false);

  const [tab, setTab] = useState<'products' | 'settings'>('products');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'ready' | 'missing'>('all');

  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState<EditorFormState>(() => createEmptyForm('women-jacket'));
  const [formError, setFormError] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  const [confirmDeleteSku, setConfirmDeleteSku] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((kind: 'success' | 'error', text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3600);
  }, []);

  const handleUnauthorized = useCallback((message = 'Your admin session expired. Please sign in again.') => {
    setAuth((prev) => ({
      ...prev,
      authenticated: false,
      email: '',
    }));
    setProducts([]);
    setEditorOpen(false);
    setAuthError(message);
  }, []);

  const loadAdminCatalog = useCallback(async () => {
    setLoadingData(true);
    try {
      const res = await fetch('/api/admin/products', {
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = (await res.json()) as {
        products?: Product[];
        categories?: Category[];
        site?: SiteConfig | null;
        error?: string;
      };
      if (!res.ok) {
        showToast('error', data.error || 'Could not load catalog from database.');
        return;
      }
      setProducts(data.products ?? []);
      setCategories(data.categories ?? []);
      if (data.site) setSiteForm(data.site);
    } catch {
      showToast('error', 'Network error loading admin catalog.');
    } finally {
      setLoadingData(false);
    }
  }, [handleUnauthorized, showToast]);

  const checkSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', {
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        setAuth({
          checking: false,
          authenticated: false,
          email: '',
          setupRequired: false,
          setupEnabled: false,
          backendError:
            errData.error ||
            'Admin authentication backend is not running. Start with `npm run dev:pages` or deploy to Cloudflare Pages with D1.',
        });
        return;
      }
      const data = (await res.json()) as {
        authenticated?: boolean;
        admin?: { email: string };
        setupRequired?: boolean;
        setupEnabled?: boolean;
      };
      setAuth({
        checking: false,
        authenticated: Boolean(data.authenticated),
        email: data.admin?.email ?? '',
        setupRequired: Boolean(data.setupRequired),
        setupEnabled: Boolean(data.setupEnabled),
        backendError: '',
      });
      if (data.authenticated) {
        void loadAdminCatalog();
      } else if (data.setupRequired && data.setupEnabled) {
        setMode('setup');
      }
    } catch {
      setAuth({
        checking: false,
        authenticated: false,
        email: '',
        setupRequired: false,
        setupEnabled: false,
        backendError:
          'Could not reach /api/auth/me. Run `npm run dev:pages` (Cloudflare Pages + D1) to test real admin login locally.',
      });
    }
  }, [loadAdminCatalog]);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  // Escape key closes editor modal, lock background scroll, & warn before leaving with open edits
  useEffect(() => {
    if (!editorOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditorOpen(false);
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [editorOpen]);

  const handleLoginSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const endpoint = mode === 'setup' ? '/api/auth/setup' : '/api/auth/login';
      const payload =
        mode === 'setup'
          ? { setupKey, email: loginEmail, password: loginPassword }
          : { email: loginEmail, password: loginPassword };

      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        authenticated?: boolean;
        admin?: { email: string };
        error?: string;
      };
      if (!res.ok || !data.authenticated) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }

      setLoginPassword('');
      setSetupKey('');
      setMode('login');
      setAuth({
        checking: false,
        authenticated: true,
        email: data.admin?.email ?? loginEmail,
        setupRequired: false,
        setupEnabled: false,
        backendError: '',
      });
      showToast('success', 'Verified admin session active.');
      void loadAdminCatalog();
    } catch {
      setAuthError('Could not reach authentication server.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    } finally {
      setAuth((prev) => ({ ...prev, authenticated: false, email: '' }));
      setProducts([]);
      setEditorOpen(false);
      setLoginPassword('');
      showToast('success', 'Signed out cleanly.');
    }
  };

  const stats = useMemo(() => {
    let withPhoto = 0;
    let withRateAndMoq = 0;
    let ready = 0;
    for (const p of products) {
      const c = getProductCompleteness(p);
      if (c.hasPhoto) withPhoto += 1;
      if (c.hasMoq && c.hasPrice) withRateAndMoq += 1;
      if (c.isReady) ready += 1;
    }
    return { total: products.length, withPhoto, withRateAndMoq, ready };
  }, [products]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const cat of categories) map.set(cat.slug, cat);
    return map;
  }, [categories]);

  const visibleProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const c = getProductCompleteness(p);
      if (statusFilter === 'ready' && !c.isReady) return false;
      if (statusFilter === 'missing' && c.isReady) return false;
      if (!q) return true;
      return `${p.name} ${p.sku} ${p.category} ${categoryMap.get(p.category)?.name ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [products, search, statusFilter, categoryMap]);

  const previewProduct = useMemo(() => formToPreviewProduct(form), [form]);
  const previewLotValue = useMemo(() => getEstimatedLotValue(previewProduct), [previewProduct]);
  const previewCategory = categoryMap.get(previewProduct.category);

  const openAddEditor = () => {
    const firstLeaf = categories.find((c) => Boolean(c.parent)) ?? categories[0];
    setForm(createEmptyForm(firstLeaf?.slug ?? 'women-jacket'));
    setFormError('');
    setAddingCategory(false);
    setEditorOpen(true);
  };

  const openEditEditor = (product: Product) => {
    setForm(productToForm(product));
    setFormError('');
    setAddingCategory(false);
    setEditorOpen(true);
  };

  const handlePhotoFile = async (file: File | null | undefined) => {
    if (!file) return;
    setFormError('');
    setUploadingPhoto(true);
    try {
      const compressed = await compressImageToWebpBlob(file, form.sku || form.name || 'product');
      const fd = new FormData();
      fd.append('file', compressed.blob, compressed.suggestedFilename);

      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        credentials: 'same-origin',
        body: fd,
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        imageId?: string;
        url?: string;
        byteSize?: number;
        error?: string;
      };
      if (!res.ok || !data.imageId || !data.url) {
        setFormError(data.error || 'Image upload failed.');
        return;
      }

      URL.revokeObjectURL(compressed.previewUrl);
      setForm((prev) => ({
        ...prev,
        image: data.url ?? '',
        imageId: data.imageId ?? null,
        imageMeta: `${compressed.width}×${compressed.height} px • ${formatBytes(data.byteSize ?? compressed.sizeBytes)} WebP saved to D1`,
      }));
      showToast('success', `Photo uploaded (${formatBytes(data.byteSize ?? compressed.sizeBytes)}).`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to upload image.');
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddCategory = async () => {
    const cleanName = newCategoryName.trim();
    if (!cleanName) return;
    try {
      const res = await fetch('/api/admin/categories', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: cleanName }),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { category?: Category; error?: string };
      if (!res.ok || !data.category) {
        setFormError(data.error || 'Could not create category.');
        return;
      }
      setCategories((prev) =>
        prev.some((c) => c.slug === data.category!.slug) ? prev : [...prev, data.category!],
      );
      setForm((prev) => ({ ...prev, category: data.category!.slug }));
      setNewCategoryName('');
      setAddingCategory(false);
      showToast('success', `Added category “${data.category.name}”.`);
    } catch {
      setFormError('Network error creating category.');
    }
  };

  const handleSaveProduct = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError('');
    setSavingProduct(true);
    try {
      const payload = formToPayload(form);
      const isEdit = Boolean(form.originalSku);
      const url = isEdit
        ? `/api/admin/products/${encodeURIComponent(form.originalSku!)}`
        : '/api/admin/products';

      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { product?: Product; error?: string };
      if (!res.ok || !data.product) {
        setFormError(data.error || 'Could not save product.');
        return;
      }

      setProducts((prev) =>
        isEdit
          ? prev.map((p) => (p.sku === form.originalSku ? data.product! : p))
          : [data.product!, ...prev],
      );
      setEditorOpen(false);
      showToast('success', `Saved “${data.product.name}” — live for all buyers!`);
    } catch {
      setFormError('Network error saving product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (sku: string) => {
    try {
      const res = await fetch(`/api/admin/products/${encodeURIComponent(sku)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        showToast('error', data.error || 'Could not delete product.');
        return;
      }
      setProducts((prev) => prev.filter((p) => p.sku !== sku));
      setConfirmDeleteSku(null);
      showToast('success', `Deleted ${sku}.`);
    } catch {
      showToast('error', 'Network error deleting product.');
    }
  };

  const handleSaveSiteSettings = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanedNum = sanitizeWhatsappNumber(siteForm.whatsappNumber);
    if (siteForm.whatsappNumber.trim() && !cleanedNum) {
      showToast('error', 'Enter a valid WhatsApp number with country code (8–15 digits).');
      return;
    }
    setSavingSettings(true);
    try {
      const res = await fetch('/api/admin/site', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...siteForm, whatsappNumber: cleanedNum || siteForm.whatsappNumber }),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { site?: SiteConfig; error?: string };
      if (!res.ok || !data.site) {
        showToast('error', data.error || 'Could not save settings.');
        return;
      }
      setSiteForm(data.site);
      showToast('success', 'Business & WhatsApp settings updated live.');
    } catch {
      showToast('error', 'Network error saving settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(products, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'products-backup.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('success', 'Downloaded products-backup.json.');
  };

  /* ── Loading Gate ───────────────────────────────────────────────────── */
  if (auth.checking) {
    return (
      <div className="mx-auto max-w-md py-24 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-line border-t-brand" />
        <p className="mt-4 text-sm font-medium text-ink-muted">Verifying admin session…</p>
      </div>
    );
  }

  /* ── Unauthenticated Login / Verification Gate ──────────────────────── */
  if (!auth.authenticated) {
    return (
      <div className="mx-auto max-w-md py-10 sm:py-16">
        <div className="rounded-2xl border border-line bg-surface p-6 shadow-sm sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand text-white">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" aria-hidden="true">
              <rect x="4" y="10" width="16" height="10" rx="2" />
              <path strokeLinecap="round" d="M8 10V7a4 4 0 0 1 8 0v3" />
            </svg>
          </div>

          <h1 className="mt-4 font-serif text-3xl leading-tight font-normal text-ink">
            {mode === 'setup' ? 'Create First Admin Account' : 'Admin Sign In'}
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            {mode === 'setup'
              ? 'One-time verified setup using your Cloudflare ADMIN_SETUP_KEY secret.'
              : 'Restricted access — only the authorized store Gmail account can sign in to manage products.'}
          </p>

          {auth.backendError && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
              <strong className="block font-semibold">Backend not connected</strong>
              {auth.backendError}
            </div>
          )}

          {auth.setupRequired && !auth.setupEnabled && !auth.backendError && (
            <div className="mt-4 rounded-xl border border-line bg-canvas p-3.5 text-xs leading-relaxed text-ink-muted">
              <strong className="block font-semibold text-ink">No admin account exists yet</strong>
              Run <code className="rounded bg-surface px-1 py-0.5 font-mono text-[11px]">npm run hash:admin</code> to add the authorized admin Gmail hash to Cloudflare D1, then sign in below.
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700"
            >
              {authError}
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
            {mode === 'setup' && (
              <label className="block space-y-1 text-sm">
                <span className="font-semibold text-ink">Admin Setup Key</span>
                <input
                  type="password"
                  name="setupKey"
                  required
                  value={setupKey}
                  onChange={(e) => setSetupKey(e.target.value)}
                  placeholder="Enter ADMIN_SETUP_KEY secret…"
                  autoComplete="off"
                  spellCheck={false}
                  className="h-11 w-full rounded-md border border-line bg-canvas px-3.5 text-sm focus:border-brand focus:bg-surface focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
                />
              </label>
            )}

            <label className="block space-y-1 text-sm">
              <span className="font-semibold text-ink">Admin Email</span>
              <input
                type="email"
                name="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="Enter authorized admin Gmail…"
                autoComplete="email"
                spellCheck={false}
                className="h-11 w-full rounded-md border border-line bg-canvas px-3.5 text-sm focus:border-brand focus:bg-surface focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
              />
            </label>

            <label className="block space-y-1 text-sm">
              <span className="font-semibold text-ink">Password</span>
              <input
                type="password"
                name="password"
                required
                minLength={mode === 'setup' ? 10 : 1}
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder={mode === 'setup' ? 'Minimum 10 characters…' : 'Enter password…'}
                autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                className="h-11 w-full rounded-md border border-line bg-canvas px-3.5 text-sm focus:border-brand focus:bg-surface focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
              />
            </label>

            <button
              type="submit"
              disabled={authSubmitting || Boolean(auth.backendError)}
              className="venom-btn venom-btn-primary inline-flex h-11 w-full items-center justify-center rounded-full px-6 text-sm font-bold disabled:opacity-60"
            >
              {authSubmitting
                ? 'Verifying…'
                : mode === 'setup'
                  ? 'Create Admin & Sign In'
                  : 'Verify & Sign In'}
            </button>
          </form>

          {auth.setupRequired && auth.setupEnabled && (
            <button
              type="button"
              onClick={() => {
                setAuthError('');
                setMode((m) => (m === 'login' ? 'setup' : 'login'));
              }}
              className="mt-4 w-full text-center text-xs font-semibold text-brand hover:underline"
            >
              {mode === 'setup' ? 'Already created? Sign in' : 'First time? Run Admin Setup'}
            </button>
          )}

          <div className="mt-6 border-t border-line pt-4 text-center">
            <a href="/" className="text-xs font-semibold text-ink-muted hover:text-brand">
              ← Back to Buyer Catalog
            </a>
          </div>
        </div>
      </div>
    );
  }

  /* ── Verified Admin CRUD Studio ─────────────────────────────────────── */
  const sanitizedPreviewNum = sanitizeWhatsappNumber(siteForm.whatsappNumber);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 border-b border-line pb-6 lg:flex-row lg:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-whatsapp-soft px-3 py-1 text-[11px] font-bold tracking-wider text-whatsapp uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-whatsapp" />
              Verified Admin
            </span>
            <span className="font-mono text-xs text-ink-muted">{auth.email}</span>
          </div>
          <h1 className="mt-3 font-serif text-4xl font-normal text-ink sm:text-5xl">
            Product &amp; Rate Manager
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-ink-muted">
            All photos, MOQ, and ₹/INR rates saved here are stored in Cloudflare D1 and go live immediately for every buyer.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="/"
            className="venom-btn venom-btn-ghost inline-flex h-10 items-center rounded-full px-5 text-sm font-semibold"
          >
            View Storefront →
          </a>
          <button
            type="button"
            onClick={openAddEditor}
            className="venom-btn venom-btn-primary inline-flex h-10 items-center gap-1.5 rounded-full px-5 text-sm font-semibold"
          >
            + Add Product
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="venom-btn venom-btn-ghost inline-flex h-10 items-center rounded-full px-5 text-sm font-semibold"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border border-line bg-surface p-4">
          <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-ink-subtle uppercase">Total Items</span>
          <p className="mt-1 font-serif text-4xl leading-none text-ink tabular-nums">{countFmt.format(stats.total)}</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-ink-subtle uppercase">With Photo</span>
          <p className="mt-1 font-serif text-4xl leading-none text-ink tabular-nums">
            {countFmt.format(stats.withPhoto)}
            <span className="ml-1 font-mono text-xs font-normal text-ink-subtle">/ {countFmt.format(stats.total)}</span>
          </p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-ink-subtle uppercase">MOQ &amp; Price Set</span>
          <p className="mt-1 font-serif text-4xl leading-none text-ink tabular-nums">
            {countFmt.format(stats.withRateAndMoq)}
            <span className="ml-1 font-mono text-xs font-normal text-ink-subtle">/ {countFmt.format(stats.total)}</span>
          </p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-ink-subtle uppercase">Complete &amp; Live</span>
          <p className="mt-1 font-serif text-4xl leading-none text-whatsapp tabular-nums">
            {countFmt.format(stats.ready)}
            <span className="ml-1 font-mono text-xs font-normal text-ink-subtle">/ {countFmt.format(stats.total)}</span>
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line">
        <div className="flex items-center gap-1" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'products'}
            onClick={() => setTab('products')}
            className={`border-b-2 px-4 py-3 text-sm font-semibold ${
              tab === 'products' ? 'border-brand text-brand' : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            Products ({products.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'settings'}
            onClick={() => setTab('settings')}
            className={`border-b-2 px-4 py-3 text-sm font-semibold ${
              tab === 'settings' ? 'border-brand text-brand' : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            Business &amp; WhatsApp Settings
          </button>
        </div>
        <div className="pb-2">
          <button
            type="button"
            onClick={handleExportBackup}
            className="text-xs font-semibold text-ink-muted hover:text-brand hover:underline"
          >
            Export JSON Backup
          </button>
        </div>
      </div>

      {tab === 'products' ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              type="search"
              name="admin-search"
              autoComplete="off"
              spellCheck={false}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products or SKUs…"
              aria-label="Search admin products"
              className="h-10 w-full rounded-md border border-line bg-surface px-3.5 text-sm focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand sm:w-72"
            />
            <select
              name="statusFilter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'ready' | 'missing')}
              aria-label="Filter by completion status"
              className="h-10 rounded-md border border-line bg-surface px-3 text-sm font-medium text-ink focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
            >
              <option value="all">All statuses</option>
              <option value="ready">Complete (Photo + MOQ + Price)</option>
              <option value="missing">Needs details</option>
            </select>
          </div>

          {loadingData ? (
            <div className="rounded-2xl border border-line bg-surface p-12 text-center text-sm text-ink-muted">
              Loading products from D1…
            </div>
          ) : visibleProducts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-14 text-center">
              <p className="font-display text-lg font-bold text-ink">No matching products</p>
              <button
                type="button"
                onClick={openAddEditor}
                className="mt-4 inline-flex h-10 items-center rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
              >
                + Add Product
              </button>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-line bg-surface">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-line bg-canvas text-[11px] font-bold tracking-wider text-ink-subtle uppercase">
                      <th className="px-4 py-3.5">Item</th>
                      <th className="px-4 py-3.5">MOQ</th>
                      <th className="px-4 py-3.5">Rate (₹/INR)</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {visibleProducts.map((product) => {
                      const cat = categoryMap.get(product.category);
                      const comp = getProductCompleteness(product);
                      const icon = cat?.icon ?? resolveCategoryIcon(product.category);
                      return (
                        <tr key={product.sku} className="hover:bg-canvas/70">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <div className="h-14 w-11 shrink-0 overflow-hidden rounded-md border border-line bg-surface-muted">
                                {comp.hasPhoto ? (
                                  <img
                                    src={product.image}
                                    alt={product.name}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <GarmentSilhouette icon={icon} compact />
                                )}
                              </div>
                              <div>
                                <p className="font-display font-bold text-ink">{product.name}</p>
                                <p className="mt-0.5 text-xs text-ink-muted">
                                  <span className="font-mono font-semibold">{product.sku}</span>
                                  {' · '}
                                  {cat?.name ?? product.category}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {comp.hasMoq ? (
                              <span className="rounded border border-moq-border bg-moq-bg px-2 py-0.5 font-mono text-xs font-semibold text-moq-ink tabular-nums">
                                {formatMoq(product.moq, product.moqUnit)}
                              </span>
                            ) : (
                              <span className="text-xs text-ink-subtle">Not set</span>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-sm font-semibold text-ink tabular-nums">
                            {comp.hasPrice ? `${formatInr(product.priceInr)}/${product.priceUnit || 'pc'}` : 'Not set'}
                          </td>
                          <td className="px-4 py-3">
                            {comp.isReady ? (
                              <span className="inline-flex rounded-full bg-whatsapp-soft px-2.5 py-0.5 text-xs font-semibold text-whatsapp">
                                Live
                              </span>
                            ) : (
                              <div className="flex flex-wrap gap-1">
                                {comp.missing.map((item) => (
                                  <span
                                    key={item}
                                    className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
                                  >
                                    Needs {item}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditEditor(product)}
                                className="venom-btn venom-btn-primary inline-flex h-8 items-center rounded-full px-3.5 text-xs font-semibold"
                              >
                                {comp.isReady ? 'Edit' : 'Upload / Edit'}
                              </button>
                              <a
                                href={`/product/?sku=${encodeURIComponent(product.sku)}`}
                                className="venom-btn venom-btn-ghost inline-flex h-8 items-center rounded-full px-3 text-xs font-semibold"
                              >
                                View
                              </a>
                              {confirmDeleteSku === product.sku ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteProduct(product.sku)}
                                    className="inline-flex h-8 items-center rounded-lg bg-red-600 px-2.5 text-xs font-semibold text-white"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteSku(null)}
                                    className="inline-flex h-8 items-center rounded-lg border border-line px-2 text-xs text-ink-muted"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSku(product.sku)}
                                  className="inline-flex h-8 items-center rounded-lg border border-line px-2.5 text-xs font-medium text-red-700 hover:bg-red-50"
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
        <form
          onSubmit={handleSaveSiteSettings}
          className="grid gap-5 rounded-2xl border border-line bg-surface p-6 md:grid-cols-2"
        >
          <div className="md:col-span-2 border-b border-line pb-4">
            <h2 className="font-display text-lg font-bold text-ink">Business &amp; WhatsApp Settings</h2>
            <p className="text-xs text-ink-muted">
              Changes save directly to D1 and update buyer WhatsApp links immediately.
            </p>
          </div>

          <label className="block space-y-1.5 text-sm">
            <span className="font-semibold text-ink">Brand Name</span>
            <input
              type="text"
              value={siteForm.brandName}
              onChange={(e) => setSiteForm({ ...siteForm, brandName: e.target.value })}
              className="h-10 w-full rounded-xl border border-line bg-canvas px-3 focus:border-brand focus:bg-surface focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
            />
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="font-semibold text-ink">WhatsApp Number (with country code)</span>
            <input
              type="text"
              inputMode="numeric"
              value={siteForm.whatsappNumber}
              onChange={(e) => setSiteForm({ ...siteForm, whatsappNumber: e.target.value })}
              placeholder="919876543210"
              className="h-10 w-full rounded-xl border border-line bg-canvas px-3 font-mono text-sm focus:border-brand focus:bg-surface focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
            />
            <span className="block text-[11px] text-ink-subtle">
              {sanitizedPreviewNum ? `https://wa.me/${sanitizedPreviewNum}` : '8–15 digits including country code.'}
            </span>
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="font-semibold text-ink">Display Phone</span>
            <input
              type="text"
              value={siteForm.phoneDisplay}
              onChange={(e) => setSiteForm({ ...siteForm, phoneDisplay: e.target.value })}
              className="h-10 w-full rounded-xl border border-line bg-canvas px-3 focus:border-brand focus:bg-surface focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
            />
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="font-semibold text-ink">Business Email</span>
            <input
              type="email"
              value={siteForm.email}
              onChange={(e) => setSiteForm({ ...siteForm, email: e.target.value })}
              className="h-10 w-full rounded-xl border border-line bg-canvas px-3 focus:border-brand focus:bg-surface focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
            />
          </label>

          <label className="block space-y-1.5 text-sm md:col-span-2">
            <span className="font-semibold text-ink">Warehouse / Market Address</span>
            <input
              type="text"
              value={siteForm.address}
              onChange={(e) => setSiteForm({ ...siteForm, address: e.target.value })}
              className="h-10 w-full rounded-xl border border-line bg-canvas px-3 focus:border-brand focus:bg-surface focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
            />
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="font-semibold text-ink">Business Hours</span>
            <input
              type="text"
              value={siteForm.businessHours}
              onChange={(e) => setSiteForm({ ...siteForm, businessHours: e.target.value })}
              className="h-10 w-full rounded-xl border border-line bg-canvas px-3 focus:border-brand focus:bg-surface focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
            />
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="font-semibold text-ink">GSTIN</span>
            <input
              type="text"
              value={siteForm.gstin}
              onChange={(e) => setSiteForm({ ...siteForm, gstin: e.target.value })}
              className="h-10 w-full rounded-xl border border-line bg-canvas px-3 font-mono text-sm focus:border-brand focus:bg-surface focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
            />
          </label>

          <div className="md:col-span-2 flex justify-end border-t border-line pt-4">
            <button
              type="submit"
              disabled={savingSettings}
              className="venom-btn venom-btn-primary inline-flex h-11 items-center rounded-full px-7 text-sm font-semibold disabled:opacity-60"
            >
              {savingSettings ? 'Saving…' : 'Save Settings'}
            </button>
          </div>
        </form>
      )}

      {/* Product Editor Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overscroll-contain bg-[#0d131d]/70 p-4 backdrop-blur-sm sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="editor-title"
        >
          <div className="my-4 w-full max-w-5xl rounded-2xl border border-line bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-5 py-4 sm:px-6">
              <div>
                <h2 id="editor-title" className="font-display text-xl font-extrabold text-ink">
                  {form.originalSku ? `Edit Product — ${form.originalSku}` : 'Add Wholesale Product'}
                </h2>
                <p className="text-xs text-ink-muted">
                  Photos are compressed to WebP and stored securely in Cloudflare D1.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="Close editor"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink-muted hover:bg-surface-muted hover:text-ink"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="grid gap-6 p-5 sm:p-6 lg:grid-cols-12">
              <div className="min-w-0 space-y-4 lg:col-span-7">
                {formError && (
                  <div role="alert" aria-live="polite" className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-700">
                    {formError}
                  </div>
                )}

                <div>
                  <span className="block text-xs font-bold tracking-wider text-ink-subtle uppercase">
                    Product Photo (auto-compressed to WebP)
                  </span>
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragActive(false);
                      void handlePhotoFile(e.dataTransfer.files?.[0]);
                    }}
                    className={`mt-2 flex flex-col items-center justify-between gap-3 rounded-xl border-2 border-dashed p-5 text-center sm:flex-row sm:text-left ${
                      dragActive ? 'border-brand bg-brand-soft/60' : 'border-line-strong bg-canvas'
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handlePhotoFile(e.target.files?.[0])}
                      className="hidden"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-ink">
                        {uploadingPhoto
                          ? 'Compressing & uploading to D1…'
                          : form.image
                            ? 'Photo uploaded'
                            : 'Drag & drop garment photo here'}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {form.imageMeta || 'JPG, PNG, or WebP · max 10\u00a0MB source · magic-byte verified'}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={() => fileInputRef.current?.click()}
                        className="venom-btn venom-btn-primary inline-flex h-9 items-center rounded-full px-4 text-xs font-semibold disabled:opacity-60"
                      >
                        {form.image ? 'Replace Photo' : 'Choose Photo'}
                      </button>
                      {form.image && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({ ...prev, image: '', imageId: null, imageMeta: '' }))
                          }
                          className="inline-flex h-9 items-center rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1 text-sm sm:col-span-2">
                    <span className="font-semibold text-ink">Product Name *</span>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="h-10 w-full rounded-xl border border-line bg-canvas px-3 focus:border-brand focus:bg-surface focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
                    />
                  </label>

                  <label className="block space-y-1 text-sm">
                    <span className="font-semibold text-ink">SKU Code *</span>
                    <input
                      type="text"
                      required
                      value={form.sku}
                      onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })}
                      className="h-10 w-full rounded-xl border border-line bg-canvas px-3 font-mono text-sm focus:border-brand focus:bg-surface focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
                    />
                  </label>

                  <div className="space-y-1 text-sm">
                    <div className="flex items-center justify-between">
                      <label htmlFor="editor-category" className="font-semibold text-ink">Category *</label>
                      <button
                        type="button"
                        onClick={() => setAddingCategory((v) => !v)}
                        className="text-xs font-semibold text-brand hover:underline"
                      >
                        {addingCategory ? 'Cancel' : '+ New'}
                      </button>
                    </div>
                    {addingCategory ? (
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={newCategoryName}
                          onChange={(e) => setNewCategoryName(e.target.value)}
                          placeholder="Category name"
                          className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-canvas px-3 text-sm focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
                        />
                        <button
                          type="button"
                          onClick={() => void handleAddCategory()}
                          className="inline-flex h-10 shrink-0 items-center rounded-xl bg-brand px-3 text-xs font-semibold text-white"
                        >
                          Add
                        </button>
                      </div>
                    ) : (
                      <select
                        id="editor-category"
                        value={form.category}
                        onChange={(e) => setForm({ ...form, category: e.target.value })}
                        className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
                      >
                        {categories
                          .filter((c) => !c.parent)
                          .map((parent) => {
                            const children = categories.filter((c) => c.parent === parent.slug);
                            if (children.length === 0) {
                              return (
                                <option key={parent.slug} value={parent.slug}>
                                  {parent.name}
                                </option>
                              );
                            }
                            return (
                              <optgroup key={parent.slug} label={parent.name}>
                                {children.map((child) => (
                                  <option key={child.slug} value={child.slug}>
                                    {child.name}
                                  </option>
                                ))}
                              </optgroup>
                            );
                          })}
                      </select>
                    )}
                  </div>
                </div>

                <div className="grid gap-4 rounded-xl border border-line bg-canvas p-4 sm:grid-cols-2">
                  <div className="flex min-w-0 flex-col justify-between gap-1.5 text-sm">
                    <label htmlFor="editor-price" className="block leading-snug font-semibold text-ink">
                      Wholesale Price (₹/INR)
                    </label>
                    <div className="flex min-w-0 items-center gap-1.5">
                      <input
                        id="editor-price"
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="Rate in ₹"
                        value={form.priceInr}
                        onChange={(e) => setForm({ ...form, priceInr: e.target.value })}
                        className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 font-mono text-sm text-ink tabular-nums placeholder:text-ink-subtle focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
                      />
                      <select
                        aria-label="Price unit"
                        value={form.priceUnit}
                        onChange={(e) => setForm({ ...form, priceUnit: e.target.value })}
                        className="h-10 w-[76px] shrink-0 rounded-xl border border-line bg-surface px-2 text-xs font-medium text-ink focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
                      >
                        <option value="pc">/ pc</option>
                        <option value="set">/ set</option>
                        <option value="pack">/ pack</option>
                        <option value="dozen">/ doz</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex min-w-0 flex-col justify-between gap-1.5 text-sm">
                    <label htmlFor="editor-moq" className="block leading-snug font-semibold text-ink">
                      MOQ (Minimum Order Qty)
                    </label>
                    <div className="flex min-w-0 items-center gap-1.5">
                      <input
                        id="editor-moq"
                        type="number"
                        min="1"
                        step="1"
                        placeholder="Min qty"
                        value={form.moq}
                        onChange={(e) => setForm({ ...form, moq: e.target.value })}
                        className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 font-mono text-sm text-ink tabular-nums placeholder:text-ink-subtle focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
                      />
                      <select
                        aria-label="MOQ unit"
                        value={form.moqUnit}
                        onChange={(e) => setForm({ ...form, moqUnit: e.target.value })}
                        className="h-10 w-[76px] shrink-0 rounded-xl border border-line bg-surface px-2 text-xs font-medium text-ink focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
                      >
                        <option value="pcs">pcs</option>
                        <option value="sets">sets</option>
                        <option value="packs">packs</option>
                        <option value="dozen">dozen</option>
                      </select>
                    </div>
                  </div>

                  {previewLotValue !== null && (
                    <div className="sm:col-span-2 flex items-center justify-between border-t border-line pt-2.5 text-xs">
                      <span className="text-ink-muted">Auto-calculated MOQ lot value</span>
                      <span className="font-mono font-bold text-ink tabular-nums">
                        {formatInr(previewLotValue)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1 text-sm">
                    <span className="font-semibold text-ink">Pack Details</span>
                    <input
                      type="text"
                      value={form.packDetails}
                      onChange={(e) => setForm({ ...form, packDetails: e.target.value })}
                      className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
                    />
                  </label>
                  <label className="block space-y-1 text-sm">
                    <span className="font-semibold text-ink">Fabric / GSM</span>
                    <input
                      type="text"
                      value={form.fabric}
                      onChange={(e) => setForm({ ...form, fabric: e.target.value })}
                      className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
                    />
                  </label>
                  <label className="block space-y-1 text-sm">
                    <span className="font-semibold text-ink">Size Range</span>
                    <input
                      type="text"
                      value={form.sizes}
                      onChange={(e) => setForm({ ...form, sizes: e.target.value })}
                      className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
                    />
                  </label>
                  <label className="block space-y-1 text-sm">
                    <span className="font-semibold text-ink">Dispatch Window</span>
                    <input
                      type="text"
                      value={form.dispatch}
                      onChange={(e) => setForm({ ...form, dispatch: e.target.value })}
                      className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
                    />
                  </label>
                  <label className="block space-y-1 text-sm sm:col-span-2">
                    <span className="font-semibold text-ink">Colors (comma-separated)</span>
                    <input
                      type="text"
                      value={form.colorsText}
                      onChange={(e) => setForm({ ...form, colorsText: e.target.value })}
                      className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
                    />
                  </label>
                  <label className="block space-y-1 text-sm sm:col-span-2">
                    <span className="font-semibold text-ink">Description</span>
                    <textarea
                      rows={3}
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                      className="w-full rounded-xl border border-line bg-canvas p-3 text-sm focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
                    />
                  </label>
                </div>
              </div>

              <div className="flex min-w-0 flex-col lg:col-span-5">
                <div className="sticky top-6 rounded-2xl border border-line bg-canvas p-4">
                  <span className="mb-3 block text-[11px] font-bold tracking-[0.12em] text-ink-subtle uppercase">
                    Live Buyer Card Preview
                  </span>
                  <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-xs">
                    <div className="relative aspect-[4/5] w-full overflow-hidden border-b border-line bg-surface-muted">
                      {isSafeImageSrc(previewProduct.image) ? (
                        <img
                          src={previewProduct.image}
                          alt={previewProduct.name || 'Preview'}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <GarmentSilhouette
                          icon={previewCategory?.icon ?? resolveCategoryIcon(previewProduct.category)}
                          label="Photo pending"
                        />
                      )}
                      <span className="absolute top-3 left-3 rounded-md border border-line bg-surface/95 px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                        {previewProduct.sku || 'SKU-CODE'}
                      </span>
                    </div>
                    <div className="p-4">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold tracking-wider text-ink-subtle uppercase">
                        <span className="truncate">{previewCategory?.name ?? previewProduct.category}</span>
                        {previewProduct.sizes && (
                          <span className="font-mono text-[10px] font-medium text-ink-muted normal-case">
                            {previewProduct.sizes}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 font-display text-[15px] font-bold text-ink">
                        {previewProduct.name || 'Your Product Name'}
                      </h3>
                      <div className="mt-3.5 grid grid-cols-2 gap-2 rounded-lg border border-line bg-canvas p-2.5">
                        <div>
                          <span className="block text-[10px] font-semibold tracking-wider text-ink-subtle uppercase">
                            Rate (INR)
                          </span>
                          {hasValidPrice(previewProduct.priceInr) ? (
                            <span className="mt-0.5 block font-mono text-[15px] font-semibold text-ink tabular-nums">
                              {formatInr(previewProduct.priceInr)}
                              <span className="font-sans text-[11px] font-normal text-ink-muted">
                                /{previewProduct.priceUnit}
                              </span>
                            </span>
                          ) : (
                            <span className="mt-0.5 block text-xs font-semibold text-ink-muted">
                              On WhatsApp
                            </span>
                          )}
                        </div>
                        <div className="border-l border-line pl-2.5">
                          <span className="block text-[10px] font-semibold tracking-wider text-ink-subtle uppercase">
                            MOQ
                          </span>
                          {hasValidMoq(previewProduct.moq) ? (
                            <span className="mt-0.5 inline-flex items-center rounded border border-moq-border bg-moq-bg px-1.5 py-0.5 font-mono text-xs font-semibold text-moq-ink tabular-nums">
                              {formatMoq(previewProduct.moq, previewProduct.moqUnit)}
                            </span>
                          ) : (
                            <span className="mt-0.5 block text-xs font-semibold text-ink-muted">
                              On inquiry
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="mt-3 flex gap-2">
                        <span className="inline-flex h-9 flex-1 items-center justify-center rounded-lg bg-whatsapp text-xs font-semibold text-white">
                          WhatsApp
                        </span>
                        <span className="inline-flex h-9 items-center justify-center rounded-lg border border-line px-3 text-xs font-semibold text-ink">
                          Details
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-line pt-4 lg:col-span-12">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="venom-btn venom-btn-ghost inline-flex h-11 items-center rounded-full px-6 text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct || uploadingPhoto}
                  className="venom-btn venom-btn-primary inline-flex h-11 items-center rounded-full px-7 text-sm font-semibold disabled:opacity-60"
                >
                  {savingProduct ? 'Saving…' : form.originalSku ? 'Save Changes' : 'Publish Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-4 bottom-4 z-50 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg ${
            toast.kind === 'success' ? 'bg-brand' : 'bg-red-700'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
