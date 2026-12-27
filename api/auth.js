module.exports = async function (req, res) {
  const shop = req.query.shop;
  if (!shop) return res.status(400).send('Shop parameter missing hai (e.g. ?shop=myshopify.com)');

  const clientId = process.env.SHOPIFY_CLIENT_ID;
  const scopes = 'write_script_tags,read_script_tags';
  const redirectUri = `https://${req.headers.host}/api/callback`;

  const installUrl = `https://${shop}/admin/oauth/authorize?client_id=${clientId}&scope=${scopes}&redirect_uri=${encodeURIComponent(redirectUri)}`;

  return res.redirect(installUrl);
};
