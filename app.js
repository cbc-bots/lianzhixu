const $ = (q) => document.querySelector(q),
  dlg = $("dialog"),
  main = $("main");
const icon = (n, s = 17) =>
  '<svg width="' +
  s +
  '" height="' +
  s +
  '" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
  icons[n] +
  "</svg>";
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;")
    .replaceAll(">", "&gt;");
const num = (x) => Number(x.toFixed(2)).toLocaleString("en-US");
const date = (d) => {
  let a = new Date(2026, 11, 23 + d);
  return a.getMonth() + 1 + "/" + a.getDate();
};
const btn = (t, fn, i = "", c = "") =>
  '<button type=button class="' +
  c +
  '" onclick="' +
  fn +
  '">' +
  (i ? icon(i) : "") +
  t +
  "</button>";
const types = ["额度消耗", "进度达标", "到期确认"];
const seed = [
  [
    "中原智行汽车",
    "车联网 · 共享池 A",
    "car",
    "共享流量池",
    0,
    10000,
    7600,
    800,
    8,
    "GB",
    -4,
    1,
    28,
    "近一周新增 860 台活跃终端，先核实新车投放计划。",
  ],
  [
    "豫航物流",
    "智慧物流 · 运输终端",
    "truck",
    "套餐续订",
    2,
    0,
    0,
    0,
    2,
    "",
    17,
    2,
    2,
    "自动续订未开启，续签审批尚未完成。",
  ],
  [
    "华辰智造",
    "智能制造 · 第三批",
    "factory",
    "预付卡激活",
    1,
    100000,
    62000,
    800,
    20,
    "张",
    8,
    1,
    42,
    "本月有两条产线推迟交付，核实实际排产。",
  ],
  [
    "云栖能源",
    "智慧能源 · 抄表终端",
    "zap",
    "短信额度",
    0,
    50000,
    38000,
    2000,
    12,
    "条",
    -2,
    0,
    65,
    "检查近期集中抄表任务。",
  ],
  [
    "星河车联",
    "车联网 · 连接服务",
    "radio-tower",
    "合同续签",
    2,
    0,
    0,
    0,
    12,
    "",
    19,
    3,
    12,
    "有未结计费投诉，建议先核对账单。",
  ],
  [
    "远川科技",
    "设备管理 · 华东区",
    "cpu",
    "终端上线",
    1,
    6000,
    5000,
    250,
    10,
    "台",
    -3,
    0,
    90,
    "按计划交付。",
  ],
  [
    "北辰智联",
    "智慧园区 · 一期",
    "wifi",
    "共享流量池",
    0,
    2000,
    820,
    80,
    8,
    "GB",
    1,
    0,
    56,
    "用量平稳。",
  ],
].map(
  (
    [
      name,
      sub,
      ic,
      title,
      k,
      max,
      used,
      rate,
      days,
      u,
      drop,
      tickets,
      renew,
      note,
    ],
    id,
  ) => ({
    id,
    name,
    sub,
    ic,
    title,
    k,
    max,
    used,
    rate,
    days,
    u,
    drop,
    tickets,
    renew,
    note,
    lead: 3,
    status: 0,
  }),
);
let data = JSON.parse(localStorage.getItem("lx2")) || { items: seed, logs: [] },
  items = data.items,
  page = 0,
  tab = 0,
  focus = 0,
  query = "",
  timer;
function calc(a) {
  let { k, max, used, rate, days, u, lead } = a,
    left = max - used,
    end = used + days * rate,
    eta = left <= 0 ? 0 : rate ? Math.ceil(left / rate) : Infinity;
  let risk = k === 2 || (k === 1 && end < max) || (k === 0 && eta <= days);
  let time = k === 0 ? eta : days,
    slack = k === 1 && risk ? Math.min(0, time - lead) : time - lead;
  let p = !risk ? 2 : slack <= 0 ? 0 : 1;
  let result =
    k === 0
      ? risk
        ? eta
          ? eta + " 天后耗尽"
          : "已达上限"
        : "账期内充足"
      : k === 1
        ? risk
          ? "预计差 " + num(max - end) + " " + u
          : "预计按期完成"
        : days + " 天后到期";
  let desc =
    k === 0
      ? "已用 " + num((used / max) * 100) + "% · 日均 " + num(rate) + " " + u
      : k === 1
        ? "进度 " + num((used / max) * 100) + "% · 剩 " + days + " 天"
        : "续订状态待确认";
  let why =
    k === 0
      ? "剩余 " +
        num(Math.max(0, left)) +
        " " +
        u +
        "，日均 " +
        num(rate) +
        " " +
        u +
        "。周期末预计" +
        (end > max ? "超出 " : "剩余 ") +
        num(Math.abs(end - max)) +
        " " +
        u +
        "。"
      : k === 1
        ? "按日均完成 " +
          num(rate) +
          " " +
          u +
          " 测算，按期达标每天至少需完成 " +
          num(Math.max(0, Math.ceil(left / days))) +
          " " +
          u +
          "。"
        : "到期日为 " + date(days) + "，请核实续订意向、扣费条件与审批进度。";
  let score =
    a.drop == null
      ? null
      : Math.min(
          100,
          10 +
            Math.max(0, a.drop) * 2 +
            a.tickets * 10 +
            (a.renew <= 30 ? 20 : 0),
        );
  return {
    risk,
    p,
    time,
    result,
    desc,
    why,
    score,
    when: !risk
      ? "持续观察"
      : slack <= 0
        ? "今天介入"
        : date(slack) + " 前介入",
  };
}
const statusName = ["待跟进", "跟进中", "已处理"];
function badge(a) {
  let { p } = calc(a);
  return a.status === 2
    ? '<span class="tag t2">已处理</span>'
    : '<span class="tag t' +
        p +
        '">' +
        ["P0 紧急", "P1 关注", "正常"][p] +
        "</span>";
}
const identity = (a) =>
  '<div class=id><div class="tile c' +
  (a.id % 4) +
  '">' +
  icon(a.ic, 21) +
  "</div><div><b>" +
  esc(a.name) +
  "</b><small>" +
  esc(a.sub) +
  "</small></div></div>";
function chart(a) {
  const narrow = matchMedia("(max-width:780px)").matches,
    floor = narrow ? 345 : 195;
  let { max, used, rate, u, days, k } = a,
    { time, risk } = calc(a);
  let future = Math.max(
      2,
      Math.min(days, 10, risk && k === 0 ? time + 2 : days),
    ),
    past = 7,
    n = past + future;
  let top = Math.max(max, used + future * rate) * 1.12,
    X = (i) => 53 + (i * 626) / n,
    Y = (v) => floor - (v / top) * (floor - (narrow ? 52 : 30));
  let prev =
    a.id === 0 && !a.edited
      ? [2700, 3100, 4050, 4270, 5200, 5520, 6860, 7600]
      : Array.from({ length: 8 }, (_, i) => Math.max(0, used - rate * (7 - i)));
  let path = prev.map((v, i) => (i ? "L" : "M") + X(i) + " " + Y(v)).join(" "),
    last = Y(used + future * rate),
    split = X(past);
  let svg =
    '<defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="#2466ff" stop-opacity=".22"/><stop offset="1" stop-color="#2466ff" stop-opacity=".01"/></linearGradient></defs>';
  for (let i = 0; i < 5; i++) {
    let val = (max * i) / 4,
      y = Y(val);
    svg +=
      '<path stroke="' +
      (i === 4 ? "#f07462" : "#e5ebf5") +
      '" stroke-dasharray="' +
      (i === 4 ? "5 4" : "3 4") +
      '" d="M53 ' +
      y +
      'H679"/><text x="44" y="' +
      (y + 4) +
      '" text-anchor="end">' +
      num(val) +
      "</text>";
  }
  svg +=
    '<path d="' +
    path +
    "V" +
    floor +
    'H53Z" fill="url(#fill)"/><path d="' +
    path +
    '" fill="none" stroke="#2466f5" stroke-width="3.4" stroke-linejoin="round"/><path d="M' +
    split +
    " 23V" +
    floor +
    '" stroke="#8598b9" stroke-dasharray="4 4"/><path d="M' +
    split +
    " " +
    Y(used) +
    "L679 " +
    last +
    '" stroke="#7953ec" stroke-width="3.4" stroke-dasharray="7 5"/>';
  for (let i = 0; i <= n; i++) {
    let v = i <= past ? prev[i] : used + rate * (i - past);
    svg +=
      '<circle cx="' +
      X(i) +
      '" cy="' +
      Y(v) +
      '" r="' +
      (i === past ? 6 : i < past ? 3.5 : 2) +
      '" stroke="white" stroke-width="1.5" fill="' +
      (i <= past ? "#2466f5" : "#7953ec") +
      '"><title>' +
      date(i - past) +
      " · " +
      num(v) +
      esc(u) +
      "</title></circle>";
    if (
      i === past ||
      i === n ||
      (i % (narrow ? 3 : 2) === 0 &&
        Math.abs(i - past) > (narrow ? 2 : 1) &&
        n - i > (narrow ? 2 : 1))
    )
      svg +=
        '<text x="' +
        X(i) +
        '" y="' +
        (floor + (narrow ? 40 : 24)) +
        '" text-anchor="middle">' +
        (i === past ? "今天" : date(i - past)) +
        "</text>";
  }
  svg +=
    '<text x="55" y="' +
    (Y(max) - 9) +
    '" fill="#d84a37">' +
    (k ? "目标" : "额度上限") +
    "</text>";
  if (!k && risk && rate && time <= future && used < max) {
    let x = X(past + (max - used) / rate),
      y = Y(max);
    svg +=
      '<circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="11" fill="#fe674c33"/><circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="6" fill="#f35d40" stroke="white" stroke-width="2"/><rect x="' +
      (narrow ? Math.min(x, 605) - 99 : x - 52) +
      '" y="' +
      (y - (narrow ? 69 : 39)) +
      '" width="' +
      (narrow ? 198 : 104) +
      '" height="' +
      (narrow ? 46 : 26) +
      '" rx="6" fill="#fff0eb"/><text x="' +
      (narrow ? Math.min(x, 605) : x) +
      '" y="' +
      (y - (narrow ? 38 : 21)) +
      '" fill="#d84a37" text-anchor="middle">' +
      date(time) +
      " 预计耗尽</text>";
  }
  return (
    "<div class=row><h3>" +
    (k ? "累计完成量" : "累计用量") +
    "预测 <small>(" +
    esc(u) +
    ")</small></h3><div class=legend><span>" +
    (a.id === 0 && !a.edited ? "历史用量" : "均速回推") +
    '</span><span>趋势预测</span></div></div><svg class=graph viewBox="' +
    (narrow ? "-62 -15 790 420" : "0 0 710 232") +
    '" font-size="13" fill="#687c96">' +
    svg +
    "</svg>"
  );
}
function hero() {
  let list = items.filter((a) => a.status !== 2 && calc(a).risk),
    a = list.find((a) => a.id === focus) || list[0];
  if (!a) return "<section class=empty>当前没有待处理风险</section>";
  focus = a.id;
  let { why, result, time } = calc(a),
    i = list.indexOf(a);
  return (
    "<section class=focus><div class=summary><div class=row><h3 class=blue>" +
    icon("sparkles", 20) +
    " 重点预警</h3><div class=actions>" +
    btn("", "cycle(-1)", "chevron-left", "step") +
    "<small>" +
    (i + 1) +
    " / " +
    list.length +
    "</small>" +
    btn("", "cycle(1)", "chevron-right", "step") +
    "</div></div><h2>" +
    esc(a.name) +
    " · " +
    esc(a.title) +
    "</h2><div class=big>" +
    (a.k === 1 || !time
      ? esc(result)
      : "预计 <em>" + time + "</em> 天后" + (a.k ? "到期" : "耗尽")) +
    "</div><p>" +
    esc(why) +
    "</p><div class=row>" +
    btn("查看研判详情　›", "detail(" + a.id + ")", "", "link") +
    badge(a) +
    "</div></div><div class=plot>" +
    (a.k === 2
      ? "<div class=box><h3>" +
        icon("calendar-days") +
        " 到期时间线</h3><p>今天　12/23</p><hr><p>建议提前 " +
        a.lead +
        " 天核实　·　" +
        calc(a).when +
        "</p><h2>" +
        date(a.days) +
        "　业务到期</h2></div>"
      : chart(a)) +
    "</div></section>"
  );
}
function cycle(d) {
  let list = items.filter((a) => a.status !== 2 && calc(a).risk);
  focus =
    list[
      (list.findIndex((a) => a.id === focus) + d + list.length) % list.length
    ].id;
  render();
}
function go(p, t = 0) {
  page = p;
  tab = t;
  query = "";
  render();
}
function render() {
  const mobile = matchMedia("(max-width:780px)").matches;
  const createButton = btn("新建监测", "create(0)", "plus", "primary");
  $("#mobileCreate").innerHTML = createButton;
  main.dataset.page = page;
  const previous = $(".scroll")?.scrollTop || 0;
  $("nav").innerHTML = ["风险工作台", "客户画像", "跟进记录"]
    .map((t, i) =>
      btn(
        t,
        "go(" + i + ")",
        ["grid-2x2", "users-round", "clipboard-list"][i],
        page === i ? "active" : "",
      ),
    )
    .join("");
  let open = items.filter((a) => a.status !== 2 && calc(a).risk);
  main.innerHTML =
    (!mobile && page === 0
      ? ""
      : '<div class="head row"><div><h1>' +
        ["风险工作台", "客户画像", "跟进记录"][page] +
        "</h1><p><span class=day>2026 年 12 月 23 日　·　</span>" +
        (page === 0
          ? "监测 " +
            items.length +
            " 项业务，<b class=danger>" +
            open.filter((a) => !calc(a).p).length +
            " 项</b>需今天介入"
          : page === 1
            ? "共 " +
              new Set(items.map((a) => a.name)).size +
              " 家客户，按业务展示金额与处理期限"
            : "双端共享 · 共 " + data.logs.length + " 条处置记录") +
        "</p></div></div>") +
    (page === 0 ? hero() : "") +
    (mobile && page === 0
      ? ""
      : page === 2
        ? "<section>" +
          (data.logs
            .map(
              (l) =>
                "<div class=record><div class=row><b>" +
                esc(l.name) +
                " · " +
                esc(l.title) +
                "</b><small>" +
                esc(l.at) +
                "　" +
                statusName[l.status] +
                "</small></div><p>" +
                esc(l.note) +
                "</p></div>",
            )
            .join("") ||
            "<div class=empty>在研判详情中保存跟进后，记录会出现在这里。</div>") +
          "</section>"
        : '<section><div class="toolbar row"><h2>' +
          (page ? "客户列表" : "监测清单") +
          "</h2>" +
          (page
            ? ""
            : "<div class=tabs>" +
              ["全部 " + items.length, "待跟进", "跟进中", "已处理"]
                .map((t, i) =>
                  btn(t, "go(0," + i + ")", "", i === tab ? "active" : ""),
                )
                .join("") +
              "</div>") +
          "<div class=search>" +
          icon("search") +
          '<input aria-label="搜索" placeholder="搜索客户或业务" value="' +
          esc(query) +
          '" oninput="query=this.value;rows()"></div></div><div class=scroll></div></section>');
  if ($(".scroll")) {
    rows();
    if (mobile || page === 1) $(".scroll").scrollTop = previous;
  }
}
// 演示合同金额、开始日期与超额费用分开保存，兼容已存的七条样例。
const sampleTerms = [
  [32000, "2026-12-01"],
  [8600, "2026-11-26"],
  [1200000, "2026-10-12"],
  [1500, "2026-12-06"],
  [126000, "2026-01-05"],
  [210000, "2026-11-03"],
  [6400, "2026-12-01"],
];
function terms(a) {
  const [amount, start] = sampleTerms[a.id] || [];
  const value = a.businessAmount === undefined ? amount : a.businessAmount;
  const begin = a.startDate === undefined ? start : a.startDate;
  const days = a.k === 0 ? Math.min(a.days, calc(a).time) : a.days;
  const deadline = new Date(Date.UTC(2026, 11, 23 + days))
    .toISOString()
    .slice(0, 10);
  return {
    amount:
      value == null || value === ""
        ? "待确认"
        : "¥" +
          Number(value).toLocaleString("zh-CN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          }),
    begin: begin || "待确认",
    deadline,
  };
}
function rows() {
  let list = items.filter(
    (a) =>
      (page || !tab || a.status === tab - 1) &&
      (a.name + a.title + a.sub).includes(query.trim()),
  );
  if (matchMedia("(max-width:780px)").matches) {
    $(".scroll").innerHTML = cards(list);
    return;
  }
  let heads = page
    ? [
        "客户名称",
        "业务",
        "业务金额",
        "业务开始日期",
        "处理截止日期",
        "紧急度",
        "操作",
      ]
    : [
        "客户名称",
        "监测业务",
        "预测结果",
        "建议介入时间",
        "优先级",
        "跟进状态",
        "操作",
      ];
  $(".scroll").innerHTML =
    "<table><thead><tr>" +
    heads.map((t) => "<th>" + t + "</th>").join("") +
    "</tr></thead><tbody>" +
    list
      .map((a) => {
        let { result, when, desc } = calc(a);
        const contract = page ? terms(a) : null;
        let cells = page
          ? [
              identity(a),
              esc(a.title),
              contract.amount,
              esc(contract.begin),
              contract.deadline,
              badge(a),
            ]
          : [
              identity(a),
              esc(a.title) + "<small>" + esc(desc) + "</small>",
              "<b>" + esc(result) + "</b>",
              a.status === 2 ? "—" : when,
              badge(a),
              statusName[a.status],
            ];
        return (
          '<tr onclick="detail(' +
          a.id +
          ')">' +
          cells.map((c) => "<td>" + c + "</td>").join("") +
          "<td><button class=link>研判 " +
          icon("chevron-right", 14) +
          "</button></td></tr>"
        );
      })
      .join("") +
    "</tbody></table>" +
    (list.length ? "" : "<div class=empty>暂无匹配的监测项</div>");
}
function modal(title, html) {
  dlg.innerHTML =
    "<div class=row><h2>" +
    title +
    "</h2>" +
    btn("", "dlg.close()", "x", "close") +
    "</div>" +
    html;
  dlg.showModal();
  dlg.scrollTop = 0;
}
const examplePrices = [4, 8600, 12, 0.04, 126000, 35, 4];
function priceOf(a) {
  if (a.price !== undefined) return a.price;
  const original = seed.find((x) => x.id === a.id);
  return original && original.k === a.k && original.u === a.u
    ? examplePrices[a.id]
    : null;
}
function detail(id) {
  const a = items.find((x) => x.id === id);
  const { k, used, max, rate, days } = a,
    unit = esc(a.u),
    { time, risk } = calc(a);
  const amount = (n) => num(n) + " " + unit;
  const price = priceOf(a);
  const money = (n) =>
    "¥" +
    n.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    });
  const day = (n) => {
    const d = new Date(2026, 11, 23 + n);
    return (
      d.getFullYear() + "年" + (d.getMonth() + 1) + "月" + d.getDate() + "日"
    );
  };
  const remaining = Math.max(0, max - used),
    end = used + days * rate;
  const gap = Math.max(0, k === 1 ? max - end : end - max);
  const progress = k === 1,
    expiry = k === 2;
  const label = expiry
    ? "续订状态待确认"
    : progress
      ? gap
        ? "预计到期仍差 " + amount(gap)
        : "预计可按期完成"
      : used >= max
        ? "额度已用尽"
        : risk
          ? "预计 " + time + " 天后耗尽"
          : "预计本期额度充足";
  const explanation = expiry
    ? "若到期前未完成续订，服务可能中断。"
    : progress
      ? "按日均完成 " +
        amount(rate) +
        " 计算，到期预计完成 " +
        amount(Math.min(max, end)) +
        "。"
      : "按日均使用 " +
        amount(rate) +
        " 计算，期末预计" +
        (gap ? "超出 " + amount(gap) : "剩余 " + amount(max - end)) +
        "。";
  const fact = (name, value) =>
    "<div><dt>" + name + "</dt><dd>" + value + "</dd></div>";
  const dates =
    fact(
      expiry ? "业务到期日" : progress ? "完成期限" : "账期结束",
      day(days) + " · 剩 " + days + " 天",
    ) +
    (expiry
      ? fact("提前提醒", days <= a.lead ? "已进入提醒期" : day(days - a.lead))
      : !progress && risk
        ? fact("预计耗尽日", time ? day(time) : "已达上限")
        : "");
  const financial = expiry
    ? fact("续订金额", price == null ? "待确认" : money(price))
    : fact(
        progress ? "采购单价" : "超额单价",
        price == null ? "待确认" : money(price) + " / " + unit,
      ) +
      fact(
        progress ? "未完成部分对应金额" : "预计超额费用",
        gap === 0 ? money(0) : price == null ? "待确认" : money(gap * price),
      );
  const note =
    (price != null && a.price === undefined ? "模拟价格" : "") +
    (progress && gap && price != null
      ? " · 按预计缺口计算，不代表实际损失"
      : "");
  modal(
    "研判详情",
    '<div class="brief"><div class="row owner">' +
      identity(a) +
      badge(a) +
      "</div>" +
      '<div class="outlook ' +
      (risk ? "warn" : "") +
      '"><small>' +
      esc(a.title) +
      "</small><h3>" +
      label +
      "</h3><p>" +
      explanation +
      "</p></div>" +
      (expiry
        ? ""
        : '<div class="row usage"><span>' +
          (progress ? "已完成" : "已用") +
          " <b>" +
          num(used) +
          "</b> / " +
          amount(max) +
          "</span><b>" +
          num((used / max) * 100) +
          '%</b></div><div class=meter><i style="width:' +
          Math.min(100, (used / max) * 100) +
          '%"></i></div>') +
      "<dl>" +
      (expiry
        ? fact(
            "当前情况",
            a.id === 1 ? "自动续订未开启，审批未完成" : "续订结果待核实",
          )
        : fact(progress ? "待完成" : "剩余额度", amount(remaining))) +
      dates +
      "</dl>" +
      "<dl class=cost>" +
      financial +
      "</dl>" +
      (note
        ? "<small class=priceNote>" + note.replace(/^ · /, "") + "</small>"
        : "") +
      "<footer>" +
      btn("更新数据", "create(0," + id + ")", "pencil") +
      btn("记录跟进", "quick(" + id + ")", "message-square-text", "primary") +
      "</footer></div>",
  );
}

function follow(id) {
  if (writing) return;
  let a = items.find((a) => a.id === id),
    note = $("#feedback").value.trim();
  if (!note) {
    $("#feedback").placeholder = "请先填写跟进内容";
    $("#feedback").focus();
    return;
  }
  remember();
  a.status = +$("#state").value;
  data.logs.unshift({ ...a, note, at: new Date().toLocaleString() });
  save("跟进已保存");
}
const sample =
  "客户 星桥科技，业务 短信额度，总量 80000 条，已用 68000 条，每天 4000 条，剩余 10 天，提前 3 天提醒";
let draft,
  speech,
  seq = 0;
dlg.onclose = () => {
  speech?.abort();
  if (recorder?.state === "recording") recorder.stop();
  seq++;
};
function create(mode, id) {
  speech?.abort();
  seq++;
  draft = {
    ...(items.find((a) => a.id === id) || {
      name: "",
      title: "",
      k: 0,
      u: "GB",
      lead: 3,
    }),
  };

  modal(
    id != null ? "更新监测" : "新建监测",
    "<div id=intake><p class=caption>上传一份材料，或说说要监测的业务。确认后才会创建。</p><div class=sources>" +
      btn("录音输入", "voice()", "mic") +
      btn(
        "截图导入",
        "document.getElementById(\'file\').click()",
        "image-plus",
      ) +
      btn("文件导入", "document.getElementById(\'doc\').click()", "file-text") +
      '</div><input hidden type=file id=file accept="image/*" onchange="readPic(this.files[0])"><input hidden type=file id=doc accept=".txt,.csv,.xlsx,.md,.wav,.mp3,.m4a,.ogg,.webm" onchange="importFile(this.files[0])"><input id=audio hidden type=file capture=user accept="audio/*" onchange="importFile(this.files[0],true)"><p class=caption>支持微信截图、粘贴图片、TXT、CSV、XLSX 和音频。每次处理一项业务。</p><textarea id=raw placeholder="' +
      sample +
      '"></textarea><div class=row>' +
      btn("试用示例截图", "example()", "", "link") +
      btn("填入示例", "fillExample()", "", "link") +
      "</div><p id=hint>在本机提取信息，请使用模拟资料。</p><div class=actions>" +
      btn("手动填写", "review()") +
      btn("生成监测草稿", "parseRaw()", "sparkles", "primary") +
      "</div></div><div id=review hidden><div class=row>" +
      btn("‹ 返回材料", "back()", "", "link") +
      '<b>人工核对</b></div><details><summary id=source>查看原文</summary><pre id=original></pre></details><form id=form onsubmit="commit(event)"><div class=grid>' +
      field("name", "客户名称") +
      field("title", "监测业务") +
      '<label>判断方式<select id=k onchange="switchKind()">' +
      types
        .map((v, i) => '<option value="' + i + '">' + v + "</option>")
        .join("") +
      "</select></label>" +
      field("lead", "提前提醒（天）", 0) +
      '</div><div class=grid id=numbers></div><div class=box id=preview></div><button class="wide primary">' +
      (id != null ? "保存更新" : "确认创建监测") +
      "</button></form></div>",
  );
  $("#k").value = draft.k;
  fields();
  $("#form").oninput = preview;
  if (mode === 2) {
    $("#raw").focus();
    $("#hint").className = "blue";
  }
  if (id != null) review();
}
function field(key, label, min) {
  return (
    "<label>" +
    label +
    '<input required id="' +
    key +
    '" ' +
    (min == null
      ? 'maxlength="48"'
      : 'type=number min="' +
        min +
        '" step="' +
        (["days", "lead"].includes(key)
          ? '1" max="3650'
          : 'any" max="1000000000000') +
        '"') +
    ' value="' +
    esc(draft[key]) +
    '"></label>'
  );
}
function switchKind() {
  collect();
  draft.price = null;
  fields();
}
function fields() {
  let k = +draft.k;
  const [amount, start] = sampleTerms[draft.id] || [];
  $("#numbers").innerHTML =
    (k === 2
      ? ""
      : field("max", k ? "目标总量" : "可用总额度", 0.01) +
        field("used", k ? "已完成" : "已使用", 0) +
        field("rate", k ? "日均完成" : "日均消耗", 0) +
        field("u", "计量单位")) +
    field("days", k === 2 ? "距离到期（天）" : "周期剩余（天）", 1) +
    "<label>" +
    ["超额单价（元 / 单位）", "采购单价（元 / 单位）", "续订金额（元）"][k] +
    '<input id=price type=number min=0 max=1000000000000 step=0.0001 placeholder="' +
    (draft.price === undefined && priceOf(draft) != null
      ? "模拟 " + priceOf(draft) + "，可填实际价格"
      : "选填，未填为待确认") +
    '" value="' +
    esc(draft.price) +
    '"></label>' +
    '<label>业务金额（元）<input id="businessAmount" type="number" min="0" step="0.01" max="1000000000000" placeholder="选填" value="' +
    esc(draft.businessAmount === undefined ? amount : draft.businessAmount) +
    '"></label>' +
    '<label>业务开始日期<input id="startDate" type="date" value="' +
    esc(draft.startDate === undefined ? start : draft.startDate) +
    '"></label>';
  preview();
}
function collect() {
  for (let key of [
    "name",
    "title",
    "k",
    "lead",
    "days",
    "price",
    "businessAmount",
    "startDate",
    "max",
    "used",
    "rate",
    "u",
  ]) {
    let el = $("#" + key);
    if (el && !(key === "price" && !el.value && draft.price === undefined))
      draft[key] = el.value.trim();
  }
}
function values() {
  collect();
  let a = { ...draft };
  for (let k of ["k", "days", "rate", "used", "max", "lead"]) a[k] = +a[k] || 0;
  if (a.price !== undefined) a.price = a.price === "" ? null : Number(a.price);
  a.businessAmount = a.businessAmount === "" ? null : Number(a.businessAmount);
  return a;
}
function preview() {
  let a = values();
  $("#startDate").max = a.days > 0 && a.days <= 3650 ? terms(a).deadline : "";
  let valid = [...$("#form").querySelectorAll("input")].every(
    (e) => e.validity.valid && (!e.required || e.value.trim()),
  );
  let b = calc(a);
  $("#preview").innerHTML = valid
    ? "<b>" + esc(b.result) + " · " + b.when + "</b><br>" + esc(b.why)
    : "请核对必填字段，填写后将在这里预览判断结果。";
}
function commit(e) {
  if (writing) {
    e.preventDefault();
    return;
  }
  e.preventDefault();
  let a = values();
  if (!a.name || !a.title || (a.k !== 2 && !a.u)) return;
  remember();
  if (a.id == null) {
    a.id = Date.now();
    a.status = 0;
    a.ic = "layers";
    a.sub = types[a.k];
    a.note = "";
    items.unshift(a);
  } else
    Object.assign(
      items.find((b) => b.id === a.id),
      a,
      { edited: true },
    );
  focus = a.id;
  page = tab = 0;
  query = "";
  save("监测已保存 · " + calc(a).result);
}
function fillExample() {
  $("#raw").value = sample;
  parseRaw();
}
function spokenNumber(t) {
  let total = 0,
    part = 0,
    digit = 0;
  for (let ch of t.replaceAll("两", "二").replaceAll("〇", "零")) {
    let power = { 十: 10, 百: 100, 千: 1000, 万: 10000 }[ch];
    if (power === 10000) {
      total += (part + digit) * power;
      part = digit = 0;
    } else if (power) {
      part += (digit || 1) * power;
      digit = 0;
    } else digit = digit * 10 + "零一二三四五六七八九".indexOf(ch);
  }
  return total + part + digit;
}
function extract() {
  let s = $("#raw")
    .value.normalize("NFKC")
    .replace(
      /[零〇一二两三四五六七八九十百千万]+(?=条|天|日后|张|台|次|元|个|件|吨|份|GB|G)/g,
      (t) => (t === "万" ? t : spokenNumber(t)),
    )
    .replace(/[,，](?=\d{3}\b)/g, "")
    .replace(/(?<!\d)\.(?=\d)/g, "")
    .replace(/[：:\s]/g, "")
    .replace(/(\d+(?:\.\d+)?)万/g, (_, v) => v * 10000);
  let val = (r) => s.match(r)?.[1] || "";
  let a = {
    name:
      val(
        /(?:客户名称|客户(?:是|叫)?|公司名称)([\u4e00-\u9fffA-Za-z0-9]+?)(?=业务|监测|[,。;]|$)/,
      ) || val(/([\u4e00-\u9fff]{2,7}(?:科技|公司|集团|制造|物流))/),
    title:
      val(
        /(?:业务名称|业务(?:是|为)?|监测)(.+?)(?=总量|总额|目标|共|额度为|\d|已用|还剩|剩余|[,。;]|$)/,
      ) ||
      val(
        /(短信额度|共享流量池|预付卡激活|合同续签|套餐续订|终端上线|短信包|流量包)/,
      ),
    max: val(
      /(?:总量|总额(?:度)?|目标|共|额度|买了|采购了?|一共|套餐有|总共|有)(?:为|是)?([\d.]+)/,
    ),
    used: val(
      /(?:已使用|已用|已完成|已激活|已发|已消耗|已经用了|用了|已经发了|发了|激活了|完成了)(?:了)?([\d.]+)/,
    ),
    rate: val(/(?:日均|每天|每日|一天)\D{0,5}?([\d.]+)/),
    days:
      val(/(?:剩余|还剩|还有|周期剩余|距到期)(\d+)天/) || val(/(\d+)天后到期/),
    lead: val(/提前(\d+)天/) || 3,
    u: val(/\d(GB|MB|TB|条|张|台|次|元|个|件|吨|份|G)/i),
    k: /激活|已完成|达标|上线/.test(s)
      ? 1
      : /续订|续签|续费|到期确认/.test(s)
        ? 2
        : 0,
  };
  return a;
}
function fill(a) {
  Object.assign(draft, a);
  for (let key of ["name", "title", "lead", "k"]) $("#" + key).value = a[key];
  fields();
}
async function example() {
  try {
    await readPic(await (await fetch("sample.png")).blob());
  } catch {
    $("#hint").textContent = "示例加载失败，请选择截图";
  }
}
async function readPic(f) {
  if (!f) return;
  let token = ++seq;
  $("#hint").textContent = "正在本机识别截图…";
  try {
    let img = await createImageBitmap(f),
      c = document.createElement("canvas"),
      scale = Math.min(2, 3000 / Math.max(img.width, img.height));
    c.width = img.width * scale;
    c.height = img.height * scale;
    let ctx = c.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    let { text: t } = await api("ocr", c.toDataURL().split(",")[1]);
    if (token !== seq) return;
    $("#raw").value = t;
    parseRaw();
  } catch {
    if (token === seq)
      $("#hint").textContent =
        "未能识别，请用 start.cmd 启动本机服务，或粘贴文字。";
  }
}
document.addEventListener("paste", (e) => {
  if (
    dlg.open &&
    $("#raw") &&
    !$("#intake").hidden &&
    e.clipboardData.files[0]
  ) {
    e.preventDefault();
    readPic(e.clipboardData.files[0]);
  }
});

$("#connection").onclick = () => sync();
if (desktop)
  $("#devices").innerHTML =
    btn("手机预览", "phoneDemo()", "", "link") +
    btn("连接手机", "connect()", "wifi", "link");
matchMedia("(max-width:780px)").addEventListener("change", () => render());
document.addEventListener("visibilitychange", sync);
sync();
setInterval(sync, 2200);
