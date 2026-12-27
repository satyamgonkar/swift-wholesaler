export type CategoryIcon = 'tshirt' | 'shirt' | 'trouser' | 'hoodie' | 'kurta' | 'garment';

export interface Category {
  slug: string;
  name: string;
  description: string;
  icon?: CategoryIcon;
  parent?: string | null;
}

export interface Product {
  sku: string;
  name: string;
  category: string;
  moq: number | null;
  moqUnit: string;
  priceInr: number | null;
  priceUnit: string;
  image: string;
  imageId?: string | null;
  packDetails?: string;
  fabric?: string;
  sizes?: string;
  colors?: string[];
  dispatch?: string;
  description?: string;
  tags?: string[];
  updatedAt?: string;
}

export interface SiteConfig {
  brandName: string;
  legalName: string;
  tagline: string;
  description: string;
  siteUrl: string;
  whatsappNumber: string;
  phoneDisplay: string;
  email: string;
  city: string;
  address: string;
  businessHours: string;
  gstin: string;
  currency: 'INR';
  isPlaceholderConfig?: boolean;
}

export type SortOption = 'default' | 'price-asc' | 'price-desc' | 'moq-asc' | 'name-asc';

export interface FilterCriteria {
  query?: string;
  category?: string;
  sort?: SortOption;
}

export interface ProductCompleteness {
  hasPhoto: boolean;
  hasMoq: boolean;
  hasPrice: boolean;
  isReady: boolean;
  missing: Array<'Photo' | 'MOQ' | 'Price'>;
}
