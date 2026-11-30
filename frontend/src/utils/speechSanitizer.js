/**
 * StockSaathi Speech Sanitization Pipeline
 * 
 * Transforms display text containing markdown, currency, and symbols into natural, clean speech.
 * Preserves words, order, quantities, product names, and punctuation without speaking formatting characters.
 */

export function prepareTextForSpeech(text) {
  if (!text || typeof text !== 'string') return '';

  let cleaned = text;

  // 1. Remove HTML tags if present
  cleaned = cleaned.replace(/<[^>]+>/g, ' ');

  // 2. Normalize currency symbols to natural spoken words
  // e.g. ₹250 or ₹ 250 or ₹2,500.50 -> "250 rupees"
  cleaned = cleaned.replace(/₹\s*([0-9,]+(?:\.[0-9]+)?)/g, (match, amount) => {
    const cleanNum = amount.replace(/,/g, '');
    return `${cleanNum} rupees`;
  });
  cleaned = cleaned.replace(/(?:rs\.?|inr)\s*([0-9,]+(?:\.[0-9]+)?)/gi, (match, amount) => {
    const cleanNum = amount.replace(/,/g, '');
    return `${cleanNum} rupees`;
  });
  cleaned = cleaned.replace(/₹/g, ' rupees ');

  // 3. Normalize common Kirana quantity units to natural spoken words
  cleaned = cleaned.replace(/(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilogram|kilograms)\b/gi, '$1 kilograms');
  cleaned = cleaned.replace(/(\d+(?:\.\d+)?)\s*(?:g|gm|gms|gram|grams)\b/gi, '$1 grams');
  cleaned = cleaned.replace(/(\d+(?:\.\d+)?)\s*(?:l|ltr|ltrs|litre|litres|liter|liters)\b/gi, '$1 litres');
  cleaned = cleaned.replace(/(\d+(?:\.\d+)?)\s*(?:ml|millilitre|millilitres)\b/gi, '$1 millilitres');
  cleaned = cleaned.replace(/(\d+(?:\.\d+)?)\s*(?:pkt|pkts|packet|packets)\b/gi, '$1 packets');
  cleaned = cleaned.replace(/(\d+(?:\.\d+)?)\s*(?:pc|pcs|piece|pieces)\b/gi, '$1 pieces');
  cleaned = cleaned.replace(/(\d+(?:\.\d+)?)\s*(?:btl|btls|bottle|bottles)\b/gi, '$1 bottles');
  cleaned = cleaned.replace(/(\d+(?:\.\d+)?)\s*(?:box|boxes)\b/gi, '$1 boxes');
  cleaned = cleaned.replace(/(\d+(?:\.\d+)?)\s*(?:bag|bags)\b/gi, '$1 bags');

  // 4. Clean Markdown links: [Link Text](https://example.com) -> "Link Text"
  cleaned = cleaned.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

  // 5. Clean Markdown code blocks and inline code
  cleaned = cleaned.replace(/```[\s\S]*?```/g, ' ');
  cleaned = cleaned.replace(/`([^`]+)`/g, '$1');

  // 6. Handle Markdown headings: # Heading -> "Heading."
  cleaned = cleaned.replace(/^#{1,6}\s+(.+)$/gm, '$1.');

  // 7. Handle Bullet points & numbered lists: "- Item" or "* Item" or "1. Item" -> "Item."
  cleaned = cleaned.replace(/^[\s]*[-*+]\s+(.+)$/gm, '$1.');
  cleaned = cleaned.replace(/^[\s]*\d+\.\s+(.+)$/gm, '$1.');

  // 8. Clean Markdown bold and italic markers: **text**, *text*, __text__, _text_
  cleaned = cleaned.replace(/\*\*([^*]+)\*\*/g, '$1');
  cleaned = cleaned.replace(/\*([^*]+)\*/g, '$1');
  cleaned = cleaned.replace(/__([^_]+)__/g, '$1');
  cleaned = cleaned.replace(/_([^_]+)_/g, '$1');

  // 9. Remove stray markdown formatting and table pipes
  cleaned = cleaned.replace(/[#*`_~|]/g, ' ');
  cleaned = cleaned.replace(/---+/g, ' ');

  // 10. Clean conversational emojis without stripping regular letters/digits/accents
  cleaned = cleaned.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '');

  // 11. Normalize duplicate punctuation (e.g. "..", "...", "??", "!!") into standard pauses
  cleaned = cleaned.replace(/\.{2,}/g, '. ');
  cleaned = cleaned.replace(/!{2,}/g, '! ');
  cleaned = cleaned.replace(/\?{2,}/g, '? ');

  // 12. Turn line breaks into clean sentence pauses, then collapse redundant spaces
  cleaned = cleaned.replace(/\r?\n+/g, '. ');
  cleaned = cleaned.replace(/\s+/g, ' ');
  cleaned = cleaned.replace(/(?:\.\s*)+/g, '. ');
  cleaned = cleaned.trim();

  return cleaned;
}
