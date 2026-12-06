module.exports = async function (req, res) {
  const { shop, code } = req.query;
  if (!shop || !code) return res.status(400).send('Shop ya code missing hai');

  const clientId = process.env.SHOPIFY_CLIENT_ID;
  const clientSecret = process.env.SHOPIFY_CLIENT_SECRET;
  const dbUrl = process.env.STORAGE_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const dbToken = process.env.STORAGE_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

  try {
    const tokenRes = await fetch(`https://${shop}/admin/oauth/access_token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code: code,
        expiring: 1
      })
    });
    const data = await tokenRes.json();

    if (data.access_token) {
      if (dbUrl && dbToken) {
        await fetch(`${dbUrl}/set/salebar_${shop}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${dbToken}` },
          body: JSON.stringify({ access_token: data.access_token, refresh_token: data.refresh_token || '' })
        });
      }
      return res.redirect(`https://${shop}/admin/apps`);
    }
    return res.status(400).json({ error: 'Token nahi mila', details: data });
  } catch (err) {
    return res.status(500).send('Error: ' + err.message);
  }
};
