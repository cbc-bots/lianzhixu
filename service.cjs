const fs = require("fs"),
  http = require("http"),
  os = require("os"),
  crypto = require("crypto"),
  { spawn } = require("child_process");
process.chdir(__dirname);
let port =
  process.env.LX_TEST === "1" ? 0 : Number(process.env.LX_PORT || 5180);
const testing = port === 0,
  db = "workspace-" + port + ".json";
let state =
  !testing && fs.existsSync(db) ? JSON.parse(fs.readFileSync(db)) : null;
let phone, token, ip;
function closePhone() {
  token = null;
  phone?.close();
  phone?.closeAllConnections();
  phone = null;
}
async function pair() {
  if (!phone) {
    ip = Object.entries(os.networkInterfaces())
      .flatMap(([name, entries]) => entries.map((e) => ({ ...e, name })))
      .filter(
        (x) =>
          x.family === "IPv4" &&
          /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address) &&
          !/vEthernet|virtual|vpn|vmware/i.test(x.name),
      )
      .sort(
        (a, b) =>
          Number(/wlan|wi-fi/i.test(b.name)) -
          Number(/wlan|wi-fi/i.test(a.name)),
      )[0]?.address;
    if (!ip) throw Error("请连接 Wi-Fi 后重试");
    const service = http.createServer(handler);
    await new Promise((ok, no) =>
      service.once("error", no).listen(port, ip, ok),
    );
    phone = service;
    token = crypto.randomBytes(24).toString("hex");
  }
  const url = "http://" + ip + ":" + port + "/#" + token;
  return {
    qr: await require("qrcode").toDataURL(url, { width: 240, margin: 1 }),
    url,
  };
}
function ocr(body) {
  return new Promise((ok, no) => {
    const p = spawn("powershell.exe", ["-NoProfile", "-File", "ocr.ps1"], {
      windowsHide: true,
      timeout: 25000,
    });
    let out = "";
    p.stdout.setEncoding("utf8").on("data", (b) => (out += b));
    p.stdin.on("error", () => {});
    p.stdin.end(body);
    p.on("close", (code) =>
      code || !out.trim() ? no(Error("未识别到文字，请裁剪截图再试")) : ok(out),
    );
  });
}
let busy = false;
async function handler(req, res) {
  const local = req.socket.localAddress === "127.0.0.1",
    host = (local ? "127.0.0.1" : ip) + ":" + port;
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const reply = (v, status = 200) => {
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
    });
    res.end(JSON.stringify(v));
  };
  const path = req.url;
  try {
    if (
      req.headers.host !== host ||
      (req.headers.origin && req.headers.origin !== "http://" + host)
    )
      return reply({}, 403);
    const f = path === "/" ? "index.html" : path.slice(1);
    if (
      [
        "index.html",
        "style.css",
        "app.js",
        "icons.js",
        "sample.png",
        "via.js",
        "mobile.css",
      ].includes(f)
    ) {
      res.setHeader(
        "Content-Type",
        {
          html: "text/html",
          js: "text/javascript",
          css: "text/css",
          png: "image/png",
        }[f.split(".").pop()] + "; charset=utf-8",
      );
      return res.end(fs.readFileSync(f));
    }
    if (
      req.headers["x-lx"] !== (local ? "desktop" : token) ||
      (!local && !token)
    )
      return reply({}, 401);
    if (path === "/state") return reply(state);
    if (req.method !== "POST" || req.headers.origin !== "http://" + host)
      return reply({}, 403);
    if (local && path === "/pair") return reply(await pair());
    if (local && path === "/stop") {
      closePhone();
      return reply({});
    }
    let size = 0,
      chunks = [];
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 16e6)
        return reply({ error: "文件过大，请控制在 15 MB 以内" }, 413);
      chunks.push(chunk);
    }
    let buf = Buffer.concat(chunks);
    if (path === "/save") {
      let { version, items, logs } = JSON.parse(buf);
      if (version !== (state?.version || 0))
        return reply(
          { error: "另一端刚更新了记录，请关闭窗口后重新操作。" },
          409,
        );
      if (
        !Array.isArray(items) ||
        !Array.isArray(logs) ||
        !items.every(
          (a) =>
            Number.isSafeInteger(a.id) &&
            [0, 1, 2].includes(a.k) &&
            [a.max, a.used, a.rate, a.days, a.lead].every(Number.isFinite) &&
            typeof a.name === "string" &&
            typeof a.title === "string",
        )
      )
        return reply({ error: "监测格式有误" }, 400);
      let next = { items, logs, version: version + 1 };
      if (!testing) {
        fs.writeFileSync(db + ".tmp", JSON.stringify(next));
        fs.renameSync(db + ".tmp", db);
      }
      state = next;
      return reply(state);
    }
    if (busy) return reply({ error: "正在处理另一份材料，请稍后重试" }, 429);
    busy = true;
    try {
      if (path === "/ocr") return reply({ text: await ocr(buf) });
      if (path === "/sheet") {
        const book = new (require("exceljs").Workbook)();
        await book.xlsx.load(buf);
        let rows = [];
        book.worksheets[0].eachRow((row) => {
          if (rows.length < 2)
            rows.push(
              row.values.slice(1).map((x) => String(x?.result ?? x ?? "")),
            );
        });
        return reply({ text: rows.map((r) => r.join("\t")).join("\n") });
      }
      if (path === "/audio" || path === "/ai")
        return reply(await require("./models.cjs").run(path, buf));
      return reply({}, 404);
    } finally {
      busy = false;
    }
  } catch (e) {
    console.error(e.message);
    reply({ error: e.message.slice(0, 140) }, 400);
  }
}
const server = http.createServer(handler).listen(port, "127.0.0.1", () => {
  port = server.address().port;
  console.log("联智续 http://127.0.0.1:" + port + "/");
});
module.exports = { server, closePhone };
