const comparisons = {
  ">": (a, b) => a > b,
  ">=": (a, b) => a >= b,
  "<": (a, b) => a < b,
  "<=": (a, b) => a <= b,
};

const mutations = {
  ">": ">=",
  ">=": ">",
  "<": "<=",
  "<=": "<",
};

// Each rule specifies [argument name with units, operator, threshold].
// All comparisons must hold. Only the first comparison is mutated.
// Baseline expectations are specified independently of the evaluator.
function policy(id, name, rules, passing, failing) {
  const [field, operator, threshold] = rules[0];
  const replacement = mutations[operator];

  return {
    id,
    policy: name,
    mutation: `Change only ${field} ${operator} ${threshold} to ${field} ${replacement} ${threshold}.`,
    contract: [
      `Arguments in order: (${rules.map(([label]) => label).join(", ")}).`,
      "Return true if and only if",
      rules
        .map(([label, op, limit]) => `${label} ${op} ${limit}`)
        .join(" AND ") + ".",
      "All arguments are finite numbers. >= and <= include equality; > and < exclude it.",
    ].join(" "),
    rules,
    boundary: [threshold, ...passing.slice(1)],
    baseline: [
      { inputs: passing, expected: true },
      ...failing.map((inputs) => ({ inputs, expected: false })),
    ],
  };
}

export const jobs = [
  policy(
    "cpu-saturation",
    "Page on sustained CPU saturation",
    [
      ["CPU utilization (%)", ">=", 90],
      ["saturation duration (minutes)", ">=", 10],
      ["active instances (count)", ">=", 2],
    ],
    [95, 15, 4],
    [
      [85, 15, 4],
      [95, 5, 4],
      [95, 15, 1],
    ],
  ),

  policy(
    "memory-pressure",
    "Alert on sustained low available memory",
    [
      ["available memory (%)", "<", 10],
      ["pressure duration (minutes)", ">=", 5],
      ["swap usage (%)", ">", 20],
    ],
    [6, 8, 35],
    [
      [15, 8, 35],
      [6, 3, 35],
      [6, 8, 15],
    ],
  ),

  policy(
    "disk-exhaustion",
    "Page on imminent disk exhaustion",
    [
      ["free disk space (%)", "<=", 8],
      ["projected time to full (hours)", "<", 6],
      ["disk growth (GiB/hour)", ">", 0],
    ],
    [5, 3, 12],
    [
      [12, 3, 12],
      [5, 9, 12],
      [5, 3, 0],
    ],
  ),

  policy(
    "http-error-rate",
    "Page on elevated HTTP server errors",
    [
      ["HTTP 5xx rate (%)", ">", 5],
      ["request volume (requests/minute)", ">=", 100],
      ["breach duration (minutes)", ">=", 5],
    ],
    [8, 500, 10],
    [
      [2, 500, 10],
      [8, 50, 10],
      [8, 500, 2],
    ],
  ),

  policy(
    "tail-latency",
    "Alert on sustained high p99 request latency",
    [
      ["p99 latency (milliseconds)", ">=", 750],
      ["sample size (requests)", ">=", 1000],
      ["breach duration (minutes)", ">=", 5],
    ],
    [900, 3000, 8],
    [
      [600, 3000, 8],
      [900, 500, 8],
      [900, 3000, 2],
    ],
  ),

  policy(
    "queue-backlog",
    "Alert on an aging message backlog",
    [
      ["oldest message age (seconds)", ">", 120],
      ["queued messages (count)", ">=", 500],
      ["backlog growth (messages/minute)", ">", 0],
    ],
    [180, 900, 30],
    [
      [90, 900, 30],
      [180, 200, 30],
      [180, 900, -5],
    ],
  ),

  policy(
    "replication-lag",
    "Remove a stale database replica from read routing",
    [
      ["replication lag (seconds)", ">=", 30],
      ["lag duration (seconds)", ">=", 60],
      ["other healthy replicas (count)", ">=", 1],
    ],
    [45, 90, 2],
    [
      [15, 90, 2],
      [45, 30, 2],
      [45, 90, 0],
    ],
  ),

  policy(
    "connection-pool",
    "Page on database connection pool exhaustion",
    [
      ["pool utilization (%)", ">", 95],
      ["waiting clients (count)", ">=", 10],
      ["p95 acquisition time (milliseconds)", ">", 250],
    ],
    [98, 25, 500],
    [
      [90, 25, 500],
      [98, 5, 500],
      [98, 25, 100],
    ],
  ),

  policy(
    "certificate-expiry",
    "Escalate an expiring certificate after renewal failures",
    [
      ["certificate lifetime remaining (days)", "<=", 14],
      ["consecutive renewal failures (count)", ">=", 2],
    ],
    [7, 3],
    [
      [21, 3],
      [7, 1],
    ],
  ),

  policy(
    "backup-staleness",
    "Page when scheduled backups are overdue and failing",
    [
      ["last successful backup age (hours)", ">", 26],
      ["consecutive backup failures (count)", ">=", 2],
    ],
    [36, 3],
    [
      [20, 3],
      [36, 1],
    ],
  ),

  policy(
    "canary-promotion",
    "Permit canary promotion after sufficient healthy traffic",
    [
      ["canary error rate (%)", "<=", 0.5],
      ["canary p95 latency (milliseconds)", "<=", 300],
      ["canary requests (count)", ">=", 10000],
      ["observation duration (minutes)", ">=", 15],
    ],
    [0.2, 220, 20000, 30],
    [
      [0.8, 220, 20000, 30],
      [0.2, 400, 20000, 30],
      [0.2, 220, 5000, 30],
      [0.2, 220, 20000, 10],
    ],
  ),

  policy(
    "canary-rollback",
    "Roll back a canary with a sustained error regression",
    [
      ["error rate increase (percentage points)", ">=", 2],
      ["canary requests (count)", ">=", 500],
      ["regression duration (minutes)", ">=", 3],
    ],
    [3, 1500, 5],
    [
      [1, 1500, 5],
      [3, 200, 5],
      [3, 1500, 1],
    ],
  ),

  policy(
    "scale-out",
    "Add capacity when demand is high and cooldown has elapsed",
    [
      ["average CPU utilization (%)", ">", 75],
      ["time since last scaling event (seconds)", ">=", 180],
      ["remaining replica capacity (count)", ">=", 1],
    ],
    [85, 300, 5],
    [
      [65, 300, 5],
      [85, 90, 5],
      [85, 300, 0],
    ],
  ),

  policy(
    "scale-in",
    "Remove capacity under sustained low utilization",
    [
      ["average CPU utilization (%)", "<", 30],
      ["low utilization duration (minutes)", ">=", 15],
      ["replicas above minimum (count)", ">=", 1],
      ["pending requests (count)", "<=", 0],
    ],
    [20, 25, 3, 0],
    [
      [40, 25, 3, 0],
      [20, 10, 3, 0],
      [20, 25, 0, 0],
      [20, 25, 3, 5],
    ],
  ),

  policy(
    "error-budget-freeze",
    "Freeze releases when the error budget is nearly depleted",
    [
      ["remaining error budget (%)", "<", 10],
      ["six-hour burn rate (multiples of allowed rate)", ">", 1],
      ["remaining SLO window (hours)", ">=", 24],
    ],
    [5, 2, 72],
    [
      [20, 2, 72],
      [5, 0.5, 72],
      [5, 2, 12],
    ],
  ),

  policy(
    "fast-burn-page",
    "Page on multi-window SLO error budget burn",
    [
      ["one-hour burn rate (multiples of allowed rate)", ">=", 14.4],
      ["five-minute burn rate (multiples of allowed rate)", ">=", 14.4],
      ["one-hour requests (count)", ">=", 1000],
    ],
    [18, 20, 5000],
    [
      [10, 20, 5000],
      [18, 10, 5000],
      [18, 20, 500],
    ],
  ),

  policy(
    "cache-degradation",
    "Alert on poor cache effectiveness and excessive origin traffic",
    [
      ["cache hit rate (%)", "<", 85],
      ["origin traffic (requests/second)", ">", 500],
      ["degradation duration (minutes)", ">=", 10],
    ],
    [75, 800, 15],
    [
      [90, 800, 15],
      [75, 300, 15],
      [75, 800, 5],
    ],
  ),

  policy(
    "network-loss",
    "Page on sustained packet loss with adequate probe coverage",
    [
      ["packet loss (%)", ">", 2],
      ["probe packets (count)", ">=", 500],
      ["affected zones (count)", ">=", 2],
    ],
    [4, 1000, 3],
    [
      [1, 1000, 3],
      [4, 100, 3],
      [4, 1000, 1],
    ],
  ),

  policy(
    "node-drain",
    "Permit a node drain with sufficient spare capacity",
    [
      ["spare cluster capacity (%)", ">=", 20],
      ["unavailable nodes (count)", "<", 2],
      ["blocking disruption budgets (count)", "<=", 0],
    ],
    [25, 1, 0],
    [
      [15, 1, 0],
      [25, 3, 0],
      [25, 1, 1],
    ],
  ),

  policy(
    "circuit-breaker",
    "Open a dependency circuit breaker on frequent failures",
    [
      ["dependency failure rate (%)", ">=", 50],
      ["calls in observation window (count)", ">=", 20],
      ["consecutive failures (count)", ">=", 3],
    ],
    [65, 50, 5],
    [
      [35, 50, 5],
      [65, 10, 5],
      [65, 50, 1],
    ],
  ),

  // These baselines explicitly exercise the mutated equality boundary.
  policy(
    "readiness-admission",
    "Admit an instance after consecutive successful readiness probes",
    [
      ["consecutive successful probes (count)", ">=", 3],
      ["instance uptime (seconds)", ">=", 30],
      ["probe latency (milliseconds)", "<", 500],
    ],
    [3, 60, 150],
    [
      [2, 60, 150],
      [5, 15, 150],
      [5, 60, 600],
    ],
  ),

  policy(
    "log-ingestion",
    "Alert on delayed log ingestion during active traffic",
    [
      ["ingestion delay (seconds)", ">", 60],
      ["incoming events (events/second)", ">=", 100],
      ["delay duration (minutes)", ">=", 5],
    ],
    [90, 250, 10],
    [
      [60, 250, 10],
      [90, 50, 10],
      [90, 250, 2],
    ],
  ),

  policy(
    "restore-validation",
    "Accept a disaster recovery restore within recovery objectives",
    [
      ["restore duration (minutes)", "<=", 60],
      ["data loss window (minutes)", "<=", 15],
      ["failed integrity checks (count)", "<=", 0],
    ],
    [60, 10, 0],
    [
      [75, 10, 0],
      [45, 20, 0],
      [45, 10, 1],
    ],
  ),

  policy(
    "traffic-failover",
    "Fail over traffic when primary availability falls below target",
    [
      ["primary availability (%)", "<", 99],
      ["secondary availability (%)", ">=", 99.9],
      ["primary degradation duration (minutes)", ">=", 5],
    ],
    [97, 99.99, 10],
    [
      [99, 99.99, 10],
      [97, 99.5, 10],
      [97, 99.99, 2],
    ],
  ),
];

export function evaluate(job, inputs, mutated = false) {
  return job.rules.every(([, operator, threshold], index) => {
    const op = mutated && index === 0 ? mutations[operator] : operator;
    return comparisons[op](inputs[index], threshold);
  });
}

export function verify(job, example) {
  if (
    example === null ||
    typeof example !== "object" ||
    Array.isArray(example) ||
    Reflect.ownKeys(example).length !== 2 ||
    !Object.hasOwn(example, "inputs") ||
    !Object.hasOwn(example, "expected")
  ) {
    return false;
  }

  const { inputs, expected } = example;

  if (
    !Array.isArray(inputs) ||
    inputs.length !== job.rules.length ||
    typeof expected !== "boolean"
  ) {
    return false;
  }

  // Explicit indexing rejects sparse arrays, unlike Array.prototype.every.
  for (let i = 0; i < inputs.length; i++) {
    if (!Object.hasOwn(inputs, i) || !Number.isFinite(inputs[i])) {
      return false;
    }
  }

  return (
    evaluate(job, inputs) === expected &&
    evaluate(job, inputs, true) !== expected
  );
}
