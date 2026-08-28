/* eslint-disable */
// Non-destructive concurrency test: 5/10/25/50 virtual users running a
// realistic mixed scenario against the production Next server.
//
// Usage: node test/loadTest.js [backendPid nextPid]

const NEXT = "http://127.0.0.1:3000";
const LEVELS = [5, 10, 25, 50];
const DURATION_MS = 20000;

const fsp = require("fs").promises;

async function login(username) {
  const res = await fetch(`${NEXT}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password: "test123" }),
  });
  if (!res.ok) throw new Error("login failed " + username);
  return (res.headers.get("set-cookie") || "").split(";")[0];
}

// Weighted scenario mix (each entry: name, weight, requests run in parallel)
function scenarios(cookies) {
  return [
    { name: "admin dashboard", weight: 2, cookie: cookies.admin, paths: [
      "/api/admin/dashboard/stats", "/api/admin/students", "/api/admin/courses",
      "/api/enrollments?limit=50", "/api/fees/pending",
    ]},
    { name: "student dashboard", weight: 4, cookie: cookies.student, paths: [
      "/api/student/my/profile", "/api/student/my/courses",
      "/api/students/fees/installments/me", "/api/student/my/marks",
      "/api/student/certificates/my",
    ]},
    { name: "teacher dashboard", weight: 2, cookie: cookies.teacher, paths: [
      "/api/teacher/my/courses", "/api/teacher/my/resources", "/api/teacher/mycourse/students",
    ]},
    { name: "students list", weight: 2, cookie: cookies.admin, paths: ["/api/admin/students"] },
    { name: "certificate list", weight: 2, cookie: cookies.admin, paths: [
      "/api/admin/certificate/list?page=1&pageSize=20", "/api/admin/certificate/stats",
    ]},
    { name: "login", weight: 1, login: true },
  ];
}

function pick(weighted) {
  const total = weighted.reduce((a, s) => a + s.weight, 0);
  let r = Math.random() * total;
  for (const s of weighted) { r -= s.weight; if (r <= 0) return s; }
  return weighted[0];
}

async function readProc(pid) {
  try {
    const stat = (await fsp.readFile(`/proc/${pid}/stat`, "utf8")).split(" ");
    const statm = (await fsp.readFile(`/proc/${pid}/statm`, "utf8")).split(" ");
    return {
      cpuTicks: parseInt(stat[13], 10) + parseInt(stat[14], 10),
      rssMB: (parseInt(statm[1], 10) * 4096) / 1048576,
    };
  } catch { return null; }
}

(async () => {
  const [backendPid, nextPid] = process.argv.slice(2).map(Number);
  const HZ = 100;
  const cookies = {
    admin: await login("admin"),
    student: await login("student7"),
    teacher: await login("teacher1"),
  };

  for (const vus of LEVELS) {
    const stats = new Map(); // endpoint -> {times[], bytes, errors}
    const scenarioTimes = new Map();
    let inFlightErrors = 0, totalRequests = 0;
    const cpuSamples = [];

    const cpuBefore = { b: await readProc(backendPid), n: await readProc(nextPid) };
    const sampler = setInterval(async () => {
      const b = await readProc(backendPid), n = await readProc(nextPid);
      if (b && n) cpuSamples.push({ b, n, t: Date.now() });
    }, 1000);

    const t0 = performance.now();
    const deadline = t0 + DURATION_MS;

    async function hit(path, cookie) {
      const s0 = performance.now();
      try {
        const res = await fetch(`${NEXT}${path}`, { headers: { cookie } });
        const body = Buffer.from(await res.arrayBuffer());
        const ms = performance.now() - s0;
        const key = path.split("?")[0];
        if (!stats.has(key)) stats.set(key, { times: [], bytes: 0, errors: 0 });
        const st = stats.get(key);
        st.times.push(ms);
        st.bytes += body.length;
        if (res.status >= 500) st.errors++;
        totalRequests++;
      } catch { inFlightErrors++; totalRequests++; }
    }

    async function vu() {
      const list = scenarios(cookies);
      while (performance.now() < deadline) {
        const sc = pick(list);
        const s0 = performance.now();
        if (sc.login) {
          try { await login("student" + (1 + Math.floor(Math.random() * 100))); totalRequests++; }
          catch { inFlightErrors++; totalRequests++; }
        } else {
          await Promise.all(sc.paths.map((p) => hit(p, sc.cookie)));
        }
        const ms = performance.now() - s0;
        if (!scenarioTimes.has(sc.name)) scenarioTimes.set(sc.name, []);
        scenarioTimes.get(sc.name).push(ms);
        await new Promise((r) => setTimeout(r, 200 + Math.random() * 400)); // think time
      }
    }

    await Promise.all(Array.from({ length: vus }, vu));
    clearInterval(sampler);
    const elapsed = (performance.now() - t0) / 1000;
    const cpuAfter = { b: await readProc(backendPid), n: await readProc(nextPid) };

    const pct = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };

    console.log(`\n===== ${vus} concurrent users (${elapsed.toFixed(0)}s) =====`);
    console.log(`total requests: ${totalRequests}  throughput: ${(totalRequests / elapsed).toFixed(1)} req/s  network errors: ${inFlightErrors}`);
    if (cpuBefore.b && cpuAfter.b) {
      const bCpu = ((cpuAfter.b.cpuTicks - cpuBefore.b.cpuTicks) / HZ / elapsed) * 100;
      const nCpu = ((cpuAfter.n.cpuTicks - cpuBefore.n.cpuTicks) / HZ / elapsed) * 100;
      console.log(`backend CPU: ${bCpu.toFixed(0)}% of one core, RSS ${cpuAfter.b.rssMB.toFixed(0)} MB | next CPU: ${nCpu.toFixed(0)}% of one core, RSS ${cpuAfter.n.rssMB.toFixed(0)} MB`);
    }
    console.log("\nscenario                 n    avg ms    p95 ms    max ms");
    for (const [name, times] of scenarioTimes) {
      console.log(name.padEnd(20), String(times.length).padStart(5),
        (times.reduce((a, b) => a + b, 0) / times.length).toFixed(0).padStart(9),
        pct(times, 0.95).toFixed(0).padStart(9), Math.max(...times).toFixed(0).padStart(9));
    }
    console.log("\nendpoint                                            n   avg ms   p95 ms   max ms   avg KB  5xx");
    const rows = [...stats.entries()].sort((a, b) => (b[1].times.reduce((x, y) => x + y, 0) / b[1].times.length) - (a[1].times.reduce((x, y) => x + y, 0) / a[1].times.length));
    for (const [key, st] of rows) {
      const avg = st.times.reduce((a, b) => a + b, 0) / st.times.length;
      console.log(key.padEnd(50), String(st.times.length).padStart(4), avg.toFixed(0).padStart(8),
        pct(st.times, 0.95).toFixed(0).padStart(8), Math.max(...st.times).toFixed(0).padStart(8),
        (st.bytes / st.times.length / 1024).toFixed(1).padStart(8), String(st.errors).padStart(4));
    }
  }
})().catch((e) => { console.error(e); process.exit(1); });
