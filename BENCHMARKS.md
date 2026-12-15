# Historical GhostType 3.1 benchmarks on GNOME 51.2

These measurements were taken on December 14, 2026, with GJS 1.90.2 on the development machine. Latencies are in microseconds. Each cell reports the median of seven runs with alternating version order. The 95th percentile (p95) excludes the slowest 5% of requests.

| Workload | v3 median | v3.1 median | Median speedup | v3 p95 | v3.1 p95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 510 original round trips | 371 | 148 | 2.51× | 1,247 | 366 |
| 2,040 distinct round trips | 290 | 104 | 2.79× | 803 | 220 |
| 510 empty round trips | 127 | 53 | 2.40× | 181 | 85 |
| Computation only, first 510 requests | 152 | 37 | 4.11× | 824 | 196 |
| Computation only, 2,040 distinct requests | 95 | 20 | 4.75× | 394 | 86 |
| Computation only, 510 warm replays | 115 | 12 | 9.58× | 559 | 43 |

The original workload repeats 17 prefixes 30 times. The 2,040 distinct inputs come from the bundled corpus. No typing history was used. Prefix indexing and ranking preparation increased median worker startup from 417 to 516 ms.

A 10× speedup on the original workload would require 37.1 µs per round trip. An empty exchange alone took 53 µs on this machine. Scheduling and system load affect that cost. Near-10× computation speedups therefore translate into smaller end-to-end gains. Measurements exclude the 90 ms display delay and screen rendering.

Seven additional runs paired the v3 client with the 3.1 engine. Median latency was 172 µs and p95 was 370 µs. This simulates GNOME keeping the extension in memory when only the worker restarts. These runs were separate from the alternating full-version comparison.

All 28,337 calls returned identical completions, corrections, or silent responses. GTK 3 and GTK 4 integration tests, the isolated GNOME upgrade, and communication tests passed.

The [contributing guide](CONTRIBUTING.md#performance) describes the workloads. These measurements predate the first GitHub release. The repository excludes local development archives for v3 and v3.1.
