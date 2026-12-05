module.exports = async function (req, res) {
  const { shop, code } = req.query;
  if (!shop || !code) return res.status(400).send('Shop ya code missing hai');

  const clientId = process.env.SHOPIFY_CLIENT_ID;
  const clientSecret = process.env.SHOPIFY_CLIENT_SECRET;

  try {
    const tokenRes = await fetch(`https://${shop}/admin/oauth/access_token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, code: code })
    });
    const data = await tokenRes.json();

    if (data.access_token) {
      if (process.env.STORAGE_REST_API_URL && process.env.STORAGE_REST_API_TOKEN) {
        await fetch(`${process.env.STORAGE_REST_API_URL}/set/salebar_${shop}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${process.env.STORAGE_REST_API_TOKEN}` },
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
