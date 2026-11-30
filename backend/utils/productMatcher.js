// Multilingual Kirana product alias dictionary (English / Hindi / Telugu)
const MULTILINGUAL_ALIAS_GROUPS = [
  ['atta', 'aata', 'wheat flour', 'gehu', 'gehu atta', 'godhumapindi', 'pindi', 'ashirvaad', 'aashirvaad'],
  ['rice', 'chawal', 'biyyam', 'basmati', 'sona masoori', 'bhat'],
  ['oil', 'tel', 'noone', 'nune', 'cooking oil', 'sunflower oil', 'groundnut oil', 'refined oil'],
  ['milk', 'doodh', 'dudh', 'paalu', 'palu', 'dairy milk'],
  ['sugar', 'cheeni', 'chini', 'shakkar', 'panchadara', 'chekkara'],
  ['salt', 'namak', 'uppu', 'iodized salt'],
  ['dal', 'daal', 'toor dal', 'pappu', 'kandi pappu', 'arhar dal', 'lentils'],
  ['biscuit', 'biscuits', 'biskut', 'cookies', 'parle', 'parle-g'],
  ['tea', 'chai', 'chaha', 'tea powder', 'tea leaves', 'chay patti'],
  ['soap', 'sabun', 'sabbu', 'bath soap', 'dettol'],
  ['detergent', 'washing powder', 'surf', 'surf excel', 'rin', 'tide'],
  ['bread', 'pav', 'double roti'],
  ['egg', 'eggs', 'anda', 'ande', 'guddu', 'gudlu'],
  ['onion', 'onions', 'pyaz', 'pyaaz', 'ullipaya', 'ullipayalu'],
  ['potato', 'potatoes', 'aloo', 'alu', 'bangaladumpa'],
  ['tomato', 'tomatoes', 'tamatar'],
  ['butter', 'makhan', 'venna'],
  ['ghee', 'neyyi', 'desi ghee'],
  ['curd', 'dahi', 'perugu', 'yogurt'],
];

const STOP_WORDS = new Set([
  'the',
  'of',
  'in',
  'to',
  'for',
  'a',
  'an',
  'and',
  'or',
  'with',
  'pack',
  'packet',
  'packets',
  'piece',
  'pieces',
  'kg',
  'g',
  'litre',
  'litres',
  'ml',
  'box',
  'bottle',
  'bag',
]);

function cleanText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWholePhrase(haystack, phrase) {
  if (!haystack || !phrase) return false;
  const regex = new RegExp(`(?:^|\\s)${escapeRegex(phrase)}(?:$|\\s)`, 'i');
  return regex.test(haystack);
}

function tokensEquivalent(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  if (a + 's' === b || b + 's' === a) return true;
  if (a + 'es' === b || b + 'es' === a) return true;
  // Tolerate minor spelling variants with identical prefix >= 5 chars (e.g. ashirvaad/aashirvaad)
  if (a.length >= 5 && b.length >= 5) {
    const minLen = Math.min(a.length, b.length);
    if (
      a.slice(0, minLen - 1) === b.slice(0, minLen - 1) &&
      Math.abs(a.length - b.length) <= 2
    ) {
      return true;
    }
  }
  return false;
}

function expandAliasTokens(query) {
  const cleaned = cleanText(query);
  const tokens = cleaned.split(' ').filter((t) => t && !STOP_WORDS.has(t));
  const expanded = new Set();

  for (const group of MULTILINGUAL_ALIAS_GROUPS) {
    const groupHit = group.some(
      (term) =>
        hasWholePhrase(cleaned, term) ||
        tokens.some((tok) => tokensEquivalent(tok, term))
    );
    if (groupHit) {
      group.forEach((term) => expanded.add(term));
    }
  }

  return Array.from(expanded);
}

function scoreProductMatch(product, query) {
  const q = cleanText(query);
  if (!q) return 0;

  const name = cleanText(product.name);
  const brand = cleanText(product.brand);
  const sku = cleanText(product.sku);
  const barcode = cleanText(product.barcode);
  const aliases = Array.isArray(product.aliases)
    ? product.aliases.map(cleanText).filter(Boolean)
    : [];

  if (name === q || sku === q || (barcode && barcode === q)) {
    return 100;
  }

  const fullLabel = `${brand} ${name}`.trim();
  if (fullLabel && fullLabel === q) {
    return 98;
  }

  if (aliases.includes(q)) {
    return 88;
  }

  // Whole-word phrase containment
  if (q.length >= 3 && hasWholePhrase(name, q)) {
    return 86;
  }
  if (name.length >= 3 && hasWholePhrase(q, name)) {
    return 84;
  }
  if (
    aliases.some(
      (a) => a.length >= 3 && (hasWholePhrase(a, q) || hasWholePhrase(q, a))
    )
  ) {
    return 80;
  }

  // Token-level matching: separate brand tokens from core product noun tokens
  const queryTokens = q
    .split(' ')
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  if (queryTokens.length === 0) return 0;

  const brandTokens = brand
    .split(' ')
    .filter((t) => t && !STOP_WORDS.has(t));
  const productNameTokens = name
    .split(' ')
    .filter((t) => t && !STOP_WORDS.has(t));
  const coreProductTokens = productNameTokens.filter(
    (t) => !brandTokens.some((bt) => tokensEquivalent(t, bt))
  );
  const effectiveCoreTokens =
    coreProductTokens.length > 0 ? coreProductTokens : productNameTokens;

  const aliasTokens = aliases
    .flatMap((a) => a.split(' '))
    .filter((t) => t && !STOP_WORDS.has(t) && !brandTokens.some((bt) => tokensEquivalent(t, bt)));

  let coreHits = 0;
  let allHits = 0;

  for (const qt of queryTokens) {
    const hitInCore =
      effectiveCoreTokens.some((pt) => tokensEquivalent(qt, pt)) ||
      aliasTokens.some((at) => tokensEquivalent(qt, at));
    const hitInBrand = brandTokens.some((bt) => tokensEquivalent(qt, bt));

    if (hitInCore) coreHits += 1;
    if (hitInCore || hitInBrand) allHits += 1;
  }

  // Never match solely on a shared brand token (e.g. "Colgate Toothpaste" != "Colgate Toothbrush")
  if (coreHits > 0) {
    const queryCoverage = allHits / queryTokens.length;
    const allTokensMatched =
      allHits === queryTokens.length || allHits === productNameTokens.length;
    if (queryCoverage >= 0.67 || allTokensMatched) {
      return 62 + Math.round(queryCoverage * 20);
    }
  }

  // Multilingual alias expansion (whole-word only)
  const expandedTerms = expandAliasTokens(q);
  if (expandedTerms.length > 0) {
    const haystack = `${name} ${aliases.join(' ')}`.trim();
    const aliasHit = expandedTerms.some((term) => hasWholePhrase(haystack, term));
    if (aliasHit) {
      return 65;
    }
  }

  return 0;
}

function findMatchingProducts(products, queryName) {
  const activeProducts = products.filter((p) => p.isActive !== false);
  const scored = activeProducts
    .map((product) => ({
      product,
      score: scoreProductMatch(product, queryName),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return {
      matchType: 'none',
      product: null,
      candidates: [],
    };
  }

  const top = scored[0];
  if (top.score >= 95) {
    const nearTies = scored.filter((s) => s.score >= 95);
    if (nearTies.length === 1) {
      return {
        matchType: 'exact',
        product: top.product,
        candidates: [top.product],
      };
    }
  }

  const closeMatches = scored.filter(
    (s) => s.score >= Math.max(60, top.score - 12)
  );

  if (closeMatches.length === 1) {
    return {
      matchType: 'single',
      product: closeMatches[0].product,
      candidates: [closeMatches[0].product],
    };
  }

  if (top.score >= 85 && scored[1].score < top.score - 15) {
    return {
      matchType: 'single',
      product: top.product,
      candidates: [top.product],
    };
  }

  return {
    matchType: 'ambiguous',
    product: null,
    candidates: closeMatches.slice(0, 5).map((c) => c.product),
  };
}

module.exports = {
  cleanText,
  expandAliasTokens,
  findMatchingProducts,
};
