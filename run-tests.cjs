const { spawn } = require("node:child_process");
const assert = require("node:assert/strict");
process.env.LX_TEST = "1";
const { server, closePhone } = require("./service.cjs");
function run(file) {
  return new Promise((ok, no) => {
    const p = spawn(process.execPath, [file], {
      stdio: "inherit",
      windowsHide: true,
    });
    p.on("error", no);
    p.on("exit", (code) =>
      code === 0 ? ok() : no(Error(file + " failed: " + code)),
    );
  });
}
server.once("listening", async () => {
  try {
    const url = (process.env.LX_TEST_URL =
      "http://127.0.0.1:" + server.address().port + "/");
    assert.equal((await fetch(url + "state")).status, 401);
    await run("layout-test.cjs");
    const headers = { "X-LX": "desktop", Origin: url.slice(0, -1) };
    const db = await (await fetch(url + "state", { headers })).json();
    assert.equal(db.items.length, 7);
    const stale = await fetch(url + "save", {
      headers,
      method: "POST",
      body: JSON.stringify({ ...db, version: 0 }),
    });
    assert.equal(stale.status, 409);
    if (process.argv[2] === "full") await run("dual.cjs");
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    closePhone();
    server.close();
    server.closeAllConnections();
  }
});
