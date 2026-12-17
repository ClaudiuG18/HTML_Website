const { tx, set, get } = require("./store"),
  { invalidate } = require("./security");
if (!get("password") || process.argv[2] !== "--disable-2fa")
  throw Error("Confirmă cu --disable-2fa pe serverul propriu.");
tx(() => {
  set("otp", null);
  invalidate();
});
console.log("2FA a fost dezactivată și sesiunile au fost închise.");
