const UNIT_ALIASES = {
  kg: 'kg',
  kgs: 'kg',
  kilogram: 'kg',
  kilograms: 'kg',
  kilo: 'kg',
  kilos: 'kg',
  g: 'g',
  gm: 'g',
  gms: 'g',
  gram: 'g',
  grams: 'g',
  litre: 'litre',
  litres: 'litre',
  liter: 'litre',
  liters: 'litre',
  ltr: 'litre',
  ltrs: 'litre',
  l: 'litre',
  ml: 'ml',
  millilitre: 'ml',
  millilitres: 'ml',
  milliliter: 'ml',
  milliliters: 'ml',
  packet: 'packet',
  packets: 'packet',
  pack: 'packet',
  packs: 'packet',
  pkt: 'packet',
  pkts: 'packet',
  pouch: 'pouch',
  pouches: 'pouch',
  bottle: 'bottle',
  bottles: 'bottle',
  btl: 'bottle',
  box: 'box',
  boxes: 'box',
  piece: 'piece',
  pieces: 'piece',
  pc: 'piece',
  pcs: 'piece',
  unit: 'piece',
  units: 'piece',
  quantity: 'piece',
  qty: 'piece',
  count: 'piece',
  item: 'piece',
  items: 'piece',
  nos: 'piece',
  no: 'piece',
  bag: 'bag',
  bags: 'bag',
  carton: 'carton',
  cartons: 'carton',
};

const NUMBER_WORDS = {
  half: 0.5,
  quarter: 0.25,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  hundred: 100,
  thousand: 1000,
  lakh: 100000,
  // Hindi
  ek: 1,
  do: 2,
  teen: 3,
  char: 4,
  paanch: 5,
  panch: 5,
  chhe: 6,
  che: 6,
  saat: 7,
  aath: 8,
  nau: 9,
  das: 10,
  gyarah: 11,
  barah: 12,
  pandrah: 15,
  bees: 20,
  pachas: 50,
  sau: 100,
  hazar: 1000,
  // Telugu
  okati: 1,
  rendu: 2,
  moodu: 3,
  nalugu: 4,
  aidu: 5,
  aaru: 6,
  yedu: 7,
  edu: 7,
  enimidi: 8,
  thommidi: 9,
  padi: 10,
  iravai: 20,
  yaabhai: 50,
  vanda: 100,
  nooru: 100,
  vela: 1000,
};

function parseSpokenQuantity(rawInput) {
  if (typeof rawInput === 'number' && Number.isFinite(rawInput)) {
    return rawInput;
  }
  if (!rawInput) return NaN;

  const str = String(rawInput).trim().toLowerCase();
  // Direct numeric match e.g. "100", "5.5", "100 l"
  const digitMatch = str.match(/(\d+(?:\.\d+)?)/);
  if (digitMatch) {
    const val = parseFloat(digitMatch[1]);
    if (Number.isFinite(val)) return val;
  }

  // Token-based word matching
  const words = str.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  let total = 0;
  let currentGroup = 0;
  let matchedAny = false;

  for (const w of words) {
    if (NUMBER_WORDS[w] !== undefined) {
      matchedAny = true;
      const num = NUMBER_WORDS[w];
      if (num === 100 || num === 1000 || num === 100000) {
        currentGroup = (currentGroup || 1) * num;
      } else {
        currentGroup += num;
      }
    }
  }
  total += currentGroup;

  return matchedAny && total > 0 ? total : NaN;
}

const SUPPORTED_UNITS = [
  'kg',
  'g',
  'litre',
  'ml',
  'packet',
  'pouch',
  'bottle',
  'box',
  'piece',
  'bag',
  'carton',
];

const CONTINUOUS_UNITS = new Set(['kg', 'g', 'litre', 'ml']);

function normalizeUnit(unit) {
  if (!unit || typeof unit !== 'string') return '';
  const cleaned = unit.trim().toLowerCase();
  return UNIT_ALIASES[cleaned] || cleaned;
}

function roundQuantity(value) {
  return Math.round(Number(value) * 1000) / 1000;
}

function isCountableUnit(unit) {
  const norm = normalizeUnit(unit);
  return !CONTINUOUS_UNITS.has(norm);
}

function convertQuantity(quantity, fromUnit, toUnit) {
  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty <= 0) {
    return {
      valid: false,
      error: 'Quantity must be a positive number.',
    };
  }

  const target = normalizeUnit(toUnit);
  const source = fromUnit ? normalizeUnit(fromUnit) : target;

  if (!target) {
    return {
      valid: false,
      error: 'Product unit is not configured.',
    };
  }

  if (!source || source === target) {
    if (isCountableUnit(target) && !Number.isInteger(qty)) {
      return {
        valid: false,
        error: `Quantity for ${target} must be a whole number (received ${qty}).`,
      };
    }
    return {
      valid: true,
      convertedQuantity: roundQuantity(qty),
      unit: target,
      conversionApplied: false,
    };
  }

  // Weight conversions
  if (source === 'g' && target === 'kg') {
    return {
      valid: true,
      convertedQuantity: roundQuantity(qty / 1000),
      unit: target,
      conversionApplied: true,
      note: `${qty} g converted to ${roundQuantity(qty / 1000)} kg`,
    };
  }
  if (source === 'kg' && target === 'g') {
    return {
      valid: true,
      convertedQuantity: roundQuantity(qty * 1000),
      unit: target,
      conversionApplied: true,
      note: `${qty} kg converted to ${roundQuantity(qty * 1000)} g`,
    };
  }

  // Volume conversions
  if (source === 'ml' && target === 'litre') {
    return {
      valid: true,
      convertedQuantity: roundQuantity(qty / 1000),
      unit: target,
      conversionApplied: true,
      note: `${qty} ml converted to ${roundQuantity(qty / 1000)} litre`,
    };
  }
  if (source === 'litre' && target === 'ml') {
    return {
      valid: true,
      convertedQuantity: roundQuantity(qty * 1000),
      unit: target,
      conversionApplied: true,
      note: `${qty} litre converted to ${roundQuantity(qty * 1000)} ml`,
    };
  }

  // Countable unit cross-compatibility (Kirana retail reality: piece, packet, unit, box, pouch)
  if (isCountableUnit(source) && isCountableUnit(target)) {
    return {
      valid: true,
      convertedQuantity: Math.round(qty),
      unit: target,
      conversionApplied: true,
      note: `${qty} ${source} tracked as ${Math.round(qty)} ${target}`,
    };
  }

  return {
    valid: false,
    error: `Unit mismatch: this product is tracked in "${target}", not "${source}".`,
  };
}

module.exports = {
  SUPPORTED_UNITS,
  normalizeUnit,
  roundQuantity,
  isCountableUnit,
  convertQuantity,
  parseSpokenQuantity,
};
