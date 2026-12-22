# How to present QueryMind

## 90-second walkthrough
- 0–15 s. “An analyst wants the five highest-revenue products for the previous month. My data ends in December, so the app should query November.” Run the default question.
- 15–35 s. Open SQL. Point out the product foreign key, single-order grain, equality filters, date prefix, deterministic tiebreaker and bound limit.
- 35–50 s. Ask “Now by channel” and “Only North”. Show exactly which fields were carried forward. Show the table.
- 50–70 s. Ask “Top products”. Explain why there is no universally correct ranking metric. Pick units in Query builder and compare.
- 70–90 s. Show docs/fresh.json. Explain a failed paraphrase and the cost of changing rules after seeing a benchmark. If you have actually run the model, show a separate trace from docs/live.json.

## Questions worth rehearsing
1. Why predict a plan instead of SQL? A plan has a small set of permitted actions. It restricts the analytic space and lets the compiler own every identifier. A valid plan can still select the wrong metric.
2. Why is last month anchored to the dataset? Otherwise a historical export often returns nothing. In a production product users should see and choose the anchor, timezone and fiscal calendar.
3. How is margin computed? Two orders of 100 and 900 with profits 50 and 90 yield 14% combined margin. Averaging 50% and 10% would give 30%, which overweights the small order.
4. What breaks if one order has three items? Row count and average order value become incorrect. Model order headers, order lines and returns separately. Test for duplicate measures after each join.
5. What is the model learning? A linear mapping from token presence to seven metric scores. The rules supply dimensions, time, filters and limits. Vocabulary overlap is a weakness. There is no calibrated probability of correctness.
6. Why several databases? Different queries can coincidentally agree on one fixture. Three seeds reduce that risk. They still use one schema and one generator.
7. What makes the agent bounded? It chooses whether to ask for a definition or calendar lookup, clarify or emit a plan. Only one lookup and one repair are allowed, and no model tool directly accesses a database.
8. How would you deploy for multiple tenants? Implement authenticated data-source selection, server-owned policy checks, separate tenant roles, views, row controls, statement timeouts, quotas, redacted audit trails and isolation tests before allowing any business connection.
9. What is your ownership? Describe precisely what was AI-assisted. Run every experiment, build a personal extension and be prepared to explain its code.

## Suggested portfolio wording after reproducing the work
Built a retail analytics prototype that turns natural-language questions into parameterized SQLite queries. Compared results with independent aggregations on three synthetic datasets, matching 15 of 20 additional phrasings on each dataset.

## Seven days to make it your own
1. Run both interfaces and trace one request through every module.
2. Add a customer segment to your own anonymized fixture and update the CSV contract.
3. Add the new group to the compiler, plan type, tests and UI.
4. Collect 30 questions from classmates before making more changes. Lock the expected results.
5. Run the Ollama comparison and record the model tag, hardware, latency, wrong answers and refusals.
6. Add a second test database with edge cases. Write a short failure analysis and record a screen demo.
7. Publish only reviewed files, verify the live link in a signed-out window and rehearse cross-questions.
