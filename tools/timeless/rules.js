'use strict';
/* The reviewed wording edits tools/timeless.js applies. The library was first written for one group of
 * people meeting on fixed dates; these rules turn that into weeks, sessions and build days, which mean
 * the same thing to anyone starting on any day.
 *
 * Order matters: exact phrases first, then the general ones. A rule is [text or /regex/g, replacement];
 * $1..$9 are the regex groups. Rules never match their own output, so a second run changes nothing.
 */

/* ---- private links: the first build linked its own published pages; each is now a place in the library */
const PAGES = {
  'e79da475-aeb2-4350-a639-9be5b33eac50': '#week-01', 'ab7159ab-c864-42c0-89de-41d0b340f0f6': '#week-02',
  '05bc0689-0163-428a-a580-ff3d539dbc10': '#week-03', 'fb6e3102-08fe-41b7-a11c-f871e47c07b0': '#week-04',
  'b6eb1f5b-bbb5-476d-8e19-fb6bd2a4ad50': '#week-05', '7d8c5235-ecbe-4d31-b424-32a6f57bec73': '#week-06',
  'a7d50b7a-ac24-4365-8b81-b6eaa641de90': '#week-07', '9d492ed6-53c0-48e2-847e-000cf294bc59': '#week-08',
  '641c5d41-6744-4dda-aba1-c285e481ffc2': '#week-09', '12b22ee1-7be6-452c-a680-887437324f52': '#week-10',
  'ac4e396c-17d0-4e54-9864-387098d15e46': '#week-11', '737542f2-9ee3-4283-8676-340bc452c1b3': '#week-alignment-science',
  '523921d4-9788-4819-a3fe-4fe23c3bdf86': '#week-capstone-weeks-12-14',
  '920e23ec-256b-4f12-ae2e-cd9605ae08b8': '#demo/tensors-einops', '6a9118aa-9dbb-4e5a-8c32-0c6b7993730b': '#demo/convolutions-cnn',
  'd7d20812-f5b9-4d0c-820f-97c4e37aebd8': '#demo/backprop-training', 'ca51b950-60f1-46cb-96fa-c62d1cd891e1': '#demo/transformer-block',
  'fb72d423-a493-47d6-bce4-669c9ada6b1d': '#demo/sampling-decoding', 'efbf7372-bec0-4067-a650-898b543ba0ff': '#demo/residual-stream-bus',
  'd7cf4c22-2ff8-4502-8755-2823aa26bb85': '#demo/induction-heads-patching', 'adefe783-4539-456d-bec9-5b3a6999f50a': '#demo/superposition-sae',
  '136bb50c-0a86-4129-95d0-c68d95c556be': '#demo/rl-foundations-dqn', 'fe068b1c-e5e3-4883-ad00-9c2d8064eb86': '#demo/policy-gradients-ppo',
  '3f01988f-2fa3-4e57-b896-cc9823cbc9b6': '#demo/rlhf-overoptimisation', 'b2724f82-2b83-442d-814a-c8fcf8c37791': '#demo/evals-pipeline',
  '30e29e60-dcb6-41f7-ba2d-d434bc2a0af5': '#demo/steering-persona-vectors', '2387b9cb-110d-49b5-b772-ded4804682a8': '#plan',
  '344077c2-aff3-49ea-be40-5a39844a698e': '#map', 'f40cee0d-e9eb-4cd6-a410-1411bb4f4c30': '#cases',
  '438d8cfc-21dd-4b71-a51b-bc64923e8bc2': '#drill', 'ca2002f6-eb38-447d-82c7-e2ac9961546a': '#sprint',
  '7ffef4c4-c902-4d05-95c7-a9aae13624d8': '#manual', '267222f4-202c-4030-9e9a-4924592f3df3': '#manual'
};
function inApp(whole, id, frag) {
  const base = PAGES[id.toLowerCase()];
  if (!base) return whole;
  const f = (frag || '').replace(/^#/, '');
  if (!f) return base;
  let m;
  if ((m = /^node=(.+)$/.exec(f))) return '#map/node=' + m[1];
  if ((m = /^q=(.*)$/.exec(f))) return '#map/q=' + m[1];
  if (base === '#map') return '#map/node=' + f;
  return base + '/' + f;
}
/* a link that now opens inside the library has no business opening a new tab */
const LINKS = [
  [/https:\/\/claude\.ai\/code\/artifact\/([0-9a-f-]{36})(#[^"'\s<>\\]*)?/gi, inApp],
  [/(<a\b[^>]*href="#[^"]*"[^>]*?)\s+target="_blank"(?:\s+rel="noopener(?: noreferrer)?")?/g, '$1']
];

/* ---- the study packs and demos: "Saturday" was the pair-programming session */
const HEADERS = [
  ['TARA &middot; Week 0 &middot; Brisbane, AEST', 'TARA week 0'],
  [/TARA &middot; Week (\d+) &middot; Brisbane, AEST/g, 'TARA week $1'],
  [/\s*<div><dt>Icebreaker<\/dt><dd>[^<]*<\/dd><\/div>/g, ''],
  [/\s*<div><dt>Study window<\/dt><dd>[^<]*<\/dd><\/div>/g, ''],
  [/<dt>Pair day<\/dt><dd>[^<]*<\/dd>/g, '<dt>Session</dt><dd>7.5 h, paired</dd>'],
  [/TARA Week (\d+) &middot; Saturday 12 Sep 2026 &middot; Brisbane/g, 'TARA week $1'],
  [/>Week (\d) · \d{1,2} September 2026</g, '>Week $1<'],
  ['<b>Saturdays</b> 26 Sep · 3 Oct 2026', '<b>Weeks</b> 3 and 4'],
  ['<b>Saturday</b> 3 Oct 2026', '<b>Week</b> 4'],
  [/TARA Round 2 2026 &middot; /g, 'TARA &middot; '],
  [/TARA Round 2 · Weeks 7–9 <span>Saturdays [^<]*<\/span>/g, 'TARA weeks 7–9'],
  ['TARA Round 2 · Companion pack', 'TARA weeks 10–11'],
  ['ARENA prep · TARA · Sat 12 Sep 2026', 'TARA week 1'],
  ['<span>TARA &middot; Brisbane &middot; Sep&ndash;Dec 2026</span>', '<span>TARA week 5</span>'],
  ['<span>Week 6 &middot; 17 Oct</span> <span>TARA &middot; Brisbane</span>', '<span>TARA week 6</span>'],
  [/<span>Week 6 &middot; 17 Oct<\/span>\s*<span>TARA &middot; Brisbane<\/span>/g, '<span>TARA week 6</span>'],
  ['Built for TARA Round 2, Brisbane. ', 'Built to go with the TARA curriculum. '],
  [/<h3>Sat 12 September &mdash; pair programming cheat sheet<\/h3>/g, '<h3>Pair programming cheat sheet</h3>'],
  [/\s*&nbsp;&middot;&nbsp;\s*pair day Sat \d+ Oct/g, ''],
  ['Everything you need to hold up your half of the pair on Saturday 12 September', 'Everything you need to hold up your half of a pair'],
  ['[3.1] and [3.2] on 24 October, [3.3] on 31 October, [3.4] and [3.5] on 7 November', '[3.1] and [3.2] in week 7, [3.3] in week 8, [3.4] and [3.5] in week 9'],
  ['If you are undecided on 12 Dec−4 weeks, pick', 'If you are still undecided four weeks before you present, pick'],
  ['Chapter 1 in the 2026 ARENA files', 'Chapter 1 in the ARENA files'],
  ['In the 2026 refresh bandits', 'In ARENA today, bandits'],
  ['Bonus in the 2026 refresh.', 'Bonus in ARENA.'],
  [/New in the 2026 files/g, 'A recent addition to ARENA'],
  ['and the settled calendar has no Saturday for it', 'and TARA gives it no session'],
  ['There is no Saturday for it and it is', 'TARA gives it no session, and it is'],
  ['and there is no Saturday left for it', 'and TARA gives it no session'],
  ['Capstone material · no Saturday', 'Capstone material · no session'],
  [/Optional extension · same Saturday/g, 'Optional extension · same session'],
  ['the training runs need GPU hours you don\'t have on a Saturday', 'the training runs need more GPU hours than one session has'],
  ['Any Saturday · 10 min — Ask two of the teacher questions', 'Any time · 10 min — Ask someone two of these questions'],
  ['on a Saturday afternoon', 'over lunch'],
  ['Friday night · 12 min — Prime for Saturday', 'The night before · 12 min — Prime for the session'],
  ['One page, read Friday night', 'One page, read the night before'],
  ['Friday night: ', 'The night before: '],
  [/\bBy Friday night you\b/g, 'Before the session you'],
  [/\bBy Friday you\b/g, 'Before the session you'],
  [/\bby Friday\b/g, 'before the session'],
  ['If you only get to probe 3 on Friday night, that is still a win &mdash; arrive Saturday knowing', 'If you only get as far as probe 3, that is still a win &mdash; you arrive knowing'],
  ['so you can leave this open on Friday and finish it Saturday morning', 'so you can leave this open and finish it another day'],
  ['so you can start this Friday and finish it Saturday morning over coffee', 'so you can start tonight and finish over coffee'],
  ['if you have spare Sunday', 'if you have a spare hour'],
  ['TA hint', 'TA hint']
];
const SESSION = [
  ['pick either up cold in December without', 'pick either up cold in week 12 without'],
  [/\barrive (?:on |in the )?Saturday\b/g, 'arrive at the session'],
  [/\bSaturday primer\b/g, 'Session primer'],
  [/(>)Saturday(<\/a>|<\/dt>)/g, '$1Session$2'],
  [/\bBy Saturday night\b/g, 'By the end of the session'],
  [/\b(If you are behind on) Saturday morning\b/g, '$1 the morning of the session'],
  [/\b(by|before|until|for|to|into|of|than|spend|ahead of|on) Saturday(?!s|'|’| (?:discussion|work|partner|night|afternoon|morning|hours))\b/g, (w, p) => (p === 'on' ? 'in' : p) + ' the session'],
  [/\bOn Saturday\b/g, 'In the session'],
  [/\bBring it Saturday\b/g, 'Bring it to the session'],
  [/\b(what|things|exercise|Everything|why) Saturday\b/g, '$1 the session'],
  [/\bIf Saturday's pair\b/g, 'If your pair'],
  [/\bIf Saturday runs\b/g, 'If the session runs'],
  [/\bthe Saturday matters\b/g, 'the session matters'],
  [/\bSaturday is for\b/g, 'The session is for'],
  [/\byour Saturday partner\b/g, 'your pair partner'],
  [/\b(in|hold your own in) Saturday discussion\b/g, '$1 discussion'],
  [/\bas Saturday work\b/g, 'as session work'],
  [/\bon the Saturday\b/g, 'on the day'],
  [/\b([Tt]hree|[Ff]our|[Tt]wo) Saturdays\b/g, '$1 sessions'],
  [/\b(a|the|no|No|same|shared|third|successful|one) Saturday\b/g, '$1 session']
];

/* ---- the seven-evening sprint: "Saturday" was the day you open ARENA's own notebook */
const SPRINT = [
  ['On Saturday this is the bit ARENA does not ask you', 'This is the bit ARENA does not ask you'],
  ['The AI safety engineering curriculum starting on Saturday', 'The AI safety engineering curriculum this sprint gets you ready for'],
  ['What today buys you on Saturday', 'What today buys you later'],
  ['<p>On Saturday you will be handed arrays', '<p>In ARENA you will be handed arrays'],
  ['Everything on Saturday sits', 'Everything in ARENA sits'],
  ['you will find it on Saturday morning', 'you will find it when you open ARENA'],
  ['the part that pays off on Saturday morning', 'the part that pays off in ARENA'],
  ['The ARENA function you write on Saturday morning', 'The first real ARENA function you write'],
  ['exactly as it would run on Saturday', 'exactly as it would run in ARENA'],
  ['Batches of square matrices, and why Saturday hits this', 'Batches of square matrices, and why ARENA hits this'],
  ['Legal shapes, and the batched solve Saturday needs', 'Legal shapes, and the batched solve ARENA needs'],
  ["This is Saturday's exercise, seven days early", "This is ARENA's exercise, early"],
  ["'That is Saturday.", "'That is the ARENA exercise."],
  ['the error you will meet on Saturday morning, roughly forty minutes in', 'the error you will meet about forty minutes into ARENA'],
  ['matrices error on a Tuesday instead of a Saturday', 'matrices error here instead of there'],
  ['One divergence to carry into Saturday', 'One divergence to carry into ARENA'],
  ['One more difference to know before Saturday', 'One more difference to know before ARENA'],
  [/\b(Three|Two) things to carry (?:in)?to Saturday/g, '$1 things to carry into ARENA'],
  ['differs between this page and Saturday', 'differs between this page and ARENA'],
  ['That is the first two hours of Saturday, rehearsed', 'That is the first two hours of ARENA, rehearsed'],
  ['the first two hours of Saturday 12 September, section [0.1], compressed', "the first two hours of ARENA's section [0.1], compressed"],
  ['Dress rehearsal: Saturday morning, the first two hours', 'Dress rehearsal: the first two hours'],
  ['The five hints under each exercise are the TA. On Saturday there is one TA for the room and the cost of asking', 'The five hints under each exercise stand in for a teaching assistant. In a class there is one for the room and the cost of asking'],
  ['Teaching assistant. On Saturday there is roughly one for the room', 'Teaching assistant. In a class there is roughly one for the room'],
  ['The rule for Saturday, and it is worth', 'The rule for ARENA, and it is worth'],
  ['The practical rule for Saturday', 'The practical rule for ARENA'],
  ['That is the rule for Saturday too', 'That is the rule for ARENA too'],
  ['The corollary is a Friday job, not a Saturday one', 'The corollary is a job for the night before'],
  ['On Saturday that is roughly where the room is at 9:40', 'In a class that is roughly where the room is after forty minutes'],
  ['On Saturday that green tick lands somewhere around 9:45', 'In a class that green tick lands after about forty-five minutes'],
  ['On Saturday this is the first green tick of the day', 'In ARENA this is the first green tick of the day'],
  ['The signature is the one part of Saturday you produce', 'The signature is the one part of that notebook you produce'],
  ['what the first two hours of Saturday holds, and it is what it holds', 'what the first two hours of ARENA hold, and it is what they hold'],
  ['If Saturday morning arrives and you are behind.', 'If you open ARENA and feel behind.'],
  ['The only genuinely useful thing to do before Saturday, if there is time for exactly one thing, is the Friday pre-flight', 'If there is time for exactly one thing before you start, make it the pre-flight'],
  ['because on Saturday you will be doing this with someone you met', 'because in a pair you will be doing this with someone you met'],
  ['will still be there on Sunday', 'will still be there tomorrow'],
  ['having done this on a Tuesday', 'having done this first'],
  ['cheaper to find tonight than in the pair on Saturday', 'cheaper to find tonight than in a pair'],
  ['eats the first twenty minutes of a Saturday', 'eats the first twenty minutes of the real thing'],
  ['meet it for the first time on Saturday', 'meet it for the first time in ARENA'],
  ['will not go wrong on Saturday', 'will not go wrong in ARENA'],
  ['Sam is on the same cohort and', 'Sam is learning this too and'],
  ['Straight out of the 2026 chapter 0 text', "Straight out of ARENA's chapter 0"],
  ['Both are in the 2026 text', "Both are in ARENA's text"],
  ['exactly as the 2026 text has it', 'exactly as ARENA has it'],
  ['The 2026 text writes', 'ARENA writes'],
  [/# torch on Saturday\b/g, '# in torch'],
  [/\\n\\nOn Saturday the first line reads:/g, '\\n\\nIn ARENA the first line reads:'],
  [/\b([a-z"',:;.]|<\/?[a-z]+>)( ?)On Saturday\b/g, '$1$2In ARENA'],
  [/\bOn Saturday\b/g, 'In ARENA'],
  [/\bon Saturday\b/g, 'in ARENA'],
  [/\bcare on Saturday\b/g, 'care in ARENA']
];

const CASES = [
  /* a mistake in the IOI case: the clean opposite of an IOI prompt changes the second subject only */
  ["flipping all three names - 'When John and Mary went to the store, Mary gave a drink to'", "flipping all three names - 'When Mary and John went to the store, Mary gave a drink to'"],
  ['Flip only the S1 name, so that both', "Flip only the second subject, S2 - 'When John and Mary went to the store, Mary gave a drink to' - so that both"],
  [/Chapter 4 has no Saturday(?: on the (?:TARA )?calendar)?, but this/g, 'TARA reaches chapter 4 in weeks 10 and 11, and this'],
  [/Chapter 4 has no Saturday(?: on the (?:TARA )?calendar)?, but/g, 'TARA reaches chapter 4 in weeks 10 and 11, and'],
  [/Chapter 4 has no Saturday(?: on the (?:TARA )?calendar)?, and/g, 'TARA reaches chapter 4 in weeks 10 and 11, and'],
  [/Chapter 4 has no Saturday(?: on the (?:TARA )?calendar)?, so this is background/g, 'TARA reaches chapter 4 in weeks 10 and 11; before then this is background'],
  [/Chapter 4 gets no Saturday, but/g, 'TARA reaches chapter 4 in weeks 10 and 11, and'],
  [/There is no Saturday for chapter 4, and/g, 'TARA reaches chapter 4 in weeks 10 and 11, and'],
  [/No Saturday for chapter 4, and/g, 'TARA reaches chapter 4 in weeks 10 and 11, and'],
  ['before you spend a Saturday here', 'before you spend a day here']
];

/* ---- the capstone pack and its questions: three build days, then the talk */
const CAPSTONE = [
  [/Attend 11 of 14 Saturdays <strong>and<\/strong> deliver the project presentation\. The bond depends on both\./g, 'TARA asks its own participants to attend most sessions <strong>and</strong> to present a project. On your own, only the second one matters.'],
  [/Turn up to 11 of the 14 Saturdays <strong>and<\/strong> give the project talk\. The bond depends on both\./g, 'TARA asks its own participants to turn up to most sessions <strong>and</strong> to give a project talk. On your own, only the talk matters.'],
  ['This is a research project with a fixed end date and a bond attached to it.', 'This is a research project with a fixed end date.'],
  ['What do you actually have to do to pass TARA and get the bond back?', 'What does TARA ask of its own participants?'],
  ['Attend 11 of 14 Saturdays and deliver the final presentation', 'Attend most sessions and deliver the final presentation'],
  ['Attend all 14 Saturdays', 'Attend every session'],
  ['Submit a written report by 12 December', 'Submit a written report by presentation day'],
  ['TARA Round 2 · Weeks 12–14 <span>Brisbane</span> <span>28 Nov · 5 Dec · 12 Dec 2026</span>', 'TARA weeks 12–14'],
  [/TARA Round 2 · Weeks 12–14\s*<span>Brisbane<\/span>\s*<span>28 Nov · 5 Dec · 12 Dec 2026<\/span>/g, 'TARA weeks 12–14'],
  ['TARA Round 2 2026, Brisbane.', 'Built to go with the TARA curriculum.'],
  [/Three Saturdays and a Talk/g, 'Three Build Days and a Talk'],
  [/three Saturdays and a talk/g, 'three build days and a talk'],
  ['chapter 4 gets no Saturday of its own — so', 'chapter 4 comes late in TARA — so'],
  ['and it never gets a Saturday — so it is the reading that decides your shortlist on 17 October', 'and TARA only reaches it in week 10 — so it is the reading that decides your shortlist in week 6'],
  ['the last research talks you will see from this cohort. Then go to the meal.', 'the best way to see what other people found. Then celebrate.'],
  [/>28 November to 12 December</g, '>Week 12 to week 14<'],
  ['05 / 28 November to 12 December', '05 / Week 12 to week 14'],
  ['07 / Saturday 12 December', '07 / Presentation day'],
  ['Run this on 21 November, not 28', 'Run this at the end of week 11, not in week 12'],
  /* the timeline strips and tables */
  [/<span class="dt">5 Dec, 18:00<\/span>/g, '<span class="dt">6pm, build day 2</span>'],
  [/<span class="dt">12 Dec<\/span>/g, '<span class="dt">the talk</span>'],
  [/<span class="dt">28 Nov<\/span>/g, '<span class="dt">build day 1</span>'],
  [/<span class="dt">5 Dec<\/span>/g, '<span class="dt">build day 2</span>'],
  [/<span class="dt">\d{1,2} (?:Oct|Nov)<\/span>/g, '<span class="dt"></span>'],
  [/(<span class="when">Week \d+)<br>\d{1,2} (?:Oct|Nov)(<\/span>)/g, '$1$2'],
  [/<strong>Sat 5 Dec<br>18:00<\/strong>/g, '<strong>Build day 2<br>18:00</strong>'],
  [/<strong>Sat 28 Nov<\/strong>/g, '<strong>Build day 1</strong>'],
  [/<strong>Sat 5 Dec<\/strong>/g, '<strong>Build day 2</strong>'],
  [/<strong>Sat 12 Dec<\/strong>/g, '<strong>Talk day</strong>'],
  [/<strong>Sat 12 Dec, before/g, '<strong>Talk day, before'],
  [/<td>(Mon|Tue|Wed|Thu|Fri) \d{1,2} (?:Nov|Dec)/g, (w, d) => '<td>' + { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday' }[d]],
  [/<strong>(Wed|Thu) \d{1,2} Dec, /g, (w, d) => '<strong>' + { Wed: 'Three days before', Thu: 'Two days before' }[d] + ', '],
  [/"Mon 7 Dec: /g, '"Monday: '], [/"Wed 9 Dec: /g, '"Wednesday: '], [/"Thu 10 Dec: /g, '"Thursday: '], [/"Fri 11 Dec: /g, '"Friday: '], [/"Sat 12 Dec: /g, '"Talk day: '],
  ['Sequence Monday the 7th through Saturday the 12th.', 'Sequence Monday through talk day.'],
  [/Order the final week, 7-12 December/g, 'Order the final week'],
  [/\b7–11 Dec\b/g, 'the last week'],
  /* sentences */
  ['It is 22 November, you have no project', 'Week 11 is over, you have no project'],
  ['You are reading this after 21 November with nothing chosen', 'You are reading this after week 11 with nothing chosen'],
  ['Behind schedule and undecided on 22 November', 'Behind schedule and undecided after week 11'],
  ['What is lost by starting to think about the project on the first capstone Saturday?', 'What is lost by starting to think about the project on the first build day?'],
  ['choose a project in October rather than on 28 November', 'choose a project by week 8 rather than on the first build day'],
  [/(?:during|in) the week of 22[-–]27 November/g, 'in the days between weeks 11 and 12'],
  [/during 22–27 November/g, 'in the days between weeks 11 and 12'],
  [/at some point between 28 November and 5 December/g, 'at some point between the two build days'],
  ['The writeup starts on 2 December', 'The writeup starts midweek, between the two build days'],
  ['the deliverables of 28 Nov to 12 Dec', 'the deliverables of weeks 12 to 14'],
  ['At what hour on Saturday 5 December do results freeze?', 'At what hour on the second build day do results freeze?'],
  ['The results freeze is on 5 December at what time?', 'The results freeze is on build day 2, at what time?'],
  ['What time on the second capstone Saturday does', 'What time on the second build day does'],
  ['18:00 on Saturday 5 December', '18:00 on build day 2'],
  ['deliberately mid-Saturday rather than', 'deliberately in the day rather than'],
  ['between the 6pm 5 December freeze and the presentations on 12 December', 'between the 6pm freeze on build day 2 and the presentations a week later'],
  ['Freeze on Saturday 5 December, present on Saturday 12 December.', 'Freeze on build day 2, present on the same weekday a week later.'],
  ['It is Saturday 28 November. How many days until the 6pm 5 December results freeze?', 'It is build day 1. The results freeze at 6pm on build day 2, a week later. How many days is that?'],
  ['From 28 Nov to the freeze on 5 Dec - how many', 'From build day 1 to the freeze on build day 2, how many'],
  ['It is 09:00 on Saturday 5 December.', 'It is 09:00 on build day 2.'],
  ['Saturday morning, 9am, 5 December — hours left', 'Build day 2, 9am — hours left'],
  ['Freeze is 18:00 on 5 Dec.', 'Freeze is 18:00 on build day 2.'],
  ['6pm on Saturday 5 December: no', '6pm on build day 2: no'],
  ['6pm on Saturday 12 December: no', '6pm on talk day: no'],
  ['Midnight on 30 November: the', 'Midnight at the end of week 11: the'],
  ['6pm on Wednesday 9 December: the', '6pm three days before the talk: the'],
  ['It is 9pm on Wednesday 9 December', 'It is 9pm, three days before the talk,'],
  ['It is Wednesday 9 December.', 'It is three days before the talk.'],
  ['It is Friday 11 December', 'It is the evening before the talk'],
  ['It is Saturday 5 December, 9:15am', 'It is build day 2, 9:15am'],
  ['start of the last Saturday', 'start of the last build day'],
  ['On the morning of 5 December', 'On the morning of build day 2'],
  ['on the afternoon of 5 December', 'on the afternoon of build day 2'],
  ['table at 2pm on 5 December', 'table at 2pm on build day 2'],
  ['It is 5 December.', 'It is build day 2.'],
  ['write answers to on Thursday 10 December', 'write answers to two days before the talk'],
  ['your answers down on Thursday 10 December', 'your answers down two days before the talk'],
  ['your eight answers on 10 December is', 'your eight answers two days early is'],
  ['everything to discover on 10 December', 'everything to discover two days before the talk'],
  ['Putting it on 9 December is', 'Putting it three days before the talk is'],
  [/on 5 December and not (?:on )?9 December/g, 'on build day 2 and not three days before the talk'],
  [/on 5 December and not 9\b/g, 'on build day 2 and not three days before the talk'],
  ['The ten minutes you are graded on', 'The ten minutes that matter'],
  ['Then the meal.', 'Then celebrate.'],
  [/<dt>(17 Oct|31 Oct|14 Nov|21 Nov|28 Nov|5 Dec|12 Dec)<\/dt>/g, (w, d) => '<dt>' + { '17 Oct': 'Week 6', '31 Oct': 'Week 8', '14 Nov': 'Week 10', '21 Nov': 'Week 11', '28 Nov': 'Build day 1', '5 Dec': 'Build day 2', '12 Dec': 'Talk day' }[d] + '</dt>'],
  ['reading the candidate list on 22 November, still undecided', 'reading the candidate list after week 11, still undecided'],
  [/2026-11-28/g, '2030-01-12'], [/2026-12-02/g, '2030-01-16'],
  ['usable on 9 December', 'usable three days before the talk'],
  [/on 9 December is a file/g, 'in the last week is a file'],
  [/on 8 December you\b/g, 'days before the talk you'],
  [/On 8 December you\b/g, 'Four days before the talk you'],
  [/on 8 December when/g, 'days before the talk when'],
  [/cost the same in October when/g, 'cost the same in week 6, when'],
  ['only downloadable before December', 'only downloadable before the project starts'],
  ['40 minutes to close in October and an evening in December', '40 minutes to close in week 6 and an evening in week 13'],
  [/(that|names that) survives? December/g, (w, a) => a + (a === 'that' && /survives/.test(w) ? ' survives' : ' survive') + ' the last week'],
  ['into the notebook in November precisely', 'into the notebook in week 11 precisely'],
  ['you last touched in September', 'you last touched in week 1'],
  [/\bre-run it in December because/g, 're-run it in week 13 because'],
  [/\btraceable in December\b/g, 'traceable in the last week'],
  ['in the same week as everything else in December', 'in the same week as everything else at the end of the course'],
  ['How to use these in December, not September', 'How to use these in week 13, not week 1'],
  ['whether you spend them in October or December. Spend them in October.', 'whether you spend them in week 6 or week 13. Spend them in week 6.'],
  [/([,;]?) in December\b/g, '$1 in the last week'],
 [/\b(into your notebook) in November\b/g, '$1 in week 11'], [/\bin November\b/g, 'in week 11'],
  [/\bin October\b/g, 'in week 6'], [/\bin September\b/g, 'in week 1'],
  ['you do not have in December', 'you do not have in the last week'],
  ['The 21 November checklist', 'The de-risk checklist'],
  ['Put the 21 November checklist', 'Put the de-risk checklist'],
  ['Undecided after the 21 November gate', 'Undecided after the week 11 gate'],
  ['The 12 December talk', 'The final talk'],
  ['add a condition after 5 Dec', 'add a condition after the freeze'],
  ['question you want to ask a teacher on Saturday', 'question you want to ask on build day'],
  ['questions you want to ask a teacher on Saturday', 'questions you want to ask on build day'],
  /* weeks for dates, build days for Saturdays */
  [/\b(?:on|On) (?:Saturday )?12 December\b/g, (w) => (w[0] === 'O' ? 'On' : 'on') + ' talk day'],
  [/\b(?:on|On) (?:Saturday )?28 November\b/g, (w) => (w[0] === 'O' ? 'On' : 'on') + ' the first build day'],
  [/\b(?:on|On) (?:Saturday )?5 December\b/g, (w) => (w[0] === 'O' ? 'On' : 'on') + ' build day 2'],
  [/\b(?:on|On) 21 November\b/g, (w) => (w[0] === 'O' ? 'At' : 'at') + ' the end of week 11'],
  [/\b(?:on|On) 14 November\b/g, (w) => (w[0] === 'O' ? 'In' : 'in') + ' week 10'],
  [/<em>before<\/em> 28 November/g, '<em>before</em> the first build day'],
  [/\b12 December\b/g, 'talk day'], [/\b28 November\b/g, 'the first build day'], [/\b5 December\b/g, 'build day 2'],
  [/\b21 November\b/g, 'week 11'], [/\b14 November\b/g, 'week 10'], [/\b17 October\b/g, 'week 6'],
  ['Three Saturdays is 22.5 hours', 'Three build days is 22.5 hours'],
  ['Twenty-two and a half Saturday hours', 'Twenty-two and a half build-day hours'],
  ['22.5 Saturday hours', '22.5 build-day hours'],
  ['one Saturday and about three weekday evenings', 'one build day and about three weekday evenings'],
  ['On a Saturday you would:', 'In one build day you would:'],
  ['Teachers are in the room on all three Saturdays.', 'If you are on a course, teachers are in the room on all three build days.'],
  ['Teacher support during all three Saturdays', 'Teacher support, if you have it, during all three build days'],
  ['Teacher support exists on all three capstone Saturdays and expires on talk day', 'On a course, teacher support exists on all three build days and expires on talk day'],
  ['bring to a teacher on a capstone Saturday', 'bring to a teacher on a build day'],
  ['before the room fills on Saturday', 'before the room fills'],
  ['three-Saturday project', 'three-day project'],
  ['the first capstone Saturday', 'the first build day'],
  ['Blocked on Saturday morning', 'Blocked in the morning'],
  ['Blocked on Saturday →', 'Blocked on a build day →'],
  ['by Saturday lunchtime', 'by lunchtime on build day 2'],
  ['The Saturday-afternoon figure', 'The build-day-afternoon figure'],
  ['Order the Saturday-afternoon steps', 'Order the afternoon steps'],
  ['what the Saturday-afternoon step', 'what the afternoon step'],
  ['much faster than waiting for Saturday', 'much faster than waiting for the next build day'],
  ['to see on a Saturday morning', 'to see on a build-day morning'],
  [/>Saturdays left</g, '>Build days<'],
  [/\bSaturdays\b/g, 'build days'], [/\bSaturday\b/g, 'build day']
];

const MAP = [
  ['is optional in the 2026 refresh and', 'is optional in ARENA and'],
  [/"calendar":\[\{"week":"W0"[^\]]*\]/g, '"calendar":[]'],
  ['12 December 2026 — the talk that, with 11 of 14 Saturdays attended, is the pass condition.', 'The talk that closes the course: one question, one result, honestly described in ten minutes.'],
  [' — /checkpoint starts asking at W8.', '; choose it by W8.'],
  [/ — \/checkpoint starts asking at W8/g, '; choose it by W8'],
  [/Three Saturdays, not one\./g, 'Three build days, not one.'],
  ['small enough to answer in three Saturdays', 'small enough to answer in three build days'],
  [/Three Saturdays and a Talk/g, 'Three Build Days and a Talk'],
  ['reuse a technique from a Saturday you actually did', 'reuse a technique you actually practised'],
  ['>this Saturday</span>', '>your week</span>'],
  /* the map lights the learner's own week, not a date's */
  [/const today = new Date\(\); today\.setHours\(0,0,0,0\);\nlet NOWWEEK = 0, PASSED = -1;\nfor\(const c of CAL\)[^\n]*\nNOWWEEK = [^\n]*\nconst calDate = [^\n]*\nconst NOWDATE = [^\n]*\nconst fmt = [^\n]*\n[^\n]*"now · W"[^\n]*/g,
    'let NOWWEEK = 0;\ntry{ const p=JSON.parse(localStorage.getItem("tara.path.v1")||"null"); if(p&&p.week>=0&&p.week<=14) NOWWEEK=+p.week; }catch(e){}\n$("#nowlab").textContent = "your week · W"+NOWWEEK;'],
  ['/* ── calendar / current week ─', '/* ── the learner\'s current week ─'],
  ['("W"+n.week+" · "+fmt(calDate(n.week)))', '("W"+n.week)'],
  ['<b>calendar note</b>', '<b>note</b>'],
  ['<h1 class="pname">${esc(n.label)}</h1>\n    <p class="plain">', '<h1 class="pname">${esc(n.label)}</h1>\n    <p class="openidea"><a href="index.html#idea/${encodeURIComponent(n.id)}" target="_top">Open this idea</a></p>\n    <p class="plain">'],
  [/(?<!font-weight:600\}\n)h1\.pname\{font-size:20px;/g, '.openidea{margin:0 0 10px}.openidea a{display:inline-flex;align-items:center;min-height:44px;font-weight:600}\nh1.pname{font-size:20px;']
];

const LAYER = [['it is where a Saturday goes if you rush it', 'it is where an afternoon goes if you rush it']];

/* ---- nothing is asked of another server: fonts, three.js, highlight.js and Pyodide live in vendor/ */
const VENDOR = [
  [/<link\b[^>]*href="https:\/\/fonts\.(?:googleapis|gstatic)\.com\/?"[^>]*>\s*/g, ''],
  [/https:\/\/fonts\.googleapis\.com\/css2\?[^"']*/g, 'vendor/fonts/library.css'],
  ['https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js', 'vendor/highlight/highlight.min.js'],
  ['https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/languages/python.min.js', 'vendor/highlight/python.min.js'],
  ['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'vendor/three-r128/three.min.js'],
  [/https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.160\.\d\/build\/three\.module\.js/g, './vendor/three-0.160/three.module.min.js'],
  ['https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.module.min.js', './vendor/three-0.160/three.module.min.js'],
  [/,\s*"three\/addons\/":"https:[^"]*"/g, ''],
  ["from 'three/addons/controls/OrbitControls.js'", "from './vendor/three-0.160/OrbitControls.js'"],
  /* the sprint's Python: the same copy the Build bench uses, and einops from there too */
  [/("https:\/\/cdn\.jsdelivr\.net\/npm\/pyodide@" \+ PYODIDE_VERSION \+ "\/")/g, 'new URL("vendor/pyodide/", document.baseURI).href'],
  ['Downloading Python. First time only, about 10 MB.', 'Opening Python. The first time takes a moment.'],
  ['["numpy", "micropip"]', '["numpy", "einops"]'],
  [/        if \(window\.SPRINT_EINOPS_WHEEL_B64\) \{[\s\S]*?await mp2\.install\("einops"\);\n        \}\n/g, '']
];

const COMMON = LINKS.concat(VENDOR, HEADERS);

/* what the field has since changed its mind about: [exact text, replacement] per payload. Kept as data in
   currency.json, applied after the wording rules, in order. The facts behind them are in freshness/claims/. */
const CURRENCY = require('./currency.json');
const forKey = (key) => wording(key).concat(CURRENCY.filter((c) => c.in.includes(key)).map((c) => [c.from, c.to]));
function wording(key) {
  if (key === 'sprint') return LINKS.concat(VENDOR, SPRINT);
  if (key === 'cases' || key === 'concepts-index') return LINKS.concat(VENDOR, CASES);
  if (key === 'map') return LINKS.concat(VENDOR, MAP, HEADERS, SESSION);
  if (key === 'layer') return LINKS.concat(LAYER);
  if (key === 'engine') return [];
  if (/capstone-weeks-12-14$/.test(key)) return COMMON.concat(CAPSTONE);
  return COMMON.concat(SESSION);
}

/* payloads kept as whole files: their extension by kind */
function ext(key) { return key === 'schedule' || /^(tier|bank):/.test(key) ? '.json' : key === 'calendar' ? '.md' : '.html'; }

/* ---- what may never be left in what a visitor can read */
const MON = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
const FORBIDDEN = [
  new RegExp('\\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*\\.?,? \\d{1,2}(?:st|nd|rd|th)? ' + MON + '\\b', 'g'),
  new RegExp('\\b\\d{1,2} (?:Sep|Sept|September|Oct|October|Nov|November|Dec|December)\\b(?! (?:19|20[01]\\d|202[0-5]))', 'g'),
  /\bBrisbane\b|\bAEST\b|\bRound 2\b|\b11 of (?:the )?14\b|\bthis Saturday\b|\bnext Saturday\b/g,
  /claude\.ai\/(?:code\/)?artifact/g,
  /\b(?:the|a|my|your) 3090\b|\bKinoOS\b|\/mnt\/project-files/g,
  /\bSaturdays?\b/g,
  /\b(?:in|before|by|survives?) (?:September|October|November|December)\b(?! (?:19|20)\d\d)/g,
  /https:\/\/(?:fonts\.g|cdnjs|cdn\.jsdelivr|unpkg)/g
];
/* reviewed and kept: how the TARA program itself runs */
const ALLOWED = [/TARA (?:itself )?(?:runs|meets|gives|teaches)[^.]*Saturday/];
function leftovers(key, text) {
  const out = [];
  const t = text.replace(/[A-Za-z0-9+/=\\]{240,}/g, '');
  for (const rx of FORBIDDEN) {
    rx.lastIndex = 0;
    let m;
    while ((m = rx.exec(t))) {
      const near = t.slice(Math.max(0, m.index - 90), m.index + 60).replace(/\s+/g, ' ');
      if (ALLOWED.some((a) => a.test(near))) continue;
      out.push('"' + m[0] + '" in: ...' + near + '...');
    }
  }
  return out;
}

/* ---- V1 (classic.html and its one bundle): the library reader without its calendar */
const V1JS = [
  ["  { id: 'today',  title: 'Now',    navOrder: 0, hash: 'today' },\n", ''],
  ["if (!h) return 'today';", "if (!h || /^today(\\/|$)/.test(h)) return 'packs';"],
  ["  return 'today';\n}\nAPP.normalizeHash", "  return 'packs';\n}\nAPP.normalizeHash"],
  ["|| 'today'", "|| 'packs'"], ["h = 'today'", "h = 'packs'"], ["r.raw : 'today'", "r.raw : 'packs'"], ["|| '#today'", "|| '#packs'"],
  ["backHash: '#today', backLabel: '← Today'", "backHash: '#packs', backLabel: '← Packs'"],
  ["  if (typeof APP._initNowLine === 'function') APP._initNowLine();\n", ''],
  [/ saturday: '20[0-9-]+', when: '[^']*',/g, " when: '',"],
  ["      w.saturday = b.saturday;\n", ''],
  ["w.when = a === b ? dm(a.saturday) : dm(a.saturday) + ' – ' + dm(b.saturday);", "w.when = '';"],
  ["w.name + ' · ' + w.when + ' · '", "w.name + ' · '"],
  [/  function defaultSlug\(\) \{\n[\s\S]*?'week-01';\n  \}\n/g, "  function defaultSlug() {\n    var n = 0;\n    try { n = +(JSON.parse(localStorage.getItem('tara.path.v1') || '{}').week) || 0; } catch (e) { /* first visit */ }\n    for (var i = 0; i < WEEKS.length; i++) if (WEEKS[i].first === n) return WEEKS[i].slug;\n    return 'week-01';\n  }\n"],
  [/  var WEEK_DATE = \{[^}]*\};/g, '  var WEEK_DATE = {};'],
  ['>No Saturday<', '>Any time<'], ['<span>no Saturday</span>', '<span>any time</span>'],
  ['Three Saturdays and a Talk', 'Three Build Days and a Talk'], ['three Saturdays and a talk', 'three build days and a talk'],
  ['final presentation 12 Dec', 'final presentation'], ['Fourteen Saturdays — the plan', 'The fourteen weeks'], ['Fourteen Saturdays', 'The fourteen weeks'],
  [' (no Saturday session)', ''], [' · Saturday \'', " · '"], ['Between Saturdays', 'Between weeks'],
  [/sprint is week 0; say when Saturdays start/g, 'sprint is week 0'], ['= the last Saturday the', '= the last session the'], [/\(26 Oct 2026[^)]*\)/g, ''], [' (26 Oct 2026)', ''], [' (27 Sep 2026)', ''],
  [/\("(?:https:\/\/cdn\.jsdelivr\.net\/npm|vendor)\/pyodide@"\+V\+"\/"\)/g, '"vendor/pyodide/"'],
  ['fetch(IX+"package.json"', 'fetch(IX+"pyodide-lock.json"']
];
const V1DOC = [
  ['the 14-Saturday plan, ', 'the fourteen-week plan, '],
  ['<a class="app-brand" href="#today">TARA</a>', '<a class="app-brand" href="index.html">TARA</a>'],
  ['<title>TARA — the whole thing</title>', '<title>The library, first version</title>'],
  ['content="#1f3fb8"', 'content="#1c2140"'],
  [/<script src="(?:intuition|objects|lab)\/hook\.js" defer><\/script>\n/g, ''],
  [/<script>\n\/\* Registered only on https[\s\S]*?<\/script>\n/g, '']
];

module.exports = { forKey, ext, leftovers, files: [{ dir: 'js', name: /^app\.[0-9a-f]{10}\.js$/, rules: V1JS }], classicDoc: V1DOC, FORBIDDEN, ALLOWED, SESSION, HEADERS, CAPSTONE };
