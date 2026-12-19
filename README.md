"# Sentinel Gateway"
## Benchmarks: Hardcoded Data vs. Real MongoDB

All requests are routed through the **API Gateway** (`localhost:3000`) to `orders-service` (`localhost:4002`), which runs with `maxPoolSize: 20` against a MongoDB database seeded with **200 users** and **2,000 orders**. The Gateway enforces a **2,000 ms Axios timeout**.

### Comparison

| Metric | Hardcoded Baseline (`-c 500`, `-d 10`) | Real MongoDB (`-c 100`, `-d 10`) | Impact |
| :--- | :---: | :---: | :--- |
| **Target Endpoint** | `/api/orders` (RAM array) | `/api/orders?status=PENDING` | Filtered DB scan |
| **Avg Throughput** | `1,867.9 req/sec` | `50 req/sec` | ~37× slower (~97.3% drop) |
| **Median Latency (p50)** | `232 ms` | `1,978 ms` | ~8.5× slower |
| **Tail Latency (p99 / Max)** | `667 ms` / `738 ms` | `2,104 ms` / `2,106 ms` | Hit 2s Gateway timeout |
| **Error Rate** | `0%` (`0` errors) | `15.6%` (`78` / `500` completed) | `504` timeouts triggered |
| **Avg Response Size** | ~`0.5 KB` | ~`8.9 KB` (`4.43 MB` / `500`) | 50 full order docs |

> **Test command (Phase 3):**
> ```powershell
> npx --yes autocannon -c 100 -d 10 "http://localhost:3000/api/orders?status=PENDING"
> ```

### Key Findings

- **Degradation under load, not a crash:** Neither Node.js nor MongoDB went down during the stress test. All services stayed live throughout—`422` requests succeeded (`2xx`), `78` timed out at the Gateway (`non 2xx`), and `100` were still in-flight when the 10-second test stopped (`600` total sent).
- **Gateway timeout pinned tail latency:** The `97.5%` (`2,102 ms`), `99%` (`2,104 ms`), and `Max` (`2,106 ms`) latencies all flattened right above the Gateway's `2,000 ms` Axios timeout (plus ~`100 ms` of queue overhead).
- **Why throughput dropped ~37×:**
  - **Connection pool queueing:** With `100` concurrent clients sharing `maxPoolSize: 20`, up to `80` requests wait in line per wave.
  - **Two unindexed queries per request:** `GET /orders` executes both `find().sort({ createdAt: -1 }).limit(50)` and `countDocuments()` across `2,000` unindexed documents—pushing **~100 DB ops/sec** (`50 req/sec × 2 queries`). On a MongoDB Atlas Free (`M0`) cluster, `100 ops/sec` is also the tier throughput ceiling, causing throttling stalls.
  - **Payload & network overhead:** Returning 50 full JSON order documents (~`8.9 KB`/response) adds serialization and network transfer cost compared to the hardcoded array.
- **Hidden risk (motivation for Phases 4 & 5):** When the Gateway times out at `2,000 ms` and drops the client, `orders-service` and MongoDB still finish running those orphaned queries in the background. Sustained traffic would pile up memory and turn latency degradation into a real outage—which directly motivates adding a **Redis Rate Limiter (Phase 4)** and a **Circuit Breaker (Phase 5)**.

<details>
<summary>Raw Phase 3 <code>autocannon</code> Output</summary>

```text
┌─────────┬─────────┬─────────┬─────────┬─────────┬────────────┬───────────┬─────────┐
│ Stat    │ 2.5%    │ 50%     │ 97.5%   │ 99%     │ Avg        │ Stdev     │ Max     │
├─────────┼─────────┼─────────┼─────────┼─────────┼────────────┼───────────┼─────────┤
│ Latency │ 1127 ms │ 1978 ms │ 2102 ms │ 2104 ms │ 1821.35 ms │ 313.03 ms │ 2106 ms │
└─────────┴─────────┴─────────┴─────────┴─────────┴────────────┴───────────┴─────────┘
┌───────────┬─────┬──────┬────────┬─────────┬────────┬────────┬─────────┐
│ Stat      │ 1%  │ 2.5% │ 50%    │ 97.5%   │ Avg    │ Stdev  │ Min     │
├───────────┼─────┼──────┼────────┼─────────┼────────┼────────┼─────────┤
│ Req/Sec   │ 0   │ 0    │ 25     │ 100     │ 50     │ 35.72  │ 13      │
├───────────┼─────┼──────┼────────┼─────────┼────────┼────────┼─────────┤
│ Bytes/Sec │ 0 B │ 0 B  │ 136 kB │ 1.02 MB │ 443 kB │ 419 kB │ 5.02 kB │
└───────────┴─────┴──────┴────────┴─────────┴────────┴────────┴─────────┘

Req/Bytes counts sampled once per second.
# of samples: 10

422 2xx responses, 78 non 2xx responses
600 requests in 10.1s, 4.43 MB read
```

</details>