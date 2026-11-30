/* 改衣三行 · 界面逻辑（无框架、无依赖） */
(function () {
  const $ = s => document.querySelector(s);
  const $$ = s => Array.prototype.slice.call(document.querySelectorAll(s));
  const TODAY = new Date(2026, 10, 30);   /* 固定演示日，截图可复现，与系统时间无关 */

  /* ---------------- 标签页 ---------------- */
  function tab(name) {
    $$('nav button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
    ['order', 'price', 'about'].forEach(k => { $('#tab-' + k).hidden = (k !== name); });
    window.scrollTo(0, 0);
  }
  $$('nav button').forEach(b => b.addEventListener('click', () => tab(b.dataset.tab)));

  /* ---------------- 样例 ---------------- */
  const SAMPLES = [
    '这条西裤腰大了两公分，裤脚也长了三公分，都改一下',
    '羽绒服破了个洞，能补吗，要看不出来',
    '裙子长了，短一点就行，明天能取吗',
    '西装肩宽了，袖子也长，一起多少钱',
    '牛仔裤拉链坏了，换个拉链头呢',
  ];
  SAMPLES.forEach(s => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = s.length > 17 ? s.slice(0, 16) + '…' : s;
    b.title = s;
    b.addEventListener('click', () => { $('#q').value = s; render(); });
    $('#samples').appendChild(b);
  });

  /* ---------------- 小工具 ---------------- */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ICON = {
    warn: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 2.6 14.4 13.4H1.6z" stroke-linejoin="round"/><path d="M8 6.4v3M8 11.2v.8" stroke-linecap="round"/></svg>',
    info: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m3 8.4 3.2 3.2L13 4.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    bad:  '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="6.4"/><path d="M8 4.8v3.6M8 10.4v.9" stroke-linecap="round"/></svg>',
  };

  /* ---------------- 单据 ---------------- */
  function emptySlip() {
    return `
      <div class="slip-top">
        <div><h3>改衣开单</h3><div class="meta">no. — ｜ 11月30日 周一</div></div>
        <div class="seal" style="border-color:#b3a894;color:#b3a894">待开单<b>v1.2</b></div>
      </div>
      <div class="three">
        <div><div class="k">① 改哪儿</div><div class="v">—</div></div>
        <div><div class="k">② 改多少</div><div class="v">—</div></div>
        <div><div class="k">③ 几天取</div><div class="v">—</div></div>
      </div>
      <div class="rows"><div class="row"><div class="n" style="color:#8b8275">左边把顾客的话敲进来，这里出单。</div></div></div>`;
  }

  function render() {
    const raw = $('#q').value.trim();
    const slip = $('#slip');
    const alerts = $('#alerts');
    const stamp = $('#stamp');

    if (!raw) {
      slip.innerHTML = emptySlip();
      alerts.innerHTML = '';
      stamp.textContent = '—';
      return;
    }

    const R = window.GAIYI.parseOrder(raw, { today: TODAY });

    /* 一项都没认出来 */
    if (!R.rows.length) {
      const refusedHtml = R.refused.length
        ? R.refused.map(r => `<li>${esc(r.zLabel)}：${esc(r.why)}</li>`).join('')
        : '';
      slip.innerHTML = `
        <div class="slip-top">
          <div><h3>改衣开单</h3><div class="meta">no. — ｜ 11月30日 周一</div></div>
          <div class="seal" style="border-color:#8b8275;color:#8b8275">未识别<b>待补</b></div>
        </div>
        <div class="three">
          <div><div class="k">① 改哪儿</div><div class="v">没听懂</div></div>
          <div><div class="k">② 改多少</div><div class="v">—</div></div>
          <div><div class="k">③ 几天取</div><div class="v">—</div></div>
        </div>
        <div class="rows"><div class="row"><div class="n" style="color:#8b8275">这句话里没有能对上价目表的东西。换个说法，或者让顾客指一下要改哪儿。</div></div></div>`;
      alerts.innerHTML = refusedHtml
        ? `<div class="alert warn">${ICON.warn}<div><span class="t">有认出来、但不能报价的：</span><ul>${refusedHtml}</ul></div></div>`
        : '';
      stamp.textContent = '未识别';
      return;
    }

    const parts = R.rows.map(r => r.zoneLabel);
    const uniqParts = parts.filter((p, i) => parts.indexOf(p) === i);
    const partText = uniqParts.length > 1 ? uniqParts.slice(0, 3).join(' / ') : uniqParts[0];
    const qtyText = R.rows.length === 1 ? qtyText0(R.rows[0]) : `${R.rows.length} 项分别改`;

    const rowsHtml = R.rows.map((r, i) => `
      <div class="row">
        <div class="n">${i + 1}. ${esc(r.actLabel ? r.gLabel + r.zoneLabel + '·' + r.actLabel : r.gLabel + r.zoneLabel)}
          <small>${esc(shortZone(r))}</small></div>
        <div class="p">${r.price} 元</div>
        <div class="q">改为 <b>${esc(qtyText0(r))}</b>　·　${esc(r.logic)}</div>
      </div>`).join('');

    const sumPrice = R.combo ? R.combo.price : R.total;

    slip.innerHTML = `
      <div class="slip-top">
        <div>
          <h3>改衣开单</h3>
          <div class="meta">no. 1130-${R.code} ｜ 11月30日 周一</div>
        </div>
        <div class="seal">已核价<b>凭码取</b></div>
      </div>
      <div class="three">
        <div><div class="k">① 改哪儿</div><div class="v">${esc(partText)}</div></div>
        <div><div class="k">② 改多少</div><div class="v">${esc(qtyText)}</div></div>
        <div><div class="k">③ 几天取</div><div class="v">${R.dueText}</div></div>
      </div>
      <div class="rows">${rowsHtml}</div>
      <div class="sum">
        <span class="lab">合计</span>
        ${R.combo ? `<span class="save">合并让 ${R.combo.off} 元</span>` : ''}
        <span class="big">${sumPrice}</span><span class="cur">元</span>
      </div>
      <div class="slip-foot">
        <span>取件码 <b style="color:#b4472f;font-size:13px;letter-spacing:1px">${R.code}</b></span>
        <span>工期 ${R.days} 天</span>
        <span>定金 ${R.deposit} 元</span>
      </div>`;

    stamp.textContent = `${R.rows.length} 项 · ${R.total} 元`;

    /* 提示 */
    let html = '';

    if (R.vague.length) {
      const items = R.vague.map(r => `「${esc(r.gLabel + r.zoneLabel)}」${esc(r.qty.why || '按常规量算')}`).join('；');
      html += `<div class="alert warn">${ICON.warn}<div><span class="t">有 ${R.vague.length} 项顾客没给准数，先别开工。</span>${items}。</div></div>`;
    }

    if (R.guessed.length) {
      const gs = R.guessed.map(r => esc(r.gLabel + r.zoneLabel)).join('、');
      html += `<div class="alert info">${ICON.info}<div><span class="t">衣服是按默认猜的：</span>${gs}。顾客没说是哪种，价目表按最常遇到的那类报，收活前问一句。</div></div>`;
    }

    if (R.risks.length) {
      html += `<div class="alert bad">${ICON.bad}<div><span class="t">开单前必须说出口：</span>
        <ul>${R.risks.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div></div>`;
    }

    if (R.refused.length) {
      html += `<div class="alert warn">${ICON.warn}<div><span class="t">这几项不接 / 得另问：</span>
        <ul>${R.refused.map(r => `<li>${esc((r.g ? garmentLabel(r.g) : '') + r.zLabel)}：${esc(r.why)}</li>`).join('')}</ul></div></div>`;
    }

    if (R.combo) {
      html += `<div class="alert info">${ICON.info}<div><span class="t">${esc(R.combo.why)}</span>　原价 ${R.total} 元，一起做 ${R.combo.price} 元。</div></div>`;
    }

    alerts.innerHTML = html;
  }

  /* 数量文案：区分「按件」和「按尺寸」 */
  function qtyText0(r) {
    return `${r.qty.value}${r.qty.unit}`;
  }

  /* 小字：显示认到的原始说法，方便老板娘核对 */
  /* 小字：顾客原话里命中的那个词，方便老板娘回头核对说的是哪句 */
  function shortZone(r) {
    return r.zWord ? '原话「' + r.zWord + '」' : '';
  }

  function garmentLabel(g) {
    const x = window.GARMENTS.find(v => v.id === g);
    return x ? x.label : g;
  }

  let timer = null;
  $('#q').addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(render, 90);
  });

  /* ---------------- 打印 / 复制 ---------------- */
  $('#btn-print').addEventListener('click', () => window.print());

  $('#btn-copy').addEventListener('click', () => {
    const raw = $('#q').value.trim();
    if (!raw) return;
    const R = window.GAIYI.parseOrder(raw, { today: TODAY });
    if (!R.rows.length) return;
    const lines = [
      '改衣开单 · 11月30日 周一',
      ...R.rows.map((r, i) => `${i + 1}. ${r.gLabel}${r.zoneLabel}${r.actLabel ? '·' + r.actLabel : ''} → ${qtyText0(r)}（${r.price} 元）`),
      `合计 ${R.combo ? R.combo.price : R.total} 元，定金 ${R.deposit} 元`,
      `取件 ${R.dueText}，取件码 ${R.code}`,
    ];
    if (R.vague.length) lines.push('⚠ 有项没给准数，开工前补一句');
    const done = () => {
      const b = $('#btn-copy');
      b.textContent = '已复制';
      setTimeout(() => { b.textContent = '复制文字版'; }, 1400);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(lines.join('\n')).then(done, () => window.prompt('复制下面的文字', lines.join('\n')));
    } else {
      window.prompt('复制下面的文字', lines.join('\n'));
    }
  });

  /* ---------------- 价目表 ---------------- */
  let filterKw = '';
  function renderTable(kw) {
    filterKw = kw === undefined ? filterKw : kw;
    const q = filterKw.trim().toLowerCase();
    const groups = [];

    for (const g of window.GARMENTS) {
      const cells = [];
      for (const z of window.ZONES) {
        const key = `${g.id}:${z.id}`;
        const spec = window.PRICES[key];
        if (!spec) continue;
        const line = `${z.label}｜${spec.price} 元｜${spec.days} 天｜${spec.note}｜${spec.unit}`;
        if (q && line.toLowerCase().indexOf(q) < 0) continue;
        cells.push(`<tr>
          <td class="part">${esc(z.label)}</td>
          <td class="st">${esc(specFix(spec))}</td>
          <td class="pr">${spec.price} 元${spec.over ? `<div style="font-size:11px;color:#8b8275">超${spec.over}${spec.unit} +${spec.add}</div>` : ''}</td>
          <td class="pr">${spec.days} 天</td>
          <td class="note">${esc(spec.note)}</td>
        </tr>`);
      }
      if (cells.length) groups.push({ g, cells });
    }

    const total = groups.reduce((a, x) => a + x.cells.length, 0);
    $('#cnt').textContent = `${total} 格 / ${groups.length} 类`;

    if (!total) {
      $('#tb').innerHTML = `<tr><td colspan="5" style="padding:26px;text-align:center;color:#8b8275">
        价目表里没有这一项。这一类就先不报价，问清再定。</td></tr>`;
      return;
    }

    $('#tb').innerHTML = groups.map(x => `
      <tr class="grp"><td colspan="5">${esc(x.g.label)}<span class="badge">${x.cells.length} 格</span></td></tr>
      ${x.cells.join('')}`).join('');
  }

  function specFix(spec) {
    if (spec.fix) return '按件计，不问尺寸';
    return `可改 ${spec.min}—${spec.max}${spec.unit}　常规 ${spec.common}${spec.unit}`;
  }

  $('#filt').addEventListener('input', e => renderTable(e.target.value));

  /* 拒接清单 */
  function renderRefuse() {
    const items = Object.keys(window.REFUSE || {}).map(k => {
      const [g, z] = k.split(':');
      return { g, z, why: window.REFUSE[k] };
    });
    $('#refuse').innerHTML = items.map(it => `
      <tr><td class="part">${esc(garmentLabel(it.g))}</td>
      <td class="st">${esc(zoneLabel(it.z))}</td>
      <td class="note">${esc(it.why)}</td></tr>`).join('');
  }
  function zoneLabel(z) {
    const x = window.ZONES.find(v => v.id === z);
    return x ? x.label : z;
  }

  /* ---------------- 启动 ---------------- */
  renderTable('');
  renderRefuse();
  $('#q').value = '这条西裤腰大了两公分，裤脚也长了三公分，帮我都改一下，五号之前能取吗';
  render();
})();
