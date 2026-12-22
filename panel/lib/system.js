import os from "node:os";
import fs from "node:fs";

function safe(fn, fallback = null) {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

function readNetworkCounters() {
  try {
    const text = fs.readFileSync("/proc/net/dev", "utf8");
    let rx = 0;
    let tx = 0;
    for (const line of text.split("\n")) {
      const idx = line.indexOf(":");
      if (idx < 0) continue;
      const iface = line.slice(0, idx).trim();
      if (!iface || iface === "lo") continue;
      const parts = line.slice(idx + 1).trim().split(/\s+/);
      if (parts.length < 9) continue;
      const r = Number(parts[0]);
      const t = Number(parts[8]);
      if (Number.isFinite(r)) rx += r;
      if (Number.isFinite(t)) tx += t;
    }
    return { rxBytes: rx, txBytes: tx };
  } catch {
    return null;
  }
}

export function getSystemMetrics() {
  const cpus = os.cpus() || [];
  const load1 = os.loadavg()[0] || 0;
  const cores = cpus.length || 1;
  const loadPercent = Math.min(100, Math.max(0, (load1 / cores) * 100));

  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = Math.max(0, totalMem - freeMem);
  const memPercent = totalMem > 0 ? (usedMem / totalMem) * 100 : 0;

  let disk = null;
  const stat = safe(() => fs.statfsSync("/"));
  if (stat) {
    const total = stat.blocks * stat.bsize;
    const free = stat.bavail * stat.bsize;
    const used = Math.max(0, total - free);
    const percent = total > 0 ? (used / total) * 100 : 0;
    disk = { totalBytes: total, freeBytes: free, usedBytes: used, percent };
  }

  const net = readNetworkCounters();

  return {
    cpu: { loadPercent, cores, load1, load5: os.loadavg()[1] || 0, load15: os.loadavg()[2] || 0 },
    memory: { totalBytes: totalMem, freeBytes: freeMem, usedBytes: usedMem, percent: memPercent },
    disk,
    uptimeSec: os.uptime(),
    network: net ? { ...net, timestamp: Date.now() } : null,
    timestamp: Date.now(),
  };
}
