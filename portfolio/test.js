const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  crypto = require("node:crypto"),
  bcrypt = require("bcryptjs"),
  { execFileSync } = require("node:child_process");
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "portfolio-"));
process.env.NODE_ENV = "test";
const { db, set, get, one, root, all } = require("./store");
const pass = crypto.randomUUID();
set("password", bcrypt.hashSync(pass, 4));
set("secret", crypto.randomBytes(40).toString("hex"));
const app = require("./server");
test("CMS and public pages", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const url = "http://127.0.0.1:" + server.address().port;
  let cookie = "";
  const call = async (
    u,
    b,
    status = 200,
    method = b ? "POST" : "GET",
    admin = true,
  ) => {
    const file = b instanceof FormData;
    const r = await fetch(url + u, {
      method,
      headers: {
        ...(admin ? { cookie } : {}),
        "X-Portfolio": "cms",
        ...(!file && b ? { "Content-Type": "application/json" } : {}),
      },
      body: file ? b : b ? JSON.stringify(b) : undefined,
    });
    if (r.status !== status)
      assert.fail(u + " " + r.status + " " + (await r.text()).slice(0, 160));
    if (r.headers.get("set-cookie"))
      cookie = r.headers.get("set-cookie").split(";")[0];
    if (r.headers.get("content-type")?.includes("application/json"))
      return r.json();
    if (u.endsWith(".pdf")) return Buffer.from(await r.arrayBuffer());
    return r.text();
  };
  t.after(() => {
    server.close();
    db.close();
    fs.rmSync(root, { recursive: true, force: true });
  });
  await t.test("seed, SEO, DE/EN, redirects, PDF, page counters", async () => {
    assert.match(await call("/"), /Smart Thermostat/);
    assert.doesNotMatch(await call("/?lang=de"), /undefined|NaN/);
    assert.match(await call("/?lang=de"), /Smartes Thermostat/);
    for (const row of all("SELECT slug FROM projects"))
      assert.match(await call("/projects/" + row.slug), /<article/);
    await call("/HTML/inventory_app_maui.html");
    await call("/artikel.html");
    await call("/admin/");
    await call("/vendor/quill.js");
    if (get("settings").cv)
      assert.ok(
        (await call("/cv.pdf")).equals(
          fs.readFileSync(path.join(__dirname, "private-files/cv.pdf")),
        ),
      );
    assert.equal(one("SELECT sum(n) n FROM views").n, 9);
  });
  await t.test("legacy URLs redirect permanently to the expected destinations", async () => {
    for (const [source, target] of [
      ["/index.html", "/"],
      ["/HTML/projects.html", "/#projects"],
      ["/HTML/impressum.html", "/impressum"],
      ["/HTML/grammar_game.html", "/artikel.html"],
      ["/HTML/inventory_app_maui.html", "/projects/inventory-app-maui"],
    ]) {
      const response = await fetch(url + source, { redirect: "manual" });
      assert.equal(response.status, 301, source);
      assert.equal(response.headers.get("location"), target, source);
    }
    const missing = await fetch(url + "/HTML/unknown_project.html", {
      redirect: "manual",
    });
    assert.equal(missing.status, 404);
    assert.equal(missing.headers.get("location"), null);
  });
  await t.test("CG icons on public, game and CMS pages", async () => {
    for (const route of ["/", "/?lang=de", "/artikel.html", "/admin/"]) {
      const html = await call(route);
      for (const icon of ["favicon.svg", "favicon.ico", "apple-touch-icon.png"])
        assert.ok(html.includes('href="/' + icon + '"'));
    }
    for (const icon of ["favicon.svg", "favicon.ico", "apple-touch-icon.png"]) {
      const response = await fetch(url + "/" + icon);
      assert.equal(response.status, 200);
      assert.match(response.headers.get("content-type"), /^image\//);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()),
        fs.readFileSync(path.join(__dirname, "public", icon)));
    }
  });
  await t.test(
    "SEO: canonical URLs, language pairs, markup and private routes",
    async () => {
      const origin = "https://www.claudiu-ghise.de";
      const xml = await call("/sitemap.xml");
      assert.equal(xml.match(/<loc>/g).length, 12);
      assert.ok(
        xml.includes("<loc>" + origin + "/projects/thermostat?lang=de</loc>"),
      );
      assert.doesNotMatch(xml, /preview|admin|cv\.pdf|impressum|private-files/);
      assert.ok(
        (await call("/robots.txt")).includes(
          "Sitemap: " + origin + "/sitemap.xml",
        ),
      );
      const token = "testVerificationCode_123456";
      fs.writeFileSync(path.join(root, "google-verification.txt"), token);
      const home = await call("/?lang=en&utm_source=example");
      assert.ok(home.includes('rel="canonical" href="' + origin + '/"'));
      assert.ok(
        home.includes(
          'name="google-site-verification" content="' + token + '"',
        ),
      );
      const de = await call("/projects/thermostat?lang=de");
      assert.ok(
        de.includes('hreflang="en" href="' + origin + '/projects/thermostat"'),
      );
      assert.ok(
        de.includes(
          'rel="canonical" href="' + origin + '/projects/thermostat?lang=de"',
        ),
      );
      assert.equal(
        JSON.parse(de.split('application/ld+json">')[1].split("</script>")[0])
          .inLanguage,
        "de",
      );
      for (const route of ["/admin/", "/cv.pdf", "/api/state", "/preview/1"]) {
        assert.equal(
          (await fetch(url + route, { method: "HEAD" })).headers.get(
            "x-robots-tag",
          ),
          "noindex",
        );
      }
    },
  );
  await t.test("session, origin and private routes", async () => {
    await call("/api/state", null, 401, "GET");
    await call("/private-files/cv.pdf", null, 404, "GET");
    assert.equal(
      (await fetch(url + "/api/login", { method: "POST" })).status,
      403,
    );
    await call("/api/login", { username: "admin", password: "incorrect" }, 401);
    for (const route of ["Cruce","status","room-client.js","Blackjack","Poker","Jack","jack.js","poker.js","jack-win.mp3"]) {
      await call("/Games/"+route,null,403,"GET",false);
    }
    await call("/Games/play.html",null,404,"GET",false);
    assert.match(await call("/Games",null,200,"GET",false),/inviteGate/);
    await call("/Games/access.js",null,200,"GET",false);
    await call("/api/onyx-invites",null,401,"GET",false);
    for(const kind of ["cruce","bj","holdem"])
      await call("/Games/Cruce/room",{kind,op:"create",name:"Test"},403,"POST",false);
    assert.match(await call("/Games/Privacy?lang=de"),/Datenschutz und Spielregeln/);
    await call("/api/login", { username: "admin", password: pass });
    for(const route of ["Cruce","Blackjack","Poker","Jack"])
      assert.match(await call("/Games/"+route),/data-guest="no"/);
    assert.equal((await call("/api/state")).projects.length, 5);
  });
  await t.test("ONYX one-time access, guest isolation, multiplayer and revocation", async () => {
    const {code,id}=await call("/api/onyx-invites",{op:"issue",label:"Prieten",days:7});
    const post=(route,data,session="",origin=url)=>fetch(url+route,{
      method:"POST",body:JSON.stringify(data),
      headers:{cookie:session,origin,"Content-Type":"application/json","X-Onyx":"access"}
    });
    assert.equal((await post("/Games/redeem",{code},"","https://example.org")).status,403);
    const activation=await post("/Games/redeem",{code});
    assert.equal(activation.status,200);
    const header=activation.headers.get("set-cookie");
    assert.match(header,/HttpOnly/);
    assert.match(header,/SameSite=Strict/i);
    const guest=header.split(";")[0];
    const visit=route=>fetch(url+route,{headers:{cookie:guest}});
    assert.equal((await post("/Games/redeem",{code})).status,403);
    assert.equal((await visit("/api/onyx-invites")).status,401);
    const [item]=await call("/api/onyx-invites");
    assert.ok(item.used && !("code" in item) && !("ticket" in item));
    for(const route of ["","/Cruce","/Blackjack","/Poker","/Jack"]){
      const response=await visit("/Games"+route);
      assert.equal(response.status,200);
      assert.match(await response.text(),/data-guest="yes"/);
    }
    const room="/Games/Cruce/room";
    const created=await post(room,{op:"create",name:"Guest"},guest);
    assert.equal(created.status,200);
    const seat=await created.json();
    assert.equal((await post(room,{op:"leave",code:seat.code,token:seat.token},guest)).status,200);
    await call("/api/onyx-invites",{op:"revoke",id});
    assert.equal((await visit("/Games/status")).status,403);
    assert.equal((await post(room,{op:"create",name:"Guest"},guest)).status,403);
  });
  const upload = async (data, status = 200) => {
    const fd = new FormData();
    fd.append("file", new Blob([data]), "test.jpg");
    return call("/api/media", fd, status);
  };
  await t.test("invalid uploads", async () => upload("not an image", 400));
  const { file } = await upload(
    fs.readFileSync(path.join(__dirname, "seed/profile.jpg")),
  );
  const draft = {
    title: "Demo",
    slug: "demo",
    intro: "Sample",
    images: [file],
    body: '<script>bad()</script><p>Text</p><img src="/media/' + file + '">',
  };
  const { id } = await call("/api/project", draft);
  await t.test("private draft and protected photo", async () => {
    await call("/projects/demo", null, 404, "GET", false);
    await call("/media/" + file, null, 404, "GET", false);
    await call("/preview/" + id, null, 401, "GET", false);
    assert.doesNotMatch(await call("/preview/" + id), /bad\(\)/);
    await call("/api/media/" + file, {}, 409, "DELETE");
    await call(
      "/api/project",
      { ...draft, slug: "demo-new", demo: "javascript:alert(1)" },
      400,
    );
  });
  await t.test("publish, revise, order, withdraw, delete", async () => {
    await call("/api/project", { ...draft, action: "publish", id, rev: 1 });
    assert.match(
      await call("/projects/demo", null, 200, "GET", false),
      /Sample/,
    );
    await call("/media/" + file, null, 200, "GET", false);
    await call("/api/project", {
      ...draft,
      rev: 2,
      id,
      intro: "Private update",
    });
    await call("/api/project", { ...draft, rev: 2, id }, 409);
    assert.doesNotMatch(await call("/projects/demo"), /Private update/);
    assert.match(await call("/preview/" + id), /Private update/);
    await call("/api/order", { ids: [id, 1, 2, 3, 4, 5] });
    assert.ok((await call("/sitemap.xml")).includes("/projects/demo</loc>"));
    await call("/api/unpublish", { id, rev: 3 });
    await call("/projects/demo", null, 404, "GET", false);
    assert.ok(!(await call("/sitemap.xml")).includes("/projects/demo"));
    await call("/api/project/" + id, { rev: 4 }, 200, "DELETE");
    await call("/api/media/" + file, {}, 200, "DELETE");
  });
  await t.test(
    "profile import, translations and optional hero CV",
    async () => {
      const { parseProfile } = require("./admin/profile");
      const profile = {
        role: "Engineering",
        roleDE: "Entwicklung",
        intro: "My work",
        introDE: "Meine Arbeit",
        about: "First\n\nSecond",
        aboutDE: "Geräte & Tests",
        skills: "C#, C++",
      };
      const parse = (data) => parseProfile(JSON.stringify(data));
      assert.deepEqual(parse(profile), profile);
      for (const invalid of [
        null,
        {},
        { ...profile, email: "example" },
        { ...profile, skills: [] },
        { ...profile, role: "x".repeat(5001) },
        { ...profile, roleDE: undefined },
      ])
        assert.throws(() => parse(invalid));
      assert.match(await call("/admin/"), /profile\.js/);
      await call("/admin/profile.js");
      const saved = get("settings");
      try {
        await call("/api/settings", parse(profile));
        assert.match(await call("/?lang=de"), /Geräte &amp; Tests/);
        assert.match(await call("/?lang=en"), /My work/);
        for (const cv of [true, false]) {
          set("settings", { ...saved, cv });
          const hero = (await call("/")).split('id="projects"')[0];
          assert.equal(hero.includes('href="/cv.pdf"'), cv);
        }
      } finally {
        set("settings", saved);
      }
    },
  );
  await t.test("settings and media protection", async () => {
    await call("/api/settings", { stats: false, lang: "de" });
    assert.match(await call("/"), /Meine Projekte/);
    assert.doesNotMatch(await call("/?lang=de"), /undefined|NaN/);
    await call("/api/media/4.webp", {}, 409, "DELETE");
  });
  await t.test(
    "legacy migration imports as draft without changing existing pages",
    () => {
      const legacy = path.join(root, "legacy");
      fs.mkdirSync(legacy);
      fs.writeFileSync(
        path.join(legacy, "projects.json"),
        JSON.stringify([
          {
            id: 88,
            title: "Imported",
            image: "/Image/4.webp",
            url: "/HTML/thermostat.html",
          },
        ]),
      );
      fs.writeFileSync(
        path.join(legacy, "pages.json"),
        JSON.stringify({
          88: { body: "<p>Text</p>", images: ["/Image/3.webp"] },
        }),
      );
      for (let i = 0; i < 2; i++)
        execFileSync(
          process.execPath,
          ["import.js", legacy, path.join(__dirname, "seed")],
          { cwd: __dirname },
        );
      const rows = all(
        "SELECT * FROM projects WHERE slug=?",
        "import-thermostat-88",
      );
      assert.equal(rows.length, 1);
      assert.equal(rows[0].live, null);
      assert.equal(JSON.parse(rows[0].draft).images.length, 2);
    },
  );
  await t.test("backup and restore", () => {
    const target = path.join(root, "snapshot");
    execFileSync(process.execPath, ["backup.js", target], { cwd: __dirname });
    const restored = new (require("node:sqlite").DatabaseSync)(
      path.join(target, "portfolio.db"),
    );
    assert.equal(
      restored.prepare("SELECT count(*) n FROM projects").get().n,
      6,
    );
    assert.equal(
      restored.prepare("SELECT count(*) n FROM sessions").get().n,
      0,
    );
    assert.equal(
      restored.prepare("PRAGMA integrity_check").get().integrity_check,
      "ok",
    );
    assert.ok(fs.existsSync(path.join(target, "uploads", "4.webp")));
    restored.close();
  });
  await t.test(
    "daily backups preserve manual snapshots and prune only dated copies",
    () => {
      const dir = path.join(root, "backups", "daily");
      for (const d of ["2001-01-01", "2001-01-02"])
        fs.mkdirSync(path.join(dir, d), { recursive: true });
      fs.writeFileSync(
        path.join(dir, "2001-01-01", ".cg-daily"),
        "cg-v2 2001-01-01",
      );
      for (let n = 0; n < 2; n++)
        execFileSync(process.execPath, ["backup.js", "--daily"], {
          cwd: __dirname,
        });
      assert.deepEqual(fs.readdirSync(dir).sort(), [
        "2001-01-02",
        new Date().toISOString().slice(0, 10),
      ]);
    },
  );
  await t.test("escaped text, list, local images and safe editor links", () => {
    const vm = require("node:vm");
    const code = fs
      .readFileSync(path.join(__dirname, "admin/security-ui.js"), "utf8")
      .split("function projectHTML")[1];
    const esc = fs
      .readFileSync(path.join(__dirname, "admin/cms.js"), "utf8")
      .split("const esc =")[1]
      .split("let state")[0];
    const exportHtml = vm.runInNewContext(
      "const esc =" + esc + "; function projectHTML" + code + ";projectHTML",
    );
    const html = exportHtml({
      getContents: () => ({
        ops: [
          { insert: "<b>", attributes: { link: "javascript:bad" } },
          { insert: "\n", attributes: { list: "bullet" } },
          { insert: { image: "/media/4.webp" } },
          { insert: "\n" },
        ],
      }),
    });
    assert.equal(
      html,
      '<ul><li>&lt;b&gt;</li></ul><p><img src="/media/4.webp"></p>',
    );
  });
  await t.test("server enforces inactivity and logout everywhere", async () => {
    const { run } = require("./store");
    await call("/api/activity", {});
    run(
      "UPDATE sessions SET data=json_set(data,'$.last',?)",
      Date.now() - 1801000,
    );
    await call("/api/session", null, 401, "GET");
    const cred = { username: "admin", password: pass };
    await call("/api/login", cred);
    const old = cookie;
    await call("/api/login", cred);
    await call("/api/security", { op: "logoutAll" });
    cookie = old;
    await call("/api/state", null, 401, "GET");
    await call("/api/login", cred);
  });
  await t.test(
    "password change, TOTP enrollment, login and replay rejection",
    async () => {
      const { TOTP } = require("./vendor/otpauth.node.cjs");
      const password = crypto.randomUUID();
      await call("/api/security", {
        op: "password",
        password: pass,
        newPassword: password,
      });
      await call("/api/state", null, 401, "GET");
      const cred = { username: "admin", password };
      await call("/api/login", cred);
      const { secret, qr } = await call("/api/security", {
        op: "enroll",
        password,
      });
      assert.match(qr, /^data:image/);
      const otp = new TOTP({ secret }),
        time = Date.now();
      await call("/api/security", {
        op: "confirm",
        code: otp.generate({ timestamp: time - 30000 }),
      });
      await call("/api/login", cred, 400);
      const code = otp.generate();
      await call("/api/login", { ...cred, code });
      await call("/api/login", { ...cred, code }, 400);
      assert.equal((await call("/api/session")).otp, true);
      await call("/api/security", {
        op: "disable",
        password,
        code: otp.generate({ timestamp: Date.now() + 30000 }),
      });
      await call("/api/login", cred);
    },
  );
  await t.test("logout", async () => {
    await call("/api/logout", {});
    await call("/api/state", null, 401, "GET");
  });
});
