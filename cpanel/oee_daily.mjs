import { createHash } from "node:crypto";
import { open, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const databaseUrl =
  process.env.FIREBASE_DB_URL ??
  "https://supply-chain-88a2e-default-rtdb.asia-southeast1.firebasedatabase.app";
const token = process.env.FIREBASE_DB_TOKEN ?? "";
const dryRun = process.argv.includes("--dry-run");
const lockPath = join(tmpdir(), "supply-chain-oee-daily.lock");

function log(message) {
  console.log(`[${new Date().toLocaleString("en-GB", { timeZone: "Asia/Kuala_Lumpur" })}] ${message}`);
}

function firebaseUrl(node) {
  const url = new URL(`${node}.json`, `${databaseUrl.replace(/\/+$/, "")}/`);
  if (token) url.searchParams.set("auth", token);
  return url;
}

async function firebaseRequest(method, node, data) {
  const response = await fetch(firebaseUrl(node), {
    method,
    headers: { "Content-Type": "application/json" },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    signal: AbortSignal.timeout(60_000),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Firebase ${method} ${node} returned HTTP ${response.status}: ${text}`);
  }
  if (method !== "GET") return;
  try {
    return text ? JSON.parse(text) : null;
  } catch (error) {
    throw new Error(`Could not decode Firebase ${node}: ${error.message}`);
  }
}

function records(value) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? Object.values(value).filter((row) => row && typeof row === "object" && !Array.isArray(row))
    : [];
}

function canonMachine(machine) {
  return String(machine ?? "")
    .toUpperCase()
    .replace(/\s+/g, "")
    .replace(/\d+/g, (digits) => digits.replace(/^0+(?=\d)/, ""));
}

function numberOrZero(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function isMachineDay(row) {
  return (
    typeof row.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(row.date) &&
    typeof row.machine === "string" &&
    canonMachine(row.machine) !== ""
  );
}

async function main() {
  let lock;
  try {
    lock = await open(lockPath, "wx");
  } catch (error) {
    if (error.code === "EEXIST") throw new Error("Another daily OEE job is already running.");
    throw error;
  }

  try {
    log("Reading production, IPQC and Machine Downtime records from Firebase");
    const [productionData, ipqcData, downtimeData, metaData] = await Promise.all([
      firebaseRequest("GET", "prodDaily"),
      firebaseRequest("GET", "prodIpqc"),
      firebaseRequest("GET", "downtime"),
      firebaseRequest("GET", "downtimeMeta"),
    ]);

    const existingDays = new Set(
      records(productionData)
        .filter((row) => typeof row.date === "string" && typeof row.line === "string")
        .map((row) => `${row.date}::${canonMachine(row.line)}`)
    );

    const ipqcDays = new Map();
    for (const row of records(ipqcData)) {
      if (!isMachineDay(row)) continue;
      const key = `${row.date}::${canonMachine(row.machine)}`;
      let day = ipqcDays.get(key);
      if (!day) {
        day = { date: row.date, machine: row.machine, spellings: new Map(), qtyCheck: 0, defQty: 0 };
        ipqcDays.set(key, day);
      }
      const count = (day.spellings.get(row.machine) ?? 0) + 1;
      day.spellings.set(row.machine, count);
      day.qtyCheck += numberOrZero(row.qtyCheck);
      day.defQty += numberOrZero(row.defQty);
      if (count > (day.spellings.get(day.machine) ?? 0)) day.machine = row.machine;
    }

    const metaByMonth = new Map(
      records(metaData)
        .filter((row) => typeof row.month === "string")
        .map((row) => [row.month, row])
    );
    const downtimeDays = new Map();
    for (const row of records(downtimeData)) {
      if (!isMachineDay(row)) continue;
      const key = `${row.date}::${canonMachine(row.machine)}`;
      let day = downtimeDays.get(key);
      if (!day) {
        const month = row.month ?? row.date.slice(0, 7);
        const basis = numberOrZero(metaByMonth.get(month)?.basisMinPerMachineDay);
        day = {
          date: row.date,
          machine: row.machine,
          events: 0,
          downtimeMin: 0,
          basisMin: basis > 0 ? basis : 540,
        };
        downtimeDays.set(key, day);
      }
      day.events++;
      if (row.hasMinutes) day.downtimeMin += numberOrZero(row.downtimeMin);
      if (row.machine.length > day.machine.length) day.machine = row.machine;
    }

    const allDays = new Set([...ipqcDays.keys(), ...downtimeDays.keys()]);
    const pending = {};
    for (const key of allDays) {
      if (existingDays.has(key)) continue;
      const ipqc = ipqcDays.get(key);
      const downtime = downtimeDays.get(key);
      const qtyCheck = ipqc?.qtyCheck ?? 0;
      const defQty = ipqc?.defQty ?? 0;
      const qualityPct = ipqc ? (qtyCheck > 0 ? 100 - (defQty / qtyCheck) * 100 : 0) : 100;
      const availabilityPct = downtime
        ? 100 - (downtime.downtimeMin / downtime.basisMin) * 100
        : 100;
      const id = `auto_${createHash("sha256").update(key).digest("hex")}`;

      pending[id] = {
        date: ipqc?.date ?? downtime.date,
        line: ipqc?.machine ?? downtime.machine,
        product: "",
        plannedQty: 0,
        totalOutput: qtyCheck,
        rejectQty: defQty,
        availabilityPct: Math.max(0, Math.min(100, availabilityPct)),
        performancePct: 100,
        qualityPct: Math.max(0, Math.min(100, qualityPct)),
        assumedAp: true,
        downtimeMin: downtime?.downtimeMin ?? 0,
        source: "MANUAL",
        updatedAt: Date.now(),
        updatedBy: "daily-oee-job",
      };
    }

    log(`Found ${Object.keys(pending).length} missing machine-day record(s) across all imported dates`);
    if (dryRun) {
      log("Dry run: no OEE records were written");
    } else if (Object.keys(pending).length > 0) {
      await firebaseRequest("PATCH", "prodDaily", pending);
      log(`Created ${Object.keys(pending).length} OEE record(s) in prodDaily`);
    } else {
      log("No records to create");
    }
  } finally {
    await lock.close();
    await unlink(lockPath).catch((error) => {
      if (error.code !== "ENOENT") throw error;
    });
  }
}

main().catch((error) => {
  log(`ERROR: ${error.message}`);
  process.exitCode = 1;
});
