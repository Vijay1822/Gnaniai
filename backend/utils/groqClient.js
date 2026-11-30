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

const PRIMARY_MODEL = process.env.GROQ_MODEL || 'qwen/qwen3.8-27b';

const FALLBACK_MODELS = [
  PRIMARY_MODEL,
  'qwen/qwen3.8-27b',
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
  'mixtral-8x7b-32768',
].filter((m, i, arr) => arr.indexOf(m) === i && Boolean(m));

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
      const isRetryable =
        groqErr.status === 429 ||
        groqErr.status === 404 ||
        groqErr.statusCode === 429 ||
        groqErr.statusCode === 404 ||
        /model_not_found|does not exist|not have access|rate\s*limit|quota|tpm|tpd|429|404/i.test(
          groqErr.message || ''
        );
      if (isRetryable) {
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
