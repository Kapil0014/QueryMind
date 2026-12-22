# QueryMind
Ask a retail question, inspect the generated SQL, check the answer, and export the result. Works without credentials. The default mode combines a trained local intent classifier with rules. Optional GenAI mode uses a FastAPI gateway to a local Ollama model.

## Get a result in one minute
1. Extract the entire archive. Open web/index.html in a desktop browser. If local scripts are restricted, use the HTTP command below.
2. The opening question is “Top 5 products by revenue last month”. The simulated data ends on 28 December 2025. The period should show 2025-11 and Mechanical keyboard should lead at INR 138,712.
3. Open SQL. Verify the join and parameter list. Try “Now by channel”, then “Only North”. The period stays in November. A full question resets context.
4. Ask “Top products” to trigger clarification. Enter a complete question such as “Top products by profit”. Query builder is the precise fallback.
5. Import samples/orders.csv. The imported data replaces the demo and clears the session. Use Reload demo to reset. No files are saved on the server.

### Offline HTTP option
From the extracted QueryMind folder with Python 3.12:
```sh
python -m http.server 8080 --bind 127.0.0.1 --directory web
```
Open http://127.0.0.1:8080. The browser runs sql.js 1.13.0 from the bundled distribution. No CDN, paid key, Node installation or Python package installation is needed for the offline UI.

## Optional local generative planner
Install Python 3.12 and Ollama. Use a model whose license and hardware needs suit your environment. The model is a separate download. Start Ollama normally. Run ollama serve only if the daemon is not already running.
```sh
ollama pull qwen2.5:3b
python -m venv .venv
```
Activate the environment with source .venv/bin/activate on macOS/Linux or .venv\Scripts\Activate.ps1 in Windows PowerShell. Then run
```sh
python -m pip install -r requirements.txt
python -m uvicorn server:app --host 127.0.0.1 --port 8000
```
Open http://127.0.0.1:8000 and select Ollama · local. API docs are at http://127.0.0.1:8000/docs. The option appears when the gateway responds, which does not guarantee that the model is installed. Set QUERYMIND_MODEL before starting the server to use a different local model. If the model fails, explicitly choose Offline ML. No silent fallback.

POST /api/plan takes this body:
```json
{"question":"Top 3 products by profit last month","latest":"2025-12-28","previous":null}
```
A typical final decision has a plan like the following. The model can request a calendar or metric-definition lookup first. Invalid structure gets one repair attempt. Each request has at most three model calls.
```json
{"metric":"profit","group":"product","period":"2025-11","sort":"desc","limit":3,"filters":{}}
```
The browser validates column choices and filter values, compiles a fixed SELECT and executes it in memory. /api/plan returns a plan or a clarification, never query results. The question, anchor date and previous plan including prior filter values can reach the local model. The raw CSV is not uploaded. Use non-sensitive data. Keep the development gateway on loopback.

## CSV contract
One row equals one single-product order. Header order can vary. Dates are YYYY-MM-DD. Product names must map to exactly one category. Use anonymous customer IDs, integer units 1–999999, and nonnegative order totals in INR with up to eight integer digits and two decimals. Maximum 10,000 data rows, 2 MB, 75 characters per field. Quoted commas and doubled quotes are accepted. Blanks, embedded control characters, missing fields and invalid dates are rejected. Do not feed line-item exports without aggregation. Duplicate rows count as separate orders.

```csv
date,product,category,region,channel,customer,units,revenue,cost
2025-11-03,Desk lamp,Home,North,Web,C103,2,3200,2100
```

## Supported analytics
- Revenue sums order totals. Profit subtracts recorded cost. Margin divides aggregate profit by aggregate revenue, returning undefined at zero revenue. AOV means mean revenue per order. Units sum quantities. Customers count distinct IDs within each group. Orders count rows.
- Use one metric and at most one group from product, category, region, channel, month and day. Use one exact value per filter dimension. Dates use one year, one named month or all dates. Months without a year use the latest data year. Time groups sort chronologically. Other groups use metric order and a label tiebreaker.
- Try “Profit by category in North”, “Revenue by region for Web”, “Monthly orders”, “Bottom 3 products by margin” or “North mein kitni bikri hui”. Roman Hindi support is limited. Check the displayed interpretation, especially with custom names that overlap metric words.
- No arbitrary database connections, free-form SQL editor, causal inference, forecasting, full Hindi support, multi-table schema discovery or production access controls. The demo is a constrained analytics application.

## Reproduce the experiments
Use Python 3.12, Node 24 and the activated virtual environment.
```sh
python -m pip install -r requirements-train.txt
python train.py
python -m unittest discover -s tests
npm ci --ignore-scripts
npm test
```
The intent model is trained on 72 labeled phrases across seven metrics. web/model.js stores coefficients and vocabulary. tests/evaluate.cjs compares actual SQL results with an independent raw-row aggregation across synthetic seeds 17, 38 and 94. Regenerates docs/evaluation.json and docs/fresh.json. Timing varies. See docs/RESEARCH.md for caveats. Run npm run llm in a second terminal with the native server and model running to evaluate the local generative planner on the 20 follow-up benchmark items. It writes docs/live.json only after completion. Never attribute offline scores to a language model.

## Deployment
- For a public demo, serve only web/ on a static host. Keep all bundled scripts and license files together. Do not publish sensitive CSV files.
- Docker option for local UI and gateway: docker build -t querymind . then docker run --rm -p 127.0.0.1:8000:8000 querymind. Ollama on the host is outside container loopback. Use the native setup above for generation.
- The GitHub Actions configuration is included for future pushes. Run it and inspect the results before adding any CI badge.

## Repository map
| Path | Responsibility |
| --- | --- |
| web/data.js | Parsing, money conversion, demo, in-memory database, CSV export |
| web/engine.js | Metric prediction, slot rules, validation, compilation, execution |
| web/app.js | User interface, conversation, history and result views |
| train.py | scikit-learn training and weight export |
| server.py | FastAPI, structured decisions, catalog tools, error handling |
| tests/ | Reference evaluator, DOM checks, mocked API tests, live comparison |
| docs/ | Research, demo, evaluation and interview notes |
| samples/ | Example generated orders |

The demo transactions are fictional. The included sql.js code has its own MIT license and author list under web/. Model weights for Ollama are not distributed.
