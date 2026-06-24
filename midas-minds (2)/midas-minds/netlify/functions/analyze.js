exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
      },
      body: '',
    };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    const { imageBase64, imageType } = JSON.parse(event.body);

    if (!imageBase64 || !imageType) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Missing image data' }) };
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return { statusCode: 500, body: JSON.stringify({ error: 'API key not configured' }) };
    }

    const systemPrompt = `You are a professional XAUUSD/Forex ICT & SMC analyst and TradingView Minds content writer.

Analyze the trading chart image and return structured output.

STRICT RULES:
- Never mention profits, TP hit, signal success, win/loss
- Banned words: amazing setup, boom, sniper entry, perfect entry, target reached, easy trade, guaranteed, moon, rekt, lambo
- No promotion of Telegram, Discord, YouTube, or any external service/channel
- Educational observations only — price action, structure, zones
- Professional and neutral tone
- Each post must be UNDER 400 characters

Return ONLY valid JSON, no markdown, no extra text:
{
  "analysis": "3-4 sentence ICT/SMC breakdown: market structure, BOS/CHOCH, liquidity sweeps, demand/supply zones, S&R, trend direction, price reactions.",
  "post": "Ready-to-post TradingView Minds caption. Educational. Under 400 chars.",
  "risk": 10,
  "safe": "Most conservative compliant version. Under 400 chars."
}`;

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 800,
        system: systemPrompt,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: imageType,
                  data: imageBase64,
                },
              },
              {
                type: 'text',
                text: 'Analyze this trading chart and return the JSON output.',
              },
            ],
          },
        ],
      }),
    });

    const data = await response.json();

    if (data.error) {
      return {
        statusCode: 500,
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify({ error: data.error.message }),
      };
    }

    const raw = data.content
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join('');

    const clean = raw.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(clean);

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
      body: JSON.stringify(parsed),
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({ error: err.message || 'Internal server error' }),
    };
  }
};
