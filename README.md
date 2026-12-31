# Lift Window

Compare two campaign variants with an absolute effect, relative lift and a 95% interval for the difference.

**[Download the offline app](https://github.com/rhfardin/lift-window/releases/latest/download/lift-window.html)** · [Sample CSV](example.csv) · [Other email tools](https://github.com/rhfardin/open-source-projects)

Open the downloaded HTML file in a modern desktop browser and select **Load example**. You can also clone the repository and open `index.html` alongside its scripts. No account, server or package installation required.

## Try the example

```csv
experiment,variant,delivered,converted
subject,A,1000,50
subject,B,1000,100
cta,A,150,12
cta,B,150,13
```

The first result is **favors_B**. Use independent randomized groups with one binary outcome per unit. Decide the sample size and metric before reading results.

## Read the report

Each experiment needs one A row and one B row. Difference is B minus A in percentage points. Relative lift is blank for a zero baseline. A variant is favored only when the whole interval clears the chosen practical difference in its direction.

Uses [Newcombe’s two-proportion method](https://doi.org/10.1002/(SICI)1097-0258(19980430)17:8%3C873::AID-SIM779%3E3.0.CO;2-I) with uncorrected Wilson bounds. The interval is approximate and per comparison. Repeated looks, clustered users, multiple comparisons and biased delivery can invalidate interpretation. Use randomized totals as denominators for an intention-to-treat comparison.

## Automate a run

Use Node.js 22 or later. The command reads a UTF-8 CSV file or `-` for standard input. Results go to standard output. Invalid input exits with code 2. Review decisions are data and exit successfully.

```sh
node cli.cjs example.csv > report.csv
node cli.cjs --demo --json
node --test
```

Options and defaults

- `min_lift_pp=0` for minimum effect in percentage points

Use comma-separated UTF-8 text with unique headers. Surround cells containing commas or line breaks with double quotes and double any quotes within them. Outer whitespace is trimmed. Browser imports are limited to 12 MB and preview 100 results. CSV downloads prefix formula-like text with an apostrophe. Use JSON for unescaped values.

Data stays in memory in the browser. Keep exports private. Work on copies and review decisions before changing a live campaign. This initial release has been tested with synthetic examples.

## Development

Edit `engine.js` for the shared calculation and `app.js` for the browser controls. Run `node build.cjs` to generate the standalone HTML. See [contribution guidelines](CONTRIBUTING.md). MIT licensed.
