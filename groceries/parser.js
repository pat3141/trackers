// Built-in grocery parser: turns "milk and eggs yesterday, capsicum 2 days ago"
// into [{name, qty, unit, category, date}]. No network, no API key.
(function (root) {
  "use strict";

  const CATEGORIES = ["Fruit & Veg","Dairy & Eggs","Meat & Seafood","Bakery","Pantry","Frozen","Drinks","Snacks","Household","Personal Care","Other"];

  // Keywords per category. Longest match wins, so "peanut butter" beats "butter".
  const DICT = {
    "Fruit & Veg": "apple, banana, orange, mandarin, lemon, lime, grapefruit, pear, peach, nectarine, plum, apricot, cherry, grape, strawberry, blueberry, raspberry, blackberry, berry, kiwi, kiwifruit, mango, pineapple, watermelon, rockmelon, honeydew, melon, papaya, pawpaw, passionfruit, lychee, fig, pomegranate, guava, dragonfruit, dragon fruit, persimmon, jackfruit, avocado, tomato, cherry tomato, potato, sweet potato, kumara, onion, red onion, brown onion, spring onion, shallot, garlic, ginger, carrot, celery, cucumber, lebanese cucumber, capsicum, chilli, chili, zucchini, eggplant, pumpkin, butternut, broccoli, broccolini, cauliflower, cabbage, red cabbage, wombok, bok choy, pak choy, choy sum, kale, spinach, baby spinach, silverbeet, lettuce, iceberg, cos lettuce, rocket, salad, salad mix, mushroom, corn, sweet corn, pea, snow pea, sugar snap, bean, green bean, asparagus, beetroot, radish, turnip, parsnip, leek, fennel, coriander, parsley, basil, mint, dill, rosemary, thyme, curry leaves, herb, okra, bitter melon, drumstick vegetable, fruit, veg, vegetable, vegie, veggie",
    "Dairy & Eggs": "milk, full cream milk, skim milk, lite milk, light milk, lactose free milk, egg, butter, margarine, cheese, cheddar, tasty cheese, mozzarella, parmesan, feta, halloumi, ricotta, cream cheese, cottage cheese, brie, camembert, paneer, yoghurt, yogurt, greek yoghurt, greek yogurt, dahi, curd, cream, thickened cream, sour cream, custard",
    "Meat & Seafood": "chicken, chicken breast, chicken thigh, chicken drumstick, chicken wing, whole chicken, beef, mince, beef mince, chicken mince, steak, lamb, lamb chop, lamb leg, pork, pork belly, pork chop, bacon, ham, sausage, snag, salami, prosciutto, chorizo, turkey, goat, mutton, veal, kangaroo, rib, roast, fish, salmon, barramundi, basa, snapper, flathead, prawn, shrimp, squid, calamari, mussel, oyster, crab, deli meat",
    "Bakery": "bread, loaf, sourdough, wholemeal bread, white bread, multigrain bread, roll, bread roll, baguette, wrap, tortilla, pita, pita bread, naan, croissant, muffin, english muffin, crumpet, bagel, bun, hot cross bun, cake, donut, doughnut, scone, pastry",
    "Pantry": "rice, basmati, jasmine rice, brown rice, pasta, spaghetti, penne, fusilli, lasagne sheet, noodle, instant noodle, flour, plain flour, self raising flour, atta, besan, semolina, cornflour, sugar, brown sugar, icing sugar, salt, pepper, oil, olive oil, vegetable oil, canola oil, sesame oil, vinegar, soy sauce, tomato sauce, sauce, pasta sauce, bbq sauce, sweet chilli sauce, fish sauce, oyster sauce, ketchup, mayonnaise, mayo, mustard, honey, jam, vegemite, peanut butter, nutella, maple syrup, cereal, weet-bix, weetbix, cornflakes, oats, porridge, muesli, granola, lentil, dal, dhal, chickpea, kidney bean, baked bean, tinned tomato, canned tomato, diced tomato, tomato paste, coconut milk, coconut cream, stock, chicken stock, beef stock, vegetable stock, stock cube, gravy, soup, spice, cumin, turmeric, curry powder, garam masala, paprika, cinnamon, chilli powder, baking powder, bicarb soda, baking soda, yeast, ghee, tea, tea bag, green tea, coffee, coffee bean, instant coffee, milo, cocoa, tuna, tinned tuna, sardine, breadcrumb, quinoa, couscous, date, raisin, sultana, tofu, pickle",
    "Frozen": "frozen pea, frozen veg, frozen vegetable, frozen berry, frozen fruit, frozen chip, oven chip, frozen pizza, pizza, ice cream, ice, ice block, gelato, fish finger, nugget, chicken nugget, dumpling, frozen dumpling, pie, meat pie, sausage roll, frozen meal, hash brown, edamame, frozen",
    "Drinks": "water, sparkling water, mineral water, juice, orange juice, apple juice, soft drink, coke, pepsi, sprite, fanta, lemonade, cordial, kombucha, beer, wine, cider, energy drink, red bull, iced coffee, almond milk, oat milk, soy milk, coconut water, sports drink, gatorade, powerade, drink",
    "Snacks": "chip, crisp, biscuit, cookie, cracker, rice cracker, chocolate, lolly, lollies, candy, popcorn, pretzel, nut, almond, cashew, peanut, pistachio, walnut, muesli bar, protein bar, tim tam, shapes, dip, hummus, snack, salt and vinegar chip, salt and vinegar, cheese and onion chip, sour cream and onion chip",
    "Household": "toilet paper, toilet roll, loo roll, paper towel, tissue, dishwashing liquid, dish soap, dishwasher tablet, laundry powder, laundry liquid, detergent, fabric softener, bin bag, bin liner, garbage bag, cling wrap, glad wrap, foil, aluminium foil, baking paper, sponge, bleach, cleaner, spray, battery, batteries, light bulb, zip lock bag, napkin, serviette",
    "Personal Care": "shampoo, conditioner, soap, body wash, hand wash, toothpaste, toothbrush, deodorant, razor, shaving cream, sunscreen, moisturiser, moisturizer, lotion, nappy, nappies, wipe, baby wipe, pad, tampon, floss, mouthwash, cotton bud, panadol, paracetamol, nurofen, ibuprofen, vitamin, band aid, bandaid"
  };

  // Brand / display names and common speech-to-text mishearings.
  const FIX = {
    "cap sicum": "capsicum", "capsicums": "capsicums", "zuchini": "zucchini", "zucchini's": "zucchinis",
    "brocoli": "broccoli", "brocolli": "broccoli", "yoghurts": "yoghurt", "weet bix": "Weet-Bix", "weetbix": "Weet-Bix",
    "weet-bix": "Weet-Bix", "milo": "Milo", "vegemite": "Vegemite", "nutella": "Nutella", "tim tams": "Tim Tams",
    "tim tam": "Tim Tams", "coke": "Coke", "pepsi": "Pepsi", "sprite": "Sprite", "fanta": "Fanta", "red bull": "Red Bull",
    "panadol": "Panadol", "nurofen": "Nurofen", "glad wrap": "Glad Wrap", "gatorade": "Gatorade", "powerade": "Powerade",
    "kumera": "kumara", "avocadoes": "avocados", "tomatos": "tomatoes", "potatos": "potatoes", "corriander": "coriander",
    "mozarella": "mozzarella", "parmesean": "parmesan", "hallumi": "halloumi", "haloumi": "halloumi", "prawns": "prawns"
  };

  // Phrases that contain "and" but are one product.
  const COMPOUNDS = ["salt and vinegar","salt and pepper","mac and cheese","macaroni and cheese","fish and chips","sweet and sour",
    "bread and butter","cookies and cream","honey and mustard","sour cream and onion","cheese and onion","ham and cheese",
    "spinach and ricotta","rocky road and","fruit and nut","peaches and cream","oil and vinegar"];

  const NUM = {zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,
    thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,
    a:1,an:1,single:1,couple:2,"a couple of":2,"a couple":2,few:3,"a few":3,half:0.5,"half a":0.5,"a half":0.5,dozen:12};
  const NUM_WORDS = "\\d+(?:\\.\\d+)?|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|a couple(?: of)?|couple(?: of)?|a few|few|half(?: an?)?|a half|an?|single";
  const WEEKDAYS = ["sunday","monday","tuesday","wednesday","thursday","friday","saturday"];
  const MONTHS = ["january","february","march","april","may","june","july","august","september","october","november","december"];
  const MON_RE = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
  const ORD = "(\\d{1,2})(?:st|nd|rd|th)?";

  const UNITS = [
    [/^(kilo(?:gram)?s?|kgs?)$/i, "kg"], [/^(grams?|g|gms?)$/i, "g"], [/^(litres?|liters?|l|ltrs?)$/i, "L"],
    [/^(millilitres?|milliliters?|ml|mls)$/i, "ml"], [/^(bags?)$/i, "bag"], [/^(bottles?)$/i, "bottle"],
    [/^(packs?|packets?|pkts?)$/i, "pack"], [/^(cans?|tins?)$/i, "tin"], [/^(box(?:es)?)$/i, "box"],
    [/^(bunch(?:es)?)$/i, "bunch"], [/^(dozen)$/i, "dozen"], [/^(loa(?:f|ves))$/i, "loaf"], [/^(cartons?)$/i, "carton"],
    [/^(jars?)$/i, "jar"], [/^(tubs?)$/i, "tub"], [/^(punnets?)$/i, "punnet"], [/^(heads?)$/i, "head"],
    [/^(trays?)$/i, "tray"], [/^(slabs?)$/i, "slab"], [/^(rolls?)$/i, "roll"], [/^(pieces?|pcs?)$/i, "piece"],
    [/^(sachets?)$/i, "sachet"], [/^(blocks?)$/i, "block"], [/^(cases?)$/i, "case"], [/^(net|nets)$/i, "net"]
  ];
  const UNIT_WORDS = "kilo(?:gram)?s?|kgs?|grams?|gms?|g|litres?|liters?|ltrs?|l|millilitres?|milliliters?|mls?|bags?|bottles?|packs?|packets?|pkts?|cans?|tins?|box(?:es)?|bunch(?:es)?|dozen|loaf|loaves|cartons?|jars?|tubs?|punnets?|heads?|trays?|slabs?|rolls?|pieces?|pcs?|sachets?|blocks?|cases?|nets?";
  // "roll" is a unit only when followed by "of" ("2 rolls of paper towel"), otherwise it's bread rolls.

  // ---------- helpers ----------
  const pad = n => String(n).padStart(2, "0");
  const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const startOfDay = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const back = (now, n) => { const d = startOfDay(now); d.setDate(d.getDate() - n); return ymd(d); };
  const numVal = w => { w = String(w).toLowerCase().trim(); return isNaN(w) ? (NUM[w] !== undefined ? NUM[w] : (NUM[w.replace(/ of$/, "")] ?? 1)) : parseFloat(w); };

  function singular(w) {
    if (w.length <= 3) return w;
    if (/ies$/.test(w)) return w.slice(0, -3) + "y";
    if (/(tomato|potato|mango|avocado)es$/.test(w)) return w.slice(0, -2);
    if (/(ch|sh|x|ss)es$/.test(w)) return w.slice(0, -2);
    if (/[^s]s$/.test(w)) return w.slice(0, -1);
    return w;
  }

  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 2;
    const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) dp[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i-1][j] + 1, dp[i][j-1] + 1, dp[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
    return dp[a.length][b.length];
  }

  // keyword -> category, sorted longest first
  const KEYS = [];
  for (const cat in DICT) DICT[cat].split(",").map(s => s.trim().toLowerCase()).filter(Boolean).forEach(k => KEYS.push([k, cat]));
  KEYS.sort((a, b) => b[0].length - a[0].length);
  const SINGLE_WORDS = [...new Set(KEYS.filter(k => !k[0].includes(" ")).map(k => k[0]))].filter(w => w.length >= 5);

  function categorise(name) {
    const words = name.toLowerCase().replace(/[^a-z&\-' ]/g, " ").split(/\s+/).filter(Boolean);
    const norm = " " + words.map(singular).join(" ") + " ";
    const raw = " " + words.join(" ") + " ";
    // "frozen X" is always Frozen
    if (/ frozen /.test(norm)) return "Frozen";
    // The keyword ending latest is the head noun ("salt and vinegar chips" -> chips,
    // "chicken stock" -> stock); ties go to the longer keyword ("almond milk" over "milk").
    let best = null;
    for (const [k, cat] of KEYS) {
      const kk = " " + k + " ";
      for (const hay of [norm, raw]) {
        const i = hay.lastIndexOf(kk);
        if (i < 0) continue;
        const end = i + kk.length;
        if (!best || end > best.end || (end === best.end && k.length > best.len)) best = { end, len: k.length, cat };
      }
    }
    return best ? best.cat : "Other";
  }

  // Fix a likely mis-spelt / mis-heard word (one letter off a known grocery word).
  function fuzzyFix(name) {
    return name.split(" ").map(w => {
      const lw = w.toLowerCase();
      if (lw.length < 6) return w;
      const s = singular(lw);
      if (KEYS.some(k => k[0] === s || k[0] === lw)) return w;
      const hit = SINGLE_WORDS.find(k => lev(s, k) === 1);
      if (!hit) return w;
      return lw.endsWith("s") && !hit.endsWith("s") ? hit + "s" : hit;
    }).join(" ");
  }

  function tidyName(s) {
    let n = s.toLowerCase().replace(/\s+/g, " ").trim();
    for (const k of Object.keys(FIX).sort((a, b) => b.length - a.length)) {
      n = n.replace(new RegExp("\\b" + k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i"), FIX[k]);
    }
    n = fuzzyFix(n);
    n = n.replace(/ & /g, " and ");
    return n.charAt(0).toUpperCase() + n.slice(1);
  }

  // ---------- dates ----------
  const FILLER_BEFORE_DATE = "(?:(?:that\\s+)?(?:i|we)\\s+)?(?:(?:bought|purchased|got|picked up|grabbed|shopped)\\s+)?";
  const DATE_PATTERNS = [
    { re: "(?:the\\s+)?day before yesterday", f: now => back(now, 2) },
    { re: "yesterday(?:\\s+(?:morning|afternoon|evening|night))?|last night", f: now => back(now, 1) },
    { re: "today|this (?:morning|afternoon|evening)|tonight|just now", f: now => back(now, 0) },
    { re: "(" + NUM_WORDS + ")\\s+(days?|weeks?)\\s+(?:ago|back)", f: (now, m) => back(now, numVal(m[1]) * (/week/i.test(m[2]) ? 7 : 1)) },
    { re: "last week|a week back", f: now => back(now, 7) },
    { re: "(?:last|on|this past|on the|this)\\s+(" + WEEKDAYS.join("|") + ")", f: (now, m) => {
        const t = WEEKDAYS.indexOf(m[1].toLowerCase());
        let diff = (startOfDay(now).getDay() - t + 7) % 7;
        return back(now, diff === 0 && !/^this|^on/i.test(m[0]) ? 7 : diff);
      } },
    { re: "(?:on\\s+)?(?:the\\s+)?" + ORD + "\\s+(?:of\\s+)?(" + MON_RE + ")", f: (now, m) => monthDay(now, +m[1], m[2]) },
    { re: "(?:on\\s+)?(" + MON_RE + ")\\s+(?:the\\s+)?" + ORD, f: (now, m) => monthDay(now, +m[2], m[1]) },
    { re: "on\\s+(\\d{1,2})/(\\d{1,2})(?:/(\\d{2,4}))?", f: (now, m) => monthDay(now, +m[1], MONTHS[+m[2] - 1]) },
    { re: "on\\s+the\\s+" + ORD, f: (now, m) => monthDay(now, +m[1], null) }
  ];
  const DATE_RES = DATE_PATTERNS.map(p => ({ re: new RegExp("\\b" + FILLER_BEFORE_DATE + "(?:" + p.re + ")\\b", "i"), f: p.f }));

  function monthDay(now, day, monStr) {
    const today = startOfDay(now);
    let mon = monStr ? MONTHS.findIndex(m => m.startsWith(String(monStr).toLowerCase().slice(0, 3))) : today.getMonth();
    if (mon < 0 || day < 1 || day > 31) return ymd(today);
    let d = new Date(today.getFullYear(), mon, day);
    if (d > today) d = monStr ? new Date(today.getFullYear() - 1, mon, day) : new Date(today.getFullYear(), mon - 1, day);
    return ymd(d);
  }

  function findDate(text, now) {
    let best = null;
    for (const p of DATE_RES) {
      const m = text.match(p.re);
      if (m && (!best || m.index < best.m.index || (m.index === best.m.index && m[0].length > best.m[0].length))) best = { m, f: p.f };
    }
    if (!best) return null;
    return { date: best.f(now, best.m), index: best.m.index, length: best.m[0].length };
  }

  // ---------- items ----------
  const LEAD_FILLER = /^(?:(?:um+|uh+|er+|so|and|also|then|plus|oh|ok(?:ay)?|like|please|i|we|i've|we've|i have|we have|i also|also i|bought|purchased|got|grabbed|picked up|some|the|of|x)\b\s*)+/i;
  const TRAIL_FILLER = /\s*\b(?:(?:i|we)\s+)?(?:bought|purchased|got|grabbed|picked up|as well|too|also|please|from (?:the )?\w+|at (?:the )?\w+)\s*$/i;

  function parseItem(seg) {
    let s = seg.replace(/[.!?]+$/, "").trim();
    for (let i = 0; i < 3; i++) s = s.replace(LEAD_FILLER, "").replace(TRAIL_FILLER, "").trim();
    if (!s) return null;
    // narration rather than an item: "went shopping", "did the groceries at Coles"
    if (/^(?:(?:i|we)\s+)?(?:went|go|going|did|done|was|were|had|been)\b.*\b(?:shop|shops|shopping|groceries|grocery|store|supermarket|coles|woolies|woolworths|aldi|iga)\b/i.test(s)) return null;
    if (/^(?:shopping|groceries|grocery shopping)$/i.test(s)) return null;

    let qty = 1, unit = "";
    // "2 kg of chicken", "half a kilo of mince", "a dozen eggs", "500g mince", "two bags spinach"
    const m = s.match(new RegExp("^(" + NUM_WORDS + ")?\\s*(" + UNIT_WORDS + ")\\b\\s*(?:of\\s+)?(.+)$", "i"));
    const qOnly = s.match(new RegExp("^(" + NUM_WORDS + ")\\s+(.+)$", "i"));
    const unitOk = m && m[3] && (m[1] || !/^(rolls?|heads?|pieces?|l|g)$/i.test(m[2])) && !(/^rolls?$/i.test(m[2]) && !/\bof\b/i.test(s));
    if (unitOk) {
      qty = m[1] ? numVal(m[1]) : 1;
      unit = UNITS.find(u => u[0].test(m[2]))?.[1] || m[2].toLowerCase();
      if (unit === "dozen" && !m[1]) { qty = 1; }
      s = m[3];
    } else if (qOnly) {
      qty = numVal(qOnly[1]);
      s = qOnly[2];
    }
    // trailing quantity: "eggs x2", "milk times two"
    const tq = s.match(new RegExp("\\s+(?:x|times)\\s*(" + NUM_WORDS + ")$", "i"));
    if (tq) { qty = numVal(tq[1]); s = s.slice(0, tq.index); }
    s = s.replace(LEAD_FILLER, "").trim();
    if (!s || /^(and|or|the|some)$/i.test(s)) return null;
    if (!(qty > 0)) qty = 1;
    const name = tidyName(s);
    return { name, qty, unit, category: categorise(name) };
  }

  function protectCompounds(text) {
    let t = text;
    COMPOUNDS.forEach(c => { t = t.replace(new RegExp("\\b" + c + "\\b", "gi"), x => x.replace(/ and /i, " & ")); });
    return t;
  }

  /**
   * Date rules:
   *  - a date phrase applies to every item in its own clause (clauses are split by , ; . or new lines)
   *  - a date at the START of a clause ("yesterday I got milk, eggs") carries forward to later undated clauses
   *  - a date at the END of a clause ("bread, spinach a week ago") also covers the undated items just before it
   *  - anything left undated was bought today
   */
  function parse(text, now) {
    now = now || new Date();
    const today = back(now, 0);
    const clauses = protectCompounds(String(text || "")).split(/[,;\n]+|\.(?:\s+|$)/).map(s => s.trim()).filter(Boolean);
    const out = [];
    let carry = null, pending = [];

    for (const clause of clauses) {
      const d = findDate(clause, now);
      let body = clause;
      let leading = false;
      if (d) {
        const before = clause.slice(0, d.index), after = clause.slice(d.index + d.length);
        leading = !before.replace(LEAD_FILLER, "").replace(/\b(i|we|so|and|then|on|um+)\b/gi, "").trim();
        body = (before + " " + after).trim();
      }
      const segs = body.split(/\s+(?:and|&&|plus|with|along with)\s+|\s+\+\s+/i);
      const parsed = segs.map(parseItem).filter(Boolean);

      if (d) {
        parsed.forEach(p => { p.date = d.date; out.push(p); });
        if (leading) { pending.forEach(p => p.date = today); carry = d.date; }
        else { pending.forEach(p => p.date = d.date); carry = null; }
        pending = [];
        if (!parsed.length && !leading) carry = null;
      } else {
        parsed.forEach(p => { p.date = carry; out.push(p); if (!carry) pending.push(p); });
      }
    }
    out.forEach(p => { if (!p.date) p.date = today; });
    return out;
  }

  const api = { parse, categorise, CATEGORIES };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.GroceryParser = api;
})(typeof window !== "undefined" ? window : globalThis);
