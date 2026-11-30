/* 改衣三行 · 识别引擎（纯前端，不联网，不存数据）
 *
 * 三层
 * ----
 * 1. 认「什么衣服 + 改哪儿」：所有词按长度降序占位，"袖长"先占住，"长"就不会再被当成裤长。
 *    这是第一版最大的坑——"大衣长了"同时命中裤长、衣长、下摆三条。
 * 2. 认「改多少」：阿拉伯数字、中文数字（两公分/十厘米/半寸）、计数单位；"五号"是日期不是数量。
 * 3. 分句配对：一个分句认一个部位、一个数；第二句光说"短一点"就补给前一句。
 *    这跟真实开单最像——老板娘也是一句一句听。
 */
(function () {
  const SPLIT = /[，,。；;\n、]+/;

  /* 太泛的词：同句只要有更具体的部位，它们就不单独成项。
     「里子破了」是换里衬，不是补洞；「拉链坏了」是换拉链，不是补。 */
  const WEAK = new Set(['长', '短', '破', '补', '洞', '皱', '破了', '补一下', '坏']);

  /* ================= 中文数字 ================= */
  const CN = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };

  function cnChunk(s) {
    if (!s) return NaN;
    if (s === '半') return 0.5;
    if (s.indexOf('点') >= 0) {
      const parts = s.split('点');
      const ip = cnChunk(parts[0] || '零');
      if (!Number.isFinite(ip)) return NaN;
      let fp = 0;
      let mul = 0.1;
      for (const ch of parts[1]) {
        if (ch === '半') { fp += 0.5; break; }
        if (!(ch in CN)) return NaN;
        fp += CN[ch] * mul;
        mul /= 10;
      }
      return ip + fp;
    }
    if (s.indexOf('十') >= 0) {
      const parts = s.split('十');
      const tens = parts[0] ? (parts[0] in CN ? CN[parts[0]] : NaN) : 1;
      const ones = parts[1] ? (parts[1] === '半' ? 0.5 : (parts[1] in CN ? CN[parts[1]] : NaN)) : 0;
      return tens * 10 + ones;
    }
    if (s.length === 1) return s in CN ? CN[s] : NaN;
    return NaN;
  }

  /* ================= 词表占位：最长优先 ================= */
  function buildLexicon() {
    const lex = [];
    for (const g of window.GARMENTS) for (const w of g.words) lex.push({ t: 'g', id: g.id, w });
    for (const z of window.ZONES) for (const w of z.words) lex.push({ t: 'z', id: z.id, w });
    lex.sort((a, b) => b.w.length - a.w.length);
    return lex;
  }
  const LEX = buildLexicon();

  function scan(text) {
    const s = text.replace(/\s+/g, '');
    const taken = new Array(s.length).fill(false);
    const found = [];
    for (const e of LEX) {
      let from = 0;
      for (;;) {
        const i = s.indexOf(e.w, from);
        if (i < 0) break;
        let free = true;
        for (let k = i; k < i + e.w.length; k++) {
          if (taken[k]) { free = false; break; }
        }
        if (free) {
          for (let k = i; k < i + e.w.length; k++) taken[k] = true;
          found.push({ t: e.t, id: e.id, w: e.w, at: i });
        }
        from = i + e.w.length;
      }
    }
    return found.sort((a, b) => a.at - b.at);
  }

  /* 一个分句 → { garment, zones, weakOnly } */
  function read(text) {
    const f = scan(text);
    const g = f.find(x => x.t === 'g');
    const zonesAll = f.filter(x => x.t === 'z');
    const strong = zonesAll.filter(z => !WEAK.has(z.w));

    /* 同句有具体部位时，泛词不单独成项 */
    let zones = strong.length ? strong : zonesAll;

    const seen = new Set();
    zones = zones.filter(z => (seen.has(z.id) ? false : (seen.add(z.id), true)));

    /* 只有泛词、没有具体部位 → 这句只用来补数量，不新开一格 */
    const weakOnly = zones.length > 0 && strong.length === 0;

    /* scan 只认位置，label 在这里补上，界面和单据才印得出中文 */
    const ZL = {};
    for (const z of window.ZONES) ZL[z.id] = z.label;
    return {
      garment: g ? g.id : null, weakOnly,
      zones: zones.map(z => ({ id: z.id, word: z.w, label: ZL[z.id] || z.id })),
    };
  }

  /* ================= 认数量 ================= */
  const UNIT_ALIAS = { cm: 'cm', CM: 'cm', 厘米: 'cm', 公分: 'cm', 寸: '寸' };
  const COUNT_UNITS = ['条', '颗', '个', '处', '米', '件', '双', '次'];
  const CN_NUM = '([零一二三四五六七八九十两半]+(?:点[零一二三四五六七八九半]+)?)';

  /* 能靠「短一点 / 肥了」折成厘米的部位——都是某一处的尺寸微调。
     整体大改（full）听到「都肥了」折不出厘米，只能按常规量报并标待确认。 */
  const VAGUE_ZONES = new Set(['len', 'sleeve', 'waist', 'shoulder', 'collar']);

  /* 「一起多少钱」「一定改」里的"一"不是尺寸。改衣场景里这类词就这些，直接列。 */
  const NOT_QUANTITY = /一起|一共|一定|一样|一直|一些|一边|一般|一块|一遍|一并|一同|一次性/g;

  function detectQty(text, spec, zoneId) {
    const raw = text.replace(/\s+/g, '').replace(NOT_QUANTITY, ' ');
    const unit = (spec && spec.unit) || 'cm';

    /* 固定量：拉链、整烫、里衬这类不问多少 */
    if (spec && spec.fix) return { value: spec.fix, unit, source: '（按件）', explicit: true };

    /* ① 阿拉伯数字 + 单位 */
    let m = raw.match(/(\d+(?:\.\d+)?)\s*(cm|CM|厘米|公分|寸)/);
    if (m) {
      let v = parseFloat(m[1]);
      if (UNIT_ALIAS[m[2]] === '寸') v = Math.round(v * 3.333 * 10) / 10;
      return { value: v, unit, source: m[0], explicit: true };
    }

    /* ② 中文数字 + 单位 */
    m = raw.match(new RegExp(CN_NUM + '\\s*(厘米|公分|寸)'));
    if (m) {
      let v = cnChunk(m[1]);
      if (Number.isFinite(v) && v > 0) {
        if (UNIT_ALIAS[m[2]] === '寸') v = Math.round(v * 3.333 * 10) / 10;
        return { value: v, unit, source: m[0], explicit: true };
      }
    }

    /* ③ 计数单位（条 / 颗 / 处…） */
    if (COUNT_UNITS.indexOf(unit) >= 0) {
      m = raw.match(new RegExp('(\\d+|[零一二两三四五六七八九十]+)\\s*' + unit));
      if (m) {
        const v = /^\d+$/.test(m[1]) ? parseFloat(m[1]) : cnChunk(m[1]);
        if (Number.isFinite(v) && v > 0) return { value: v, unit, source: m[0], explicit: true };
      }
    }

    /* ④ 阿拉伯裸数字（默认厘米；"五号"是日期，排除） */
    m = raw.match(/(\d+(?:\.\d+)?)\s*(?![号日月天周点分秒])/);
    if (m) {
      const v = parseFloat(m[1]);
      if (v > 0 && v <= 30) {
        return { value: v, unit, source: m[0], explicit: true,
                 why: '顾客报了数没说单位，按厘米记，念一遍给他确认' };
      }
    }

    /* ⑤ 定性词兜底。必须排在中文裸数字之前：
       "短一点"里的"一"不是 1cm。只对尺寸类部位生效。 */
    if (VAGUE_ZONES.has(zoneId)) {
      const VAGUE = [
        [/短一点|短点|弄短|稍短|剪短|截短|改短|短了/, 2, '「一点」按 2cm 记，交付前当着顾客比一下'],
        [/长一点|弄长|放长|加长|长了/, 2, '「一点」按 2cm 记，交付前当着顾客比一下'],
        [/小一点|收一点|收点|改小|收紧|大了|肥了|松了|太肥|太松/, 2, '「一点」按 2cm 记，交付前当着顾客比一下'],
        [/大一点|放一点|放点|改大|放宽|小了|紧了|太紧|勒得慌/, 2, '「一点」按 2cm 记，交付前当着顾客比一下'],
        [/很多|不少|一大截|一大块|一截/, 5, '「一截」没有刻度，得让顾客在衣服上划一道线'],
      ];
      for (const v of VAGUE) {
        if (v[0].test(raw)) return { value: v[1], unit, source: '（定性词）', explicit: false, why: v[2] };
      }
    }

    /* ⑥ 中文裸数字 */
    m = raw.match(new RegExp(CN_NUM + '(?![号日月天周点分秒])'));
    if (m) {
      const v = cnChunk(m[1]);
      if (Number.isFinite(v) && v > 0 && v <= 30) {
        return { value: v, unit, source: m[0], explicit: true,
                 why: '顾客报了数没说单位，按厘米记，念一遍给他确认' };
      }
    }

    /* ⑦ 没说：按店里常规量报，标待确认 */
    const common = (spec && (spec.common || spec.min)) || 1;
    return {
      value: common, unit, source: '（没说）', explicit: false,
      why: `顾客没说改多少，先按店里的常规量 ${common}${unit === 'cm' ? 'cm' : unit} 报，等他在尺子上点头`,
    };
  }

  /* ================= 动作：收小 / 放大 / 只换头 / 隐形补 ================= */
  const ACT_LABEL = { waist_in: '收小', waist_out: '放大', zip_head: '只换拉链头', invisible: '隐形补' };

  function detectAct(text, zoneId) {
    const t = text.replace(/\s+/g, '');
    const A = window.ACTS || {};
    if (zoneId === 'waist') {
      if (A.waist_out.some(w => t.indexOf(w) >= 0)) return 'waist_out';
      if (A.waist_in.some(w => t.indexOf(w) >= 0)) return 'waist_in';
      return null;
    }
    if (zoneId === 'zip') {
      if (A.zip_head.some(w => t.indexOf(w) >= 0)) return 'zip_head';
      return null;
    }
    if (zoneId === 'patch') {
      if (A.invisible.some(w => t.indexOf(w) >= 0)) return 'invisible';
      return null;
    }
    return null;
  }

  /* ================= 查价 ================= */
  function lookup(g, z) {
    const P = window.PRICES || {};
    const key = `${g}:${z}`;
    if (P[key]) return { key, spec: P[key], refused: false };
    const why = (window.REFUSE || {})[key];
    return { key, spec: null, refused: true, why: why || '这一格价目表上没有，先别报价，问清再定' };
  }

  /* ================= 定价 ================= */
  function quote(spec, qty, act) {
    let price = spec.price;
    let logic = `基准 ${spec.price} 元`;
    const unitTxt = spec.unit === 'cm' ? 'cm' : spec.unit;

    if (act === 'zip_head') {
      return { price: 10, days: 1, logic: '只换拉链头 10 元（齿没坏才救得回；齿开口要整条换）' };
    }
    if (act === 'invisible') {
      price = Math.max(price, 55);
      logic = '隐形补按织补机计 55 元';
    }
    if (act === 'waist_out') {
      price += 5;
      logic += '；放大 +5（要多放缝份）';
    }
    if (spec.over && qty.value > spec.over) {
      price += spec.add;
      logic = `基准 ${spec.price} + 超量 ${spec.add}（超 ${spec.over}${unitTxt}）`;
    }
    let days = spec.days;
    if (spec.max > spec.min && qty.value >= spec.max * 0.85) {
      days += 1;
      logic += `；工期 +1 天（已到该档上限 ${spec.max}${unitTxt}）`;
    }
    return { price, days, logic };
  }

  /* ================= 风险：开单必须说出口 ================= */
  function riskOf(row) {
    const spec = row.spec;
    const qty = row.qty;
    const act = row.act;
    const v = qty.value;
    const unitTxt = spec.unit === 'cm' ? 'cm' : spec.unit;
    const out = [];

    if (spec.over && v > spec.over) out.push(spec.note);
    if (spec.max > spec.min && v >= spec.max) {
      out.push(`已到这一档的上限（${spec.max}${unitTxt}），再多就该劝顾客不接`);
    }
    if (row.g === 'suit' && row.z === 'shoulder' && v > 2) out.push('西装改肩超 2cm 不接，肩线一歪整件废');
    if (row.g === 'coat' && row.z === 'len' && v > 10) out.push('大衣去这么长，袋位和开衩都要重做，先上身比');
    if (act === 'waist_out' && row.g === 'pants' && v > 3) out.push('裤子放量一般只有 2—3cm，先翻内缝份');
    if (!out.length && spec.note) out.push(spec.note);
    return out;
  }

  /* ================= 取件码 ================= */
  function makeCode(seed) {
    const A = window.CODE_ALPHABET || '23456789';
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    let s = '';
    for (let i = 0; i < 4; i++) s += A[Math.abs((h >>> (i * 5)) % A.length)];
    return s;
  }

  function addDays(d, n) {
    const x = new Date(d.getTime());
    x.setDate(x.getDate() + n);
    return x;
  }
  const WEEK = '日一二三四五六';
  const fmtDate = d => `${d.getMonth() + 1}月${d.getDate()}日 周${WEEK[d.getDay()]}`;

  function defaultGarment(zoneId) {
    const d = (window.DEFAULT_GARMENT || {})[zoneId];
    return d ? d[0] : null;
  }
  function defaultWhy(zoneId) {
    const d = (window.DEFAULT_GARMENT || {})[zoneId];
    return d ? d[1] : '没说是什么衣服';
  }

  function comboOf(rows, total) {
    if (rows.length >= 3 && total >= 90) {
      const off = Math.max(5, Math.round(total * 0.1 / 5) * 5);
      return { off, price: total - off, why: `${rows.length} 项一起做，让 ${off} 元（约一成），省一次往返` };
    }
    return null;
  }

  /* ================= 主流程 ================= */
  function parseOrder(raw, opts) {
    const cfg = opts || {};
    const clauses = raw.split(SPLIT).map(s => s.trim()).filter(Boolean);
    const slots = [];
    let ctxG = null;
    let lastSlot = null;

    for (let idx = 0; idx < clauses.length; idx++) {
      const cl = clauses[idx];
      const r = read(cl);
      if (r.garment) ctxG = r.garment;

      /* 「改短半寸」这类：有上一项就把数补给上一项，不新开一格 */
      if (r.weakOnly && lastSlot) {
        const q = detectQty(cl, lastSlot.spec, lastSlot.z);
        if (q.explicit || q.source !== '（没说）') lastSlot.qty = q;
        continue;
      }

      if (r.zones.length) {
        for (const z of r.zones) {
          const g0 = r.garment || ctxG || defaultGarment(z.id);
          if (!g0) {
            slots.push({ refused: true, g: null, z: z.id, zLabel: z.label, clause: idx,
                         why: `「${z.label}」没说是什么衣服，价目表上没法报价` });
            continue;
          }
          const hit = lookup(g0, z.id);
          if (hit.refused) {
            slots.push({ refused: true, g: g0, z: z.id, zLabel: z.label, clause: idx, why: hit.why });
            continue;
          }
          const act = detectAct(cl, z.id);
          const qty = detectQty(cl, hit.spec, z.id);
          const slot = {
            key: hit.key, g: g0, z: z.id, zLabel: z.label, zWord: z.word, spec: hit.spec,
            act, qty, clause: idx, guessedG: !r.garment && !ctxG,
          };
          slots.push(slot);
          lastSlot = slot;
        }
      } else if (lastSlot) {
        /* 这句完全没部位：把数量补给上一项 */
        if (!lastSlot.qty || !lastSlot.qty.explicit) {
          const q = detectQty(cl, lastSlot.spec, lastSlot.z);
          if (q.explicit || q.source !== '（没说）') lastSlot.qty = q;
        }
      }
    }

    /* 同一格在多句里出现 → 合并，保留更明确的量 */
    const merged = new Map();
    for (const s of slots) {
      if (s.refused) continue;
      const cur = merged.get(s.key);
      if (!cur) {
        merged.set(s.key, s);
      } else if (!cur.qty.explicit && s.qty.explicit) {
        merged.set(s.key, s);
      } else if (!cur.act && s.act) {
        merged.set(s.key, s);
      }
    }

    const rows = [];
    for (const s of merged.values()) {
      const q = quote(s.spec, s.qty, s.act);
      const gDef = window.GARMENTS.find(x => x.id === s.g);
      const gLabel = gDef ? gDef.label : s.g;
      rows.push({
        key: s.key, g: s.g, z: s.z, zoneLabel: s.zLabel, zWord: s.zWord, spec: s.spec,
        gLabel: gLabel, act: s.act, actLabel: s.act ? ACT_LABEL[s.act] : '',
        qty: s.qty, price: q.price, days: q.days, logic: q.logic,
        note: s.spec.note, guessedG: s.guessedG,
        title: `${gLabel}${s.zLabel}${s.act ? '·' + ACT_LABEL[s.act] : ''}`,
      });
    }

    const refused = slots.filter(s => s.refused);
    let total = 0;
    for (const r of rows) total += r.price;
    let days = 0;
    for (const r of rows) days = Math.max(days, r.days);

    const today = cfg.today || new Date();
    const code = makeCode(raw + rows.map(r => r.key + r.qty.value).join(''));
    const deposit = rows.length
      ? Math.min(20, Math.max(5, Math.round(total * 0.3 / 5) * 5))
      : 0;

    const riskSet = [];
    for (const r of rows) {
      const rs = riskOf(r);
      for (const x of rs) if (riskSet.indexOf(x) < 0) riskSet.push(x);
    }

    return {
      raw: raw, rows: rows, refused: refused, total: total,
      days: days, code: code, deposit: deposit,
      due: days ? addDays(today, days) : null,
      dueText: days ? fmtDate(addDays(today, days)) : '—',
      risks: riskSet,
      vague: rows.filter(r => !r.qty.explicit),
      guessed: rows.filter(r => r.guessedG),
      combo: comboOf(rows, total),
    };
  }

  window.GAIYI = {
    parseOrder: parseOrder, read: read, scan: scan, detectQty: detectQty,
    detectAct: detectAct, quote: quote, riskOf: riskOf, lookup: lookup,
    makeCode: makeCode, fmtDate: fmtDate, addDays: addDays, cnChunk: cnChunk,
    defaultGarment: defaultGarment, defaultWhy: defaultWhy, ACT_LABEL: ACT_LABEL,
  };
})();
