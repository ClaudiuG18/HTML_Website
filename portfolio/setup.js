const { get, set, run, tx } = require("./store"),
  bcrypt = require("bcryptjs"),
  crypto = require("node:crypto");
async function setup() {
  if (get("password") && !process.argv.includes("--reset"))
    return console.log(
      "Cont existent. Folosește parola salvată sau npm run reset pentru o parolă nouă.",
    );
  const password = crypto.randomBytes(18).toString("base64url");
  const hash = await bcrypt.hash(password, 12);
  tx(() => {
    set("password", hash);
    set("secret", crypto.randomBytes(48).toString("hex"));
    run("DELETE FROM sessions");
  });
  console.log(
    "\nAdministrator: admin\nParolă generată: " +
      password +
      "\nSalveaz-o acum în managerul tău de parole. Nu se va mai afișa.\n",
  );
}
setup().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
