let recorder;
function review(method = "手动填写") {
  seq++;
  $("#intake").hidden = true;
  $("#review").hidden = false;
  $("#original").textContent = $("#raw").value || "未附原文";
  $("#source").textContent = method + " · 展开核对原文";
  $("#hint").textContent = "请核对材料";
  dlg.scrollTop = 0;
  preview();
}
function back() {
  $("#intake").hidden = false;
  $("#review").hidden = true;
  seq++;
}
function columns(t) {
  const rows = t.trim().split(/\r?\n/).filter(Boolean);
  if (rows.length < 2 || !/[,\t]/.test(rows[0])) return t;
  const parse = (row) =>
    row
      .split(/\t|,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
      .map((x) => x.trim().replace(/^"|"$/g, ""));
  let keys = parse(rows[0]),
    vs = parse(rows[1]);
  if (keys.length !== vs.length) return t;
  return keys
    .map(
      (k, i) =>
        k
          .replace(/^(日均消耗|日均完成)$/, "日均")
          .replace(/^监测业务$/, "业务")
          .replace(/^可用总额度$/, "总量")
          .replace(/^目标总量$/, "目标")
          .replace(/（天）|\(天\)/g, "") +
        vs[i] +
        (/剩余|提前|天数/.test(k) && !vs[i].includes("天") ? "天" : ""),
    )
    .join("，");
}
async function importFile(f, audio = false) {
  if (!f) return;
  const token = ++seq,
    h = $("#hint");
  try {
    if (f.size > 15e6) throw Error("请使用小于 15 MB 的文件");
    audio =
      audio ||
      /\.(wav|m4a|mp3|ogg|webm)$/i.test(f.name) ||
      f.type.startsWith("audio");
    h.textContent = audio
      ? "正在本机转写前 90 秒录音…"
      : "正在提取首条业务记录…";
    let t = audio
      ? (await api("audio", f)).text
      : /\.xlsx$/i.test(f.name)
        ? (await api("sheet", f)).text
        : await f.text();
    if (token !== seq) return;
    $("#raw").value = audio ? t : columns(t);
    await parseRaw();
  } catch (e) {
    h.textContent = "无法提取，请检查文件或手动填写。" + e.message;
  }
}
function voice() {
  if (recorder?.state === "recording") {
    recorder.stop();
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    $("#audio").click();
    return;
  }
  let token = ++seq,
    h = $("#hint"),
    b = $(".sources button");
  navigator.mediaDevices
    .getUserMedia({ audio: true })
    .then((stream) => {
      if (token !== seq) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const chunks = [],
        rec = new MediaRecorder(stream);
      recorder = rec;
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        recorder = null;
        if (token !== seq) return;
        b.innerHTML = icon("mic") + "录音输入";
        importFile(new Blob(chunks, { type: rec.mimeType }), true);
      };
      rec.start();
      b.textContent = "停止录音";
      h.textContent = "正在录音，点击停止后生成草稿。最长 90 秒。";
      setTimeout(() => {
        if (rec.state === "recording") rec.stop();
      }, 90000);
    })
    .catch(() => {
      h.innerHTML =
        "麦克风不可用。" +
        btn(
          "选择录音文件",
          "document.getElementById('audio').click()",
          "mic",
          "link",
        );
    });
}
async function parseRaw() {
  let t = $("#raw").value.trim();
  if (!t) {
    $("#hint").textContent = "请先输入或导入材料";
    return;
  }
  const token = ++seq;
  $("#hint").textContent = "正在分析客户、业务和关键数值…";
  const a = extract();
  const clean = t.normalize("NFKC").replace(/\s/g, "");
  if (!a.name)
    a.name =
      clean.match(
        /[\u4e00-\u9fa5]{2,8}(?:科技|公司|集团|物流|制造|汽车)/,
      )?.[0] || "";
  if (!a.title)
    a.title =
      clean.match(
        /(终端上线|短信包|流量池|合同续约|卡片激活|流量包|采购交付|续费)/,
      )?.[0] || "";
  if (!a.u)
    a.u =
      clean.match(/(?:单位|单位为)[:：]?([A-Za-z]+|条|台|张|件|次|元)/)?.[1] ||
      "";
  let method = "字段提取";
  try {
    let model = await api("ai", t.slice(0, 1600));
    if (model.fields) {
      method = "本机 AI 辅助提取";
      for (let key of ["name", "title", "max", "used", "rate", "days", "u"]) {
        let v = String(model.fields[key] ?? "").trim();
        if (["max", "used", "rate", "days"].includes(key))
          v = v.match(/^\d+(?:\.\d+)?/)?.[0] || "";
        if (
          !a[key] &&
          v &&
          clean.includes(v) &&
          v.length <= 30 &&
          (["name", "title", "u"].includes(key) || /^\d+(\.\d+)?$/.test(v))
        )
          a[key] = v;
      }
    }
  } catch {
    method = "规则提取 · AI 暂不可用";
  }
  if (token !== seq || !$("#raw")) return;
  if ($("#raw").value.trim() !== t) {
    $("#hint").textContent = "材料已变更，请重新生成";
    return;
  }
  fill(a);
  review(method);
}
const desktop = location.hostname === "127.0.0.1";
if (location.hash.length > 1) {
  localStorage.setItem("pairkey", location.hash.slice(1));
  history.replaceState(null, "", "/");
}
let version = 0,
  joining = false,
  writing = false,
  beforeChange;
async function api(path, body) {
  const r = await fetch("/" + path, {
    method: body == null ? "GET" : "POST",
    headers: {
      "X-LX": desktop ? "desktop" : localStorage.getItem("pairkey") || "",
    },
    body,
  });
  if (r.status === 401) throw Error("连接已失效，请用电脑重新扫码");
  const j = await r.json();
  if (!r.ok) throw Error(j.error || "连接失败");
  return j;
}
function online(t) {
  $("#connection").textContent = t;
}
function accept(next) {
  version = next.version;
  data = next;
  items = data.items;
  online("已同步");
  render();
}
async function sync() {
  if (
    joining ||
    writing ||
    dlg.open ||
    document.hidden ||
    document.activeElement.tagName === "INPUT"
  )
    return;
  joining = true;
  try {
    let next = await api("state");
    if (!next && desktop)
      next = await api("save", JSON.stringify({ ...data, version: 0 }));
    if (!next) throw Error("等待电脑初始化");
    if (next.version > version && !dlg.open && !writing) accept(next);
    online("已同步");
  } catch (e) {
    online(e.message.includes("扫码") ? "请重新扫码" : "未连接");
    if (!version)
      main.innerHTML =
        "<section class=empty>" +
        esc(e.message) +
        "<p>请在电脑端打开工作台，再从「连接手机」扫码。</p></section>";
  } finally {
    joining = false;
  }
}
function remember() {
  beforeChange = JSON.stringify(data);
}
async function save(msg) {
  if (writing) return;
  writing = true;
  try {
    const result = await api("save", JSON.stringify({ ...data, version }));
    accept(result);
    dlg.close();
    $("#toast").textContent = msg;
    clearTimeout(timer);
    timer = setTimeout(() => ($("#toast").textContent = ""), 2400);
  } catch (e) {
    data = JSON.parse(beforeChange);
    items = data.items;
    render();
    online("待刷新");
    alert("没有保存。" + e.message + " 请先复制要保留的文字。");
  } finally {
    writing = false;
  }
}
async function connect() {
  modal("连接手机", "<div id=pair class=empty>正在生成配对码…</div>");
  try {
    const p = await api("pair", "");
    if (!$("#pair")) return;
    $("#pair").innerHTML =
      '<img width=220 src="' +
      p.qr +
      '" alt="手机配对二维码"><h3>用手机浏览器扫码</h3><p>手机和电脑连接同一 Wi-Fi，保持本机服务运行。<br>扫码者可读写当前林经理的全部演示数据。<br>仅在可信网络使用，请勿转发配对码。</p><div class=actions>' +
      btn("断开手机", "disconnect()") +
      btn("复制连接", "copyLink()", "clipboard-list", "primary") +
      "</div>";
    $("#pair").dataset.url = p.url;
  } catch (e) {
    if ($("#pair")) $("#pair").textContent = e.message;
  }
}
async function copyLink() {
  try {
    await navigator.clipboard.writeText($("#pair").dataset.url);
    $("#pair .primary").textContent = "已复制";
  } catch {
    prompt("复制手机链接", $("#pair").dataset.url);
  }
}
async function disconnect() {
  await api("stop", "");
  dlg.close();
}
function phoneDemo() {
  modal(
    "手机端预览",
    '<iframe title="手机工作台" src="/" class=phone></iframe>',
  );
}
function cards(list) {
  return (
    list
      .slice()
      .sort(
        (a, b) => (a.status === 2) - (b.status === 2) || calc(a).p - calc(b).p,
      )
      .map((a) => {
        let { result, when, desc } = calc(a);
        const contract = terms(a);
        return (
          "<article><div class=row>" +
          identity(a) +
          badge(a) +
          '</div><div class="row info"><span>' +
          esc(a.title) +
          "</span><b>" +
          esc(result) +
          "</b><small>" +
          esc(desc) +
          "</small><small>" +
          "业务金额 " +
          contract.amount +
          "</small><small>开始 " +
          esc(contract.begin) +
          "</small><small>截止 " +
          contract.deadline +
          "</small></div><div class=row><small>" +
          statusName[a.status] +
          (a.status === 2 ? "" : " · " + when) +
          "</small><div class=actions>" +
          btn("详情", "detail(" + a.id + ")", "", "link") +
          btn("跟进", "quick(" + a.id + ")", "message-square-text", "soft") +
          "</div></div></article>"
        );
      })
      .join("") || "<div class=empty>暂无匹配的监测项</div>"
  );
}
function quick(id) {
  let a = items.find((a) => a.id === id),
    last = data.logs.find((l) => l.id === id);
  modal(
    "记录跟进",
    "<div class=box>" +
      identity(a) +
      "<p>" +
      esc(a.title) +
      " · " +
      esc(calc(a).result) +
      "</p></div>" +
      (last ? "<small>上次跟进</small><p>" + esc(last.note) + "</p>" : "") +
      '<h3>本次进展</h3><textarea id=feedback placeholder="沟通情况和下一步计划"></textarea><div class=actions><select id=state><option value=1>跟进中</option><option value=2>已处理</option><option value=0>待跟进</option></select>' +
      btn("保存跟进", "follow(" + id + ")", "check", "primary") +
      "</div>",
  );
}
