import { execSync } from "node:child_process";
try {
  execSync("npm run typecheck", { stdio: "inherit" });
  execSync("npm test", { stdio: "inherit" });
  console.log("ALL CHECKS PASSED");
  process.exit(0);
} catch {
  console.error("BUGS FOUND");
  process.exit(1);
}