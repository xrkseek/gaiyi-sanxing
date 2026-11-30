# 改衣三行 · 社区改衣店开单台

顾客说「裤子长了弄短点」，这句话开成单子，得写清三个数：改哪儿、改多少厘米、几号取。

纯静态页：三个 JS + 一个 HTML，无框架、无依赖、不联网、不存数据。

## 本地打开
直接双击 web/index.html，或：

`
python -m http.server 8899 --directory web
`

## 文件
- web/index.html 页面结构 + 样式
- web/data.js 价目表 / 拒接清单 / 词表（35 格，6 类衣服）
- web/engine.js 识别引擎：词表最长优先占位、分句配对、定性词折厘米
- web/app.js 界面渲染、两联单、复制文字版
- src/test_engine.cjs 20 条回归用例（
ode src/test_engine.cjs）
