const test = require("node:test"),
  assert = require("node:assert/strict");
const { run, info, csv, readCSV } = require("./engine.js");
const eq = assert.deepEqual;
const data = (s, opts) => run(info.columns.join(",") + "\n" + s, opts);
const check = (s, opts) => data(s, opts).map((r) => r.decision);
const bad = (s) => assert.throws(() => data(s));
test("documented decisions", () =>
  eq(
    run(info.example).map((r) => r.decision),
    ["favors_B", "inconclusive"],
  ));
test("quoted CSV and BOM", () =>
  eq(readCSV('\ufeffx,y\r\n"a,b","c""d"', ["x"]), [{ x: "a,b", y: 'c"d' }]));
test("avoid spreadsheet formulas", () =>
  eq(csv([{ a: "=1+1" }]).includes("'=1+1"), true));
test("reject truncated rows and malformed quotes", () => {
  for (const s of ["x,y\na", 'x\n"a', "x,X\na,b"])
    assert.throws(() => readCSV(s, []));
});
test("CLI JSON matches the browser engine", () =>
  eq(
    JSON.parse(
      require("node:child_process").execFileSync(process.execPath, [
        "cli.cjs",
        "example.csv",
        "--json",
      ]),
    ),
    run(info.example),
  ));
test("zero baseline", async () => {
  eq(data("x,A,100,0\nx,B,100,50")[0].relative_lift_pct, null);
});
test("known interval", async () => {
  const r = run(info.example)[0];
  assert.ok(
    Math.abs(r.low_95_pp - 2.7) < 0.1 && Math.abs(r.high_95_pp - 7.35) < 0.1,
  );
});
test("practical threshold", async () => {
  eq(run(info.example, { min_lift_pp: 5 })[0].decision, "inconclusive");
});
test("duplicate variant", async () => {
  bad("x,A,10,0\nx,A,10,1");
});
