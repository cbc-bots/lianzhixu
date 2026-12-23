const fs = require("node:fs"),
  crypto = require("node:crypto"),
  { execFileSync } = require("node:child_process");
process.chdir(__dirname);
const qwen =
  "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/";
const voice =
  "https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/resolve/main/";
const files = [
  [
    "qwen.gguf",
    qwen + "qwen2.5-0.5b-instruct-q4_k_m.gguf?download=true",
    491400032,
    "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db",
  ],
  [
    "model.int8.onnx",
    voice + "model.int8.onnx",
    239233841,
    "c71f0ce00bec95b07744e116345e33d8cbbe08cef896382cf907bf4b51a2cd51",
  ],
  [
    "tokens.txt",
    voice + "tokens.txt",
    315894,
    "f449eb28dc567533d7fa59be34e2abca8784f771850c78a47fb731a31429a1dc",
  ],
];
async function valid(f, size, hash) {
  if (!fs.existsSync(f) || fs.statSync(f).size !== size) return false;
  const h = crypto.createHash("sha256");
  for await (const block of fs.createReadStream(f)) h.update(block);
  return h.digest("hex") === hash;
}
async function main() {
  fs.mkdirSync("models", { recursive: true });
  for (const [file, url, size, hash] of files) {
    const target = "models/" + file,
      part = target + ".part";
    if (!(await valid(target, size, hash))) {
      if (fs.existsSync(target))
        throw Error(target + " 校验不符，请先将原文件移出模型目录");
      let start = fs.existsSync(part) ? fs.statSync(part).size : 0;
      while (start < size) {
        let end = Math.min(start + 7999999, size - 1);
        const buf = execFileSync(
          "curl.exe",
          [
            "--fail",
            "--silent",
            "--show-error",
            "--location",
            "--retry",
            "4",
            "--retry-all-errors",
            "--max-time",
            "120",
            "--range",
            start + "-" + end,
            url,
          ],
          { windowsHide: true, maxBuffer: 9000000 },
        );
        if (buf.length !== end - start + 1)
          throw Error("分段大小异常，请检查网络或代理");
        fs.appendFileSync(part, buf);
        start += buf.length;
        console.log(file, Math.round((start * 100) / size) + "%");
      }
      if (!(await valid(part, size, hash)))
        throw Error(part + " 校验不符，请移走该临时文件后重试");
      fs.renameSync(part, target);
    }
    console.log("SHA-256 OK", file);
  }
}
main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
