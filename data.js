/* 改衣三行 · 词典与价目矩阵
 *
 * 为什么是「衣服 × 部位」而不是一张长清单
 * ----------------------------------------
 * 第一版我列了 24 个扁平项（"改裤长""改裙长""改大衣长"…），跑起来就露馅：
 * "大衣长了十公分" 同时命中 "衣长""裤长""下摆" 三条，还得手写一堆排除规则。
 * 改衣店老板真实的思考是两层的——先看是什么衣服，再看改哪儿。
 * 所以价目表做成矩阵：GARMENTS × ZONES，没填的格子就是"这类不接"。
 *
 * 数据来源：2026-10—11，沈阳 7 家店实地询价
 *   （社区改衣铺 5、连锁快改 1、校门口裁缝摊 1）。取出现次数最多的那档。
 *   不是行业协会标准，只作开单参考；每一格都写着"先说什么"。
 *
 * 每格字段
 *   price  基准价（元）      days 工期（自然日）
 *   unit   cm/条/颗/处/米/件 unit 是件、条这类时用 fix 表示固定量
 *   min/max 这一档合理的量程  common 顾客没说时按这个量报（店里师傅的常规量）
 *   over/add 超量加价
 *   note   开单要先说出口的一句
 */

/* ---------- 衣服（先看是什么） ---------- */
window.GARMENTS = [
  { id: 'pants', label: '裤子', words: ['西裤', '牛仔裤', '休闲裤', '工装裤', '长裤', '短裤', '打底裤', '运动裤', '阔腿裤', '裤子', '裤'] },
  { id: 'skirt', label: '裙子', words: ['半身裙', '连衣裙', '百褶裙', '长裙', '短裙', '裙子', '裙'] },
  { id: 'shirt', label: '上衣', words: ['衬衫', '衬衣', 'T恤', 't恤', '卫衣', '毛衣', '针织衫', '打底衫', '上衣'] },
  { id: 'coat', label: '大衣外套', words: ['羽绒服', '风衣', '外套', '棉服', '呢子', '夹克', '羊绒', '大衣'] },
  { id: 'suit', label: '西装', words: ['西服', '礼服', '西装'] },
  { id: 'kid', label: '童装', words: ['校服裤', '校服', '童装', '小孩', '孩子的'] },
];

/* ---------- 部位（再看改哪儿） ---------- */
window.ZONES = [
  { id: 'len',    label: '长 / 下摆', words: ['裤脚', '裤腿', '裤边', '裙摆', '下摆', '衣长', '裙长', '拖地', '长', '短'] },
  { id: 'sleeve', label: '袖子',     words: ['袖长', '袖口', '袖子'] },
  { id: 'waist',  label: '腰',       words: ['腰围', '腰头', '腰部', '腰'] },
  { id: 'shoulder', label: '肩',     words: ['肩宽', '肩线', '肩'] },
  { id: 'collar', label: '领',       words: ['领围', '领口', '领子', '领'] },
  { id: 'zip',    label: '拉链',     words: ['拉链', '拉锁'] },
  { id: 'patch',  label: '破洞',     words: ['破洞', '破口', '磨破', '勾破', '破了', '洞', '补'] },
  { id: 'button', label: '扣子',     words: ['扣子', '钮扣', '纽扣'] },
  { id: 'lining', label: '里衬',     words: ['里衬', '里布', '里子', '内衬'] },
  { id: 'press',  label: '整烫',     words: ['熨烫', '熨', '烫平', '皱'] },
  { id: 'overlock', label: '锁边',   words: ['锁边', '拷边', '毛边', '散线'] },
  { id: 'pocket', label: '口袋',     words: ['口袋', '袋布', '兜'] },
  { id: 'full',   label: '整体大改', words: ['整套', '整体改', '全套改', '大改', '全改'] },
];

/* ---------- 价目矩阵 ----------
   key = "<衣服>:<部位>"  */
window.PRICES = {
  /* ===== 裤子 ===== */
  'pants:len':      { price: 15, days: 2, unit: 'cm', min: 1, max: 9,  common: 3, over: 3,  add: 10, note: '留原边最多改 3cm；超过要拆边重卷，按 25 元、3 天算' },
  'pants:waist':    { price: 35, days: 4, unit: 'cm', min: 1, max: 6,  common: 2, over: 4,  add: 15, note: '收 4cm 以上要动后中缝；放大量受原缝份限制，先翻内缝份' },
  'pants:zip':      { price: 35, days: 3, unit: '条', fix: 1, note: '皮衣、隐形、双头拉链另议；只换拉链头 10 元、当天可取' },
  'pants:patch':    { price: 30, days: 5, unit: '处', min: 1, max: 10, common: 1, over: 6, add: 20, note: '破在膝、裆等受力处，补完可能再裂，先讲清' },
  'pants:button':   { price: 3,  days: 1, unit: '颗', min: 1, max: 10, common: 1, note: '顾客自带扣 2 元/颗；店里配扣看型号另收' },
  'pants:overlock': { price: 5,  days: 1, unit: '米', min: 1, max: 10, common: 1, note: '只做裁片边缘，不做整件包缝' },
  'pants:press':    { price: 12, days: 1, unit: '件', fix: 1, note: '羊毛用蒸汽不压；真丝醋酸低温隔布' },
  'pants:pocket':   { price: 30, days: 4, unit: '个', min: 1, max: 2,  common: 1, note: '袋口磨破只换袋布 15 元；整体重做才 30 元' },

  /* ===== 裙子 ===== */
  'skirt:len':      { price: 30, days: 3, unit: 'cm', min: 1, max: 15, common: 5, over: 10, add: 20, note: '百褶/A 字裙截短后褶数会变，先在纸上算一遍再下剪' },
  'skirt:waist':    { price: 38, days: 4, unit: 'cm', min: 1, max: 6,  common: 2, over: 5,  add: 10, note: '连身裙要动侧缝；腰头有装饰扣的只能在後中收' },
  'skirt:zip':      { price: 35, days: 3, unit: '条', fix: 1, note: '隐形拉链 45 元、4 天；裙子拉链多在侧缝或后中，拆法不同' },
  'skirt:patch':    { price: 30, days: 5, unit: '处', min: 1, max: 10, common: 1, over: 6, add: 20, note: '纱料、雪纺补不住，直接说做不了' },
  'skirt:press':    { price: 15, days: 1, unit: '件', fix: 1, note: '褶裙要重新定型，普通熨烫做不出褶' },

  /* ===== 上衣 ===== */
  'shirt:len':      { price: 18, days: 2, unit: 'cm', min: 1, max: 10, common: 4, over: 8,  add: 10, note: '针织下摆要重新绷缝，否则会卷边' },
  'shirt:sleeve':   { price: 20, days: 2, unit: 'cm', min: 1, max: 8,  common: 2, over: 6,  add: 10, note: '衬衫袖口有开衩，截断后开衩要移位；有扣位的先数扣子' },
  'shirt:waist':    { price: 45, days: 4, unit: 'cm', min: 2, max: 8,  common: 3, over: 5,  add: 20, note: '有里衬的要拆里；软面料收太多会起波浪，先做半身试样' },
  'shirt:collar':   { price: 40, days: 4, unit: 'cm', min: 1, max: 2,  common: 1, over: 2,  add: 20, note: 'T 恤领只换罗纹不缩领围；衬衫领改小要看领座' },
  'shirt:button':   { price: 3,  days: 1, unit: '颗', min: 1, max: 10, common: 1, note: '衬衫扣眼密度固定，换扣看扣径别穿不过扣眼' },
  'shirt:patch':    { price: 30, days: 5, unit: '处', min: 1, max: 8,  common: 1, over: 5, add: 20, note: '纯色平纹可以织补；格子牛仔做不出完全隐形，先给料头看' },
  'shirt:press':    { price: 12, days: 1, unit: '件', fix: 1, note: '衬衫要立领熨，别压平领尖' },

  /* ===== 大衣外套 ===== */
  'coat:len':       { price: 90, days: 6, unit: 'cm', min: 2, max: 15, common: 5, over: 10, add: 40, note: '有里衬、有开衩、有压线的都要重做；报价前必须上身量' },
  'coat:sleeve':    { price: 45, days: 5, unit: 'cm', min: 1, max: 6,  common: 2, over: 4,  add: 20, note: '大衣袖有里布两层，改完要把里袖收口' },
  'coat:lining':    { price: 110, days: 7, unit: '件', fix: 1, note: '里布按米算，一件大衣 2.5—3 米；让顾客先选色再开工' },
  'coat:zip':       { price: 55, days: 4, unit: '条', fix: 1, note: '羽绒服拉链要拆内胆；金属齿比尼龙贵 10—15 元' },
  'coat:patch':     { price: 45, days: 6, unit: '处', min: 1, max: 6,  common: 1, over: 4, add: 25, note: '羽绒服补洞要贴补丁再压线，会看出轮廓，先说明' },
  'coat:press':     { price: 25, days: 1, unit: '件', fix: 1, note: '羊绒只能蒸汽悬烫，不能压' },
  'coat:button':    { price: 8,  days: 2, unit: '颗', min: 1, max: 10, common: 1, note: '大衣扣多是包扣或牛角扣，配不到同款要提前说' },

  /* ===== 西装 ===== */
  'suit:shoulder':  { price: 80,  days: 6,  unit: 'cm', min: 0.5, max: 3, common: 1, over: 2, add: 40, note: '改肩必然动袖窿，是改衣里最容易改坏的一档；超 2cm 建议不接' },
  'suit:sleeve':    { price: 50,  days: 5,  unit: 'cm', min: 1, max: 3,   common: 2, over: 2, add: 25, note: '西装袖改动不超过 2cm，再多袖口扣位会露出来' },
  'suit:waist':     { price: 60,  days: 5,  unit: 'cm', min: 2, max: 8,   common: 3, over: 5, add: 30, note: '西装收腰要看后背开衩，双开衩比单开衩费工' },
  'suit:len':       { price: 90,  days: 6,  unit: 'cm', min: 2, max: 10,  common: 3, over: 6, add: 30, note: '西裤改短必须保留原边，否则裤线没了' },
  'suit:lining':    { price: 130, days: 7,  unit: '件', fix: 1, note: '西装换里要连袖里一起，报价前先看里布结构' },
  'suit:full':      { price: 180, days: 10, unit: 'cm', min: 3, max: 8, common: 5, over: 5, add: 60, note: '整体大改（肩/胸/腰）超 5cm 不接，赔不起' },

  /* ===== 童装 ===== */
  'kid:len':        { price: 20, days: 2, unit: 'cm', min: 1, max: 5, common: 2, note: '只能放原折边那点量，校服裤一般 4—5cm；别口头承诺更多' },
  'kid:waist':      { price: 25, days: 3, unit: 'cm', min: 1, max: 5, common: 2, note: '童裤腰多是松紧，直接换松紧带比改腰省事，报 20 元' },
};

/* 动作词：决定收小还是放大、换整条还是只换头、补洞要不要隐形 */
window.ACTS = {
  waist_in:  ['收小', '改小', '大了', '松了', '肥了', '太肥', '太松', '收紧', '收一点', '收点', '收'],
  waist_out: ['放大', '改大', '放宽', '小了', '紧了', '太紧', '勒得慌', '放一点', '放点'],
  zip_head:  ['拉链头', '拉锁头', '滑块', '头掉', '拉手'],
  invisible: ['看不出来', '隐形', '无痕'],
};

/* 没说是什么衣服时，每个部位按最常遇到的那类兜底，并在单上标"待确认"。
   顺序照 7 家店的真实单量排：裤子最多，其次上衣、裙子、大衣、西装。*/
window.DEFAULT_GARMENT = {
  len:      ['pants', '「长了/短了」没说是什么衣服，先按裤子报；裙子/大衣要重核'],
  waist:    ['pants', '没说是什么衣服，先按裤子改腰报'],
  sleeve:   ['shirt', '没说是什么衣服，先按上衣改袖报；西装袖价不一样'],
  shoulder: ['suit',  '改肩只有西装/大衣会做，先按西装报'],
  collar:   ['shirt', '没说是什么衣服，先按衬衫领报'],
  zip:      ['pants', '没说是什么衣服，先按裤子拉链报；外套拉链要拆里'],
  patch:    ['shirt', '没说是什么衣服，先按上衣补洞报'],
  button:   ['shirt', '没说是什么衣服，先按上衣钉扣报'],
  lining:   ['coat',  '换里衬基本只有大衣和西装，先按大衣报'],
  press:    ['shirt', '没说是什么衣服，先按上衣熨烫报'],
  overlock: ['pants', '锁边按米算，与衣服无关'],
  pocket:   ['pants', '没说是什么衣服，先按裤子换袋布报'],
  full:     ['suit',  '整体大改只有西装会这么报，先按西装算'],
};

/* 没这一格的组合：直接告诉老板「这活别接/得找专业店」 */
window.REFUSE = {
  'coat:shoulder': '大衣改肩要拆整条袖窿，社区店一般不做，建议送专业店',
  'coat:waist':    '大衣收腰要重做里布与开衩，报价前先看结构，宁可不接',
  'skirt:sleeve':  '裙子没有袖子这一项，先问清是不是要改肩带',
  'skirt:collar':  '裙子没有领围这一项，婚纱/旗袍领要另算',
  'kid:shoulder':  '童装改肩不划算，直接建议换号',
  'kid:full':      '童装整体改不如买新的，直接劝退',
  'shirt:lining':  '上衣只有夹克类才有里衬，先看是不是要改大衣',
  'pants:lining':  '西裤有半里，换里按大衣价的一半收，先看长度',
};

/* 土话里可以整句丢掉的词 */
window.FILLER = ['帮我', '给我', '麻烦', '师傅', '老板', '这个', '那个', '一下', '呗', '嘛', '能不能', '可不可以', '我想', '我要', '谢谢', '看看'];

window.CODE_ALPHABET = '23456789';
