'use strict';
/**
 * predictions.js — Rule-based Vedic transit prediction engine
 * No external API required. Uses classical Parashara transit rules.
 */

const VedicCalc = require('./public/js/vedic-calc');

const SIGNS = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo',
               'Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];

/** Format house number as ordinal (1→1st, 2→2nd, etc.) */
function ord(n) {
  const s = ['th','st','nd','rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
const SANSKRIT = ['Mesha','Vrishabha','Mithuna','Karka','Simha','Kanya',
                  'Tula','Vrishchika','Dhanu','Makara','Kumbha','Meena'];
const MONTHS = ['January','February','March','April','May','June',
                'July','August','September','October','November','December'];

// ─── HELPERS ──────────────────────────────────────────────────────────────────

// ─── PLANET SALUTATIONS ───────────────────────────────────────────────────────

/**
 * Applies reverential Hindu Jyotish titles to planet names in the reading body.
 * The Key Transits summary (before the first ---) is left clean for readability.
 * Body sections get the full salutational forms used in classical Jyotish texts.
 */
function honorPlanets(text) {
  return text
    // Navagraha salutations — order matters (longest first to avoid partial matches)
    .replace(/\bJupiter\b/g,  'Dev Guru Brihaspati (Jupiter)')
    .replace(/\bSaturn\b/g,   'Shani Dev (Saturn)')
    .replace(/\bMercury\b/g,  'Budha Dev (Mercury)')
    .replace(/\bVenus\b/g,    'Shukracharya (Venus)')
    .replace(/\bMars\b/g,     'Mangal Dev (Mars)')
    .replace(/\bSun\b/g,      'Surya Dev (Sun)')
    .replace(/\bMoon\b/g,     'Chandra Dev (Moon)')
    .replace(/\bRahu\b/g,     'Rahu Dev')
    .replace(/\bKetu\b/g,     'Ketu Dev');
}

/**
 * Applies planet salutations only to the body of the prediction (sections after
 * the first --- divider), keeping the Key Transits transit list clean.
 */
function applyPlanetTitles(md) {
  const divider = md.indexOf('\n---\n');
  if (divider === -1) return honorPlanets(md);
  return md.slice(0, divider) + honorPlanets(md.slice(divider));
}

/** Get planet's sign index from chart */
function getPlanetSign(chart, planetName) {
  const SIGN_IDX = {
    'Aries':0,'Taurus':1,'Gemini':2,'Cancer':3,'Leo':4,'Virgo':5,
    'Libra':6,'Scorpio':7,'Sagittarius':8,'Capricorn':9,'Aquarius':10,'Pisces':11
  };
  return SIGN_IDX[chart.planets[planetName]?.sign] ?? 0;
}

/** Calculate house of transiting planet from moon sign */
function houseFromMoon(planetSignIdx, moonSignIdx) {
  return ((planetSignIdx - moonSignIdx + 12) % 12) + 1;
}

/** Calculate transiting positions for a given date */
function getTransits(year, month, day) {
  // Use noon UTC, no location needed (geocentric)
  const chart = VedicCalc.calculateVedicChart(year, month, day, 12, 0, 0, 0, 0);
  return {
    jupSignIdx:  getPlanetSign(chart, 'Jupiter'),
    satSignIdx:  getPlanetSign(chart, 'Saturn'),
    rahuSignIdx: getPlanetSign(chart, 'Rahu'),
    ketuSignIdx: getPlanetSign(chart, 'Ketu'),
    marsSignIdx: getPlanetSign(chart, 'Mars'),
    venSignIdx:  getPlanetSign(chart, 'Venus'),
    merSignIdx:  getPlanetSign(chart, 'Mercury'),
    sunSignIdx:  getPlanetSign(chart, 'Sun'),
  };
}

// ─── JUPITER TRANSIT TEXTS (house from moon sign) ─────────────────────────────
// JUP_TEXT[house-1][themeKey]
const JUP_TEXT = [
  // House 1 — Jupiter on Moon sign (Janma Guru)
  {
    wealth:  'Jupiter transiting your 1st house (Janma Rashi) acts like a lamp — its direct light blesses the 5th, 7th, and 9th houses through its drishti. While Jupiter\'s standalone placement here can make the house itself feel a bit unsettled for career focus, its aspect on the 5th house brings gains through intelligence, children, and education, while the 9th house aspect ensures your Guru\'s support and luck shine on you. You may find that opportunities come indirectly rather than through direct effort this period.',
    career:  'Jupiter in the 1st house gives this individual a broad-minded, expansive personality with good intentions and a pure heart. However, you may feel a bit lost or unstable in work direction — Jupiter\'s placement here can cause some lack of stability in career without a clear path. The saving grace is Jupiter\'s drishti on the 9th house, which ensures that the support of teachers, mentors, and elders always arrives. Focus on education, knowledge-gathering, and building skills rather than forcing career moves.',
    family:  'Jupiter\'s drishti on the 7th house makes this placement highly auspicious for married life. The native brings financial gains and prosperity to their spouse. The 5th house drishti brings joy through children, creative pursuits, and family celebrations. This individual is generally pure-hearted in family matters, with good intentions toward those they love. A banyan tree near the home or on the terrace is a characteristic sign of this placement.',
    love:    'Jupiter\'s 7th house drishti from the 1st is one of the finest placements for married life and partnerships. The native is genuinely auspicious for their spouse — they bring prosperity and blessings to their life partner. For singles, this transit brings broad-minded openness to love, and a connection through education, spiritual settings, or through a Guru-like figure is possible. The native is generous and honest in romantic matters.',
    job:     'Jupiter in the 1st house can make an individual feel somewhat lost in their professional life without clear stability in work. However, the 9th house drishti guarantees that Guru and fatherly figures always support and guide this native. For those in teaching, knowledge-sharing, counseling, or religious professions, this placement is ideal. Orient yourself toward acquiring as much knowledge as possible — this is the remedy and the path to professional success during this transit.',
    edu:     'Jupiter\'s 5th house drishti from the 1st gives excellent results for education, technical knowledge, and intelligence. This is among the finest Jupiter positions for students — academic life receives direct blessings. Those who orient themselves toward deep learning and knowledge-gathering will thrive. The native will also develop good abilities in sports and creative pursuits through this drishti. Donate yellow-colored clothes to holy men as a supportive remedy.',
    health:  'Jupiter in the 1st house influences the native\'s physical appearance, often bringing a larger physique with more fat in the upper body. Watch for breathing issues like asthma and lung-related problems, which are characteristic of this placement. The native generally carries themselves with grace and dignity despite the physical tendencies. Every 8 years, some form of challenge tends to arise — be mindful of health during these cycles.',
  },
  // House 2 — Jupiter transiting 2nd from Moon
  {
    wealth:  'Jupiter\'s placement in the 2nd house is considered auspicious on its own. The native may not earn as much as they desire, but they are never truly lacking. This individual can inherit wealth hidden in a home or receive wealth from childless couples. They are not greedy by nature. Jupiter\'s drishti falls on the 6th, 8th, and 10th houses — the 8th house drishti protects from sudden losses, and the 10th house drishti yields good career-related income when the native learns to let go and not be obsessive. Avoid work directly related to Jupiter\'s significations — focus instead on Venus-ruled fields like visual arts, fashion, or beauty for best financial results.',
    career:  'Jupiter\'s drishti on the 10th house from the 2nd is very favorable for career, but only when the native practices non-attachment and releases the need to control outcomes. The native has an eloquent, positive speaking style with the ability to inspire others — careers in communication, counseling, music, or the arts are well-suited. If this individual has any career related to Venus (visual arts, fashion, creativity, beauty), it yields excellent results. Avoid Jupiter-related work (teaching temples, priesthood as a primary career) as it will be unfavorable.',
    family:  'This placement gives the native a positive, uplifting speaking style and enjoyment of good food, music, and culinary skills. There will be many guests coming to the home — the native is hospitable by nature. The remedy of inviting guests and treating them really well is both a spiritual practice and a karmic amplifier for this individual. The native is not greedy toward family members and maintains harmony through speech and generosity.',
    love:    'Jupiter in the 2nd house gives the native an eloquent, positive communication style that is deeply attractive in relationships. They express love through speech, music, hospitality, and sharing of food and resources. For those seeking marriage, family wealth and possessions create an attractive foundation. The native should be mindful that Ketu in the 6th house (when it occurs) combined with this placement can create an impending fear of loss — address this through spiritual practice.',
    job:     'The 10th house drishti from Jupiter\'s 2nd house position gives good career results, but the key lesson is non-attachment to outcomes. The native excels when they let go of obsessive career ambitions and allow Jupiter\'s grace to deliver results naturally. The 6th house drishti keeps the individual healthy and protects from work-related conflicts. Take chana daal in yellow cloth and offer to a priest as a grounding remedy for workplace clarity.',
    edu:     'Jupiter in the 2nd house blesses the native with musical appreciation, culinary interests, and a love for eloquent speech. Education in the arts, communications, music, culinary studies, or subjects related to beauty and aesthetics is strongly supported. The 6th house drishti helps the native overcome academic competitors through health and discipline. The 8th house drishti gives deep research capacity and protection from academic setbacks.',
    health:  'Jupiter in the 2nd house protects from sudden health losses through its 8th house drishti. The 6th house drishti keeps the individual free from illnesses. Overall, this is a favorable health placement. Be mindful of overindulgence in food and drink — Jupiter here can cultivate a love of fine foods that leads to excess. When Ketu sits in the 6th house alongside this placement, maintain vigilance about health and do not ignore symptoms.',
  },
  // House 3 — Jupiter transiting 3rd from Moon
  {
    wealth:  'Jupiter\'s placement in the 3rd house does not yield the strongest financial results, as this is a house of war and hard work — not ideally suited for the sattvic, benefic nature of Jupiter. Income must come through persistent effort and courage rather than grace or luck. However, Jupiter\'s drishti on the 11th house brings steady income from friends, networks, and social connections. The native must work consistently and honestly for financial gains — shortcuts will not work here. Be generous to those who are generous to you, and the blessings return abundantly.',
    career:  'The 3rd house is the house of struggle, effort, and communication — Jupiter here makes the individual good-natured but somewhat lazy. The native should not sing their own praises or boast of their abilities. Jupiter\'s drishti on the 7th house makes the spouse the key to financial and career gains — treating the spouse well directly influences prosperity. The 9th house drishti demands adherence to family religious customs and traditions, with the Guru\'s support always available. The 11th house drishti demands honesty and loyalty toward friends and relatives.',
    family:  'Jupiter in the 3rd makes the individual good-natured toward family. Relations with siblings and close relatives carry a nuanced dynamic — the native is extremely generous to those who treat them with respect (will give even the food from their own mouth) but will not spare someone who comes into their bad books. Durga puja and Kanya puja are powerful remedies that help channel this energy constructively in family life.',
    love:    'Jupiter\'s 7th house drishti from the 3rd house makes the spouse the central source of financial and emotional prosperity. The native must behave well with their spouse as a fundamental karmic requirement — the spouse is literally the key to unlocking gains in this individual\'s life. Communication in love is direct and courageous. The native loves deeply but does not easily forgive wrongs. Chanting Durga Chalisa is the primary remedy for this placement.',
    job:     'Work requires effort, courage, and initiative — Jupiter here does not deliver results passively. The native must engage actively, do hard work, and be willing to enter difficult situations. However, opportunities come readily once the native steps outside their home — this individual simply needs to get up and go, and work presents itself. The 11th house drishti blesses the native with income through networks when they maintain honesty and loyalty with friends and associates.',
    edu:     'Jupiter in the 3rd house supports learning through hands-on engagement, communication, and courageous exploration of ideas. Subjects requiring courage, communication, and practical skills are favored. The native has the capacity to achieve anything in life if they engage in Durga puja as a spiritual support — this removes obstacles in educational pursuits. Short-term courses, skill development, and practical knowledge acquisition are well-supported.',
    health:  'Jupiter in the 3rd house makes the native somewhat lazy, which can affect physical health if not consciously addressed. The native is good-natured and generally healthy, but the tendency toward laziness must be counteracted with deliberate physical activity. Avoid indolence and embrace effort as a spiritual practice — this is the core teaching of Jupiter in the 3rd. Durga Chalisa and Kanya puja serve as protective spiritual remedies.',
  },
  // House 4 — Jupiter transiting 4th from Moon
  {
    wealth:  'Jupiter in the 4th house has its drishti on the 8th, 10th, and 12th houses. The 10th house drishti is extremely beneficial for career and income — older mentors, the father, the boss, and father\'s friends help and support the native in achieving career success, and references in job applications prove especially beneficial. The 8th house drishti negates pain, sudden difficulties, and unexpected losses. Property and real estate matters may be highlighted, and there is potential for settling far from home for work — possibly abroad — through the 12th house drishti. If Jupiter is in the 4th and Mercury in the 10th, the native adapts well to society and helps others but may inadvertently work against their own interests through poor foresight.',
    career:  'Jupiter\'s 10th house drishti from the 4th is a powerful career blessing — senior people, authority figures, and paternal figures actively support career advancement. References and connections from the father\'s circle prove particularly beneficial. Government connections are possible. However, the individual must be careful not to undermine their own career through poor decisions or excessive generosity that lacks foresight. If Jupiter is in the 4th and Saturn in the 2nd, the native will be clever and will earn substantial wealth in their lifetime.',
    family:  'Jupiter in the 4th house can give the native an influential father or grandfather. The domestic environment is generally stable, with Jupiter\'s protective energy covering the home. The 8th house drishti removes sudden pains and difficulties from the family. Important note for this placement: the native should not keep a temple or pooja ghar at home, and should refrain from keeping solid gold idols — photos of deities are recommended instead. The native can maintain spiritual connection through photos and non-solid representations.',
    love:    'The 12th house drishti from Jupiter\'s 4th house position may bring settlement far from home because of love or work — possibly abroad or in a culturally different place. This placement is generally supportive of a stable home life as the foundation for relationships. However, the warning about solid gold idols and home temples applies — following these guidelines protects domestic harmony. Focus on building emotional security as the bedrock of romantic fulfillment.',
    job:     'The 10th house drishti from the 4th is among the most powerful career-supporting aspects Jupiter can cast. Older colleagues, supervisors, and paternal figures in the workplace actively become career allies. Job references from the father\'s professional circle yield significant results. For those in home-based work, real estate, education, or agriculture, this placement is especially supportive. The 12th house drishti indicates potential for work-related relocation or international professional opportunities.',
    edu:     'Jupiter in the 4th house gives the native a strong home environment for learning. The 8th house drishti provides depth of research and study capacity. Those in education related to home sciences, real estate, agriculture, or history find strong support. The native is generally respected by elder figures in their educational institutions. Home-based or self-directed learning is particularly productive under this placement.',
    health:  'The 8th house drishti from Jupiter\'s 4th house position actively negates all pain, difficulties, and sudden losses for the native — a powerful health protection. If Jupiter in the 4th is combined with Mars in the 8th house, watch for heart-related weakness. Generally, Jupiter here provides a stable, protected health environment. The native should follow the remedies of avoiding solid gold idols in the home and maintaining a pooja photo-based rather than idol-based worship space.',
  },
  // House 5 — Jupiter transiting 5th from Moon
  {
    wealth:  'Jupiter in the 5th house is classically auspicious. The individual will attain prosperity, particularly after the birth of a son. Speculative ventures and intelligence-based income are strongly supported. The 11th house drishti from Jupiter blesses the native with gains, timely promotions, and increasingly respectable positions in society as they grow older. However, if Mercury, Venus, or Rahu sit in the 2nd, 9th, 11th, or 12th house, this is considered a bad placement for Jupiter\'s 5th house position and negatively affects children and the native\'s own good luck — this combination must be treated with remedies.',
    career:  'Jupiter in the 5th house makes the individual a born teacher — this is a natural placement for educators, mentors, and spiritual guides. The native has the ability to attain great spiritual wisdom and can become a true Brahmagyani. The 1st house drishti gives good health and personal vitality that supports professional performance. The 11th house drishti promises promotions on time and growing respect and social standing as the native ages. The 9th house drishti ensures Guru support and that luck always shines on them.',
    family:  'Jupiter in the 5th house can cause problems related to children — difficulties in conceiving, or early separation from a child due to the child\'s education. The individual\'s relationship with children is deeply spiritual and involves teaching. If Jupiter and Sun sit together in the 5th house and Ketu has a bad placement, the mother\'s family can face significant troubles during Ketu\'s time period. The native should be kind toward dogs, feed them vegetarian food, and perform Ganesh puja as remedies.',
    love:    'Jupiter in the 5th house brings deep spiritual wisdom to romantic relationships. The 1st house drishti gives good personal health and attractiveness. For couples, the prospect of children is a significant theme. The native should not accept too many gifts and should not eat from bhandaras (temple community feasts) — though they should contribute financially to such causes. If a son is born on a Thursday, this native will receive extraordinary wealth — a powerful auspicious indicator.',
    job:     'The native is a born teacher and spiritual guide — professional excellence in education, counseling, mentoring, and knowledge-sharing is the highest expression of this placement. The 11th house drishti ensures that gains and income from networks and professional connections arrive on time and grow steadily. The 9th house drishti guarantees the support of Guru and paternal figures in professional life. Gastric troubles may occasionally affect workplace performance — address through diet.',
    edu:     'Jupiter in the 5th house is a powerfully auspicious placement for education — the 5th is the house of intelligence and the mind. The native can attain great heights of learning, including advanced spiritual wisdom (Brahmagyani status). Technical knowledge and creative intelligence both flourish. The 9th house drishti from the 5th further reinforces higher learning, dharmic studies, and the Guru\'s blessings on the educational path. Perform Ganesh puja for continued success.',
    health:  'Jupiter in the 5th house gives the individual good health through its 1st house drishti. However, the native can have gastric troubles — mindful eating and digestive care are important. If a son is born on a Thursday, an ocean of wealth and vitality is promised. The native should take care of dogs and contribute to community causes (without personally eating from them) as remedies that protect health and family welfare. Avoid accepting too many gifts as a karmic health-protection measure.',
  },
  // House 6 — Jupiter transiting 6th from Moon
  {
    wealth:  'Jupiter\'s placement in the 6th house is considered the best position for Jupiter in terms of the blessings its drishti bestows. The drishti falls on the 10th, 12th, and 2nd houses — covering work and public status, foreign settlement, and wealth respectively. This individual simply needs to step outside their home and opportunities come to them naturally. The native will always receive money and financial help from others whenever in need. Jupiter also subdues the 6th house challenges of debt, enemies, and illnesses, actively improving the native\'s life. The maternal uncle (mama) will be rich.',
    career:  'The 6th house Jupiter with its 10th house drishti is excellent for career advancement through service, disciplined work, and professional excellence. Jupiter in the 6th is a pious placement — the native gets everything in life without even asking for it, as divine grace operates through the 6th house here. However, this placement is not good for the father, brother, or son of the native — they may face challenges. The native\'s maternal aunt may face difficulties or widowhood. Donations of 600g chickpea lentils (chane ki dal) for 43 days at a temple is the key remedy.',
    family:  'The 6th house drishti on the 2nd house blesses the family with wealth and prosperity. However, the placement can cause cash liquidity issues for the native personally, even as wealth flows in. The native\'s maternal uncle is typically rich. The maternal aunt may face hardships. The placement is not favorable for the father, brother, or son, who may face their own difficulties. The native should be advised to eat carefully and avoid excessive meat, which raises bad cholesterol.',
    love:    'Jupiter in the 6th house subdues the tendency toward conflicts and enemies in personal relationships. The 2nd house drishti supports family harmony and positive speech in relationships. The 12th house drishti (on the house of foreign lands and expenses) can create some distance or expenditure in love relationships. The native has a pious nature and receives blessings effortlessly — this grace extends into romantic life when the native maintains their spiritual character.',
    job:     'Jupiter in the 6th is the best position for career drishti — the 10th house aspect from the 6th directly blesses career, public status, and professional reputation. Opportunities come without the native having to strain or struggle excessively. The 12th house drishti is favorable for foreign settlement or working in foreign-connected environments. This individual should commit to stepping out of their comfort zone regularly — Jupiter guarantees that good things await outside the home. Donate chickpea lentils at a temple as a regular remedy.',
    edu:     'Jupiter in the 6th house subdues the obstacles (the 6th house attributes) and supports overcoming academic competitors through divine grace. The native is pious and receives knowledge and educational opportunities almost effortlessly. The 10th house drishti helps translate education into public recognition and career status. The 2nd house drishti supports accumulation of educational wealth and knowledge resources. Feed and care for dogs as a remedy that strengthens Jupiter\'s capacity in this position.',
    health:  'Jupiter in the 6th house subdues illness, debt, and enemies — all the difficult attributes of the 6th house. The native gets everything without asking, including health and vitality. The key health caution is excessive meat consumption, which can raise bad cholesterol levels for this individual. The maternal aunt facing difficulties or widowhood is a family health-related theme to be aware of. Perform Ganesh puja and donate chickpea lentils as protective health remedies.',
  },
  // House 7 — Jupiter transiting 7th from Moon
  {
    wealth:  'Jupiter in the 7th house brings financial gains through the spouse and through worldly pleasures — this individual\'s good luck begins after marriage. The spouse may earn more than the native, and a good dowry or financial contribution from the spouse\'s family is indicated. This placement makes the native a lucky charm for their spouse — bringing prosperity to the partner — although it is not extremely positive for the native\'s own married life experience. The 11th house drishti from the 7th supports income through friends and relatives. Indulgence in worldly pleasures proves to be financially beneficial for this individual.',
    career:  'Jupiter in the 7th house has its drishti on the 11th, 1st, and 3rd houses. The 11th house drishti gathers support from friends and relatives. The 1st house drishti creates positive effects on the individual\'s health, personality, and overall well-being. The 3rd house drishti can make this individual creative, hard-working, communicative, and cultivate good habits and interests. The native will not die an accidental death — Jupiter\'s 7th house protects from untimely departures. Might have an in-house library, which is auspicious.',
    family:  'Jupiter in the 7th house casts its ascetic energy on family life — the native can be called "an ascetic trapped in family life." Despite this, Jupiter proves to be a lucky charm for the spouse. The native should keep spiritual books, especially in the bedroom. Being extra religious may actually prove counterproductive for this placement — it is better for the native to embrace worldly pleasures moderately. Do not donate clothes, as this causes adverse effects. Worship Lord Shiva and offer water to the Shivling.',
    love:    'This placement makes the individual\'s good luck start after marriage. The 1st house drishti improves personal health and attractiveness, reinforcing romantic appeal. The native should keep some milk near their head during bedtime and offer it to a thorny plant the next morning — this is a specific remedy to protect the sanctity of the partnership. The spouse may have more earning power, which can be a source of complex feelings — embrace this dynamic as Jupiter\'s design. Do not keep idols of too many Gods or ring the holy bell excessively.',
    job:     'The 3rd house drishti from Jupiter\'s 7th house makes the native creative, hard-working, and communicatively skilled — excellent qualities for professional life. The 11th house drishti ensures support from friends and associates in career matters. This is a generally stable career period. The native should avoid excessive religiosity in professional contexts — maintaining a balance of spiritual and worldly engagement is the key remedy and prescription for this placement.',
    edu:     'Jupiter in the 7th house gives the native access to an in-house library or strong educational resources at home. The 3rd house drishti supports good communication, intelligence, and the cultivation of positive intellectual habits. The native benefits from collaborative learning and shared study environments. Keeping spiritual books — especially in the bedroom — is a recommended practice that also supports Jupiter\'s educational blessings.',
    health:  'Jupiter in the 7th house gives its 1st house drishti directly on personal health and constitution — a very positive health indicator. The native will not die an accidental death, which is a significant longevity blessing from this position. Keep some milk near the head during bedtime and offer it to a thorny plant the next morning — this remedy specifically addresses the well-being of both the native and the spouse. Overall health is stable and protected under this Jupiter placement.',
  },
  // House 8 — Jupiter transiting 8th from Moon
  {
    wealth:  'Jupiter in the 8th house subdues the difficulties and pain of life — whenever in trouble, this individual receives divine blessings. The 2nd house drishti gives immense money in life through this position, and the 4th house drishti blesses the native with luxury, comfort, inherited property, and a good mother. The 12th house drishti is favorable for foreign settlement. However, there can be many rumors going around about the individual. By around age 8, the paternal grandfather may pass away — a timing marker for this placement. The saying applies here: when this individual lets go of asking for things, they receive them immediately.',
    career:  'Jupiter in the 8th house, though challenging in some respects, has a powerful 2nd house drishti that provides immense financial resources. The 4th house drishti gives the individual luxury and comforts in life. The 12th house drishti makes foreign settlement favorable. This individual may live close to mountains. The native should stay away from the opposite sex especially when Jupiter transits the 8th house in the annual horoscope (varshphal). The key professional strength is discretion, depth of knowledge, and the capacity to receive divine assistance in difficulties.',
    family:  'Jupiter in the 8th house protects the home through its 4th house drishti, blessing the native with a good mother and inherited property and family comforts. The 2nd house drishti maintains family wealth at a high level. The paternal grandfather may pass away around the time the native turns 8. The individual may live close to mountains or in elevated terrain. Offering clarified butter (ghee), potatoes, and camphor to temples is a recommended remedy for protecting family wellbeing.',
    love:    'The 8th house drishti on the 2nd, 4th, and 12th houses creates a nuanced romantic environment. Family comforts, inherited property, and a good home life (4th drishti) create the conditions for a loving domestic relationship. The 12th house drishti can mean a partner from a foreign place or a relationship that involves travel or distance. The native should wear gold at all times as a protective remedy. Plant or offer water to a banyan tree in a cremation ground as a powerful grounding practice.',
    job:     'Jupiter in the 8th house provides divine blessings in professional crises — the native always receives help when in deep trouble. The 2nd house drishti provides immense money over the course of the native\'s life. The 4th house drishti gives luxury and property gains. The 12th house drishti opens foreign work or settlement opportunities. Research, occult sciences, astrology, and work involving depth and transformation are natural professional domains for this placement. Wear gold at all times as a career-protecting remedy.',
    edu:     'Jupiter in the 8th house with its 4th house drishti gives a good mother and educational environment at home. The 2nd house drishti supports accumulation of educational wealth and speech-related intelligence. Studies in occult sciences, astrology, depth psychology, hidden knowledge, and research-based fields are particularly well-supported. The saying applies to education too: this native does better when they release the need to control academic outcomes and allow Jupiter\'s grace to work naturally.',
    health:  'Jupiter in the 8th house subdues difficulties and pain, and divine blessings arrive specifically during health crises. The remedies for this placement are specific: plant or offer water to a banyan tree in a cremation ground, offer clarified butter (ghee), potatoes, and camphor to temples, and wear gold at all times. Jupiter with Mars in the 4th house can result in a weak heart — this combination requires cardiac attention. Stay away from the opposite sex during specific transit periods as indicated by the annual horoscope.',
  },
  // House 9 — Jupiter transiting 9th from Moon
  {
    wealth:  'Jupiter in the 9th house is considered the best placement — the Lord of Luck sits in the House of Luck. This individual has an abundance of good fortune in their life and will always have the support of their father or a fatherly figure. Financial gains come through divine grace, the blessings of elders, and alignment with spiritual traditions. Jupiter in the 9th house with Mars in the 3rd will help the individual receive financial assistance from in-laws. If Jupiter is in the 9th and Saturn in the 5th, the native will earn a great deal of money after 36 years of age — this is a specific timing indicator for wealth accumulation.',
    career:  'This placement inclines the individual strongly toward their own customs, traditions, and spirituality. Not following these can lead to ruin — adherence to family and cultural dharma is both a spiritual and professional imperative. Inter-caste marriage, if it contradicts family traditions, can harm this individual\'s prospects significantly. The individual can face problems due to procrastination — combating this tendency is key to professional success. The father or fatherly figure always provides career support. Donate to the family priest and go to a temple every day as remedies.',
    family:  'Jupiter in the 9th makes the native truly fortunate regarding family support and ancestral blessings. The father or father-figure is always present and supportive. The placement strongly inclines the individual toward family customs, traditions, and rituals — following these brings protection and fortune while deviating brings misfortune. Do pitr daan (ancestral austerities) regularly. The native\'s children benefit from strong family tradition. Donate to the family priest as a direct remedy for family wellbeing.',
    love:    'Jupiter in the 9th house demands that love relationships honor family traditions and cultural customs. An inter-caste or tradition-breaking marriage can bring significant harm to this individual if it contradicts their family\'s dharmic alignment. The native\'s good fortune truly shines in all areas of life, including love, when they stay within the protective framework of their traditions. The Guru and father-figure always support the native\'s romantic choices that align with dharma.',
    job:     'The Lord of Luck sitting in the House of Luck makes this one of the best career placements for sustained good fortune. However, procrastination is the primary enemy — the native must act decisively to take advantage of opportunities that Jupiter\'s 9th house position provides. Do pitr daan for ancestors and donate to the family priest as career-strengthening spiritual practices. Go to a temple every day to maintain the flow of divine grace that this placement offers.',
    edu:     'Jupiter in the 9th house gives the native a strong inclination toward higher learning, dharmic studies, and spiritual knowledge. The Guru\'s support in educational pursuits is always guaranteed. The native should study subjects aligned with their family traditions and dharmic calling. Higher education, philosophy, religious studies, law, and subjects related to wisdom and higher consciousness are all powerfully supported. Pitr daan strengthens the educational foundations built in this house.',
    health:  'Jupiter in the 9th house brings extraordinary good fortune — the native has abundant luck in life. However, procrastination is also a health risk, as the native may delay addressing health concerns. Acting promptly on health matters, combined with daily temple visits and pitr daan as grounding practices, keeps this fortunate Jupiter functioning at its highest level. The father\'s health and wellbeing are connected to this native\'s own vitality — caring for the father is a form of self-care.',
  },
  // House 10 — Jupiter transiting 10th from Moon
  {
    wealth:  'Jupiter in the 10th house gives the individual tough times if they become too generous — the saying applies: "Neki karo jute khao" (do good and still get beaten up for it). It is important not to become too emotional in financial matters. Jupiter\'s drishti from the 10th falls on the 2nd, 4th, and 6th houses — blessing money matters, family environment, and protecting from court cases. This placement is not considered a good position for Jupiter because the 10th house represents fighting against the odds, and Jupiter being a sattvic planet does not give its best results for public status and career matters here.',
    career:  'Jupiter placed in the 10th house has its drishti on the 2nd, 4th, and 6th houses, bestowing blessings on wealth (2nd), family environment (4th), and protection from legal cases (6th). However, this is not Jupiter\'s ideal placement — it can give tough professional experiences for those who are too generous or too emotionally invested in career outcomes. The native must not become too generous, as the world may take advantage. The native is extremely righteous and inflexible about rules. Apply saffron tilak daily as a remedy.',
    family:  'Jupiter in the 10th with Moon in the 4th can get the native beaten up (metaphorically — taken advantage of) if they become too generous in family matters. With Saturn in the 4th, the individual will develop a tough mind. With Venus and Mars in the 4th, multiple marriages are possible. The 4th house drishti from Jupiter blesses the home environment and family life. Donate almonds to religious places as a remedy to counteract the excessive emotional sensitivity this placement can create.',
    love:    'Jupiter in the 10th house can create conditions for multiple marriages if Venus and Mars are also in the 4th house — this is a specific combination to be aware of. The native\'s extreme righteousness and inflexibility regarding rules can create friction in romantic relationships. Learning to be flexible while maintaining core values is the relational growth lesson here. The 4th house drishti from Jupiter brings domestic comfort and a protective home base for love.',
    job:     'Jupiter in the 10th house, despite being challenging for Jupiter\'s sattvic nature, provides career protection through its 6th house drishti (shielding from court cases and enemies) and career-related wealth through its 2nd house drishti. Apply saffron tilak daily and put a copper coin in water overnight, then drink that water the next morning for 43 days — these are specific career remedies. The native\'s inflexible righteousness, while professionally costly at times, ultimately builds a reputation for integrity.',
    edu:     'Jupiter in the 10th house, while challenging for the planet\'s natural grace, still blesses through its drishti on the 2nd house (knowledge and speech) and 4th house (home learning environment). The native has a highly principled and righteous approach to education. Subjects related to law, ethics, governance, and social structures align with this placement\'s energy. Donate almonds to religious places as a remedy for educational success and mental clarity.',
    health:  'Jupiter in the 10th house protects from court cases and major enemies through its 6th house drishti — a significant health-adjacent benefit, as legal stress is a major health risk. Apply saffron tilak daily and drink copper-infused water for 43 days as recommended remedies. The native should not become too emotionally invested in health outcomes — Jupiter here teaches that excessive worry about outcomes (health included) backfires. Donate almonds to temples as a supplementary health-supporting practice.',
  },
  // House 11 — Jupiter transiting 11th from Moon
  {
    wealth:  'Jupiter in the 11th house brings financial abundance — the father\'s presence proves to be lucky for this individual. Until the father is alive, help arrives from everyone and income flows steadily. However, there will come a time when everyone leaves — this is mostly after the father\'s death. It is critically important for this native to live with their family to avoid a lonely death. The native\'s brother can be a business or working partner. Jupiter\'s drishti from the 11th falls on the 3rd, 5th, and 7th houses — supporting hard work (3rd), good progeny and education (5th), and marriage (7th).',
    career:  'Jupiter in the 11th house with its 5th house drishti gives good progeny, educational life, great technical knowledge, and excellence in sports — all of which translate into professional resources. The 3rd house drishti makes the native hardworking — hard work is the essence of this individual\'s success. It is critically important for this native to respect their spouse in professional life. If they mistreat or disrespect their spouse, Jupiter pulls them down from professional heights — a fall from which recovery is nearly impossible. Wear a copper kada in the dominant hand as a remedy.',
    family:  'Family life is deeply tied to the father\'s presence and blessings for this individual. The native must live with family — separation from family creates the conditions for isolation and loneliness that can be severe in later life. The brother can become a business partner, creating a family-work synergy. Eat non-vegetarian food — which is noted as a specific caution, meaning the native should refrain from it as a protective remedy. Wearing a copper kada in the dominant hand is specifically recommended.',
    love:    'Jupiter\'s 7th house drishti from the 11th is extremely important for married life — the native MUST respect and value their spouse. If this native misbehaves or mistreats their spouse, Jupiter makes it a point to engineer such a downfall that recovery is next to impossible. The native must value their partner above all else as a sacred karmic requirement of this placement. The 5th house drishti brings joy through children and creative family activities.',
    job:     'Hard work (3rd house drishti) is the core engine of success for this placement — the native must genuinely work hard to activate Jupiter\'s 11th house blessings. The 5th house drishti gives good technical knowledge and intelligence that translate into professional assets. Living with family and respecting one\'s spouse are not merely personal matters — they are directly connected to professional success or failure for this individual. Do not eat non-vegetarian food as a supporting remedy.',
    edu:     'Jupiter\'s 5th house drishti from the 11th gives excellent educational results — good progeny/children, strong academic life, great technical knowledge, and excellence in sports. The native who works hard (3rd house drishti activates) will find that educational achievements come steadily and the knowledge base grows. The native benefits enormously from being surrounded by family and community in their educational endeavors. Wear a copper kada in the dominant hand for educational momentum.',
    health:  'Jupiter in the 11th house carries a specific warning: the native must live with their family, or they risk dying alone — loneliness is a genuine health risk for this individual. Social connection, family presence, and community are literal medicine for this native\'s wellbeing. The father\'s presence and blessings are also connected to the native\'s vitality. Wearing a copper kada in the dominant hand and refraining from non-vegetarian food are the primary health-supporting remedies.',
  },
  // House 12 — Jupiter transiting 12th from Moon
  {
    wealth:  'Jupiter in the 12th house follows this principle: when this individual keeps asking for something, they never receive it — but the moment they stop asking and let go, they receive it immediately. Blessings shower down at the point of surrender and apparent failure. The native\'s earnings are roughly equivalent to their expenditure — a balance that can feel frustrating but is actually karmic balance. Debt may be a concern. The 4th house drishti gives luxury and comforts and inherited property and a good mother. The 6th house drishti helps win court cases and protects from debt and diseases. Do not wear beaded chains around the neck.',
    career:  'The 12th house drishti pattern (on 4th, 6th, and 8th) gives this native domestic comfort (4th), legal protection and freedom from debt (6th), and mitigation of sudden misfortunes (8th — also applies to the 8th house Jupiter). The key teaching is radical non-attachment to outcomes. Career success comes when the native stops forcing things. Foreign work, behind-the-scenes roles, and spiritual institutions are the natural professional domains. Wear gold, wear yellow thread around the neck, and braid hair into a knot as specific remedies.',
    family:  'The 4th house drishti from Jupiter\'s 12th house position blesses the native with a good mother, inherited property, luxury, and family comforts. The native may have nose-related health issues. Family dynamics improve when the native practices genuine non-attachment and allows things to come naturally. The principle of "letting go to receive" is the governing law for all family matters under this placement. The 6th drishti also protects the family from court cases and major enemies.',
    love:    'Jupiter in the 12th house governs love through the principle of surrender — when the native stops chasing love, it arrives. The native should wear gold at all times as a relationship-protective measure. Wearing a yellow thread around the neck and braiding hair into a knot are recommended practices. The 4th house drishti supports domestic happiness and a loving maternal figure in the home. The 6th house drishti protects the relationship from external enemies and legal complications.',
    job:     'The 8th house drishti from Jupiter\'s 12th house position — the same principle as 8th house Jupiter regarding divine blessings in difficulty — lessens misfortunes in the native\'s life. Foreign work, institutional roles (hospitals, ashrams, research centers), and behind-the-scenes contributions are the career path. The 6th house drishti is favorable for winning court cases related to professional disputes and protecting from debt. Wear gold and yellow thread as career-supporting practices.',
    edu:     'Jupiter in the 12th house supports foreign study, distance learning, and spiritual knowledge acquisition. The 6th house drishti from the 12th helps the native overcome academic competitors and achieve success in competitive academic environments. The 4th house drishti provides a comfortable home study environment. Study abroad and subjects related to spirituality, foreign cultures, hidden knowledge, and research are powerfully activated. The key is to study without obsessing over outcomes — the principle of non-attachment governs academic success here.',
    health:  'Jupiter in the 12th house can cause nose-related health issues. Debt may create health-adjacent stress. The 6th house drishti protects from diseases, and the 4th house drishti ensures a good mother and comfortable domestic environment that supports recovery. Specific remedies: wear gold always, wear a yellow-colored thread around the neck, braid the hair into a knot (sarr par choti). Do not wear beaded chains. The principle of letting go also applies to health — excessive worry about health outcomes backfires; trust and surrender support healing.',
  },
];

// ─── SATURN TRANSIT TEXTS (house from moon sign) ──────────────────────────────
const SAT_TEXT = [
  // House 1 — Saturn on Moon sign (Sade Sati Peak)
  {
    wealth:  'Saturn transiting the 1st house (your own Moon sign) marks the peak of Sade Sati. Saturn in the 1st house gives the individual a serious demeanor and delays and slowness in everything — if a goal was set for age 25, Shani delivers success only at 28-30. Financial matters are subject to the same delays. Saturn\'s 10th house drishti falls on the house of work and career — this is Saturn\'s own house, meaning the native must depend entirely on their own hard work as luck does very little. The 3rd house drishti demands even more hard work with delayed results. Financial discipline, persistent effort without expecting quick rewards, and avoiding alcohol and non-vegetarian food are key.',
    career:  'Saturn in the 1st house makes the native face delay and slowness in all career matters. Birthday celebrations and festivities tend to attract some bad after-effects — a notable quirk of this placement. The 7th house drishti causes delays in marriage, and the 3rd house drishti pushes the native to work harder and wait longer for results. The 10th house drishti means career success depends completely on the native\'s own disciplined effort. Burying Surma in the ground yields workplace promotions and good results. The native will have a long life, which is Saturn\'s gift here.',
    family:  'Saturn in the 1st house (peak Sade Sati) brings family tensions, especially around celebrations which can trigger fights among family members. If the native has a malefic Saturn, the first year of married life is particularly difficult. Saturn with Mars in the 2nd house can result in loss of all property. The native must take care of their appearance and physical proportions as a Saturn remedy. Serving monkeys brings prosperity, and offering sweet milk to the roots of a banyan tree supports health and education.',
    love:    'Saturn\'s 7th house drishti from the 1st directly causes delays in marriage and tests existing relationships. The peak of Sade Sati is not a favorable time for initiating new romantic connections — focus on patient maintenance of existing bonds. The malefic form of this Saturn can make the native\'s body disproportionate and create an unattractive first impression. Taking care of physical appearance and health is both a remedy and a relationship-supporting practice. The 7th drishti\'s delay means marriage timing will be pushed later than expected.',
    job:     'The native has to keep doing their work no matter how long it takes — perseverance without expectation of quick rewards is the core professional teaching. The 10th house drishti means career results come, but only through sustained self-effort with no reliance on luck. Burying Surma in the ground is a specific remedy for workplace promotions. Avoid alcohol and non-vegetarian food completely. Service to monkeys brings prosperity. The native will have a long life, which provides the time needed for career rewards to materialize.',
    edu:     'Saturn in the 1st house makes the learning process slow and laborious. The native must take care of their hair as a personal discipline that remedies Saturn\'s ill effects. Subjects related to Saturn\'s nature — engineering, agriculture, geology, construction, and systematic long-term study — are supported. Offering sweet milk to a banyan tree roots supports both education and health. The native must simply keep working at education no matter how slow the progress — Saturn always rewards genuine sustained effort eventually.',
    health:  'Saturn in the 1st house (Sade Sati peak) brings health challenges — the native may have curly hair, a disproportionate body (big legs, small torso), and a hairy body in the malefic form, which in classical astrology is associated with remaining poor if malefic. Major health concerns: take care of physical appearance and proportions. Avoid alcohol and non-vegetarian food completely. Serve monkeys for prosperity, and offer sweet milk to the roots of a banyan tree for good health and education. The native will have a long life despite these challenges.',
  },
  // House 2 — Saturn in 2nd from Moon (Sade Sati final phase)
  {
    wealth:  'Saturn in the 2nd house can shower the native with a great deal of money — it is seen in the horoscopes of very wealthy individuals — but only when the native is disciplined, especially about eating habits. The native will be highly stressed about money matters: either not enough coming in, or worry about protecting what they have, or inability to save enough. The financial stability of the native is decided by the planets placed in the 7th house. Saturn in the 2nd is benefic or malefic depending on the planets in the 8th house. Mend eating habits directly — this has a direct effect on money matters. Go to a temple barefoot for 43 days. Apply a tilak of curd or milk on the forehead.',
    career:  'Saturn in the 2nd house makes the native wise, kind, and just, with a good religious temperament. Career and earning capacity are shaped by the planets in the 7th house. The number of male family members is decided by the 6th house. The native will be stressed about financial and career matters but has the capacity to accumulate great wealth through discipline. For male natives, a malefic Saturn here can cause the wife\'s health to deteriorate — which creates indirect career pressure. Offer milk to snakes as a supportive remedy.',
    family:  'Saturn in the 2nd house can disrupt eating habits — not eating on time or eating at random hours. Family tensions are a source of stress. If Saturn is malefic in a male\'s chart, the wife\'s health deteriorates. If malefic in a female\'s chart, she may suffer from reproductive organ issues. The in-laws can get into trouble post-wedding if Saturn is malefic here. The lifespan of family members is decided by the planet in the 8th house — a notable technical indicator for family health matters.',
    love:    'Saturn in the 2nd house creates stress around money in relationships — the native worries excessively about financial security for themselves and their family. This anxiety can create tension with a partner. The malefic form can affect the wife\'s health significantly. Eating discipline is the primary remedy — when the native fixes their relationship with food, their financial and romantic anxieties ease. Apply a forehead mark of curd or milk daily. Go to temple barefoot for 43 days.',
    job:     'Saturn\'s 2nd house placement rewards financial discipline and structured work. The native is wise, kind, and just — excellent qualities for service-based and administrative professions. The 8th house planets determine the lifespan of relationships and the benefic or malefic nature of this Saturn — understanding the overall chart is essential. Mending eating habits is the foundational remedy that unlocks professional potential. Go to temple barefoot for 43 days as a career-strengthening spiritual practice.',
    edu:     'Saturn in the 2nd house supports education when the native maintains discipline, especially in eating and daily routines. Subjects aligned with wealth, family history, language, oral tradition, and financial systems are favored. The native has the capacity to become very wealthy through disciplined study and application of knowledge. Apply a tilak of curd or milk daily — this maintains the mental discipline needed for educational progress.',
    health:  'Saturn in the 2nd house can disrupt eating habits — not eating on time or eating anything at any time. This directly affects financial and physical health. Offer milk to snakes and apply a forehead mark of curd or milk as remedies. Go to the temple barefoot for 43 days. The wife\'s health (for male natives) and reproductive health (for female natives) are specific concerns with a malefic Saturn here. Eating discipline is the foundational health remedy for this placement.',
  },
  // House 3 — Saturn in 3rd from Moon
  {
    wealth:  'Saturn in the 3rd house is a good placement as it is the house of daily struggles and war — Saturn\'s energy is well-matched here. The placement gives strong willpower and the ability to face difficulties. However, there will be a shortage of cash for the native. Saturn in the 3rd with the 9th and 12th houses empty is good for earning money. The house entrance should not face South or East for maximum financial benefit. Short travels should be planned deliberately — making time for travel in one\'s schedule unlocks financial opportunities. Drop alcohol into unplastered land for 43 days as a remedy (stops Saturn from spoiling the 5th house).',
    career:  'Saturn in the 3rd gives the native a strong will power and the ability to face difficulties and struggles head-on. There will be a feud between the native and siblings, and the native may not be able to enjoy their sibling\'s love and support — or may simply not have siblings. The native will be confined to one place and cannot travel extensively. Weak eyesight is a characteristic of this placement. Serve and feed dogs, and distribute eye medicines for free as remedies. Having a dark room in the house proves extra beneficial.',
    family:  'Relations with siblings are strained — the native will have feuds with brothers and sisters and cannot rely on their love and support. Travel is limited. The house should not have entrances facing South or East. Serving and feeding dogs is recommended. Despite family friction, the native has genuine resilience and willpower that allows them to carry family responsibilities effectively. The 3rd house is the house of war — Saturn here makes the native a warrior in their own family context.',
    love:    'Saturn in the 3rd house limits travel and communication freedom, which can create isolation in romantic life. The feuds with siblings that are characteristic of this placement can create indirect family pressure on relationships. Plan deliberate short trips and travel within the schedule — this both remedies Saturn and creates space for romantic connection. The native\'s strong willpower can be a powerful asset in maintaining committed relationships through difficulty.',
    job:     'Saturn in the 3rd is a good professional placement — the house of struggle suits Saturn\'s energy well. The native works hard, has strong willpower, and can face difficulties that others cannot. However, cash flow is tight. Plan and take short trips deliberately — these unlock professional opportunities. The house should not have entrances facing South or East. Drop alcohol into unplastered land for 43 days. Feed and serve dogs as a regular spiritual-professional remedy.',
    edu:     'Saturn in the 3rd house creates a limited physical range but a focused, disciplined mental approach to learning. Subjects requiring persistence, willpower, and methodical effort are supported. The native may face eyesight issues — regular eye checkups and distributing eye medicines to the needy are recommended remedies. Dark room in the house is specifically noted as extra beneficial for this placement — it supports concentrated study and Saturn\'s introspective nature.',
    health:  'Saturn in the 3rd house can cause weak eyesight — a characteristic health concern. Distributing eye medicines for free is a specific charity remedy that serves this placement. The native should not have house entrances facing South or East. Take deliberate short trips in the schedule. Serve and feed dogs. Drop alcohol into unplastered land for 43 days (especially important if Saturn is harming the 5th house). Having a dark room in the house is extra beneficial for the native\'s overall wellbeing.',
  },
  // House 4 — Saturn in 4th from Moon
  {
    wealth:  'The 4th house belongs to the Moon, and Saturn gives mixed results here. The native will be devoted to their parents and have a loving nature. However, there can be a member of the family associated with the medical profession — potentially indicating health-related expenses. The native is found to be dull during the day and active at night. They may face delays in acquiring property but will finally get it. Saturn causes bone problems for the mother — arthritis, joint pains, back pain — and similar bone issues for the native when they grow old. Pour milk in a well for 43 days and pour rum in running water as remedies.',
    career:  'Saturn in the 4th house creates disparities between the native and their family members — they may not get along well. The native can get addicted to alcohol — a serious hazard to manage. There may be a well or a hand-pump near the native\'s place of birth, indicating a certain groundedness and rootedness. For career, the mixed results of this Saturn mean that work must be balanced with domestic responsibilities. Saturn\'s 10th drishti (from the 4th) reaches the 1st house — reinforcing the need for personal discipline. Take care of the mother\'s health proactively.',
    family:  'Saturn in the 4th house is fundamentally about the home, parents, and family structure. The native is devoted to parents and has a loving nature. However, Saturn causes bone problems for the mother (arthritis, joint pain, back pain) — taking care of her health is a primary karmic responsibility. The native must refrain from alcohol, killing snakes, laying house foundations at night, and drinking milk at night when Saturn is malefic. Offer milk or rice to crows or buffaloes as a remedy. Take homeopathic medicines as an alternative to alcohol.',
    love:    'Saturn in the 4th house creates a tense domestic environment that can spill into romantic life. The native is active at night and dull in the day — this rhythm can affect relationship timing and availability. The devotion to parents is genuine and strong — a partner who appreciates this devotion will find the native loyal and loving. Offer milk to snakes, pour milk in a well for 43 days, and pour rum in running water as remedies that ease the Saturn 4th tensions.',
    job:     'The native with Saturn in the 4th works better at night than during the day. Careers in fields that support nighttime activity, or that involve deep groundedness and structural work, are naturally aligned. Family responsibilities create career constraints — balancing both requires Saturn-like discipline and structure. Saturn here causes bone-related problems to the mother and similar issues to the native in old age — health savings and planning are essential career-adjacent priorities. Refrain completely from eating fish.',
    edu:     'Saturn in the 4th house creates a home learning environment that is mixed — devotion to parents is genuine but family disruptions can affect study. The native is sharper at night, making nighttime study particularly effective. Subjects related to earth sciences, construction, agriculture, and medicine (given the family medical connection) are supported. Saturn\'s 7th house drishti from the 4th reaches the 10th house — maintaining career discipline while studying is important.',
    health:  'Saturn in the 4th house directly causes bone-related problems — for the mother (arthritis, joint pains, back pain) and for the native as they age. Key remedies: offer milk to snakes, offer milk or rice to crows or buffaloes, pour milk in a well for 43 days, pour rum in running water, and refrain completely from eating fish. Take homeopathic medicines as an alcohol alternative if needed. When Saturn is malefic, avoid alcohol, killing snakes, laying house foundations at night, and drinking milk at night.',
  },
  // House 5 — Saturn in 5th from Moon
  {
    wealth:  'Saturn in the 5th house belongs to the Sun, and Saturn being an inimical planet here gives adverse effects especially regarding children and creative wealth generation. This Saturn is called "the snake that eats children" in classical texts. Financially, the native should not buy or construct a house until they are 48 years of age — if they do so earlier, their son can suffer. The native should live in a house constructed or bought by their son. Offer almonds in the temple and bring half of them back home to keep. Pour Surma in running water for 43 days. Do not eat too many sweets.',
    career:  'The native with Saturn in the 5th is proud and arrogant — a quality to manage carefully in professional settings. If the native has a hairy body, they tend toward dishonesty — a classical marker to be aware of. The native is interested in history, archeology, antiques, law, and old classic films related to history and treasure hunts — subjects and careers that align with Saturn\'s love of the ancient. Pursuing law is specifically recommended. Problems in education are common — the native couldn\'t get into the college of choice or couldn\'t study as desired. Distribute salty things when celebrating a son\'s birthday.',
    family:  'Saturn in the 5th house gives adverse effects for children — problems in conceiving, babies born through surgical procedures, children who leave early to make their own lives, disobedient children who cause tussles. However, this placement makes the native\'s children extremely successful in their own lives — a paradox. The native should keep articles related to Jupiter and Mars in their ancestral home for the welfare of children. The native should live in a house built by their son.',
    love:    'Saturn in the 5th house creates complex romantic dynamics — the native may be proud and arrogant in love. Romance is viewed through the lens of history, tradition, and structure rather than spontaneity. The cautionary note about not building a house until 48 applies to love too — settling down prematurely creates difficulties. Maintain good moral character and avoid romantic shortcuts or affairs. Offer almonds in a temple and keep half at home as a remedy for romantic clarity.',
    job:     'The native is drawn to history, archeology, law, antiques, and old films — careers in these domains align naturally with Saturn\'s 5th house energy. Problems in early education may delay the career start, but Saturn always delivers results in time. Do not eat too many sweets. Distribute salty things at son\'s birthday celebrations. Pour Surma in running water for 43 days. Offer almonds in the temple and keep half at home. These remedies unlock the professional potential of this Saturn.',
    edu:     'Saturn in the 5th house creates problems in education — the native cannot study as desired or get into the college of choice. However, interests in history, archeology, antiques, law, and classic subjects are genuinely enriching fields of study that Saturn supports. The native who persists through educational setbacks and focuses on these Saturn-aligned subjects will find a path. Offer almonds in the temple and bring half home. Distribute salty things at celebrations as recommended remedies.',
    health:  'Saturn in the 5th house can cause the native to be proud and arrogant — monitor ego-driven health decisions. Baby born through surgical procedures is a specific health marker for children. The native should not build a house until 48 (or their son can suffer health consequences). Keeping articles related to Jupiter and Mars in the ancestral home protects children\'s health. Do not eat too many sweets. Pour Surma in running water for 43 days. Offer almonds in the temple as protective health remedies.',
  },
  // House 6 — Saturn in 6th from Moon
  {
    wealth:  'Saturn in the 6th house is a good position for Shani. The native will be disciplined, committed, honest, and sincere in financial matters. However, they can live in a corner plot house and will face delays in finding employment or switching jobs. They are fond of shoes and wallets and often receive wallets as gifts. The 3rd house drishti falls on the 8th house — so avoid costly lotteries, casinos, and speculation as this creates sudden losses. Foreign settlement is possible but only after 30 years of age and after great delays — the visa may be rejected multiple times, but persistence always succeeds. With a good placement of Ketu, this Saturn showers the native with wealth, profitable journeys, and happiness from children.',
    career:  'Saturn in the 6th house is good for Saturn. The native has clarity in what they are doing and is disciplined in their approach — highly committed, honest, and sincere. The 3rd drishti falls on the 8th house — do not buy costly lotteries or gamble. The native should chalk out their plans at night as this proves beneficial, and work done during the night is also specifically beneficial. The native should get married only after 28 years of age. During Saturn\'s dasha, make a visit to a court every 3 months and get minor legal work done or eat at the canteen there. Take care of a black dog and offer vegetarian meals to it.',
    family:  'Saturn in the 6th house can bring court cases that the native will win, but going around courts during Saturn\'s time period is characteristic. Foreign settlement for the family is possible but delayed until after 30. Once the native settles abroad (or in a culturally different place), Shani will not let them return home easily. The native should get married only after 28. Saturn in the 6th with good Ketu brings wealth, profitable journeys, and happiness from children to the family. Serve snakes for children\'s welfare.',
    love:    'Saturn in the 6th house creates the condition for foreign settlement after marriage (after 30), which can be a romantic opportunity for those who love travel or foreign connections. The native\'s commitment, honesty, and sincerity make them reliable partners. However, they must marry after 28 years of age — early marriage is contraindicated. The dark room in the house is a Saturn remedy that may also create an interesting private, night-owl domestic aesthetic. Stay away from leather products.',
    job:     'Saturn in the 6th is good for professional discipline, clarity, and honest work. The native should plan and execute work at night — nighttime work yields especially good results. Making court visits every 3 months during Saturn\'s dasha period is a recommended professional ritual. Stay away from leather and iron items, especially when Saturn transits in the annual horoscope. Take care of a black dog and offer it vegetarian food. With malefic Saturn, avoid leather and iron purchases entirely.',
    edu:     'Saturn in the 6th house creates a disciplined, focused approach to study. Night-time study is particularly beneficial for this native. The native has clarity in their intellectual pursuits and is committed, honest, and sincere in educational work. Serve snakes for children\'s welfare (and by extension, educational outcomes for children). The 3rd drishti on the 8th house warns against speculative academic shortcuts. Saturn in the 6th with good Ketu brings happiness from children and their education.',
    health:  'Saturn in the 6th house is good for health management — discipline and commitment apply to health routines as well. However, the native should not buy footwear during the year if Saturn transits in the annual horoscope — an unusual but specific Vastu-health precaution. Stay away from leather products. Serve snakes for children\'s welfare. Take care of a black dog with vegetarian food. The 3rd drishti on the 8th house means sudden health events from speculation or gambling are a risk — avoid these entirely.',
  },
  // House 7 — Saturn in 7th from Moon
  {
    wealth:  'Saturn in the 7th house is not a good placement for married life. If Saturn is in the 7th with an empty 1st house, it functions as a good Saturn. Professions and businesses associated with Saturn — machinery and iron — are profitable for this individual. The native can be interested in partners who are much older or much younger than them (a minimum 3-year age difference is characteristic). A darker spouse proves more beneficial than a fair one. If the native maintains a good relationship with their spouse, they will be rich, prosperous, and enjoy a long healthy life. Feed black cows and keep honey in mud pots in the house.',
    career:  'Saturn in the 7th house with Jupiter in the 1st gives the native good benefits from the government — a specific combination to look for. Saturn-related professions (machinery, iron, manufacturing) are profitable. Extreme caution around adultery and drinking — these behaviors make this Saturn malefic and destroy what it protects. The native who gets married after 22 years of age may experience hampered eyesight — an unusual marker. Serve and feed black cows as a remedy. Keep honey filled in mud pots in the house.',
    family:  'Saturn in the 7th house can cause the spouse to cheat the native. The spouse\'s health will be affected by this placement. Marriage is typically delayed — usually occurring around 32-34 years of age. Jupiter\'s drishti on the 7th house can solve the marriage delay problem. The native must accept their spouse with complete discipline — getting married multiple times is not a solution. Feeding black cows and keeping honey in mud pots are specific family-protective remedies.',
    love:    'Saturn in the 7th house causes extreme delays in getting married — around 32-34 years on average. After marriage, many problems can arise and divorce is a risk. The interest in partners with large age differences is characteristic of this placement. The key protective measure is maintaining a good relationship with the spouse — this directly produces prosperity and longevity. Avoid adultery and alcohol completely as these make Saturn malefic and destroy the marriage. A darker spouse is more beneficial than a very fair-complexioned one.',
    job:     'Saturn in the 7th house makes businesses related to Saturn (machinery, iron, construction) profitable. If Jupiter is in the 1st house simultaneously, government benefits are available. The native must be disciplined and avoid adultery and alcohol — these behaviors trigger this Saturn\'s malefic side severely. The native who maintains integrity in personal life will find professional life stable and prosperous. Feed black cows and keep honey in mud pots in the house as regular remedies.',
    edu:     'Saturn in the 7th house impacts education indirectly through the spouse connection — the quality of the marital relationship affects overall wellbeing and thereby educational focus. Saturn-related subjects (engineering, mechanics, agriculture, administration) are natural academic interests. Getting married after 22 may hamper eyesight — for students near this age, be aware of eye health as an academic factor. The native who maintains discipline in personal matters will find educational clarity follows.',
    health:  'Saturn in the 7th house will affect the spouse\'s health — this is a consistent effect. The native who gets married after 22 may experience eye problems. Avoid adultery and alcohol completely, as these trigger serious health consequences for both native and spouse. Serve and feed black cows as a health remedy. Keep honey filled in mud pots in the house. The native\'s own health and longevity are directly tied to the quality of their marriage — a good marital relationship yields good health and long life.',
  },
  // House 8 — Saturn in 8th from Moon
  {
    wealth:  'Saturn alone, or Saturn with Ketu, in the 8th house is considered to be good — these are Saturn\'s own domains in a sense. The 8th house is actually the headquarters of Saturn, but bad results occur if Mercury, Rahu, and Ketu are malefic in the horoscope simultaneously. The native can face sudden losses — plans will be ruined, especially during Saturn\'s time period. However, the astrologer quality balances this house — being an astrologer specifically is noted as a counterbalance to the sudden losses of this placement. The native\'s brothers will be their enemies. Keep a square piece of silver in the home locker as a key remedy.',
    career:  'Saturn in the 8th house is excellent for an astrologer — this individual contributes something meaningful to the world of astrology. Every 5 years, the native undergoes a total personality change and complete transformation. This placement causes sadness and pain but gives long life. The father\'s lifespan will be cut short. Issues with younger paternal uncles (chacha) are characteristic. Saturn in this house or transiting the 8th in the annual horoscope will cause the back light of the native\'s vehicle to be broken. Construction problems may also arise. Keep a square piece of silver in the home locker.',
    family:  'Saturn in the 8th house is Saturn\'s own headquarters. The native\'s brothers become their enemies. The father\'s lifespan is reduced. Issues with younger paternal uncles are characteristic. The native will live in a house at a dead end or on a corner street. Saturn with Ketu here is considered good. If Mercury, Rahu, and Ketu are malefic simultaneously, bad results occur. The native or their spouse should learn astrology — this specifically balances the 8th house energy. Have a bath with milk or add milk to bath water as a remedy.',
    love:    'Saturn in the 8th house creates a personality transformation every 5 years — a partner must be prepared for this cyclical reinvention. The placement brings sadness and pain but also depth, resilience, and a profound approach to life. The native will live in a house on a corner street or at a dead end. Sit on a stone or wooden stool while bathing, and have a bath with milk — these remedies ease the relationship-affecting sadness of this placement. Float black lentils in running water. Keep a square piece of silver in the home locker.',
    job:     'The 8th house is Saturn\'s headquarters — for the right professions (astrology, research, occult studies, investigation), this is an excellent placement. Every 5 years there is a complete professional reinvention. Sudden losses in plans are characteristic — maintain flexibility and backup career plans. The native or their spouse should learn astrology as a balancing practice that directly counters the chaotic elements of this Saturn. Float black lentils in running water. Keep silver in the home locker.',
    edu:     'Saturn in the 8th house supports deep, transformative study — especially in astrology, occult sciences, research, and subjects related to death, transformation, and hidden knowledge. The native or their spouse learning astrology is specifically noted as the balancing remedy for this placement. Sit on a stone or wooden stool while bathing. Have a bath with milk. Study subjects that naturally align with Saturn and the 8th house — depth, research, and ancient knowledge are the educational domains here.',
    health:  'Saturn in the 8th house can cause sadness and pain but also confers long life. The father\'s lifespan may be shortened. Construction problems may manifest as health-environment issues. Saturn or Varshphal Saturn in the 8th causes the back light of the native\'s vehicle to break — take special care during driving. Remedies: learn astrology (either native or spouse), keep a square piece of silver in the home locker, have a bath with milk or add milk to bath water, sit on a stone or wooden stool while bathing, and float black lentils in running water.',
  },
  // House 9 — Saturn in 9th from Moon
  {
    wealth:  'Saturn in the 9th house is highly spiritual but does not give good luck even when placed in the house of luck — Saturn believes only in karma, not fortune. The placement can cause ill health to the native and their father. Good results come when the native follows their traditional values strictly. The native will have three houses to their name — a specific wealth indicator. They can work in travel, tourism, or civil engineering. The native should shelter and care for 3 generations in their home — this protects against Saturn\'s ill effects. If the native is kind and helpful in nature, Saturn always gives good results here.',
    career:  'Saturn in the 9th does not give luck — only hard work and karma produce results. Careers in travel, tourism, or civil engineering are natural fits. The native will enjoy a long and happy life if they follow dharma. A son will be born, though late. The native should go to a temple and pray for 43 consecutive days for beneficial results. Accept and follow the traditions of the house. Get involved in religious activities and respect teachers and behave well with them. Take up work associated with Jupiter (gold, kesar) or Moon (silver, textiles) for best career results.',
    family:  'Saturn in the 9th house can cause ill health to the native and their father. The native will have three houses — but if Saturn is malefic, they may face health issues or even die while the third house is being constructed. Male natives should not construct a house while their wife is pregnant. The remedy of sheltering 3 generations in the home is specifically prescribed. Offer rice or almonds in a running water source. The native who is kind and helpful will find Saturn here is ultimately protective.',
    love:    'Saturn in the 9th demands adherence to tradition in love and marriage. The native should accept and follow the traditions of the house — this is both a spiritual practice and a relationship-protecting measure. Jupiter (gold/kesar) and Moon (silver/textiles)-related work is recommended as a professional remedy that also stabilizes the romantic life by creating karmic alignment. Go to a temple for 43 consecutive days. Respect teachers. A son will be born late — patience in family planning.',
    job:     'Travel, tourism, and civil engineering are the career paths aligned with Saturn in the 9th. The native must work hard as luck is minimal — karma is the only currency. The native who follows traditional values will always have a long and happy professional life. Offer rice or almonds in a running water source. Take up work associated with Jupiter (gold, kesar) or Moon (silver, textiles) for the best results. These recommendations align both the professional and spiritual lives under this placement.',
    edu:     'Saturn in the 9th house values traditional education and structured learning. Following the family\'s educational traditions and respecting teachers are key karmic imperatives. The native cannot rely on luck in examinations — only systematic study and hard work produce results. Go to a temple for 43 consecutive days as a study-supporting ritual. Get involved in religious activities. Subjects aligned with travel, construction, law, and classical traditions are supported.',
    health:  'Saturn in the 9th house can cause ill health to both the native and their father. The native will have three houses — a malefic form can mean health issues or death during the construction of the third house. Male natives should never construct while their wife is pregnant. The shelter-3-generations remedy is protective. Go to a temple for 43 consecutive days. Offer rice or almonds in a running water source. Accept and follow traditions — deviation brings health consequences. The native who is kind and helpful will find good health throughout life.',
  },
  // House 10 — Saturn in 10th from Moon
  {
    wealth:  'Saturn in the 10th house is Saturn\'s own domain — this Saturn usually gives good results because the 10th is Saturn\'s natural house. The native receives good support and favors from the government. They are hardworking and enjoy working hard. With Jupiter or Moon in the 4th house, this gives good financial stability. But if the native turns lazy, it becomes the root cause of all problems. The native works slowly and carefully — slow and steady wins the race is their mantra. They should sit in one place to do their work for maximum results. The native enjoys good wealth and property provided they do not buy or construct their own home.',
    career:  'Saturn in the 10th house is a powerful career placement — this is Shani\'s own house. The native receives government support and favor. They are ambitious and hardworking. Critical rule: do not buy or construct their own home at these ages — 21, 33, 39, 45, 51, 57, 63, 69, 75, 81 — as this creates financial loss post-construction. The native should be shrewd in actions. Offer food to 10 blind people. Offer 400g Bengal gram lentils (chane ki dal) to a running water source for 100 consecutive days — the 101st day proves fruitful.',
    family:  'Saturn in the 10th house with Jupiter or Moon in the 4th provides good financial stability for the family. The native must be careful about buying or constructing their own home at the listed ages — doing so causes financial loss that affects the whole family. The native is ambitious and hardworking, which supports family financial security. The native should do work related to residence permits (tik ka kaam) for better stability. Go to temple regularly and avoid alcohol, eggs, and meat.',
    love:    'Saturn in the 10th house creates a workaholic who works slowly and carefully — this dedication to career can create time pressures in romantic life. The native enjoys good wealth and property when they don\'t build their own home, which creates an unusual domestic dynamic. The spouse benefits from the native\'s government connections and steady work ethic. Be shrewd in major life decisions including romantic ones. Go to temple regularly as a grounding romantic remedy.',
    job:     'Saturn in the 10th is Saturn\'s home — the finest career placement for this planet. The native receives government support and favors, is ambitious, hardworking, and committed. Do not construct or buy a home at the specifically listed ages to avoid financial loss. Do work related to residence permits (tik ka kaam) for better stability. Offer 400g Bengal gram lentils to a running water source for 100 days — the 101st day proves fruitful. Offer food to 10 blind people as a powerful career-supporting charity.',
    edu:     'Saturn in the 10th house creates a methodical, disciplined approach to education — slow and steady wins the race applies to academic work. The native sits in one place and works through problems carefully. Go to temple regularly. The native should not consume alcohol, eggs, or meat. Avoid laziness at all costs — this is the only genuine enemy of this Saturn\'s educational potential. The natural subjects are those related to government, administration, construction, and public service.',
    health:  'Saturn in the 10th house is good for health when the native maintains ambition and hard work. If the native turns lazy, all problems begin. Go to temple regularly. Do not consume alcohol, eggs, or meat. Avoid constructing or buying a home at the listed ages to prevent financial stress that impacts health. Offer food to 10 blind people as a charity that maintains karmic health balance. Offer 400g Bengal gram lentils to running water for 100 days. The 101st day proves fruitful.',
  },
  // House 11 — Saturn in 11th from Moon
  {
    wealth:  'Saturn in the 11th house will help the native\'s destiny shine — the fate is decided at 48 years of age. The native will earn well and help others earn as well. They will never remain childless. However, they will have a limited social circle, and friends and relatives will be problematic. Friends will only remember them for alcohol parties — a specific social dynamic to navigate carefully. Saturn in the 11th causes delays in the fulfillment of desires (11th is the house of desires), and Saturn doesn\'t allow greed. If Mercury is in the 3rd house, this placement is considered bad for financial matters. Saturn here gives results depending on Rahu and Ketu\'s positions.',
    career:  'Saturn in the 11th house makes the native earn well and help others earn. The fate is decided at 48 — the career truly crystallizes and reaches its determined level at this age. The native must maintain cordial relationships with friends and relatives no matter how unruly they are — insulting them causes Saturn to act against the native. Before starting any important work, place a vessel filled with water and drop oil or alcohol on the earth for 43 consecutive days. Maintain a good moral character. Do not drink alcohol. Good or bad results depend on Rahu and Ketu\'s positions.',
    family:  'Saturn in the 11th will never leave the native childless — this is a protective promise of this placement. But friends and relatives will be consistently problematic. Social circle is limited. Friends remember the native only for alcohol-related social events. The native must stay cordial with all of them regardless. Before important family decisions, place a vessel of water and drop oil or alcohol on the earth for 43 days. Maintain good moral character. Do not drink alcohol.',
    love:    'Saturn in the 11th house creates a specific dynamic where the native must maintain cordial relationships with difficult friends and relatives — insulting them triggers Saturn\'s negative response. This social discipline extends to romantic life. The native will never be childless, which is reassuring for those who desire a family. The delay in desire fulfillment means romantic and family desires take longer than expected to materialize. Patience and moral integrity are the governing principles.',
    job:     'The native earns well and helps others earn — a natural quality for leadership and mentoring roles. The fate is decided at 48 years of age — career peaks and crystallizes at this point. Maintaining cordial relationships with difficult colleagues and associates is a karmic imperative, not merely a social grace. Before starting important work, place a vessel of water and drop oil or alcohol on the earth for 43 consecutive days. Maintain good moral character and avoid alcohol consumption.',
    edu:     'Saturn in the 11th house supports learning that helps others learn as well — teaching, mentoring, and knowledge-sharing are natural educational expressions. If Mercury is in the 3rd house, this placement becomes financially difficult — monitor this combination. The fate-deciding age of 48 applies to educational credentials as well — the full value of one\'s education may not be recognized until that life milestone. Maintain good moral character throughout the educational journey.',
    health:  'Saturn in the 11th house is generally protective of health through the promise of not being childless and helping others earn. However, problematic friends and the alcohol-party social dynamic create health risks. Do not drink alcohol — this is specifically prescribed. Maintain good moral character. Before important health-related decisions, place a vessel of water and drop oil or alcohol on the earth for 43 days. The fate-deciding age of 48 marks a health milestone as well — Saturn\'s full health teaching crystallizes around this age.',
  },
  // House 12 — Saturn in 12th from Moon (Sade Sati begins)
  {
    wealth:  'Saturn in the 12th house gives good results in this house overall. The native will have no enemies. This house is related to investments. The native will have many houses; their family and businesses will prosper and they can become extremely rich — but only through making the right investments. They will have high expenditure. The native can incur huge losses related to wealth if undisciplined. They will settle abroad, though this may happen later in life. This placement can make a person ultra rich through correct long-term investments. If the native starts drinking alcohol and consuming too much non-veg food, or illuminates the dark room in the house, this Saturn becomes malefic.',
    career:  'Saturn in the 12th house brings the beginning of Sade Sati, which adds a layer of challenge even to this generally positive placement. The native will settle abroad though somewhat late. For female natives, this placement means high chances that the in-laws live close to her maternal home — an interesting family-career geographic dynamic. The native should be mindful of expenditure and protect their wealth. Start an SIP with minimum Rs 1000 per month and maintain it — systematic investments are necessary. Do meditation to balance the house.',
    family:  'Saturn in the 12th house means the family will prosper and the native will have many houses. For female natives, in-laws likely live close to the maternal home. The native will bring down their spouse\'s morale by consistently pointing out something negative — a specific behavioral pattern to consciously correct. They should not indulge in extra-marital affairs. The native should not drink alcohol or consume excessive non-veg food. They should not illuminate the dark room in the house. Keep a pouch of fennel seeds under the pillow for sleep quality.',
    love:    'Saturn in the 12th house creates a pattern of pointing out negatives in the spouse — the native must consciously work against this tendency as it undermines the relationship. No extra-marital affairs — this is specifically warned against. The male native\'s wife brings down his morale if he is morally compromised. The native who invests in the relationship as a long-term asset (like the SIP investment remedy) will find that the marriage prospers. Keep fennel seeds under the pillow for restful sleep that supports relationship health.',
    job:     'Saturn in the 12th house gives good general results — no enemies, many houses, prosperous business. Foreign settlement and abroad work are possible but take time. The key financial discipline is creating and maintaining systematic investments (SIP minimum Rs 1000/month). Create discipline while spending money — watch every penny. Do meditation to balance the 12th house. Take 12 almonds in a black cloth, tie and place in an iron pot in a dark room in the South East for favorable results. Do not illuminate the dark room.',
    edu:     'Saturn in the 12th house supports solitary, deep, and introspective study. Systematic and long-term study programs that require sustained investment (like an SIP) yield the best results. Meditation to balance the house is also an educational practice — contemplative learning flourishes here. The dark room in the South East direction (iron pot with 12 almonds in black cloth) is specifically recommended as a study-supporting practice. Do not illuminate the dark room as this weakens Saturn\'s positive influence.',
    health:  'Saturn in the 12th house gives good results generally but requires specific lifestyle discipline. Avoid alcohol and excessive non-vegetarian food completely. Do not illuminate the dark room in the house — this makes Saturn malefic. Keep a pouch of fennel seeds under the pillow for sleep quality. Take 12 almonds in a black cloth, place in an iron pot in a dark room in the South East direction. Do meditation regularly. Start and maintain systematic investments — financial health directly supports physical health for this placement.',
  },
];

// ─── RAHU/KETU AXIS TEXTS ─────────────────────────────────────────────────────
// Indexed by Rahu's house from moon sign (1–12)
const RAHU_TEXT = {
  wealth:  [
    '',
    'Rahu in the 1st house intensifies desires and ambitions for success, recognition, and status. There is a strong drive to achieve through unconventional and bold paths. Rahu in the 1st harms the Sun wherever it sits — if Sun is in the 4th, the native will suffer from cash flow problems; if Sun is in the 12th, bedroom conflicts and sleep disorders arise. Open land or a sewage line near the home may be present. Moon can calm Rahu and Mars can control it — strengthening these planets through remedies is key to financial stability.',
    'Rahu in the 2nd intensifies desires related to wealth, possessions, and material success with unconventional approaches to financial matters. This native can make a fortune in the share market during Jupiter\'s Mahadasha if Jupiter is strong in the horoscope. If Rahu is weak, the native may have toilets in the North-West direction which troubles their finances — eradicate with Vastu remedies. If Rahu is in the 2nd and Saturn comes to the 1st in the annual horoscope (Varshphal), the native becomes wealthy that year. Good family financial support if family relations are maintained.',
    'Rahu in the 3rd brings great wealth and a long life when it is beneficial. The native starts earning at a younger age and is hardworking and a perfectionist. They may have influential or rich in-laws. However, money given to relatives or friends will not return to the native. Either they buy too many cars in life or face trouble buying even one car with their own money — an unusual financial marker. Their sister may become a widow in the 22nd or 32nd year of life if Sun and Mercury are also in the 3rd house. Never keep ivory things or elephant teeth in the house.',
    'Rahu in the 4th gives good chances of living far from one\'s birthplace. The native will be intelligent and wealthy if the Moon is exalted or placed in the 1st, 4th, 5th, or 9th house. Their taste in luxury will be exceptional and out-of-the-box. In-laws become rich or supportive after marriage. However, there can be instability in business. The native may be a night owl. A possibility of a dumping ground, railway track, or public toilet near the home exists. Installing an oven in the ground or altering the roof signals malefic activity. Wear a silver chain or bracelet and drink water from a silver glass.',
    'Rahu in the 5th creates a strong inclination toward speculative ventures, investments, and risk-taking including gambling — great caution is advised in financial matters. The native has great observation skills. Problems in progeny or abortions may occur. The native loves their children excessively. Their grandfather (nana or dada) may have had two wives. After the birth of a son, the wife may face health trouble. Chances of two marriages due to desire for passion. Do not get involved in adultery and after 2 years of marriage, remarry the wife ceremonially. Drink water from a silver glass.',
    'Rahu in the 6th gives ambitious aspirations in service, employment, and daily work — the native seeks recognition and success in professional roles. The more people criticize this native, the more they rise. Enemies get destroyed automatically. Extremely intelligent. If Mercury or Mars is in the 12th house, Rahu gives bad results (illness in the home). The native or family member may have had pret badha (spiritual disturbance). Rahu can save the native from bad circumstances at the last moment. Interest in technology, medicine, or pharmaceuticals is indicated. Keep dogs with black hair as a beneficial remedy.',
    'Rahu in the 7th can make the person rich but the wife would suffer in health or career. The spouse will doubt the native\'s character. Dissatisfaction in marriage is common — if Jupiter aspects the 7th house, less dissatisfaction is experienced. The spouse may have headaches and gastric issues. If a female gets married before 22 years of age, the spouse may die or divorce occurs. Engaging in business connected with Rahu (electrical equipment) leads to losses. If Mercury, Venus, or Ketu is in the 11th house, sister, wife, daughter, or son could destroy the native. Keeping dogs with black hair is beneficial.',
    'Rahu in the 8th house brings sudden betrayal — achanak se dhokha mil jana. Frequent job and business changes are characteristic. There is deep interest in occult sciences, mysticism, and hidden knowledge. In-laws may misinform the native about something before marriage. Profound and transformative life experiences shape this person deeply. Unconventional approach to intimacy and fascination with taboo subjects. Seepage (seelan) can be observed wherever the native lives. If Rahu comes to the 8th in the Varshphal, losses are felt 8 times more strongly. If Mars (benefic) is in 1st, 5th, or 8th, or benefic Saturn is in the 8th, the native can become very rich. Offer 8kg raw coal to running water.',
    'Rahu in the 9th leads to unconventional beliefs including inter-caste marriage and a non-traditional approach to philosophy and religion. Strong desire for success in higher education — ambitious academic goals are pursued. Wife may face miscarriage. The native should not be atheist — atheism brings bad results for this placement. Professions influenced by Saturn would be profitable. If Rahu is in the 9th and the 1st house is empty, health could be adversely affected and the native gets insulted and faces mental problems, especially from elders. Use saffron tilak, wear gold, and always keep a dog.',
    'Rahu in the 10th — Rahu Dasha mein duniya bas mein (during Rahu\'s period the world comes under control). The native is lucky for their father. Strong ambitions for recognition and success with a desire for a prominent public image. Rahu\'s influence leads to an unconventional and non-traditional approach to career — attracted to unique and innovative fields. If Rahu is malefic in the 10th, it adversely affects the mother or the native\'s own health. Public life and social status are significant concerns — success in the eyes of society is sought. Native is advised to cover their head. Feed blind people.',
    'Rahu in the 11th enhances desire for social recognition, achievements, and fulfilling ambitions with a strong drive to associate with influential and successful people. Excellent networking skills make it easier to build connections that contribute to goals. However, keeping aluminum in the house can cause financial trouble. People get excessive attention from everywhere — nazar lag jati hai (the evil eye strikes). In the Varshphal, if Rahu comes to the 1st house, the father\'s or grandfather\'s death is possible. If Mercury is in the 3rd house, this Rahu can isolate the native. Drink water from a silver glass. Do not take gifts from anyone.',
    'Rahu in the 12th impacts sleep quality and dreams — vivid dreams, nightmares, or inclination toward lucid dreaming. Strong fascination with foreign lands and cultures, possibly living abroad with unexpected or unconventional foreign experiences. Male natives may spend money on sexual indulgences. Money can go to medicines or hospitals. Expenses will be high and money savings are a problem if the native lives near their birthplace. Mental worries and bad bedroom relations are common themes. Take one meal in the kitchen. Drink water from a silver glass.',
  ],
};

// ─── MARS TRANSIT TEXTS (for monthly, house from moon) ────────────────────────
const MARS_TEXT = {
  love: [
    '',
    'Mars in the 1st house makes the native self-conscious and focused on self-improvement. This individual is good-natured, truthful, and will earn well after 28 years of age. High sexual energy and confidence mark this period. A mark on the face from an injury is characteristic. Government support and victory over enemies are indicated. Beneficial businesses include those related to Saturn (iron, wood, machinery). Whatever the native says spontaneously will come true — choose words carefully in love.',
    'Mars in the 2nd house is considered a bad Mars. The native channels energy into thinking about money and family. They are usually the eldest in the family or the one everyone listens to — though it is better to stay humble. In-laws will help acquire property and wealth. Guests\' happiness directly reflects the native\'s own happiness. A malefic Mars here creates a deceptive nature and risks of dying in quarrels. Mars with Mercury weakens willpower. Strengthen the Moon through textile business and donate yellow sweet rice.',
    'Mars in the 3rd house is a good placement as the 3rd is a negative house and Mars negates its bad effects. The native is extremely hardworking with high willpower and doesn\'t give up. Other people greatly benefit from this native though not vice versa. In-laws become richer after the wedding. The native tends to "eat, drink and make merry" causing health issues. They will have blood disorders. Bad relationship with brothers — maintain cordial relations for prosperity. Wear a silver ring or bangle in the left hand. Should be softhearted with brothers.',
    'Mars in the 4th house is a bad placement as Mars\'s fire and heat burns the Moon\'s cold water. Most energy is spent solving domestic problems. The mother is extremely strict, powerful, and dominating. The native is jealous-natured and lacks peace of mind. Anger issues are a major cause of life disruptions — affecting the mother and mother-in-law adversely. Stomach issues may lead to surgery. Good position for Vastu-related work. Offer sweet milk to banyan tree roots and apply the wet soil on the forehead. Place empty sugar bags on the roof to avoid fire damage.',
    'Mars in the 5th house gives good results as the Sun (5th house lord) is a friend of Mars. The native\'s ancestors were rich and linked to the medical or army field. Prosperity increases after the birth of sons. In early years, energy goes into personal education; later into children\'s development. Good in sports — favorable for sportspeople. Good position for Vastu work. Female natives face two miscarriages. Flimsy romance destroys mental peace and sleep. Maintain good moral character. Keep water in a pot below the head and drop it in a thorny flower pot each morning.',
    'Mars in the 6th house is an extremely bad placement as Mercury and Ketu (6th house lords) are inimical to Mars. The native is courageous, adventurous, and loves justice. Will benefit from Mercury-related businesses. Has an amazing ability to write — the pen proves mightier than the sword. Mars here exalts the Sun, supporting good government job positions. Health issues related to blood, legs, and spine. No male child with bad Mars here. Will have debts. Celebrating child\'s birthday causes home fights. Court cases and accidents during its dasha. Chant Ganesh mantra for parents\' health and to destroy enemies.',
    'Mars in the 7th house means most energy is spent fighting with the spouse — unable to enjoy married life fully. If the spouse\'s Mars is weak, they will fall ill often. Much energy is spent on business as well. This is an excellent Mars for ambitions coming true. Avoid Mercury-related things and relationships (sister, sister-in-law, nurses, maids, parrots, goats). Place a solid piece of silver in the house for prosperity. Always offer sweets to daughters, sisters, sister-in-law, and widows. Do not keep creeper plants or wide-leaf plants. Avoid parrots and musical instruments at home.',
    'Mars in the 8th house is a dangerous placement. The 8th house belongs to Saturn and Mars jointly, and no planet is comfortable here. The native\'s younger brothers will have adverse effects. A 4-8 year age gap with brothers is characteristic. Deep commitments are kept regardless of profit or loss. Energy is spent on completely useless tasks while thinking they\'re solving problems. Health troubles related to private parts, eyes, and stomach. Do not drive during Mars\'s dasha — serious accidents can wound the native. Wear a silver chain. Take blessings from widows.',
    'Mars in the 9th house is excellent — Jupiter (9th house lord) is a friend of Mars. Good for government jobs; a prestigious administrative job is possible by age 28. Trading related to warfare proves highly beneficial. Living in a joint family with brothers is advised. The native will have as many brothers as their father. The brother\'s wife will be very lucky for the native — work with the sister-in-law is specifically beneficial. Pray to and perform austerities for Lord Hanuman. Invest time in bodybuilding for good luck. Energy may be spent in conflict with the father. Obey elder brothers.',
    'Mars in the 10th is the best position — Mars is exalted in the 10th house (Capricorn). All energy goes into work — this person is a dedicated doer and workaholic. If born into a poor family, the family gets richer after their birth. If born into a rich family, they get richer. The native will be bold, courageous, healthy, and capable of setting traditions in society. They will look younger than their age. With Saturn in the 3rd, huge property and wealth gains come in later life. Do not sell ancestral property or inherited gold. While boiling milk, ensure it does not overflow.',
    'Mars in the 11th house gives good results especially if Jupiter is exalted. The native is courageous and just. Usually involved in business. Income keeps coming — money arrives from somewhere for this person. Energy is spent on friends and friendships; fights with friends are common. Colleagues and relatives also consume the native\'s energy. This placement is not good for the mother. Do not sell ancestral property. Keeping red vermilion (sindoor) or honey in an earthen pot at home gives good results.',
    'Mars in the 12th house gives good results as Jupiter rules the 12th. Rahu does not trouble the native here regardless of its position, because Mars controls Rahu from the 12th. Mars in the 12th controls all 8 other planets in the horoscope — a position of hidden strength. A hospital may be near the home. Most energy is spent on work and managing expenditure. Going abroad requires big fights and struggles to succeed. Problems with sleep are characteristic. Take honey first thing every morning. Consuming sweets and offering sweets to others increases wealth.',
  ],
  wealth: [
    '',
    'Mars in the 1st house is a good Mars — the native is good-natured and truthful. They will earn a lot of money and achieve powerful stature after 28 years of age. Government support and victory over enemies are assured. Businesses related to Saturn (iron, wood, machinery, manufacturing) give great profits. Whatever the native says spontaneously will come true — use the power of speech to affirm financial goals. Avoid accepting anything free or in charity. Do not associate with ascetics or saints. Avoid ivory items.',
    'Mars in the 2nd house channels energy toward money and family. In-laws help the native acquire property and wealth. The eldest sibling dynamic means the native must stay humble to avoid attracting envy. A malefic Mars here creates snake-in-disguise behavior and risks in conflicts. Mars with Mercury here weakens willpower in financial matters. Strengthen the Moon through textile business. Make in-laws arrange drinking water facilities for common people. Donate yellow sweet rice as a financial remedy.',
    'Mars in the 3rd house brings income through hardwork, courage, and communication. The native is a perfectionist who doesn\'t give up — this quality steadily builds wealth. In-laws become richer after the wedding. The "eat, drink and make merry" tendency must be moderated as it creates health and financial leakage. Blood disorders are a health-finance concern. Be softhearted with brothers for prosperity. Wear a silver ring or silver bangle/kada in the left hand. Keep ivory items at home.',
    'Mars in the 4th house directs energy toward domestic problems and property acquisition. Spends time acquiring property and solving property-related issues. Good position for Vastu-related work and real estate. However, the mother is strict and dominating, and anger issues disrupt family financial dynamics. Stomach issues may cause medical expenses. Offer sweet milk to banyan tree roots and apply the wet soil on the forehead. Place empty sugar bags on the roof of home or business to avoid destruction from fire. Keep a square piece of silver.',
    'Mars in the 5th house increases prosperity after the birth of sons. The native\'s ancestors were wealthy and connected to medicine or the military. Good for sports careers and Vastu-related work. Female natives may face two miscarriages — relevant medical expenses. Entering into flimsy romantic affairs destroys mental peace and creates financial disruption. Maintain good moral character for financial stability. Keep water in a pot below the head and pour it into a thorny flower pot the next morning. Offer reverence to ancestors and plant a neem tree.',
    'Mars in the 6th house is an extremely challenging placement that creates debts. No male child in the malefic form. Court cases and accidents during Mars\'s dasha period — financial and legal costs. Health issues related to blood, legs, and spine require medical expenditure. However, the native has the ability to write powerfully and benefits from Mercury-related businesses. Mars here exalts the Sun, supporting government job prospects. Distribute salty food when a male child is born. Chant Ganesh mantra. Male children should not wear gold.',
    'Mars in the 7th house means ambitions come true — an excellent Mars for business goals. Most energy goes into fighting with the spouse and into business simultaneously. Excellent overall for career ambitions materializing. Avoid Mercury-related things (sisters, nurses, parrots). Place a solid piece of silver in the house for prosperity. Offer sweets to daughters, sisters, and widows always. Do not keep creeper plants or wide-leaf plants. Avoid parrots and musical instruments. Repeatedly building and destroying a small wall is a specific structural remedy.',
    'Mars in the 8th house is a dangerous placement for finances. Younger brothers face adverse effects. Deep commitments are kept regardless of profit or loss — which can become a financial liability. Energy wasted on useless tasks that appear to solve problems but only add to them. Health troubles related to private parts, eyes, and stomach create unexpected expenses. Do not drive during Mars\'s dasha — accidents create financial and legal costs. Wear a silver chain. Take blessings from widows. Offer rice, jaggery, and chickpea gram at worship places.',
    'Mars in the 9th house is an excellent placement — government job and prestigious administrative career possible by age 28. Trading related to warfare is highly beneficial financially. Living in a joint family with brothers amplifies wealth. The brother\'s wife is very lucky for the native. The sister-in-law is specifically a financial good luck charm — work with her. Pray to Lord Hanuman. Invest in bodybuilding for good luck and vitality. Obey elder brothers. Offer rice, milk, and jaggery at worship places for 43 consecutive days.',
    'Mars in the 10th is the best career position — Mars is exalted here. The native is a dedicated workaholic doer. If born into poverty, the family gets rich after their birth. If already rich, they get richer — the native is the light of the family. Bold, courageous, and healthy, capable of setting social traditions. Looks younger than their age. With Saturn in the 3rd, huge property and wealth gains arrive in later life. Do not sell ancestral property or inherited gold. Ensure boiling milk does not overflow. Keep a brass deer in the West side of the house.',
    'Mars in the 11th house brings steady income — money keeps coming from somewhere for this native. Usually involved in business. The native is courageous and just in financial dealings. Energy spent on friends and friendships can be both a financial network and a drain. Not good for the mother. Do not sell ancestral property. Keep red vermilion (sindoor) or honey in an earthen pot at home for wealth amplification — a specific and potent remedy for financial accumulation.',
    'Mars in the 12th house means most energy goes into work and managing expenditure — financial outflows are a constant. Going abroad requires a big fight and many struggles. A hospital near home is a characteristic marker. Controls Rahu from the 12th, preventing Rahu-related financial disruptions. Take honey first thing every morning. Consuming sweets and offering sweets to others increases wealth specifically — the sweetness principle of this Mars is a direct financial remedy.',
  ],
};

// ─── VENUS TRANSIT TEXTS (for monthly, house from moon) ───────────────────────
const VENUS_TEXT = {
  love: [
    '',
    'Venus in the 1st house brings unconditional love for the self and through 7th house drishti, for the spouse. The native takes great care of their personality, dress, and fitness. Popular among the opposite sex, with high chances of a love marriage. The native is highly romantic and longs for love and sexual pleasures. Very gullible and not bold by nature. If Mars casts its drishti here, the marriage may be based primarily on sexual terms. Parents and spouse add luxuries to life. The native should not get married at 25 years of age. Should serve black cows. Avoid sex during daytime. Bathe with curd applied on the body every alternate day.',
    'Venus in the 2nd house is an excellent placement for finance and wealth creation — born with a silver spoon. Money, wealth, and property keep growing until 60 years of age. Money earned equals money spent for these natives. They love to splurge on luxurious items and cannot use second-hand things. Unconditional love for family but constant insecurity about their well-being. The communication style is pure, honest, and clear. If Saturn is placed or aspects here, it helps save money. Harmful for Jupiter\'s significators. Female natives may have trouble conceiving. Engage in businesses related to earthen goods, agriculture, and animals. Offer 2kg of cow\'s ghee in the temple.',
    'Venus in the 3rd house blesses the native with a charming personality — the opposite sex is naturally attracted. Loved by all but mostly introverted. The native loves siblings unconditionally. Will live in developed cities. Not a good placement as the 3rd house represents war and struggles opposite to Venus\'s qualities — the native is lazy and leaves tasks unfinished. The spouse will share responsibilities and save the native from deceit, theft, and harm. Avoid shortcuts in life — these cause loss of money. Extra-marital affairs mean living dominated by the spouse for life, which can harm the native\'s longevity. Respect the spouse and never insult them. Avoid flirting outside marriage.',
    'Venus in the 4th house is a good placement — Venus has digbala (positional strength) here, known to make the individual rich. Unconditional love toward the mother. Female natives are homely and family-oriented. The uncle will be rich. Love of property, especially commercial property. Wants the home environment to be simple and harmonious — any disruption to this causes deep sadness. Not a good placement for marriage — the spouse listens more to their own family. High chances of extra-marital affairs. Strong possibility of two wives for male natives. Venus in the 4th with Jupiter in the 10th has the Midas touch but only if the native is not too religious. Change the wife\'s name after marriage and remarry her ceremonially.',
    'Venus in the 5th house burns with the Sun\'s intense heat as the 5th is the Sun\'s main house. Unconditional love toward children. Learned individuals whose enemies don\'t stand a chance. High chances of love marriage. Multiple relationships and flirtatious tendencies cause the native\'s downfall and destruction. Dissatisfied love affairs are common. Affairs deteriorate the body. Venus with Rahu here brings extra-marital affairs into the public — the native will be caught. Maintaining good character brings good wealth and promotions after 5 years of honest married life. The wife of a male native has dignity and self-respect that helps the native through ups and downs. Do Kuber puja. One should not marry against parents\' wishes. Serve cows.',
    'Venus in the 6th house is debilitated here, but if the native keeps their partner happy and provides good comforts, money and wealth keep growing. The native loves acts of service (seva bhaav). Very friendly in nature. Can love their job intensely. Even acts of foolishness turn into something good for this individual. Being straightforward leads to success. Treat the spouse as a King or Queen. VI House Venus aspecting the 12th causes expenditure. The spouse should never be barefooted — causes illness to the wife and financial loss to the husband. Money kept in pockets somehow gets spent. Not a good placement for marriage — causes loss of relationships. For male natives, the wife may die before the husband. Female natives may face molestation — do not trust anyone easily. Do not accept clothes as gifts but can give clothes.',
    'Venus in the 7th house — Venus\'s own house, giving extremely good results. But this depends on the planet in the 1st house — if inimical to Venus (e.g., Rahu), the wife, married life, and household affairs are negatively affected. The male native will spend a big chunk of money on women. High chances of love marriage. A beautiful, well-behaved spouse. The native sees good changes and progress in life post-wedding. Business related to women (apparel, jewellery, beauty) is good. Wedding-related business is mightily beneficial. Should do high-profile business for high-end clients. Support from black women and women with asymmetrical eyes is very beneficial. Never domesticate white cows. Serve red and black cows. Donate sorghum equivalent to the spouse\'s weight to a temple.',
    'Venus in the 8th house gives rotten and poisonous results — no planet is considered truly benefic here. The native always pities themselves. No happy married life. For male natives: lower sperm count, unfulfilled desires for sex life. The wife of a male native is stern, irritable, and short-tempered — the native\'s own behavior is the cause. If the 2nd house is empty, never get married before 25 — this results in the spouse\'s death. Never take guarantee or stand as surety for anyone — this causes big troubles. During Venus\'s dasha, sudden losses for the individual. Female natives may face molestation or PCOS/PCOD. In-laws can be good and supportive. Can profit after a family member dies. Lucky with casino winnings or lottery. Can receive money suddenly without much work. Throw copper coin or blue flower in a gutter for 10 consecutive days.',
    'Venus in the 9th house clearly indicates that Lakshmi Devi is the native\'s favorite deity (isht devta) — they should definitely worship Lakshmi Devi. The native will have aesthetic home interiors. The native and their partner will be born very far from each other geographically. Can do well in life after 26 years of age. Venus does not offer fully good results in the 9th house. The native may become rich but only after intense hard work, and efforts are not properly rewarded. Difficult to get desired recognition. Dearth of male members, money, wealth, and property in the family. If Venus here is accompanied by Mercury or any malefic planet, heavy intoxication and disease from age 17 are indicated. The native\'s partner\'s health deteriorates post-wedding (for males); husband\'s health and finances trend downward post-wedding (for females). Chant Mahalakshmi Ashtak. Keep Sri Yantra crystal at home. Work with the father or take the father\'s support to succeed.',
    'Venus in the 10th house makes the native greedy and suspicious. Unconditional love toward public status — ready to lose their life but not their respect. Good to work under females or take their opinion. Always does good, classy work. Superiors will be friendly. Tough career period from 25-32 years of age. Attached to family. The native may have a heavy body. Interested in vehicles and will buy their own. Interested in handicrafts. Male natives may get into relationships at the workplace. Acting under the control and supervision of the spouse keeps the native safe from all troubles. Always protected from motor car accidents — even if an accident occurs, the native will not be harmed. Professions related to Saturn are beneficial. Stay away from excess alcohol. Complete self-restraint from alcohol and non-vegetarian food. Wash private parts with curd.',
    'Venus in the 11th house brings unconditional love toward friends and relatives. The native will get obedient servants. Always interested in giving lectures and sharing knowledge. Seems innocent but is extremely sharp-minded. Has a huge tendency to change decisions at the last moment. Very expensive tastes and luxurious interests cause misery. The maternal and paternal uncles are rich. The paternal uncle may not have a male child. Male natives may have many girlfriends. The male native should never make his wife the custodian of the treasury. The male native should marry a girl who has a supportive brother — her brother will be very beneficial. Male natives suffer from difficulty having children due to low sperm count. Drink milk in which a hot piece of gold has been dipped. Oil should be donated on Saturdays.',
    'Venus is exalted in the 12th house. The native earns more and creates luxury when they go far from home, or from home if their services reach foreign lands. Long-term investment of 20+ years will be greatly successful. Can be involved in long-distance love affairs. Indulges in various guilty pleasures. Will receive good resources from the father. High chances of extra-marital affairs. The male native\'s wife shields him from all troubles. Exceedingly advantageous to take help from women who have government favor. The wife is the reason for the native\'s fulfillment of desires — the native should never decide against the wife\'s will. The wife may face health problems (Venus is inimical to Jupiter). For female natives, all desires are fulfilled and she is head over heels in love with her partner. The wife should flush blue flowers in the gutter at sunset for good health. The wife giving charity to the needy enables her to defend the husband maximally.',
  ],
  wealth: [
    '',
    'Venus in the 1st house represents wealth luck — this is the luck that lifts you back up when you become zero in life. Good placement for Venus overall. The native will have a long joyful life. Parents and spouse add luxuries. The native can unconditionally love their business and treat it as their own child. Clothing business is highly profitable. However, wealth luck goes to zero if the native cheats on their partner in a committed relationship. Serve black cows. Avoid sex during daytime. Bathe with curd every alternate day. Take decisions according to the advice of well-wishers.',
    'Venus in the 2nd house is an excellent wealth placement — the native is born with a silver spoon and money, wealth, and property keep growing until age 60. Money earned equals money spent — expenditure keeps pace with income. Loves to splurge on luxurious items. If Saturn aspects or is placed here, it helps the native save money significantly. Never engage in businesses related to gold and jewellery. Businesses related to earthen goods, agriculture, and animals prove beneficial. Offer 2kg of cow\'s ghee in the temple. Feed cows turmeric-colored potatoes. Stay in a gaumukhi ghar (wider at the back, narrower at the front).',
    'Venus in the 3rd house brings income through charm, communication skills, and creative abilities. The native loves siblings unconditionally and lives in developed cities. Avoid shortcuts in life — they cause financial loss. The spouse saves the native from deceit, theft, and harm — treating the spouse with respect is a financial remedy. If planets in the 9th and 11th houses are inimical to Venus, many daughters are born and catastrophe may follow. Avoid playing too much music in the house. Respect the spouse always. Avoid flirting outside of marriage to protect wealth luck.',
    'Venus in the 4th house (digbala — positional strength) is known to make the native rich. The native loves acquiring property, especially commercial property for better profits. Good for businesses related to Mars (food or real estate). Never engage in Mercury-related businesses. If the native is not religious (important caveat — being religious here is bad), Venus in the 4th and Jupiter in the 10th creates the Midas touch. For these natives, Saturn gives disastrous results if they consume alcohol. Change the wife\'s name after marriage and remarry her ceremonially. Drop rice, silver, and milk in running water. Feed kheer or milk to women of the mother\'s age.',
    'Venus in the 5th house burns with the Sun\'s heat. Maintaining good moral character and staying within limits brings good wealth and job promotions after 5 years of honest, loyal, and sincere married life — a specific time frame for financial reward through virtue. Extra-marital affairs destroy peace of mind and all financial gains. The wife of the male native has dignity that helps through financial ups and downs. "The other woman" easily destroys the native\'s peace and happiness in every way. Do Kuber puja and chant Kuber Chalisa for wealth. Serve cows and take care of women of the mother\'s age. Native should not marry against parents\' wishes.',
    'Venus in the 6th house is debilitated here, but keeping the partner happy and comfortable directly causes wealth to grow. Money kept in pockets somehow gets spent — cash management requires discipline. It is important not to do business with the native\'s own money — use others\' resources. The first child will be rich and do well in life. The native should not leave any work half-way — ensure completion for financial results. Do not accept clothes as gifts but can give clothes. The spouse should not be barefooted — causes financial loss to the husband specifically. The native\'s enemies are people they once loved — avoid mixing love and business.',
    'Venus in the 7th house gives extremely good results as this is Venus\'s own house. The native sees good changes and progress post-wedding. Business related to women (apparel, jewellery, beauty) is excellent. Wedding-related business is mightily beneficial. Should do high-profile business for high-end clients, offering top-notch services. Support from black women and women with asymmetrical eyes proves highly beneficial financially. Donate sorghum equivalent to the spouse\'s weight to a temple. Throw blue flowers in a dirty canal for 43 days. Serve red and black cows.',
    'Venus in the 8th house can bring profits after a family member passes away. Lucky with casino winnings or lottery. Can receive money suddenly without much work. In-laws may be good and supportive to the native. However, during Venus\'s time period, sudden losses are possible. Never take guarantee or stand as surety for anyone. If one is associated with astrology, occult, manufacturing, or taxes, Venus in the 8th causes fewer financial troubles. Do not accept donations or gifts, especially of clothes. Throw a copper coin or blue flower in the gutter for 10 consecutive days. Visit places of worship and bow reverently.',
    'Venus in the 9th house brings potential for richness only after intense hard work. Efforts are not properly rewarded easily. Dearth of male members, money, wealth, and property in the family unless remedied. The native can do well after 26 years of age. Work with the father or take the father\'s support for success. Chant "Shreem" 108 times daily. Donate generously in a cow shelter (gaushala). Take care of cows and serve them — this is the ultimate wealth remedy for Venus in the 9th. While building a house, bury silver and honey in the foundation. Wear silver bangles or kada after applying red color on them.',
    'Venus in the 10th house — the native is always protected from motor car accidents; even if an accident occurs, the native will not be harmed. Professions related to Saturn are beneficial. The native always does good, classy, high-quality work. Superiors are friendly. Facing a tough career period from 25-32 years of age. Interested in vehicles and buys their own. Complete self-restraint from alcohol and non-vegetarian food. Wash private parts with curd. The western wall of the house should be built of mud. At times of illness, donate a black cow to the gaushala.',
    'Venus in the 11th house brings wealthy maternal and paternal uncles. The paternal uncle may not have a male child. The native has very expensive tastes that cause financial misery — manage luxury impulses carefully. The male native should never make his wife the custodian of the treasury. The male native who marries a girl with a supportive brother gains significant financial benefit through that brother-in-law relationship. Oil should be donated on Saturdays. Male natives suffer from difficulty having children — drink milk in which a hot piece of gold has been dipped as a remedy.',
    'Venus is exalted in the 12th house — the native earns more and creates luxury and glamour when going far from home, or by ensuring their services and products reach foreign lands. A long-term investment of 20+ years will be greatly successful. The native receives good resources from the father. The wife shields the native from all financial troubles. Taking help from women who have government connections is exceedingly advantageous. Mercury in the 2nd or 6th house makes the native prone to illnesses but also blesses with great literary talent and spiritual powers at age 59, along with a long life of around 96 years. The wife should flush blue flowers in the gutter at sunset. Give charity to the needy. Donate cows.',
  ],
};

// ─── RATING CALCULATION ────────────────────────────────────────────────────────

/** Score Jupiter's house for a given theme (1-5) */
function jupScore(house) {
  // Best: 1,2,5,7,9,10,11 | Moderate: 3,4,6 | Challenging: 8,12
  const scores = [0, 5, 4, 3, 3, 5, 4, 4, 2, 5, 5, 5, 3];
  return scores[house] || 3;
}

/** Score Saturn's house for a given theme (1-5) — Sade Sati houses: 12,1,2 */
function satScore(house) {
  // 6, 11 excellent; 3 good; 10 moderate; others challenging
  const scores = [0, 1, 2, 4, 2, 2, 5, 2, 1, 2, 3, 5, 1];
  return scores[house] || 3;
}

/** Overall monthly/yearly rating combining Jupiter, Saturn, Rahu factors */
function calculateRating(jupH, satH) {
  const jScore = jupScore(jupH);
  const sScore = satScore(satH);
  // Jupiter weighted 60%, Saturn 40%
  const raw = jScore * 0.6 + sScore * 0.4;
  return Math.max(1, Math.min(5, Math.round(raw * 10) / 10));
}

// ─── NAKSHATRA & PLANETARY EVENT DATA ────────────────────────────────────────

const NAKSHATRA_NAMES = [
  'Ashwini','Bharani','Krittika','Rohini','Mrigashira','Ardra',
  'Punarvasu','Pushya','Ashlesha','Magha','Purva Phalguni','Uttara Phalguni',
  'Hasta','Chitra','Swati','Vishakha','Anuradha','Jyeshtha',
  'Moola','Purva Ashadha','Uttara Ashadha','Shravana','Dhanishtha',
  'Shatabhisha','Purva Bhadrapada','Uttara Bhadrapada','Revati'
];

/** Get nakshatra of a planet from its sidereal longitude */
function getNakshatra(sidLon) {
  const lon = ((sidLon % 360) + 360) % 360;
  return Math.floor(lon / (360 / 27));
}

/** Get zodiac sign lord for Vedic context */
const SIGN_LORDS = ['Mars','Venus','Mercury','Moon','Sun','Mercury',
                    'Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'];

// ─── REMEDY TABLES ────────────────────────────────────────────────────────────

const REMEDIES = {
  Aries:       { mantra: 'Om Aim Hreem Kleem Chamundaye Vichche', deity: 'Lord Hanuman', day: 'Tuesday',   color: 'Red',    gem: 'Red Coral' },
  Taurus:      { mantra: 'Om Shukraya Namaha',                    deity: 'Goddess Lakshmi', day: 'Friday',   color: 'White',  gem: 'Diamond or White Sapphire' },
  Gemini:      { mantra: 'Om Budhaya Namaha',                     deity: 'Lord Vishnu', day: 'Wednesday', color: 'Green',  gem: 'Emerald' },
  Cancer:      { mantra: 'Om Chandraya Namaha',                   deity: 'Lord Shiva', day: 'Monday',    color: 'White',  gem: 'Pearl' },
  Leo:         { mantra: 'Om Suryaya Namaha',                     deity: 'Lord Surya', day: 'Sunday',    color: 'Gold',   gem: 'Ruby' },
  Virgo:       { mantra: 'Om Budhaya Namaha',                     deity: 'Lord Ganesha', day: 'Wednesday', color: 'Green',  gem: 'Emerald' },
  Libra:       { mantra: 'Om Shukraya Namaha',                    deity: 'Goddess Durga', day: 'Friday',   color: 'Blue',   gem: 'Diamond' },
  Scorpio:     { mantra: 'Om Namo Bhagavate Vasudevaya',          deity: 'Lord Hanuman', day: 'Tuesday',   color: 'Red',    gem: 'Red Coral' },
  Sagittarius: { mantra: 'Om Gurave Namaha',                      deity: 'Lord Vishnu', day: 'Thursday',  color: 'Yellow', gem: 'Yellow Sapphire' },
  Capricorn:   { mantra: 'Om Shanaischaraya Namaha',              deity: 'Lord Shani', day: 'Saturday',  color: 'Blue',   gem: 'Blue Sapphire (with caution)' },
  Aquarius:    { mantra: 'Om Shanaischaraya Namaha',              deity: 'Lord Saturn', day: 'Saturday',  color: 'Violet', gem: 'Blue Sapphire' },
  Pisces:      { mantra: 'Om Gurave Namaha',                      deity: 'Lord Vishnu', day: 'Thursday',  color: 'Yellow', gem: 'Yellow Sapphire' },
};

// ─── MONTHLY PREDICTION ENGINE ────────────────────────────────────────────────

function generateMonthlyHoroscope(moonSign, moonSignName, month, year) {
  const t = getTransits(year, month, 15); // mid-month
  const moonIdx = moonSign;

  const jupH  = houseFromMoon(t.jupSignIdx,  moonIdx);
  const satH  = houseFromMoon(t.satSignIdx,  moonIdx);
  const rahuH = houseFromMoon(t.rahuSignIdx, moonIdx);
  const marsH = houseFromMoon(t.marsSignIdx, moonIdx);
  const venH  = houseFromMoon(t.venSignIdx,  moonIdx);

  const isSadeSati = satH === 12 || satH === 1 || satH === 2;
  const jupSign = SIGNS[t.jupSignIdx];
  const satSign = SIGNS[t.satSignIdx];
  const rahuSign = SIGNS[t.rahuSignIdx];
  const marsSign = SIGNS[t.marsSignIdx];
  const venSign  = SIGNS[t.venSignIdx];

  const rating = calculateRating(jupH, satH);
  const stars  = '★'.repeat(Math.round(rating)) + '☆'.repeat(5 - Math.round(rating));

  const rem = REMEDIES[moonSignName] || REMEDIES['Aries'];

  const monthName = MONTHS[month - 1];
  const sadeSatiNote = isSadeSati
    ? `\n\n> ⚠️ **Sade Sati in Effect:** Saturn is transiting your ${satH === 12 ? '12th' : satH === 1 ? '1st' : '2nd'} house from Moon, marking the ${satH === 12 ? 'initial' : satH === 1 ? 'peak' : 'concluding'} phase of Sade Sati. Exercise patience, discipline, and spiritual practice throughout this month.`
    : '';

  let md = `# ${monthName} ${year} Horoscope for ${moonSignName} (${SANSKRIT[moonIdx]})

${sadeSatiNote}

**Key Transits This Month:**
- Jupiter (Guru) in **${jupSign}** — ${ord(jupH)} house from your Moon
- Saturn (Shani) in **${satSign}** — ${ord(satH)} house from your Moon${isSadeSati ? ' ⚠️ Sade Sati' : ''}
- Rahu in **${rahuSign}** — ${ord(rahuH)} house from your Moon
- Mars in **${marsSign}** — ${ord(marsH)} house from your Moon
- Venus in **${venSign}** — ${ord(venH)} house from your Moon

---

## 1. Wealth & Finance 💰

${JUP_TEXT[jupH - 1].wealth}

${SAT_TEXT[satH - 1].wealth}

${MARS_TEXT.wealth[marsH] || ''}

${VENUS_TEXT.wealth[venH] || ''}

---

## 2. Career & Success 🏆

${JUP_TEXT[jupH - 1].career}

${SAT_TEXT[satH - 1].career}

---

## 3. Family & Home 🏠

${JUP_TEXT[jupH - 1].family}

${SAT_TEXT[satH - 1].family}

---

## 4. Love & Relationships ❤️

${JUP_TEXT[jupH - 1].love}

${MARS_TEXT.love[marsH] || ''}

${VENUS_TEXT.love[venH] || ''}

---

## 5. Job & Workplace 💼

${JUP_TEXT[jupH - 1].job}

${SAT_TEXT[satH - 1].job}

---

## 6. Education & Skills 📚

${JUP_TEXT[jupH - 1].edu}

${SAT_TEXT[satH - 1].edu}

---

## 7. Health & Wellbeing 🌿

${JUP_TEXT[jupH - 1].health}

${SAT_TEXT[satH - 1].health}

---

## Key Planetary Events — ${monthName} ${year}

- **Jupiter in ${jupSign} (House ${jupH}):** The planet of wisdom and expansion casts its influence primarily on your ${jupH === 1 ? 'personality and finances' : jupH === 5 ? 'intelligence, children, and speculative income' : jupH === 9 ? 'fortune, dharma, and higher learning' : jupH === 10 ? 'career, authority, and public status' : jupH === 11 ? 'income, social networks, and goals' : 'relevant life areas'}. Jupiter\'s energy is ${jupScore(jupH) >= 4 ? 'highly auspicious and expansive' : jupScore(jupH) === 3 ? 'moderate and growth-oriented' : 'transformative — requiring patience and inner work'}.

- **Saturn in ${satSign} (House ${satH}):** Saturn's disciplining influence on your ${ord(satH)} house demands ${satScore(satH) >= 4 ? 'consistent effort that yields tangible rewards' : 'patience and karmic acceptance as results unfold gradually'}. ${isSadeSati ? 'The Sade Sati period requires spiritual grounding — chant Saturn mantras, donate sesame seeds and black cloth on Saturdays.' : ''}

- **Rahu in ${rahuSign} (House ${rahuH}):** The North Node amplifies desire and unconventional opportunities in your ${ord(rahuH)} house — foreign connections, technology, and innovative paths are activated. Keep ambitions realistic and spiritually grounded.

- **Mars in ${marsSign} (House ${marsH}):** Adds energy, drive, and assertion to your ${ord(marsH)} house affairs for approximately 45 days. ${marsScore(marsH)} Channel this physical and mental energy productively.

- **Venus in ${venSign} (House ${venH}):** Beauty, love, and luxury currents flow through your ${ord(venH)} house. ${venH === 1 || venH === 5 || venH === 7 || venH === 11 ? 'An excellent period for romantic and financial matters.' : 'Venus supports harmony in all relationships during its transit.'}

---

## Monthly Remedies

**For ${moonSignName} Moon Sign:**

- 🕉️ **Mantra:** Chant *"${rem.mantra}"* — 108 times daily, ideally at sunrise
- 🙏 **Deity:** Worship **${rem.deity}** every ${rem.day}
- 🌙 **Moon Mantra:** *"Om Chandraya Namaha"* — 11 times on Mondays to strengthen Moon's power
- 🌿 **Charity:** On ${rem.day}, donate ${satH <= 2 && isSadeSati ? 'sesame seeds, mustard oil, and black cloth (for Saturn remediation)' : rem.day === 'Thursday' ? 'yellow food items and books to students' : rem.day === 'Friday' ? 'white sweets, milk, or white flowers' : rem.day === 'Tuesday' ? 'red lentils, copper items, or blood donation' : 'food and clothing to those in need'}
- 💎 **Gemstone:** ${rem.gem} (consult a qualified Jyotishi before wearing)
- 🎨 **Favorable Colors:** ${rem.color}${isSadeSati ? ', avoid black' : ''}
- 📿 **Fasting:** ${rem.day} is your primary fast day for planetary propitiation

---

## Overall Monthly Rating: ${rating}/5

${stars}

${rating >= 4.5 ? `**Exceptional month ahead for ${moonSignName}.** Jupiter's powerful position creates a golden window of opportunity across multiple life domains. Act boldly, invest wisely, and express your love openly — the cosmic support for ${monthName} ${year} is at its strongest.` :
  rating >= 3.5 ? `**A positive and productive month for ${moonSignName}.** Jupiter and Saturn create a balanced blend of opportunity and discipline. Focus on the themes most strongly activated by Jupiter's current house position, and maintain patient perseverance where Saturn creates friction.` :
  rating >= 2.5 ? `**A mixed month with both challenges and opportunities for ${moonSignName}.** Jupiter provides support in specific areas while Saturn demands patience and discipline in others. Focus on long-term foundations rather than quick results. Spiritual practice and remedies are especially valuable this month.` :
  `**A testing month requiring patience, resilience, and spiritual focus for ${moonSignName}.** ${isSadeSati ? 'The Sade Sati period tests your character and builds karmic credit for future abundance.' : 'Planetary configurations ask for consolidation rather than expansion.'} Practice Saturn mantras, maintain daily discipline, and trust that this period of restriction is building the foundation for future growth.`}
`;

  return applyPlanetTitles(md);
}

function marsScore(house) {
  const scores = [0, 3, 2, 4, 2, 3, 5, 3, 3, 4, 4, 5, 1];
  return scores[house] >= 4 ? 'Mars is powerfully placed — channel this energy into decisive action.' :
         scores[house] >= 3 ? 'Mars brings active, dynamic energy to this area of life.' :
         'Mars can create friction here — avoid impulsive actions and manage your temper.';
}

// ─── YEARLY PREDICTION ENGINE ─────────────────────────────────────────────────

function generateYearlyHoroscope(moonSign, moonSignName, year) {
  // Get transits for all 4 quarter midpoints
  const quarters = [
    { label: 'Q1 (January – March)',   month: 2,  day: 15 },
    { label: 'Q2 (April – June)',      month: 5,  day: 15 },
    { label: 'Q3 (July – September)', month: 8,  day: 15 },
    { label: 'Q4 (October – December)', month: 11, day: 15 },
  ];

  const moonIdx = moonSign;
  const transits = quarters.map(q => {
    const t = getTransits(year, q.month, q.day);
    return {
      ...q,
      jupH:  houseFromMoon(t.jupSignIdx,  moonIdx),
      satH:  houseFromMoon(t.satSignIdx,  moonIdx),
      rahuH: houseFromMoon(t.rahuSignIdx, moonIdx),
      jupSign:  SIGNS[t.jupSignIdx],
      satSign:  SIGNS[t.satSignIdx],
      rahuSign: SIGNS[t.rahuSignIdx],
    };
  });

  // Use mid-year (Q2) as primary reference for annual assessment
  const primary = transits[1];
  const jupH  = primary.jupH;
  const satH  = primary.satH;
  const rahuH = primary.rahuH;
  const ketuH = ((rahuH - 1 + 6) % 12) + 1;
  const rahuSignIdx = SIGNS.indexOf(primary.rahuSign);
  const ketuSign = SIGNS[(rahuSignIdx + 6) % 12];
  const isSadeSati = satH === 12 || satH === 1 || satH === 2;

  const rating = calculateRating(jupH, satH);
  const stars  = '★'.repeat(Math.round(rating)) + '☆'.repeat(5 - Math.round(rating));

  const rem = REMEDIES[moonSignName] || REMEDIES['Aries'];

  // Determine best and challenging months based on Mars/Venus cycles
  const monthScores = [];
  for (let m = 1; m <= 12; m++) {
    const t = getTransits(year, m, 15);
    const mH = houseFromMoon(t.marsSignIdx, moonIdx);
    const vH = houseFromMoon(t.venSignIdx,  moonIdx);
    const marsS = [0,3,2,4,2,3,5,3,3,4,4,5,1][mH] || 3;
    const venS  = [0,4,4,3,3,5,3,5,4,3,4,5,2][vH]  || 3;
    monthScores.push({ month: m, score: marsS * 0.4 + venS * 0.4 + jupScore(jupH) * 0.2 });
  }
  monthScores.sort((a, b) => b.score - a.score);
  const bestMonths = monthScores.slice(0, 3).map(x => MONTHS[x.month - 1]);
  const hardMonths = monthScores.slice(-2).map(x => MONTHS[x.month - 1]);

  // Lucky numbers by moon sign
  const LUCKY = {
    Aries:0, Taurus:1, Gemini:2, Cancer:3, Leo:4, Virgo:5,
    Libra:6, Scorpio:7, Sagittarius:8, Capricorn:9, Aquarius:10, Pisces:11
  };
  const baseNum = (LUCKY[moonSignName] || 0);
  const luckyNums = [baseNum + 1, baseNum + 3, baseNum + 6].map(n => ((n - 1) % 9) + 1);

  let md = `# ${year} Annual Horoscope for ${moonSignName} (${SANSKRIT[moonIdx]})

## Major Planetary Configurations — ${year}

**Jupiter (Guru Peyarchi):** Transiting **${primary.jupSign}** — your **${ord(jupH)} house** from Moon. ${jupScore(jupH) >= 4 ? `This is an auspicious Jupiter transit that activates ${jupH === 5 ? 'intelligence, children, and speculative income' : jupH === 9 ? 'fortune, long journeys, and dharmic blessings' : jupH === 10 ? 'career apex, public authority, and professional recognition' : jupH === 11 ? 'maximum income gains, social networks, and goal fulfillment' : jupH === 1 ? 'personal vitality, wealth, and new beginnings' : 'your key life areas with expansion and grace'}.` : jupScore(jupH) >= 3 ? `Jupiter's moderate position requires disciplined action to extract maximum benefit.` : `Jupiter in this position calls for patience, inner work, and spiritual focus rather than external expansion.`}

**Saturn Transit:** In **${primary.satSign}** — your **${ord(satH)} house** from Moon. ${isSadeSati ? `⚠️ **Sade Sati Active:** This is the ${satH === 12 ? 'first (initial)' : satH === 1 ? 'second (peak)' : 'third (concluding)'} phase of your 7.5-year Sade Sati. Heightened discipline, patience, and spiritual practice are essential throughout ${year}.` : `Saturn's placement in your ${ord(satH)} house ${satScore(satH) >= 4 ? 'yields excellent results through consistent, disciplined effort' : 'demands patience and methodical perseverance'}.`}

**Rahu-Ketu Axis:** Rahu in **${primary.rahuSign}** (${ord(rahuH)} house) / Ketu in **${ketuSign}** (${ord(ketuH)} house) — ${rahuH === 10 ? 'A powerful career-transforming axis that can catapult you to unexpected heights' : rahuH === 5 ? 'The 5-11 axis activates speculative gains, creative innovation, and social income' : rahuH === 7 ? 'The 7-1 axis focuses on partnerships, relationships, and personal transformation' : rahuH === 2 ? 'The 2-8 axis creates financial transformation through sudden gains and hidden assets' : 'Foreign connections, unconventional paths, and karmic realignment are the themes of this nodal axis'}.

---

## 1. Wealth & Finance 💰

${JUP_TEXT[jupH - 1].wealth}

${SAT_TEXT[satH - 1].wealth}

${RAHU_TEXT.wealth[rahuH] || ''}

**Quarterly Financial Outlook:**
${transits.map(q => `- **${q.label}:** Jupiter in ${q.jupSign} (H${q.jupH}), Saturn in ${q.satSign} (H${q.satH}) — ${jupScore(q.jupH) + satScore(q.satH) >= 7 ? 'Strong financial momentum; capitalize on opportunities' : jupScore(q.jupH) + satScore(q.satH) >= 5 ? 'Balanced period; steady income with disciplined management' : 'Conserve resources and avoid speculative risks this quarter'}`).join('\n')}

---

## 2. Career & Success 🏆

${JUP_TEXT[jupH - 1].career}

${SAT_TEXT[satH - 1].career}

**Quarterly Career Outlook:**
${transits.map(q => `- **${q.label}:** ${jupScore(q.jupH) >= 4 ? 'Career expansion and opportunity — actively pursue advancement' : jupScore(q.jupH) >= 3 ? 'Steady career progress; focus on skill building and networking' : 'Career consolidation phase; avoid conflicts and build professional resilience'}`).join('\n')}

---

## 3. Family & Home 🏠

${JUP_TEXT[jupH - 1].family}

${SAT_TEXT[satH - 1].family}

**Quarterly Family Outlook:**
${transits.map(q => `- **${q.label}:** ${jupScore(q.jupH) + satScore(q.satH) >= 7 ? 'Harmonious family dynamics; celebrations and shared joy' : 'Maintain patience and open communication within family relationships'}`).join('\n')}

---

## 4. Love & Relationships ❤️

${JUP_TEXT[jupH - 1].love}

${SAT_TEXT[satH - 1].love}

**Quarterly Relationship Outlook:**
${transits.map(q => `- **${q.label}:** ${jupScore(q.jupH) >= 4 ? 'Romantic blessings and partnership opportunities' : 'Focus on deepening existing bonds through patience and genuine care'}`).join('\n')}

---

## 5. Job & Workplace 💼

${JUP_TEXT[jupH - 1].job}

${SAT_TEXT[satH - 1].job}

---

## 6. Education & Skills 📚

${JUP_TEXT[jupH - 1].edu}

${SAT_TEXT[satH - 1].edu}

---

## 7. Health & Wellbeing 🌿

${JUP_TEXT[jupH - 1].health}

${SAT_TEXT[satH - 1].health}

---

## Major Life Themes of ${year}

The dominant karmic themes for ${moonSignName} in ${year} are shaped by Jupiter's emphasis on **${jupH === 1 ? 'personal renewal and new beginnings' : jupH === 2 ? 'family wealth and articulate self-expression' : jupH === 3 ? 'courage, communication, and skillful effort' : jupH === 4 ? 'domestic transformation and inner security' : jupH === 5 ? 'creative intelligence, romantic joy, and children' : jupH === 6 ? 'service, healing, and overcoming adversity' : jupH === 7 ? 'partnerships, marriage, and collaborative growth' : jupH === 8 ? 'deep transformation, occult wisdom, and regeneration' : jupH === 9 ? 'dharmic fortune, higher knowledge, and divine grace' : jupH === 10 ? 'career peak, public authority, and institutional recognition' : jupH === 11 ? 'maximum gains, fulfilled desires, and social success' : 'spiritual evolution, foreign connections, and sacred expenditure'}** and Saturn's demand for **${satH <= 2 && isSadeSati ? 'karmic reckoning, patient endurance, and spiritual discipline through Sade Sati' : satH === 6 || satH === 11 ? 'disciplined effort that yields substantial and lasting results' : satH === 3 ? 'courage, practical skill, and communicative initiative' : 'restructuring, slow growth, and patient adherence to dharmic principles'}**.

${isSadeSati ? `

**Sade Sati Guidance for ${year}:**
The ancient Vedic texts describe Sade Sati as Saturn's great schooling — a period in which the soul\'s deepest lessons are accelerated. This is not a time of punishment but of profound character development. Many great leaders, saints, and accomplished individuals found their deepest wisdom during Sade Sati. Strengthen your daily spiritual practice, maintain integrity in all dealings, serve others selflessly, and trust the long arc of Saturn\'s justice. The 7.5 years of Sade Sati plant seeds of resilience, wisdom, and authentic achievement that bear extraordinary fruit in the subsequent decades.` : ''}

---

## Best and Challenging Months of ${year}

### ✨ Three Best Months:
1. **${bestMonths[0]}** — Planetary configurations create peak opportunity for financial and romantic advancement
2. **${bestMonths[1]}** — Mars and Venus combine favorably for decisive action and social success
3. **${bestMonths[2]}** — An excellent month for career initiatives and creative ventures

### ⚠️ Two Most Challenging Months:
1. **${hardMonths[0]}** — Conserve energy, avoid impulsive decisions, and focus on inner work
2. **${hardMonths[1]}** — Delays and friction may surface; practice patience and long-term perspective

---

## Annual Remedies & Spiritual Practices

**Primary Mantra:** *"${rem.mantra}"* — chant 108 times daily at sunrise or during the planetary hour of ${rem.day}

**Deity Worship:** Daily prayers to **${rem.deity}** and weekly worship on ${rem.day}

**Moon Strengthening:** Offer water (Arghya) to the Moon on each Purnima (full moon). Chant *"Om Chandraya Namaha"* 108 times on Mondays.

${isSadeSati ? `**Saturn Remediation (Critical for Sade Sati):**
- Chant *"Om Shanaischaraya Namaha"* 108 times every Saturday
- Donate sesame seeds, mustard oil, black cloth, and iron items to those in need on Saturdays
- Light a sesame oil lamp under a Peepal tree on Saturdays before sunrise
- Feed black crows and black dogs on Saturdays
- Serve the elderly and disabled — Saturn blesses selfless service` : ''}

**Jupiter Strengthening (for continued blessings):**
- Chant *"Om Gurave Namaha"* or *"Om Brihaspate"* on Thursdays
- Donate yellow food, books, or gold on Thursdays
- Wear yellow on Thursdays; consume turmeric in meals

**Annual Charity:** ${rem.day === 'Thursday' ? 'Donate books, educational materials, and yellow food to students throughout the year' : rem.day === 'Friday' ? 'Donate white sweets, milk products, and fragrant flowers throughout the year' : rem.day === 'Saturday' ? 'Donate black sesame, iron, and serve the elderly throughout the year' : rem.day === 'Tuesday' ? 'Donate red items, copper, and blood donation throughout the year' : 'Consistent charitable giving aligned with your Moon sign deity throughout the year'}

**Gemstone:** ${rem.gem} — consult a qualified Jyotishi for weight, metal, and finger recommendations before wearing

---

## Lucky Numbers, Colors & Directions for ${year}

- 🔢 **Lucky Numbers:** ${luckyNums.join(', ')}
- 🎨 **Favorable Colors:** ${rem.color}, ${jupH === 9 || jupH === 1 || jupH === 5 ? 'Yellow (Jupiter), Gold' : jupH === 10 || jupH === 11 ? 'Blue (Saturn), Purple' : 'Saffron, Orange'}
- 🧭 **Favorable Directions:** ${jupH <= 3 ? 'North-East (Jupiter direction), East' : jupH <= 6 ? 'North, West' : jupH <= 9 ? 'South-East, East' : 'North, North-East'}
- 📅 **Best Days:** ${rem.day}, Thursday (Jupiter's day), Monday (Moon's day)

---

## Overall Year Rating: ${rating}/5

${stars}

${rating >= 4.5 ? `**An exceptional year of expansion and fulfillment for ${moonSignName}.** Jupiter's powerful transit creates sustained blessings across multiple life areas throughout ${year}. This is a landmark year — seize opportunities boldly, make important investments, formalize commitments, and allow Jupiter's grace to carry you toward your highest aspirations. The planetary configuration of ${year} is among the most auspicious of this decade for your Moon sign.` :
  rating >= 3.5 ? `**A strong and rewarding year for ${moonSignName}.** Jupiter's favorable transit provides consistent support for growth, while Saturn demands disciplined effort for lasting results. The combined energy of ${year} rewards those who work strategically, maintain their integrity, and align their goals with dharmic principles. Focus on the themes most activated by Jupiter's current house position and you will find this a year of genuine progress.` :
  rating >= 2.5 ? `**A year of mixed fortunes, growth through challenge for ${moonSignName}.** ${year} presents both genuine opportunities and significant tests. Jupiter and Saturn's positions create a dynamic tension between expansion and restraint — mastering this balance is the key to the year's success. Prioritize long-term foundations over short-term gains, maintain spiritual practice, and trust that the obstacles of this year are forging the character and wisdom for extraordinary achievements ahead.` :
  `**A year of profound karmic learning and inner development for ${moonSignName}.** ${isSadeSati ? 'The ongoing Sade Sati period makes ' : ''}${year} a year of consolidation, patience, and spiritual deepening rather than outward expansion. This is not a year for rushing or forcing outcomes — it is a year for practice, purification, and preparation. The tests of ${year} are creating the unshakeable foundations from which future greatness will rise. Honor the process, strengthen your practice, and emerge from this period as a wiser, more compassionate, and more resilient soul.`}
`;

  return applyPlanetTitles(md);
}

// ─── EXPORTS ─────────────────────────────────────────────────────────────────

module.exports = { generateMonthlyHoroscope, generateYearlyHoroscope };
