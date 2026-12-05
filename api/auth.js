module.exports = async function (req, res) {
  const shop = req.query.shop;
  if (!shop) return res.status(400).send('Shop URL missing hai');

  const clientId = process.env.SHOPIFY_CLIENT_ID;
  const redirectUri = `https://${req.headers.host}/api/callback`;
  const scopes = 'write_script_tags,read_script_tags';
  const authUrl = `https://${shop}/admin/oauth/authorize?client_id=${clientId}&scope=${scopes}&redirect_uri=${encodeURIComponent(redirectUri)}&grant_options[]=expiring`;

  res.redirect(authUrl);
};
