const crypto = require('crypto');

module.exports = async function (req, res) {
  if (req.method !== 'POST') return res.status(405).send('Method Not Allowed');

  const hmacHeader = req.headers['x-shopify-hmac-sha256'];
  const topic = req.headers['x-shopify-topic'];
  const shop = req.headers['x-shopify-shop-domain'];
  const clientSecret = process.env.SHOPIFY_CLIENT_SECRET;

  if (!hmacHeader || !clientSecret) return res.status(401).send('Unauthorized');

  try {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
    }
    const rawBody = Buffer.concat(chunks);

    const generatedHash = crypto.createHmac('sha256', clientSecret).update(rawBody).digest('base64');
    const isValid = crypto.timingSafeEqual(Buffer.from(generatedHash, 'utf8'), Buffer.from(hmacHeader, 'utf8'));

    if (!isValid) return res.status(401).send('Invalid HMAC');

    if (topic === 'app/uninstalled' && shop) {
      const dbUrl = process.env.STORAGE_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
      const dbToken = process.env.STORAGE_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
      if (dbUrl && dbToken) {
        await fetch(`${dbUrl}/del/salebar_${shop}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${dbToken}` }
        });
      }
    }

    return res.status(200).json({ received: true });
  } catch (err) {
    return res.status(401).send('Webhook Failed');
  }
};

module.exports.config = { api: { bodyParser: false } };
