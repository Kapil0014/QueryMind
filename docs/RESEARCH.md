# A question you can audit

A store manager asks which five products earned the most revenue last month. QueryMind makes the chosen dates, metric, filters and SQL visible alongside the answer.

## What the user can change

Ask “Now by channel” to keep the period and metric. Ask “Only North” to narrow the result. Use the table to inspect order counts, or export the current results as CSV.

## What “last month” means

The date anchor is the most recent order in the current dataset. December is incomplete, so the example selects November. A query tied to the computer clock would give a different answer.

### Scope of this release

The browser demo uses a trained classifier and rules. The source package includes a local generative planner. Both use the same retail schema. The demo contains 2,400 simulated single-product orders.

# What research changed

The design narrows the problem to a retail vocabulary that can be tested. The references on page 5 link to the original papers, benchmark sites and implementation guidance.

## Schema scope   [1, 2]

Spider 2.0 examines complex enterprise workflows. BIRD highlights messy values and efficiency. This release uses a documented import contract with exact filter matching. A general database connector would need schema discovery, permissions and additional tests.

## Ambiguous questions   [3]

AmbiQT examines questions with multiple plausible interpretations. “Top products” might mean units, revenue or profit. The offline planner requests a metric. The user can also fill in an explicit plan through the query builder.

## Planning and correction   [4, 5]

DIN-SQL investigates decomposition and correction. QueryMind separates intent, plan validation, compilation and execution. The optional model gets a single repair opportunity for invalid structure. A valid but wrong interpretation is still possible.

## Measuring correctness   [6]

Different SQL can return the same correct answer. Compare the result rows to a separately implemented calculation. Repeat on multiple fixtures because a coincidence on one dataset can mask a mistake.

## Controlling the database boundary   [7, 8]

Allowed columns and aggregate expressions live in application code. Filter values are bound parameters. Model output cannot specify a database host, table, raw statement or arbitrary function. The browser holds the uploaded rows.

# From language to SQLite

Both planning paths end at one compiler. A generated plan determines what to request. The browser owns the permitted operations and executes them in memory.

## Offline mode   /   train.py and web/engine.js

A class-balanced logistic regression trained on 72 short examples selects one of seven metrics. Rules identify grouping, filters, dates and ranking. This small vocabulary works best with direct questions.

## Local GenAI mode   /   server.py   [9, 10]

FastAPI requests a JSON decision from Ollama. The model can ask for a calendar or definition lookup, answer with a plan or seek clarification. At most one lookup and one repair are available in three model calls.

~~~sql
SELECT p.product AS label,
       ROUND(SUM(o.revenue_paise) / 100.0, 2) AS value,
       COUNT(*) AS records
FROM orders AS o
JOIN products AS p ON p.id = o.product_id
WHERE o.date LIKE ?
GROUP BY 1
ORDER BY value DESC, label ASC
LIMIT ?
~~~
Bound parameters: ["2025-11-%",5]

## Execution boundary   [11, 12]

The browser loads the orders and products tables and enables SQLite query-only mode. It checks dimensions, filter membership and limits before compilation. This is a local demo. Shared business databases would require access checks enforced on the server.

# What passed and what failed

The offline planner was tested on three synthetic datasets of 2,400 orders each. The same questions were repeated with seeds 17, 38 and 94. Results below are per dataset.

Per seed: 40/40 development matches, 15/20 additional matches, 20/20 unsupported requests rejected.

## How to interpret the numbers

The first development run matched 37 of 40. Three rule changes brought this to 40. On 20 additional author-written questions, five were declined. The 75% figure is limited to these phrasings, this generator and this schema.

## Example failure

“How many orders did we receive in September 2025?” was rejected because “receive” was unfamiliar. “Orders in September 2025” is supported. A useful next test would include questions from people who have never seen the grammar.

## Verification and limits

The evaluator compares group labels, ordering, rounded values and counts against raw-row calculations. Other checks exercise date rollover, zero revenue, invalid plans, bindings and read-only mode. Nine gateway tests used mocked model responses where applicable.

### Keep these scores separate

No live Ollama inference or public benchmark score was measured. The interface passed a simulated DOM test. A visual browser review and Docker build remain unverified. Run npm run llm locally to measure generation on the second question set.

# Build, verify and extend

Extract the ZIP first. Start with web/index.html. Run the local API only when you want to test generation. The README lists commands for Windows, macOS and Linux.

## Priority 1   /   Reproduce both planning paths

Run npm test and the Python API tests. Start the native Ollama and FastAPI services. Compare rejected questions, incorrect rows and latency with the offline baseline. Keep the same fixtures and score both modes separately.

## Priority 2   /   Get evidence beyond the demo

Collect unseen questions before changing the rules again. Add a schema with multiple items per order. Check average order value and unique customers for double counting. Document any loss in accuracy.

1. [Spider 2.0 · Enterprise Text-to-SQL workflows](https://spider2-sql.github.io/)

2. [BIRD · Database values and query efficiency](https://bird-bench.github.io/)

3. [Bhaskar et al. · Benchmarking Text-to-SQL under ambiguity](https://arxiv.org/abs/2310.13659)

4. [Pourreza and Rafiei · DIN-SQL decomposition and self-correction](https://arxiv.org/abs/2304.11015)

5. [Anthropic · Building effective agents](https://www.anthropic.com/research/building-effective-agents)

6. [Zhong, Yu and Klein · Semantic evaluation with distilled test suites](https://aclanthology.org/2020.emnlp-main.29/)

7. [OWASP · SQL injection prevention](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html)

8. [OWASP · LLM prompt injection prevention](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html)

9. [Ollama · JSON schema and generation API](https://docs.ollama.com/api/generate)

10. [Ollama · Qwen2.5 3B model listing](https://ollama.com/library/qwen2.5:3b)

11. [sql.js · In-browser SQLite](https://sql.js.org/)

12. [SQLite · PRAGMA query_only](https://www.sqlite.org/pragma.html#pragma_query_only)

13. [OWASP · Spreadsheet formula risks in CSV exports](https://owasp.org/www-community/attacks/CSV_Injection)
