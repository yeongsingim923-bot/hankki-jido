// 관리자 비밀번호 → .env에 넣을 암호화 값 만들기 (한 번만 실행)
//   server 폴더에서: npx tsx scripts/hashPassword.ts
//   나온 값을 .env의 ADMIN_PASSWORD_HASH= 뒤에 붙여 넣어요
import { randomBytes, scryptSync } from "crypto";
import { createInterface } from "readline";

const rl = createInterface({ input: process.stdin, output: process.stdout });
rl.question("관리자 비밀번호: ", (password) => {
  rl.close();
  if (password.length < 8) {
    console.log("8자 이상으로 정해 주세요");
    return;
  }
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  console.log("\n아래 한 줄을 .env의 ADMIN_PASSWORD_HASH= 뒤에 붙여 넣어요\n");
  console.log(`${salt}:${hash}`);
});