// 배포 파일 만들기: 화면(카페24)과 서버(NAS)에 올릴 파일을 한 폴더에 모아요
//   프로젝트 맨 바깥 폴더에서: node deploy/make.mjs [만들 폴더]
//   만들 폴더를 안 쓰면 프로젝트 옆의 "배포용" 폴더 (예: 기업과제/배포용)
//
//   만들어지는 것
//     1_카페24_화면/  화면 빌드 + proxy.php · .htaccess · .user.ini · README.md
//     2_NAS_서버/     서버 JS(dist) + data + package.json · package-lock.json + sql + .env.example · README.md
//
//   이미 있는 폴더에 다시 만들면
//     - proxy.php에 NAS 주소(API_BASE)를 넣어 뒀다면 그 주소를 그대로 이어 써요
//     - 2_NAS_서버/.env · node_modules는 지우지 않아요
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.resolve(process.argv[2] ?? path.join(root, "..", "배포용"));
const web = path.join(out, "1_카페24_화면");
const nas = path.join(out, "2_NAS_서버");
const kit = path.join(root, "deploy");

const run = (cmd, cwd = root) => {
  console.log(`> ${cmd}`);
  execSync(cmd, { cwd, stdio: "inherit" });
};

// 0. 이전 proxy.php의 NAS 주소 기억
const oldProxy = path.join(web, "proxy.php");
const savedBase = fs.existsSync(oldProxy)
  ? fs.readFileSync(oldProxy, "utf8").match(/const API_BASE = '([^']+)';/)?.[1]
  : undefined;

// 1. 화면 빌드 → 1_카페24_화면
run("npm run build");
fs.rmSync(web, { recursive: true, force: true });
fs.cpSync(path.join(root, "dist"), web, { recursive: true });
for (const f of ["proxy.php", ".htaccess", ".user.ini", "README.md"]) {
  fs.copyFileSync(path.join(kit, "cafe24", f), path.join(web, f));
}
if (savedBase && !savedBase.includes("NAS주소를")) {
  const p = path.join(web, "proxy.php");
  fs.writeFileSync(p, fs.readFileSync(p, "utf8").replace(/const API_BASE = '[^']+';/, `const API_BASE = '${savedBase}';`));
  console.log(`proxy.php: 이전 NAS 주소를 그대로 썼어요 (${savedBase})`);
}

// 2. 서버 빌드 → 2_NAS_서버 (.env · node_modules는 그대로 둬요)
fs.mkdirSync(nas, { recursive: true });
for (const name of ["dist", "data", "sql"]) fs.rmSync(path.join(nas, name), { recursive: true, force: true });
run(`npx tsc -p . --outDir "${path.join(nas, "dist")}" --sourceMap false`, path.join(root, "server"));
fs.cpSync(path.join(root, "server", "data"), path.join(nas, "data"), { recursive: true });
fs.cpSync(path.join(root, "server", "sql"), path.join(nas, "sql"), { recursive: true });
for (const f of ["package.json", "package-lock.json"]) {
  fs.copyFileSync(path.join(root, "server", f), path.join(nas, f));
}
for (const f of [".env.example", "README.md"]) {
  fs.copyFileSync(path.join(kit, "nas", f), path.join(nas, f));
}

// 2-1. 전체 안내
fs.copyFileSync(path.join(kit, "README.md"), path.join(out, "README.md"));

// 3. 키 파일이 섞이지 않았는지 확인
const leaked = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules") continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/^\.env(\..+)?$/.test(e.name) && e.name !== ".env.example" && dir !== nas) leaked.push(p);
  }
};
walk(out);
if (leaked.length) {
  console.error("✖ 키 파일이 섞여 있어요. 지우고 다시 확인해 주세요:\n" + leaked.join("\n"));
  process.exit(1);
}

console.log(`\n완료: ${out}`);
console.log("다음: 1_카페24_화면/README.md, 2_NAS_서버/README.md 순서대로");
