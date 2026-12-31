"use strict";
// Parse quoted fields without guessing the delimiter or dropping malformed rows.
function readCSV(text, required) {
  const rows = [];
  let row = [],
    field = "",
    quoted = false,
    closed = false;
  const endField = () => {
    row.push(field);
    field = "";
    closed = false;
  };
  const endRow = () => {
    endField();
    if (row.length > 1 || row[0].trim()) rows.push(row);
    row = [];
  };
  text = text.replace(/^\uFEFF/, "");
  if (text.length > 12000000)
    throw Error("Split the input into files below 12 million characters.");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c != '"') field += c;
      else if (text[i + 1] == '"') {
        field += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (c === ",") endField();
    else if (c === "\n" || c === "\r") {
      endRow();
      if (c === "\r" && text[i + 1] === "\n") i++;
    } else if (closed)
      throw Error(
        "Unexpected character after a closing quote at record " +
          (rows.length + 1),
      );
    else if (c === '"') {
      if (field) throw Error("Unexpected quote at record " + (rows.length + 1));
      quoted = true;
    } else field += c;
  }
  if (quoted) throw Error("Unclosed CSV quote");
  endRow();
  const headers = (rows.shift() || []).map((x) => x.trim().toLowerCase());
  if (!rows.length)
    throw Error("Include the header and at least one data row.");
  if (new Set(headers).size !== headers.length || headers.includes(""))
    throw Error("Use unique, nonempty headers.");
  for (const h of required)
    if (!headers.includes(h)) throw Error("Missing column " + h);
  return rows.map((values, i) => {
    if (values.length !== headers.length)
      throw Error("Wrong column count at record " + (i + 2));
    return Object.fromEntries(headers.map((h, j) => [h, values[j].trim()]));
  });
}
function csv(rows) {
  const quote = (v) => {
    let s = String(v ?? "");
    if (typeof v === "string" && /^[\s\x00-\x1f]*[=+@\-＝＋＠－]/u.test(s))
      s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const keys = Object.keys(rows[0]);
  return (
    [keys, ...rows.map((r) => keys.map((k) => r[k]))]
      .map((line) => line.map(quote).join(","))
      .join("\r\n") + "\r\n"
  );
}
function run(text, settings = {}) {
  const opts = Object.fromEntries(
    Object.entries(info.options).map(([key, [, defaultValue]]) => [
      key,
      settings[key] ?? defaultValue,
    ]),
  );
  for (const key of Object.keys(settings))
    if (!Object.hasOwn(info.options, key)) throw Error("Unknown option " + key);
  const rows = readCSV(text, info.columns);
  const results = analyze(rows, opts);
  if (!results.length) throw Error("No reportable records.");
  return results;
}
const info = {
  slug: "lift-window",
  name: "Lift Window",
  description:
    "Compare two campaign variants with an absolute effect, relative lift and a 95% interval for the difference.",
  options: { min_lift_pp: ["Minimum effect in percentage points", "0"] },
  example:
    "experiment,variant,delivered,converted\nsubject,A,1000,50\nsubject,B,1000,100\ncta,A,150,12\ncta,B,150,13\n",
  columns: ["experiment", "variant", "delivered", "converted"],
  guide:
    "Use independent randomized groups with one binary outcome per unit. Decide the sample size and metric before reading results.",
};
// Wilson intervals for each arm, combined with Newcombe's unpooled method.
function arm(r) {
  const n = integer(r.delivered, 1, 1e9),
    x = integer(r.converted, 0, n);
  const p = x / n,
    z = 1.959963984540054,
    den = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / den;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / den;
  return { p, low: center - half, high: center + half, n, x };
}
function analyze(rows, { min_lift_pp }) {
  if (!/^\d+(\.\d+)?$/.test(min_lift_pp) || Number(min_lift_pp) > 100)
    throw Error(
      "Enter a minimum difference in percentage points from 0 to 100.",
    );
  const tests = new Map();
  for (const row of rows) {
    if (!row.experiment || !["A", "B"].includes(row.variant))
      throw Error("Name each experiment and use A or B as the variant.");
    const pair = tests.get(row.experiment) || {};
    if (pair[row.variant])
      throw Error("Duplicate variant. Use one row per arm.");
    pair[row.variant] = arm(row);
    tests.set(row.experiment, pair);
  }
  const pct = (v) => Number((v * 100).toFixed(4));
  return Array.from(tests, ([experiment, { A, B }]) => {
    if (!A || !B) throw Error("Supply both A and B for each experiment.");
    const diff = B.p - A.p;
    const low = diff - Math.hypot(B.p - B.low, A.high - A.p);
    const high = diff + Math.hypot(B.high - B.p, A.p - A.low);
    const decision =
      low * 100 > Number(min_lift_pp)
        ? "favors_B"
        : high * 100 < -Number(min_lift_pp)
          ? "favors_A"
          : "inconclusive";
    return {
      experiment,
      decision,
      a_pct: pct(A.p),
      b_pct: pct(B.p),
      difference_pp: pct(diff),
      relative_lift_pct: A.p ? pct(diff / A.p) : null,
      low_95_pp: pct(low),
      high_95_pp: pct(high),
    };
  });
}
function integer(value, min, max) {
  if (!/^\d+$/.test(value) || +value < min || +value > max)
    throw Error("Expected an integer from " + min + " to " + max + ".");
  return +value;
}

if (typeof module !== "undefined") module.exports = { run, info, csv, readCSV };
