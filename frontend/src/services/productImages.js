/**
 * Centralized Product Image Resolver for StockSaathi
 * Ensures 100% visual consistency between Inventory, Billing POS, Cart, and POs.
 */

const LOCAL_PRODUCTS_MAP = [
  { keywords: ['ashwagandha', 'ayurved', 'churna', 'herbal'], path: '/products/ashwagandha.jpg' },
  { keywords: ['rice', 'basmati', 'chawal', 'biyyam'], path: '/products/basmati_rice.jpg' },
  { keywords: ['atta', 'aata', 'wheat', 'flour', 'godhumapindi', 'ashirvaad'], path: '/products/atta.jpg' },
  { keywords: ['oil', 'tel', 'noone', 'sunflower', 'freedom', 'fortune'], path: '/products/cooking_oil.jpg' },
  { keywords: ['salt', 'namak', 'uppu', 'tata salt'], path: '/products/tata_salt.jpg' },
  { keywords: ['dal', 'toor', 'pappu', 'kandi', 'pulses', 'organic tattva'], path: '/products/toor_dal.jpg' },
  { keywords: ['milk', 'doodh', 'paalu', 'taaza', 'amul'], path: '/products/amul_milk.jpg' },
  { keywords: ['biscuit', 'biscuits', 'parle', 'parle-g', 'cookie', 'cookies', 'good day'], path: '/products/parle_g.jpg' },
  { keywords: ['sugar', 'cheeni', 'panchadara', 'shakkar', 'madhur'], path: '/products/sugar.jpg' },
  { keywords: ['paneer', 'cheese', 'malai', 'heritage'], path: '/products/paneer.jpg' },
  { keywords: ['tea', 'chai', 'teapowder', 'tata tea', 'red label', 'beverage'], path: '/products/tata_tea.jpg' },
  { keywords: ['soap', 'sabun', 'dettol', 'bath', 'lifebuoy'], path: '/products/dettol_soap.jpg' },
  { keywords: ['shampoo', 'clinic', 'hair', 'head & shoulders'], path: '/products/shampoo.jpg' },
];

export function getProductImageUrl(product) {
  if (!product) return '/products/basmati_rice.jpg';
  
  // If product already has an image path or URL defined
  if (product.image && typeof product.image === 'string' && product.image.trim()) {
    return product.image;
  }
  if (product.imageUrl && typeof product.imageUrl === 'string' && product.imageUrl.trim()) {
    return product.imageUrl;
  }

  const nameLower = String(product.name || '').toLowerCase();
  const brandLower = String(product.brand || '').toLowerCase();
  const categoryLower = String(product.category || '').toLowerCase();
  const skuLower = String(product.sku || '').toLowerCase();
  const combined = `${nameLower} ${brandLower} ${categoryLower} ${skuLower}`;

  for (const item of LOCAL_PRODUCTS_MAP) {
    if (item.keywords.some((kw) => combined.includes(kw))) {
      return item.path;
    }
  }

  // Category based defaults
  if (categoryLower.includes('dairy')) return '/products/amul_milk.jpg';
  if (categoryLower.includes('snack')) return '/products/parle_g.jpg';
  if (categoryLower.includes('beverage')) return '/products/tata_tea.jpg';
  if (categoryLower.includes('personal') || categoryLower.includes('care')) return '/products/dettol_soap.jpg';
  if (categoryLower.includes('grocery') || categoryLower.includes('staple')) return '/products/basmati_rice.jpg';

  return '/products/basmati_rice.jpg';
}
