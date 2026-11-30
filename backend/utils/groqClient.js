const Groq = require('groq-sdk');

const rawApiKey = (process.env.GROQ_API_KEY || '').trim();
const isGroqConfigured = Boolean(
  rawApiKey &&
  !rawApiKey.includes('your_') &&
  !rawApiKey.includes('replace_') &&
  rawApiKey.length > 10
);

const groq = isGroqConfigured
  ? new Groq({
      apiKey: rawApiKey,
    })
  : null;

const PRIMARY_MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

const FALLBACK_MODELS = [
  PRIMARY_MODEL,
  'llama-3.1-8b-instant',
  'mixtral-8x7b-32768',
].filter((m, i, arr) => arr.indexOf(m) === i);

async function createGroqCompletionWithFallback(params) {
  if (!groq || !isGroqConfigured) {
    const unconfigErr = new Error('Groq API key is not configured on backend.');
    unconfigErr.code = 'GROQ_NOT_CONFIGURED';
    throw unconfigErr;
  }

  let lastRateErr = null;
  for (const candidateModel of FALLBACK_MODELS) {
    try {
      const completion = await groq.chat.completions.create({
        ...params,
        model: candidateModel,
      });
      return { completion, usedModel: candidateModel };
    } catch (groqErr) {
      const isRateLimit =
        groqErr.status === 429 ||
        groqErr.statusCode === 429 ||
        /rate\s*limit|quota|tpm|tpd/i.test(groqErr.message || '');
      if (isRateLimit) {
        lastRateErr = groqErr;
        continue;
      }
      throw groqErr;
    }
  }
  throw lastRateErr || new Error('All Groq fallback models exhausted.');
}

module.exports = {
  groq,
  isGroqConfigured,
  PRIMARY_MODEL,
  FALLBACK_MODELS,
  createGroqCompletionWithFallback,
};
