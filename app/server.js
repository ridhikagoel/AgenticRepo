require('dotenv').config();
const express = require('express');
const path = require('path');
const VedicCalc = require('./public/js/vedic-calc');
const { generateMonthlyHoroscope, generateYearlyHoroscope } = require('./predictions');

const app = express();
const HAS_API_KEY = !!(process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_API_KEY !== 'your_api_key_here');

app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ─── CHART CALCULATION ───────────────────────────────────────────────────────

app.post('/api/chart', (req, res) => {
  try {
    const { year, month, day, hour, minute, lat, lon, utcOffset } = req.body;
    const chart = VedicCalc.calculateVedicChart(
      +year, +month, +day, +hour, +minute, +lat, +lon, +utcOffset
    );
    res.json({ success: true, chart });
  } catch (e) {
    console.error(e);
    res.status(500).json({ success: false, error: e.message });
  }
});

// ─── BIRTH CHART ANALYSIS (Claude AI — requires API key) ────────────────────

app.post('/api/analysis', async (req, res) => {
  if (!HAS_API_KEY) {
    return res.json({ success: false, error: 'AI analysis requires an Anthropic API key. Add your key to the .env file to enable this feature.' });
  }
  try {
    const Anthropic = require('@anthropic-ai/sdk');
    const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const { chart, birthDetails } = req.body;
    const prompt = buildChartPrompt(chart, birthDetails);
    const msg = await anthropic.messages.create({
      model: 'claude-opus-4-6',
      max_tokens: 4096,
      messages: [{ role: 'user', content: prompt }],
    });
    res.json({ success: true, analysis: msg.content[0].text });
  } catch (e) {
    console.error(e);
    res.status(500).json({ success: false, error: e.message });
  }
});

// ─── MONTHLY HOROSCOPE (rule-based, no API key needed) ───────────────────────

app.post('/api/monthly', (req, res) => {
  try {
    const { moonSign, moonSignName, month, year } = req.body;
    const horoscope = generateMonthlyHoroscope(+moonSign, moonSignName, +month, +year);
    res.json({ success: true, horoscope });
  } catch (e) {
    console.error(e);
    res.status(500).json({ success: false, error: e.message });
  }
});

// ─── YEARLY HOROSCOPE (rule-based, no API key needed) ────────────────────────

app.post('/api/yearly', (req, res) => {
  try {
    const { moonSign, moonSignName, year } = req.body;
    const horoscope = generateYearlyHoroscope(+moonSign, moonSignName, +year);
    res.json({ success: true, horoscope });
  } catch (e) {
    console.error(e);
    res.status(500).json({ success: false, error: e.message });
  }
});

// ─── GEOCODING (OpenStreetMap Nominatim) ─────────────────────────────────────

app.get('/api/geocode', async (req, res) => {
  try {
    const { place } = req.query;
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(place)}&format=json&limit=5&addressdetails=1`;
    const resp = await fetch(url, { headers: { 'User-Agent': 'VedicAstrologyApp/1.0 (educational)' } });
    const data = await resp.json();
    if (!data.length) return res.json({ success: false, error: 'Place not found' });
    res.json({
      success: true,
      results: data.map(r => ({
        displayName: r.display_name,
        lat: parseFloat(r.lat),
        lon: parseFloat(r.lon),
        country: r.address?.country || '',
        city: r.address?.city || r.address?.town || r.address?.village || '',
      })),
    });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// ─── BUILD CLAUDE PROMPT FROM CHART DATA ─────────────────────────────────────

function buildChartPrompt(chart, birthDetails) {
  const { planets, ascendant, nakshatra, dasha, divisionalCharts, yogas, ayanamsha } = chart;

  const planetLines = Object.entries(planets)
    .map(([n, p]) => `  ${n.padEnd(10)} ${p.formatted.padEnd(20)} House ${p.house}   ${p.strength}`)
    .join('\n');

  const yogaLines = yogas.length
    ? yogas.map(y => `  • ${y.name} [${y.quality}]: ${y.desc}`).join('\n')
    : '  None detected (chart may have hidden yogas requiring deeper analysis)';

  const cd = dasha.dashas[0];
  const ca = cd?.antardashas?.[0];
  const cp = ca?.pratyantardashas?.[0];

  const d9lines = Object.entries(divisionalCharts.D9.planets)
    .map(([n, p]) => `${n}: ${p.sign} H${p.house}`).join(', ');

  const d10lines = Object.entries(divisionalCharts.D10.planets)
    .map(([n, p]) => `${n}: ${p.sign} H${p.house}`).join(', ');

  return `You are a highly experienced Vedic astrologer trained in Parashara, Jaimini, and classical Jyotish. Perform a deep, personalized birth chart analysis.

═══════════════════════════════════════════
BIRTH DETAILS
═══════════════════════════════════════════
Date:        ${birthDetails.date || `${chart.birthDetails?.year}/${chart.birthDetails?.month}/${chart.birthDetails?.day}`}
Time:        ${birthDetails.time || `${chart.birthDetails?.hour}:${String(chart.birthDetails?.minute).padStart(2,'0')}`}
Place:       ${birthDetails.place || 'As specified'}
Latitude:    ${chart.birthDetails?.lat}° | Longitude: ${chart.birthDetails?.lon}°
UTC Offset:  ${chart.birthDetails?.utcOffset}h
Ayanamsha:   Lahiri ${ayanamsha}°

═══════════════════════════════════════════
LAGNA & CORE INDICATORS
═══════════════════════════════════════════
Ascendant (Lagna):  ${ascendant.sign} ${ascendant.degree}° (Lord: ${ascendant.lord})
Moon Sign (Rashi):  ${planets.Moon.sign}
Sun Sign:           ${planets.Sun.sign}
Nakshatra:          ${nakshatra.name} Pada ${nakshatra.pada} (Lord: ${nakshatra.lord}, Deity: ${nakshatra.deity})

═══════════════════════════════════════════
PLANETARY POSITIONS (D1 — Sidereal/Vedic)
═══════════════════════════════════════════
${planetLines}

═══════════════════════════════════════════
KEY YOGAS
═══════════════════════════════════════════
${yogaLines}

═══════════════════════════════════════════
VIMSHOTTARI DASHA
═══════════════════════════════════════════
Current Mahadasha:       ${cd?.lord} (${cd?.start} → ${cd?.end})
Current Antardasha:      ${ca?.lord} (${ca?.start} → ${ca?.end})
Current Pratyantardasha: ${cp?.lord} (${cp?.start} → ${cp?.end})

Full Dasha Sequence:
${dasha.dashas.map(d => `  ${d.lord.padEnd(10)} ${d.start} → ${d.end}`).join('\n')}

═══════════════════════════════════════════
NAVAMSHA D9 (Marriage, Dharma, Soul)
═══════════════════════════════════════════
Ascendant: ${divisionalCharts.D9.ascendant.sign}
${d9lines}

═══════════════════════════════════════════
DASHAMAMSHA D10 (Career, Status)
═══════════════════════════════════════════
Ascendant: ${divisionalCharts.D10.ascendant.sign}
${d10lines}

═══════════════════════════════════════════

Please provide a comprehensive Vedic analysis covering the following sections in full detail:

## 1. Lagna Analysis & Core Personality
Analyze the ascendant, its lord, planets in the 1st house, and how the lagna lord is placed. Describe the native's fundamental nature, appearance, and life approach.

## 2. Career & Professional Life (D1 + D10)
Analyze the 10th house, its lord, D10 ascendant, planets influencing career, and current dasha support. What fields are suited? Timing of peak career periods.

## 3. Wealth & Financial Prosperity (D1 + D2)
2nd and 11th house analysis, Dhana yogas, Venus and Jupiter positions, Hora chart (D2) insights. Income streams and financial trajectory.

## 4. Marriage & Relationships (D1 + D9)
7th house analysis, 7th lord, Venus position, D9 ascendant and 7th house. Timing of marriage (if applicable), spouse characteristics, marital harmony.

## 5. Family, Children & Home (D1 + D7)
4th, 5th house analysis, Jupiter for children, D7 insights. Domestic happiness, parent relationships, children's prospects.

## 6. Health & Vitality
6th, 8th, 12th house analysis. Vulnerable areas, times requiring health attention, constitutional strength.

## 7. Spiritual Path & Moksha
9th, 12th house, Ketu position, nakshatra's spiritual significance. Dharmic calling and spiritual evolution.

## 8. Current Period Analysis (${cd?.lord}–${ca?.lord} Dasha)
Deep analysis of the current mahadasha and antardasha: what karma is activating, specific life events expected, timing of key changes.

## 9. Life Predictions 2025–2035
Year-by-year or dasha-period predictions covering career, relationships, wealth, and spiritual milestones.

## 10. Remedies & Recommendations
Specific mantras for the ascendant lord and dasha lord, gemstone recommendations (with cautions), charitable acts, fasting days, deity worship, and lifestyle adjustments.

Use specific house lordship analysis, aspects (drishti), conjunctions, and dasha results. Be precise and personalized — avoid generic interpretations. Apply classical Parashara principles throughout.`;
}

// ─── SERVER ──────────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🔮 Jyotish Astrology App running at http://localhost:${PORT}\n`);
});
