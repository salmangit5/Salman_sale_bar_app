module.exports = async function (req, res) {
  const shop = req.query.shop || req.body?.shop;
  if (!shop) return res.status(400).json({ error: 'Shop URL missing' });

  const clientId = process.env.SHOPIFY_CLIENT_ID;
  const clientSecret = process.env.SHOPIFY_CLIENT_SECRET;

  try {
    let refreshToken = '';
    let accessToken = '';

    if (process.env.STORAGE_REST_API_URL && process.env.STORAGE_REST_API_TOKEN) {
      const dbRes = await fetch(`${process.env.STORAGE_REST_API_URL}/get/salebar_${shop}`, {
        headers: { Authorization: `Bearer ${process.env.STORAGE_REST_API_TOKEN}` }
      });
      const dbData = await dbRes.json();
      if (dbData && dbData.result) {
        const parsed = typeof dbData.result === 'string' ? JSON.parse(dbData.result) : dbData.result;
        refreshToken = parsed.refresh_token || '';
        accessToken = parsed.access_token || '';
      }
    }

    if (refreshToken) {
      const tokenRes = await fetch(`https://${shop}/admin/oauth/access_token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: 'refresh_token',
          refresh_token: refreshToken
        })
      });
      const tokenData = await tokenRes.json();
      if (tokenData.access_token) accessToken = tokenData.access_token;
    }

    // GET: Store ki website ke liye public JavaScript serve karein
    if (req.method === 'GET' && req.query.script === '1') {
      let barConfig = { text: '🔥 MEGA SALE: Get 20% OFF Today!', bg: '#ef4444', color: '#ffffff', active: false };
      if (process.env.STORAGE_REST_API_URL && process.env.STORAGE_REST_API_TOKEN) {
        const cfgRes = await fetch(`${process.env.STORAGE_REST_API_URL}/get/barcfg_${shop}`, {
          headers: { Authorization: `Bearer ${process.env.STORAGE_REST_API_TOKEN}` }
        });
        const cfgData = await cfgRes.json();
        if (cfgData && cfgData.result) {
          barConfig = typeof cfgData.result === 'string' ? JSON.parse(cfgData.result) : cfgData.result;
        }
      }
      res.setHeader('Content-Type', 'application/javascript');
      if (!barConfig.active) return res.status(200).send('// Bar inactive');
      return res.status(200).send(`
        (function(){
          if(document.getElementById('salman-sale-bar')) return;
          var b = document.createElement('div');
          b.id = 'salman-sale-bar';
          b.innerText = ${JSON.stringify(barConfig.text)};
          b.style.cssText = 'background:${barConfig.bg};color:${barConfig.color};text-align:center;padding:10px 14px;font-weight:bold;font-size:14px;width:100%;z-index:999999;position:relative;font-family:sans-serif;';
          document.body.insertBefore(b, document.body.firstChild);
        })();
      `);
    }

    const headers = {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': accessToken
    };
    const scriptSrc = `https://${req.headers.host}/api/bar?shop=${shop}&script=1`;

    // POST: Store par Sale Bar save aur publish karein
    if (req.method === 'POST') {
      const { text, bg, color } = req.body;
      if (process.env.STORAGE_REST_API_URL && process.env.STORAGE_REST_API_TOKEN) {
        await fetch(`${process.env.STORAGE_REST_API_URL}/set/barcfg_${shop}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${process.env.STORAGE_REST_API_TOKEN}` },
          body: JSON.stringify({ text, bg, color, active: true })
        });
      }

      const listRes = await fetch(`https://${shop}/admin/api/2026-01/script_tags.json`, { headers });
      const listData = await listRes.json();
      const exists = (listData.script_tags || []).some(s => s.src.includes('/api/bar'));

      if (!exists) {
        await fetch(`https://${shop}/admin/api/2026-01/script_tags.json`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ script_tag: { event: 'onload', src: scriptSrc } })
        });
      }
      return res.status(200).json({ success: true });
    }

    // DELETE: Store se Sale Bar hatayein
    if (req.method === 'DELETE') {
      if (process.env.STORAGE_REST_API_URL && process.env.STORAGE_REST_API_TOKEN) {
        await fetch(`${process.env.STORAGE_REST_API_URL}/set/barcfg_${shop}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${process.env.STORAGE_REST_API_TOKEN}` },
          body: JSON.stringify({ active: false })
        });
      }
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
