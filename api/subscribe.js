module.exports = async function (req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const shop = req.body.shop;
  if (!shop) return res.status(400).json({ error: 'Shop URL missing' });

  const clientId = process.env.SHOPIFY_CLIENT_ID;
  const clientSecret = process.env.SHOPIFY_CLIENT_SECRET;
  const dbUrl = process.env.STORAGE_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const dbToken = process.env.STORAGE_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  const returnUrl = `https://${shop}/admin/apps`;

  try {
    let refreshToken = '';
    let accessToken = '';

    if (dbUrl && dbToken) {
      const dbRes = await fetch(`${dbUrl}/get/salebar_${shop}`, {
        headers: { Authorization: `Bearer ${dbToken}` }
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

    if (!accessToken) {
      return res.status(401).json({ error: 'Store ka token nahi mila, pehle app install karein' });
    }

    const query = `
      mutation AppSubscriptionCreate($name: String!, $lineItems: [AppSubscriptionLineItemInput!]!, $returnUrl: URL!, $test: Boolean, $trialDays: Int) {
        appSubscriptionCreate(name: $name, returnUrl: $returnUrl, lineItems: $lineItems, test: $test, trialDays: $trialDays) {
          userErrors { field message }
          confirmationUrl
          appSubscription { id }
        }
      }
    `;

    const variables = {
      name: "Salman Sale Bar Pro",
      returnUrl: returnUrl,
      test: true,
      trialDays: 7,
      lineItems: [{
        plan: {
          appRecurringPricingDetails: {
            price: { amount: 5.00, currencyCode: "USD" },
            interval: "EVERY_30_DAYS"
          }
        }
      }]
    };

    const gqlRes = await fetch(`https://${shop}/admin/api/2026-01/graphql.json`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': accessToken
      },
      body: JSON.stringify({ query, variables })
    });

    const result = await gqlRes.json();
    const subData = result.data?.appSubscriptionCreate;

    if (subData?.userErrors?.length > 0) {
      return res.status(400).json({ error: subData.userErrors[0].message });
    }

    if (subData?.confirmationUrl) {
      return res.status(200).json({ confirmationUrl: subData.confirmationUrl });
    }

    const errMsg = result.errors?.[0]?.message || JSON.stringify(result);
    return res.status(400).json({ error: errMsg });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
