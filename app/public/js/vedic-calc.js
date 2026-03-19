/**
 * Vedic Astrology Calculation Engine
 * Based on Jean Meeus "Astronomical Algorithms" 2nd Ed. & Paul Schlyter's methods
 * Implements: Lahiri Ayanamsha, Whole Sign Houses, Vimshottari Dasha, Divisional Charts
 * Accuracy: ~0.1° Sun/Moon, ~1° planets
 */

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.VedicCalc = factory();
  }
}(typeof window !== 'undefined' ? window : global, function () {
  'use strict';

  const RAD = Math.PI / 180;
  const DEG = 180 / Math.PI;

  // ─── UTILITIES ────────────────────────────────────────────────────────────────

  function norm360(a) { return ((a % 360) + 360) % 360; }
  function toR(d) { return d * RAD; }
  function toD(r) { return r * DEG; }

  // ─── JULIAN DAY NUMBER ────────────────────────────────────────────────────────

  function julianDay(year, month, day, hour, minute, utcOffset) {
    const ut = hour + minute / 60 - utcOffset;
    let y = year, m = month;
    if (m <= 2) { y--; m += 12; }
    const A = Math.floor(y / 100);
    const B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + ut / 24 + B - 1524.5;
  }

  function jdToDate(jd) {
    const z = Math.floor(jd + 0.5);
    let A = z < 2299161 ? z : (() => {
      const a = Math.floor((z - 1867216.25) / 36524.25);
      return z + 1 + a - Math.floor(a / 4);
    })();
    const B = A + 1524;
    const C = Math.floor((B - 122.1) / 365.25);
    const D = Math.floor(365.25 * C);
    const E = Math.floor((B - D) / 30.6001);
    const day = B - D - Math.floor(30.6001 * E);
    const month = E < 14 ? E - 1 : E - 13;
    const year = month > 2 ? C - 4716 : C - 4715;
    const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    return `${MONTHS[month - 1]} ${day}, ${year}`;
  }

  // ─── SUN POSITION (Meeus Ch.25 — accurate ~0.01°) ────────────────────────────

  function sunLongitude(jde) {
    const T = (jde - 2451545.0) / 36525, T2 = T * T;
    let L0 = norm360(280.46646 + 36000.76983 * T + 0.0003032 * T2);
    let M  = norm360(357.52911 + 35999.05029 * T - 0.0001537 * T2);
    const Mr = toR(M);
    const C = (1.914602 - 0.004817 * T - 0.000014 * T2) * Math.sin(Mr)
            + (0.019993 - 0.000101 * T) * Math.sin(2 * Mr)
            + 0.000289 * Math.sin(3 * Mr);
    const omega = 125.04 - 1934.136 * T;
    return norm360(L0 + C - 0.00569 - 0.00478 * Math.sin(toR(omega)));
  }

  // ─── MOON POSITION (Meeus Ch.47 abbreviated — accurate ~0.1°) ────────────────

  function moonLongitude(jde) {
    const T = (jde - 2451545.0) / 36525;
    const T2 = T * T, T3 = T2 * T, T4 = T3 * T;
    let Lp = norm360(218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841 - T4 / 65194000);
    let D  = norm360(297.8501921 + 445267.1114034  * T - 0.0018819 * T2 + T3 / 545868 - T4 / 113065000);
    let M  = norm360(357.5291092 + 35999.0502909   * T - 0.0001536 * T2 + T3 / 24490000);
    let Mp = norm360(134.9633964 + 477198.8675055  * T + 0.0087414 * T2 + T3 / 69699   - T4 / 14712000);
    let F  = norm360(93.2720950  + 483202.0175233  * T - 0.0036539 * T2 - T3 / 3526000 + T4 / 863310000);
    const A1 = norm360(119.75 + 131.849 * T);
    const A2 = norm360(53.09  + 479264.290 * T);
    const E = 1 - 0.002516 * T - 0.0000074 * T2;
    const [Dr,Mr2,Mpr,Fr,A1r,A2r,Lpr] = [D,M,Mp,F,A1,A2,Lp].map(toR);

    // Main longitude terms (Table 47.A, top 60 terms)
    const tL = [
      [0,0,1,0,6288774],[2,0,-1,0,1274027],[2,0,0,0,658314],[0,0,2,0,213618],
      [0,1,0,0,-185116*E],[0,0,0,2,-114332],[2,0,-2,0,58793],[2,-1,-1,0,57066*E],
      [2,0,1,0,53322],[2,-1,0,0,45758*E],[0,1,-1,0,-40923*E],[1,0,0,0,-34720],
      [0,1,1,0,-30383*E],[2,0,0,-2,15327],[0,0,1,2,-12528],[0,0,1,-2,10980],
      [4,0,-1,0,10675],[0,0,3,0,10034],[4,0,-2,0,8548],[2,1,-1,0,-7888*E],
      [2,1,0,0,-6766*E],[1,0,-1,0,-5163],[1,1,0,0,4987*E],[2,-1,1,0,4036*E],
      [2,0,2,0,3994],[4,0,0,0,3861],[2,0,-3,0,3665],[0,1,-2,0,-2689*E],
      [2,0,-1,2,-2602],[2,-1,-2,0,2390*E],[1,0,1,0,-2348],[2,-2,0,0,2236*E*E],
      [0,1,2,0,-2120*E],[0,2,0,0,-2069*E*E],[2,-2,-1,0,2048*E*E],[2,0,1,-2,-1773],
      [2,0,0,2,-1595],[4,-1,-1,0,1215*E],[0,0,2,2,-1110],[3,0,-1,0,-892],
      [2,1,1,0,-810*E],[4,-1,-2,0,759*E],[0,2,-1,0,-713*E*E],[2,2,-1,0,-700*E*E],
      [2,1,-2,0,691*E],[2,-1,0,-2,596*E],[4,0,1,0,549],[0,0,4,0,537],
      [4,-1,0,0,520*E],[1,0,-2,0,-487],[2,1,0,-2,-399*E],[0,0,2,-2,-381],
      [1,1,1,0,351*E],[3,0,-2,0,-340],[4,0,-3,0,330],[2,-1,2,0,327*E],
      [0,2,1,0,-323*E*E],[1,1,-1,0,299*E],[2,0,3,0,294],
    ];
    let SL = 0;
    for (const [d,m,mp,f,c] of tL) SL += c * Math.sin(d*Dr + m*Mr2 + mp*Mpr + f*Fr);
    SL += 3958*Math.sin(A1r) + 1962*Math.sin(Lpr - Fr) + 318*Math.sin(A2r);
    return norm360(Lp + SL / 1000000);
  }

  // ─── PLANETARY POSITIONS (Paul Schlyter orbital elements) ────────────────────

  function solveKepler(M, e) {
    let E = M + toD(e * Math.sin(toR(M)) * (1 + e * Math.cos(toR(M))));
    for (let i = 0; i < 10; i++) {
      const E0 = E;
      E = E0 - (E0 - toD(e * Math.sin(toR(E0))) - M) / (1 - e * Math.cos(toR(E0)));
      if (Math.abs(E - E0) < 1e-8) break;
    }
    return E;
  }

  function helioEcliptic(N, i, w, a, e, M) {
    const E = solveKepler(norm360(M), e);
    const xv = a * (Math.cos(toR(E)) - e);
    const yv = a * (Math.sqrt(1 - e * e) * Math.sin(toR(E)));
    const v = toD(Math.atan2(yv, xv));
    const r = Math.sqrt(xv * xv + yv * yv);
    const lonEcl = norm360(v + w);
    const [Nr, ir, ler] = [N, i, lonEcl].map(toR);
    const xe = r * (Math.cos(Nr)*Math.cos(ler) - Math.sin(Nr)*Math.sin(ler)*Math.cos(ir));
    const ye = r * (Math.sin(Nr)*Math.cos(ler) + Math.cos(Nr)*Math.sin(ler)*Math.cos(ir));
    const ze = r * (Math.sin(ler) * Math.sin(ir));
    return { xe, ye, ze, r, lonEcl };
  }

  function geoLon(planet, earth) {
    return norm360(toD(Math.atan2(planet.ye - earth.ye, planet.xe - earth.xe)));
  }

  function earthPos(d) {
    // Schlyter's Sun elements give Sun's GEOCENTRIC position.
    // Earth's heliocentric = −Sun geocentric → negate xe, ye.
    const h = helioEcliptic(0, 0,
      norm360(282.9404 + 4.70935e-5 * d), 1.0,
      0.016709 - 1.151e-9 * d,
      norm360(356.0470 + 0.9856002585 * d));
    return { ...h, xe: -h.xe, ye: -h.ye };
  }

  function mercuryPos(d) {
    const h = helioEcliptic(
      norm360(48.3313 + 3.24587e-5 * d), 7.0047 + 5e-8 * d,
      norm360(29.1241 + 1.01444e-5 * d), 0.387098,
      0.205635 + 5.59e-10 * d,
      norm360(168.6562 + 4.0923344368 * d));
    return { ...h, pertLon: 0.00077 * Math.sin(toR(norm360(237.22 + 0.5189 * d))) };
  }

  function venusPos(d) {
    return helioEcliptic(
      norm360(76.6799 + 2.46590e-5 * d), 3.3946 + 2.75e-8 * d,
      norm360(54.8910 + 1.38374e-5 * d), 0.723330,
      0.006773 - 1.302e-9 * d,
      norm360(48.0052 + 1.6021302244 * d));
  }

  function marsPos(d) {
    const h = helioEcliptic(
      norm360(49.5574 + 2.11081e-5 * d), 1.8497 - 1.78e-8 * d,
      norm360(286.5016 + 2.92961e-5 * d), 1.523688,
      0.093405 + 2.516e-9 * d,
      norm360(18.6021 + 0.5240207766 * d));
    const pert = 0.00705 * Math.cos(toR(norm360(0.985 * d - 49.5)))
               + 0.00607 * Math.cos(toR(norm360(0.985 * d - 325.5)));
    return { ...h, pertLon: pert };
  }

  function jupiterPos(d) {
    const Mj = norm360(19.8950 + 0.0830853001 * d);
    const Ms = norm360(316.9670 + 0.0334442282 * d);
    const h = helioEcliptic(
      norm360(100.4542 + 2.76854e-5 * d), 1.3030 - 1.557e-7 * d,
      norm360(273.8777 + 1.64505e-5 * d), 5.20256,
      0.048498 + 4.469e-9 * d, Mj);
    const pert = -0.332 * Math.sin(toR(2*Mj - 5*Ms - 67.6))
               - 0.056 * Math.sin(toR(2*Mj - 2*Ms + 21))
               + 0.042 * Math.sin(toR(3*Mj - 5*Ms + 21))
               - 0.036 * Math.sin(toR(Mj - 2*Ms))
               + 0.022 * Math.cos(toR(Mj - Ms))
               + 0.023 * Math.sin(toR(2*Mj - 3*Ms + 52))
               - 0.016 * Math.sin(toR(Mj - 5*Ms - 69));
    return { ...h, pertLon: pert };
  }

  function saturnPos(d) {
    const Mj = norm360(19.8950 + 0.0830853001 * d);
    const Ms = norm360(316.9670 + 0.0334442282 * d);
    const h = helioEcliptic(
      norm360(113.6634 + 2.38980e-5 * d), 2.4886 - 1.081e-7 * d,
      norm360(339.3939 + 2.97661e-5 * d), 9.55475,
      0.055546 - 9.499e-9 * d, Ms);
    const pert = +0.812 * Math.sin(toR(2*Mj - 5*Ms - 67.6))
               - 0.229 * Math.cos(toR(2*Mj - 4*Ms - 2))
               + 0.119 * Math.sin(toR(Mj - 2*Ms - 3))
               + 0.046 * Math.sin(toR(2*Mj - 6*Ms - 69))
               + 0.014 * Math.sin(toR(Mj - 3*Ms + 32));
    return { ...h, pertLon: pert };
  }

  // ─── RAHU / KETU (Mean Lunar Node) ───────────────────────────────────────────

  function rahuLongitude(jde) {
    const T = (jde - 2451545.0) / 36525;
    return norm360(125.04455 - 1934.136261 * T + 0.0020708 * T * T);
  }

  // ─── LAHIRI AYANAMSHA ─────────────────────────────────────────────────────────

  function lahiriAyanamsha(jde) {
    // IAU standard Lahiri (Chitrapaksha) ayanamsha
    const T = (jde - 2451545.0) / 36525;
    return 23.85 + (50.2388475 / 3600) * T * 100;
  }

  // ─── ASCENDANT (LAGNA) ────────────────────────────────────────────────────────

  function ascendantLongitude(jde, lat, lon) {
    const T = (jde - 2451545.0) / 36525;
    let GMST = norm360(280.46061837 + 360.98564736629 * (jde - 2451545.0)
              + 0.000387933 * T * T - T * T * T / 38710000);
    const LST = norm360(GMST + lon);
    const eps = 23.439291111 - 0.013004167 * T;
    const [LSTr, latr, epsr] = [LST, lat, eps].map(toR);
    const y = -Math.cos(LSTr);
    const x = Math.sin(LSTr) * Math.cos(epsr) + Math.tan(latr) * Math.sin(epsr);
    let asc = norm360(toD(Math.atan2(y, x)));
    // Quadrant correction
    if (asc < LST) asc += 180;
    if (asc - LST > 180) asc -= 180;
    return norm360(asc);
  }

  // ─── COMPILE ALL PLANETS ──────────────────────────────────────────────────────

  function getAllPlanets(jde, lat, lon) {
    const d = jde - 2451545.0;
    const earth = earthPos(d);
    const aya   = lahiriAyanamsha(jde);
    const sid   = (trop) => norm360(trop - aya);

    const sunLon  = sunLongitude(jde);
    const moonLon = moonLongitude(jde);
    const rahuLon = rahuLongitude(jde);

    const merc = mercuryPos(d);
    const ven  = venusPos(d);
    const mars = marsPos(d);
    const jup  = jupiterPos(d);
    const sat  = saturnPos(d);

    const planets = {
      Sun:     { trop: sunLon,                           sid: sid(sunLon) },
      Moon:    { trop: moonLon,                          sid: sid(moonLon) },
      Mercury: { trop: norm360(geoLon(merc, earth) + (merc.pertLon||0)), sid: 0 },
      Venus:   { trop: norm360(geoLon(ven,  earth)),     sid: 0 },
      Mars:    { trop: norm360(geoLon(mars, earth) + (mars.pertLon||0)), sid: 0 },
      Jupiter: { trop: norm360(geoLon(jup,  earth) + (jup.pertLon||0)),  sid: 0 },
      Saturn:  { trop: norm360(geoLon(sat,  earth) + (sat.pertLon||0)),  sid: 0 },
      Rahu:    { trop: rahuLon,                          sid: 0 },
      Ketu:    { trop: norm360(rahuLon + 180),           sid: 0 },
    };

    for (const [k, v] of Object.entries(planets)) {
      if (v.sid === 0 && k !== 'Sun' && k !== 'Moon') v.sid = sid(v.trop);
    }

    const tropAsc = ascendantLongitude(jde, lat, lon);
    const sidAsc  = sid(tropAsc);

    return { planets, ascendant: sidAsc, ayanamsha: aya };
  }

  // ─── SIGNS & HOUSES ──────────────────────────────────────────────────────────

  const SIGNS = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo',
                 'Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
  const SIGN_ABBR = ['Ar','Ta','Ge','Ca','Le','Vi','Li','Sc','Sa','Cp','Aq','Pi'];
  const SIGN_LORDS = ['Mars','Venus','Mercury','Moon','Sun','Mercury',
                      'Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'];
  const SIGN_SYMBOLS = ['♈','♉','♊','♋','♌','♍','♎','♏','♐','♑','♒','♓'];

  function getSign(lon) { return Math.floor(norm360(lon) / 30); }
  function getDegInSign(lon) { return norm360(lon) % 30; }

  function formatDeg(lon) {
    const s = getSign(lon), d = getDegInSign(lon);
    const deg = Math.floor(d), min = Math.floor((d % 1) * 60);
    return `${SIGNS[s]} ${deg}°${min}'`;
  }

  function getHouseWhole(planLon, ascLon) {
    return ((getSign(planLon) - getSign(ascLon) + 12) % 12) + 1;
  }

  // ─── NAKSHATRAS ───────────────────────────────────────────────────────────────

  const NAKSHATRAS = [
    { name:'Ashwini',          lord:'Ketu',    symbol:'Horse Head',   deity:'Ashwini Kumaras' },
    { name:'Bharani',          lord:'Venus',   symbol:'Yoni',         deity:'Yama' },
    { name:'Krittika',         lord:'Sun',     symbol:'Razor/Flame',  deity:'Agni' },
    { name:'Rohini',           lord:'Moon',    symbol:'Chariot',      deity:'Brahma/Prajapati' },
    { name:'Mrigashira',       lord:'Mars',    symbol:'Deer Head',    deity:'Soma' },
    { name:'Ardra',            lord:'Rahu',    symbol:'Teardrop',     deity:'Rudra' },
    { name:'Punarvasu',        lord:'Jupiter', symbol:'Quiver',       deity:'Aditi' },
    { name:'Pushya',           lord:'Saturn',  symbol:'Flower',       deity:'Brihaspati' },
    { name:'Ashlesha',         lord:'Mercury', symbol:'Serpent',      deity:'Sarpas' },
    { name:'Magha',            lord:'Ketu',    symbol:'Palanquin',    deity:'Pitris' },
    { name:'Purva Phalguni',   lord:'Venus',   symbol:'Hammock',      deity:'Bhaga' },
    { name:'Uttara Phalguni',  lord:'Sun',     symbol:'Bed',          deity:'Aryaman' },
    { name:'Hasta',            lord:'Moon',    symbol:'Hand',         deity:'Savitar' },
    { name:'Chitra',           lord:'Mars',    symbol:'Pearl',        deity:'Vishvakarman' },
    { name:'Swati',            lord:'Rahu',    symbol:'Coral',        deity:'Vayu' },
    { name:'Vishakha',         lord:'Jupiter', symbol:'Triumphal Arch',deity:'Indra-Agni' },
    { name:'Anuradha',         lord:'Saturn',  symbol:'Lotus',        deity:'Mitra' },
    { name:'Jyeshtha',         lord:'Mercury', symbol:'Earring',      deity:'Indra' },
    { name:'Moola',            lord:'Ketu',    symbol:'Tied Roots',   deity:'Nirriti' },
    { name:'Purva Ashadha',    lord:'Venus',   symbol:'Elephant Tusk',deity:'Apas' },
    { name:'Uttara Ashadha',   lord:'Sun',     symbol:'Elephant Tusk',deity:'Vishvedevas' },
    { name:'Shravana',         lord:'Moon',    symbol:'Ear/Trident',  deity:'Vishnu' },
    { name:'Dhanishtha',       lord:'Mars',    symbol:'Drum',         deity:'Ashta Vasus' },
    { name:'Shatabhisha',      lord:'Rahu',    symbol:'Empty Circle', deity:'Varuna' },
    { name:'Purva Bhadrapada', lord:'Jupiter', symbol:'Sword',        deity:'Aja Ekapada' },
    { name:'Uttara Bhadrapada',lord:'Saturn',  symbol:'Snake',        deity:'Ahir Budhnya' },
    { name:'Revati',           lord:'Mercury', symbol:'Fish/Drum',    deity:'Pushan' },
  ];

  function getNakshatra(moonLon) {
    const deg = norm360(moonLon);
    const size = 360 / 27;
    const idx = Math.floor(deg / size);
    const frac = (deg % size) / size;
    return {
      index: idx,
      name: NAKSHATRAS[idx].name,
      lord: NAKSHATRAS[idx].lord,
      symbol: NAKSHATRAS[idx].symbol,
      deity: NAKSHATRAS[idx].deity,
      pada: Math.floor(frac * 4) + 1,
      fraction: frac,
      degreeInNakshatra: (deg % size).toFixed(2),
    };
  }

  // ─── VIMSHOTTARI DASHA ───────────────────────────────────────────────────────

  const DASHA_SEQ   = ['Ketu','Venus','Sun','Moon','Mars','Rahu','Jupiter','Saturn','Mercury'];
  const DASHA_YEARS = { Ketu:7, Venus:20, Sun:6, Moon:10, Mars:7, Rahu:18, Jupiter:16, Saturn:19, Mercury:17 };
  const TOTAL_YEARS = 120;

  function vimshottariDasha(moonLon, birthJD) {
    const nak  = getNakshatra(moonLon);
    const lordIdx = DASHA_SEQ.indexOf(nak.lord);
    const currentDashaYrs = DASHA_YEARS[nak.lord];
    const elapsed  = nak.fraction * currentDashaYrs;
    const remaining = currentDashaYrs - elapsed;

    const dashas = [];
    let offset = -elapsed;

    for (let i = 0; i < 9; i++) {
      const idx   = (lordIdx + i) % 9;
      const lord  = DASHA_SEQ[idx];
      // Use full dasha duration so endJD = startJD + fullYears = birthJD + remaining ✓
      const years = DASHA_YEARS[lord];
      const startJD = birthJD + offset * 365.25;
      const endJD   = startJD + years * 365.25;

      const antardashas = [];
      let adOff = 0;
      for (let j = 0; j < 9; j++) {
        const adIdx   = (idx + j) % 9;
        const adLord  = DASHA_SEQ[adIdx];
        const adYears = (years * DASHA_YEARS[adLord]) / TOTAL_YEARS;
        const adStart = startJD + adOff * 365.25;
        const adEnd   = adStart + adYears * 365.25;

        const pratyantardashas = [];
        let pdOff = 0;
        for (let k = 0; k < 9; k++) {
          const pdIdx   = (adIdx + k) % 9;
          const pdLord  = DASHA_SEQ[pdIdx];
          const pdYears = (adYears * DASHA_YEARS[pdLord]) / TOTAL_YEARS;
          pratyantardashas.push({
            lord: pdLord,
            startJD: adStart + pdOff * 365.25,
            endJD:   adStart + (pdOff + pdYears) * 365.25,
            start: jdToDate(adStart + pdOff * 365.25),
            end:   jdToDate(adStart + (pdOff + pdYears) * 365.25),
          });
          pdOff += pdYears;
        }

        antardashas.push({ lord: adLord, startJD: adStart, endJD: adEnd,
          start: jdToDate(adStart), end: jdToDate(adEnd), years: adYears, pratyantardashas });
        adOff += adYears;
      }

      dashas.push({ lord, years, startJD, endJD,
        start: jdToDate(startJD), end: jdToDate(endJD), antardashas });
      offset += years;
    }

    return { dashas, nakLord: nak.lord };
  }

  // ─── DIVISIONAL CHARTS ───────────────────────────────────────────────────────

  function navamshaLon(lon) {
    const sign = getSign(lon);
    const deg  = getDegInSign(lon);
    const n    = Math.floor(deg / (10 / 3)); // navamsha 0-8
    const startSign = [0, 9, 6, 3][sign % 4]; // Ar, Cp, Li, Ca
    return norm360(((startSign + n) % 12) * 30 + (deg - n * (10 / 3)) * 9);
  }

  function horaLon(lon) {
    const sign = getSign(lon);
    const deg  = getDegInSign(lon);
    // Odd signs (Ar,Ge,Le,Li,Sa,Aq = 0,2,4,6,8,10): first15°=Sun(Leo=4), second15°=Moon(Ca=3)
    // Even signs: first15°=Moon, second15°=Sun
    const oddSign = sign % 2 === 0;
    const first   = deg < 15;
    const sunSign = 4 * 30, moonSign = 3 * 30;
    return first ? (oddSign ? sunSign + deg * 2 : moonSign + deg * 2)
                 : (oddSign ? moonSign + (deg-15)*2 : sunSign + (deg-15)*2);
  }

  function divisionalLon(lon, n) {
    const sign  = getSign(lon);
    const deg   = getDegInSign(lon);
    const total = sign * n * 30 + deg * n;
    return norm360(total);
  }

  function buildDivisional(planets, asc, transformer) {
    const result = { ascendant: transformer(asc), planets: {} };
    for (const [k, v] of Object.entries(planets)) {
      result.planets[k] = norm360(transformer(v.sid));
    }
    return result;
  }

  // ─── PLANET STRENGTHS ────────────────────────────────────────────────────────

  const EXALT = { Sun:{s:0,d:10}, Moon:{s:1,d:3}, Mars:{s:9,d:28}, Mercury:{s:5,d:15},
                  Jupiter:{s:3,d:5}, Venus:{s:11,d:27}, Saturn:{s:6,d:20} };
  const DEBIL = { Sun:{s:6}, Moon:{s:7}, Mars:{s:3}, Mercury:{s:11},
                  Jupiter:{s:9}, Venus:{s:5}, Saturn:{s:0} };
  const OWN   = { Sun:[4], Moon:[3], Mars:[0,7], Mercury:[2,5],
                  Jupiter:[8,11], Venus:[1,6], Saturn:[9,10] };
  const MULATRIKONA = { Sun:{s:4,from:0,to:20}, Moon:{s:1,from:3,to:30},
    Mars:{s:0,from:0,to:12}, Mercury:{s:2,from:15,to:20},
    Jupiter:{s:8,from:0,to:10}, Venus:{s:6,from:0,to:15}, Saturn:{s:9,from:0,to:20} };

  function planetStrength(name, sidLon) {
    const s = getSign(sidLon), d = getDegInSign(sidLon);
    if (EXALT[name] && EXALT[name].s === s) {
      return Math.abs(d - EXALT[name].d) < 1 ? 'Deep Exaltation' : 'Exalted';
    }
    if (DEBIL[name] && DEBIL[name].s === s) return 'Debilitated';
    if (OWN[name] && OWN[name].includes(s)) {
      const mt = MULATRIKONA[name];
      if (mt && mt.s === s && d >= mt.from && d < mt.to) return 'Moolatrikona';
      return 'Own Sign';
    }
    if ([0,3,6,9].includes(s)) return 'Neutral (Kendra)';
    return 'Neutral';
  }

  // ─── YOGAS ───────────────────────────────────────────────────────────────────

  function detectYogas(planets, asc) {
    const yogas = [];
    const house = (p) => getHouseWhole(planets[p].sid, asc);
    const sign  = (p) => getSign(planets[p].sid);
    const str   = (p) => planetStrength(p, planets[p].sid);
    const isStrong = (p) => ['Exalted','Deep Exaltation','Moolatrikona','Own Sign'].includes(str(p));
    const isKendra = (h) => [1,4,7,10].includes(h);

    // Gajakesari
    const moonH = house('Moon'), jupH = house('Jupiter');
    if ([1,4,7,10].includes(((jupH - moonH + 12) % 12) + 1) || jupH === moonH) {
      yogas.push({ name:'Gajakesari Yoga', quality:'Raja/Dhana', desc:'Jupiter in kendra from Moon — elephant-like intelligence, fame, prosperity and generosity.' });
    }

    // Pancha Mahapurusha Yogas
    const pp = [
      ['Mars','Ruchaka','warrior spirit, courage, military, athleticism, strong physique'],
      ['Mercury','Bhadra','sharp intellect, eloquence, writing, commerce, wisdom'],
      ['Jupiter','Hamsa','wisdom, dharma, spirituality, teaching, philosophy'],
      ['Venus','Malavya','beauty, arts, luxury, comforts, sensual pleasures'],
      ['Saturn','Shasha','discipline, authority, leadership, mass following'],
    ];
    for (const [planet, yoga, desc] of pp) {
      if (isKendra(house(planet)) && isStrong(planet)) {
        yogas.push({ name:`${yoga} Yoga`, quality:'Pancha Mahapurusha', desc:`${planet} strong in kendra — ${desc}.` });
      }
    }

    // Budha-Aditya
    if (sign('Sun') === sign('Mercury')) {
      yogas.push({ name:'Budha-Aditya Yoga', quality:'Dhana/Raja', desc:'Sun + Mercury conjunct — sharp intelligence, government connections, success in intellect-driven careers.' });
    }

    // Chandra-Mangala
    if (sign('Moon') === sign('Mars')) {
      yogas.push({ name:'Chandra-Mangala Yoga', quality:'Dhana', desc:'Moon + Mars conjunct — financial gains, real estate, courage, bold emotional life.' });
    }

    // Adhi Yoga (benefics in 6,7,8 from Moon)
    const moonSign = sign('Moon');
    const benefics = ['Mercury','Jupiter','Venus'];
    const beneficHouses = benefics.map(p => ((sign(p) - moonSign + 12) % 12) + 1);
    if (beneficHouses.every(h => [6,7,8].includes(h))) {
      yogas.push({ name:'Adhi Yoga', quality:'Raja', desc:'Mercury, Jupiter, Venus in 6th/7th/8th from Moon — ministerial status, leadership, wealth.' });
    }

    // Vesi Yoga (planets in 2nd from Sun)
    const sunSign = sign('Sun');
    const inSunH2 = ['Mercury','Venus','Mars','Jupiter','Saturn'].some(p =>
      ((sign(p) - sunSign + 12) % 12) === 1
    );
    if (inSunH2) yogas.push({ name:'Vesi Yoga', quality:'Benefic', desc:'Planet in 2nd from Sun — truthful, learned, fortunate, well-born.' });

    return yogas;
  }

  // ─── MAIN CHART FUNCTION ─────────────────────────────────────────────────────

  function calculateVedicChart(year, month, day, hour, minute, lat, lon, utcOffset) {
    const jde  = julianDay(year, month, day, hour, minute, utcOffset);
    const raw  = getAllPlanets(jde, lat, lon);
    const { planets, ascendant, ayanamsha } = raw;

    // Nakshatra
    const nak = getNakshatra(planets.Moon.sid);

    // Dasha
    const dasha = vimshottariDasha(planets.Moon.sid, jde);

    // Divisional charts
    const D9  = buildDivisional(planets, ascendant, navamshaLon);
    const D2  = buildDivisional(planets, ascendant, horaLon);
    const D7  = buildDivisional(planets, ascendant, l => divisionalLon(l, 7));
    const D10 = buildDivisional(planets, ascendant, l => divisionalLon(l, 10));

    // Yogas
    const yogas = detectYogas(planets, ascendant);

    // Build formatted planet objects
    const fmt = {};
    for (const [name, p] of Object.entries(planets)) {
      const s = getSign(p.sid);
      fmt[name] = {
        lon: p.sid, tropLon: p.trop,
        sign: SIGNS[s], signNum: s, signAbbr: SIGN_ABBR[s],
        degree: getDegInSign(p.sid).toFixed(2),
        formatted: formatDeg(p.sid),
        house: getHouseWhole(p.sid, ascendant),
        strength: planetStrength(name, p.sid),
        lord: SIGN_LORDS[s],
      };
    }

    // Format divisional chart planets
    const fmtDiv = (div) => {
      const p = {};
      for (const [k, lon] of Object.entries(div.planets)) {
        const s = getSign(lon);
        p[k] = { lon, sign: SIGNS[s], signNum: s, house: getHouseWhole(lon, div.ascendant) };
      }
      const as = getSign(div.ascendant);
      return { planets: p, ascendant: { lon: div.ascendant, sign: SIGNS[as], signNum: as } };
    };

    const ascSign = getSign(ascendant);

    return {
      jde, ayanamsha: ayanamsha.toFixed(4),
      birthDetails: { year, month, day, hour, minute, lat, lon, utcOffset },
      ascendant: {
        lon: ascendant, sign: SIGNS[ascSign], signNum: ascSign,
        degree: getDegInSign(ascendant).toFixed(2),
        formatted: formatDeg(ascendant),
        lord: SIGN_LORDS[ascSign],
      },
      planets: fmt,
      nakshatra: nak,
      dasha,
      divisionalCharts: { D1: { planets: fmt, ascendant: { sign: SIGNS[ascSign], signNum: ascSign } },
        D2: fmtDiv(D2), D7: fmtDiv(D7), D9: fmtDiv(D9), D10: fmtDiv(D10) },
      yogas,
      SIGNS, SIGN_ABBR, SIGN_SYMBOLS, SIGN_LORDS,
    };
  }

  return { calculateVedicChart, julianDay, jdToDate, SIGNS, SIGN_ABBR, SIGN_SYMBOLS,
           SIGN_LORDS, NAKSHATRAS, DASHA_SEQ, DASHA_YEARS, getNakshatra };
}));
