# Football Time Prediction Engine v1.1
## Phase 1 — v1.0 Audit and Multi-League Data Schema

**Status:** Design / audit only. No production prediction code or user records changed.  
**Base:** `main` at the time of audit.  
**Scope:** Premier League, La Liga, Serie A, Bundesliga, Ligue 1, and J League.  
**Compatibility rule:** Preserve v1.0 prediction snapshots and existing Local Storage records.

---

## 1. Executive summary

The current engine is a deterministic 1X2 calculator with two calculation paths:

1. A generic calculator based on Elo, goals-for/goals-against averages, a league-goals input, and a neutral context vector.
2. A J League path using a hard-coded 2026 team table, season results, last-five form, and a manually encoded adjustment field.

The current app automatically creates engine predictions only for fixtures whose league label contains `J1 League`. Other leagues can appear in the fixture database, but they are not yet backed by a complete league-specific automatic prediction pipeline.

v1.1 should introduce a common data contract and league-neutral calculation pipeline, while retaining v1.0 as an immutable comparison baseline.

## 2. v1.0 code and data audit

### 2.1 Engine modules observed

| Area | Current implementation | Audit finding |
|---|---|---|
| Elo | Logistic expected score converted to 1X2 with a heuristic draw rate | Home advantage is a fixed 65 Elo points in the generic calculator |
| Goals model | Independent Poisson distribution from GF/GA averages | No explicit xG input; league goal rate is supplied as one scalar |
| Context | Neutral 1/3, 1/3, 1/3 in generic calculate; J1-specific proxy in J1 path | No general structured context model |
| Team form | J1 last-five W/D/L string only | Not available in generic calculation; no home/away split |
| Player availability | J1 adjustment values are manually embedded in team data | No player-level identity, minutes, role, replacement or source evidence |
| Confidence | Agreement, probability margin and a supplied data-quality scalar | Heuristic; not calibrated against historical outcomes |
| Factors | Top factors are generated from a few input differences | Not a validated feature-attribution method |
| Versioning | Engine returns modelVersion 1.0.2 | Keep snapshots and version strings immutable |
| Sources | J1 source text is embedded in result metadata | No normalized source registry or per-field provenance |

### 2.2 App integration observed

- Fixture, record and notification state are persisted in browser Local Storage.
- Automatic prediction creation is currently restricted to J1 League fixtures.
- Prediction snapshots are stored on fixture records and copied into prediction records.
- Existing records are used to compare predictions with entered/known final scores.
- The current app has no confirmed live data-provider integration in this code path.
- Therefore, v1.1 must not label data as live or verified unless a provider/import process supplies provenance and timestamps.

### 2.3 Known limitations and risks

1. **Coverage gap:** only J1 has a hard-coded league dataset and automatic fixture prediction path.
2. **Static data risk:** the J1 table is a dated snapshot, not a continuously refreshed source.
3. **Feature gap:** no xG, shot quality, opponent-adjusted form, split home/away form, confirmed lineup, or structured schedule congestion in the generic engine.
4. **Context proxy risk:** the J1 `adjust` field combines team news/context into a single manually encoded number. It is not a measured player impact value.
5. **Confidence risk:** confidence score thresholds and weights are heuristic. They must not be presented as calibrated probability or proven accuracy.
6. **Data leakage risk:** historical testing must only use information available before each historical kickoff.
7. **Persistence risk:** app records live in Local Storage. New schema fields must be additive and must not overwrite or reinterpret historical v1.0 snapshots.
8. **Small sample risk:** early accuracy percentages from a small number of fixtures are descriptive only, not proof of general performance.

### 2.4 Baseline behaviour to freeze

- Preserve v1.0.2 output fields and existing snapshots.
- Preserve original pick, probabilities, confidence, model version, inputs, factors and creation timestamp.
- Never recalculate a historical prediction in place.
- Do not replace a missing value with a fabricated statistic. Use explicit missingness and a documented neutral fallback only where the model design permits it.
- Do not silently treat a predicted draw as a team win or vice versa. Evaluation outcome classes are home, draw and away.

---

## 3. v1.1 canonical data contract

Use stable IDs, ISO-8601 timestamps with timezone offsets, explicit units, and provenance. Store raw source values separately from derived model features.

### 3.1 League

| Field | Type | Required | Description |
|---|---|---:|---|
| leagueId | string | Yes | Stable key, e.g. `ENG-PL`, `ESP-LL`, `ITA-SA`, `GER-BL`, `FRA-L1`, `JPN-J1` |
| name | string | Yes | Display name |
| countryCode | string | Yes | ISO 3166-1 alpha-2 |
| seasonId | string | Yes | Season key, e.g. `2026-27` |
| competitionFormat | enum | Yes | `league` initially |
| averageGoalsPerTeam | number/null | No | Season-specific average; never use a global league average across competitions |
| dataAsOf | datetime/null | No | Latest verified update timestamp |

### 3.2 Team

| Field | Type | Required | Description |
|---|---|---:|---|
| teamId | string | Yes | Stable internal ID, not display name |
| leagueId | string | Yes | Competition membership |
| seasonId | string | Yes | Season membership |
| name | string | Yes | Canonical display name |
| aliases | string[] | No | Source/provider name variants |
| countryCode | string | No | Team country |
| homeVenueId | string/null | No | Venue identity |
| activeFrom / activeTo | date/null | No | Membership validity interval |

### 3.3 Fixture

| Field | Type | Required | Description |
|---|---|---:|---|
| fixtureId | string | Yes | Stable fixture ID |
| providerFixtureId | string/null | No | Provider-specific ID |
| leagueId / seasonId | string | Yes | Competition and season |
| homeTeamId / awayTeamId | string | Yes | Stable team references |
| kickoffAt | datetime | Yes | ISO-8601 with timezone |
| status | enum | Yes | scheduled, live, finished, postponed, cancelled |
| venueId | string/null | No | Venue reference |
| round | string/number/null | No | Matchday / round |
| result.homeGoals / awayGoals | integer/null | No | Final score, only after verified completion |
| resultVerifiedAt | datetime/null | No | Verification timestamp |

### 3.4 Team match statistics

Store one row per team per fixture. Keep units and source metadata explicit.

| Field | Type | Required | Description |
|---|---|---:|---|
| fixtureId / teamId | string | Yes | Composite identity |
| isHome | boolean | Yes | Home/away designation |
| goalsFor / goalsAgainst | integer/null | No | Actual goals |
| xGFor / xGAgainst | number/null | No | Expected goals, provider-defined |
| shots / shotsOnTarget | integer/null | No | Shot counts |
| bigChancesFor | number/null | No | Only if consistently defined by source |
| possessionPct | number/null | No | 0–100 |
| restDaysBefore | number/null | No | Derived from prior finished fixture |
| statsStatus | enum | Yes | verified, provisional, missing |
| sourceRefs | string[] | Yes | Provenance references |

Do not combine xG values from different providers without a documented normalization/compatibility assessment.

### 3.5 Team form features

Derived only from fixtures completed before the target kickoff.

- Overall last N matches: points, W/D/L, goals for/against, xG for/against when available.
- Home-only recent form for the home team.
- Away-only recent form for the away team.
- Opponent-strength-adjusted form.
- Recency weights and form window must be configurable and recorded in the prediction snapshot.
- Exclude the target fixture and all future fixtures.

### 3.6 Player availability and impact

| Field | Type | Required | Description |
|---|---|---:|---|
| playerId | string | Yes | Stable player identity |
| teamId | string | Yes | Current team |
| fixtureId | string | Yes | Fixture the report applies to |
| availability | enum | Yes | available, doubtful, unavailable, suspended, unknown |
| expectedMinutes | number/null | No | Estimated minutes, not a certainty |
| role / position | string/null | No | Normalized football role |
| importanceMetric | number/null | No | Must name its method and scale |
| replacementPlayerId | string/null | No | Expected replacement if known |
| evidenceStatus | enum | Yes | confirmed, reported, inferred, unknown |
| sourceRefs | string[] | Yes | Evidence references |
| observedAt | datetime | Yes | When this status was known |

Do not apply a numeric player impact unless the metric has a documented method and backtest. Unknown availability is not the same as available.

### 3.7 Match context

Potential features include venue advantage, rest days, travel distance, schedule congestion, neutral venue, weather, and managerial change. Each feature must include value, unit, observedAt, source reference, and confidence/status. Weather and lineup features must be omitted when no trustworthy pre-match data exists.

### 3.8 Source registry and provenance

Every imported or manually entered source item should record:

- sourceId, providerName, sourceType, sourceUrl or importBatchId
- retrievedAt, publishedAt (when known), coverage period
- reliability tier and verification status
- license/usage note where applicable
- fields supported by the source

A source timestamp must be earlier than the prediction cutoff to be eligible for historical backtesting.

### 3.9 Prediction snapshot (immutable)

| Field | Type | Required | Description |
|---|---|---:|---|
| predictionId | string | Yes | Unique prediction record |
| fixtureId | string | Yes | Target fixture |
| modelVersion | string | Yes | e.g. 1.1.0 |
| predictedAt | datetime | Yes | Prediction creation time |
| cutoffAt | datetime | Yes | Latest eligible information timestamp |
| probabilities.home/draw/away | number | Yes | Sum to 1 (or 100 in UI) |
| expectedGoals.home/away | number/null | No | Model output |
| selectedOutcome | enum | Yes | home, draw, away |
| confidence.score | number/null | No | Separate heuristic/calibrated score |
| confidence.level | enum | Yes | low, medium, high |
| confidence.methodVersion | string | Yes | Versioned confidence logic |
| components | object | Yes | Component probabilities and weights |
| featureSnapshot | object | Yes | Exact inputs/features used |
| missingData | string[] | Yes | Explicit missing features |
| sourceRefs | string[] | Yes | Sources used |
| dataQuality | object | Yes | Per-feature and aggregate quality |
| explanation | object | No | Human-readable factors and limitations |

The existing v1.0 `enginePrediction` and `engineSnapshot` remain readable and unchanged. A migration may add a new wrapper or parallel v1.1 snapshot, but must not rewrite the old object.

### 3.10 Evaluation record

Store actual result separately from prediction:

- predictionId, fixtureId, actualOutcome, finalScore
- evaluatedAt, resultSourceRefs, resultVerificationStatus
- accuracyCorrect (boolean)
- brierScore, logLoss, rankedProbabilityScore (RPS)
- confidenceBucket and calibrationBucket
- evaluationVersion

Do not evaluate postponed, cancelled, abandoned or unverified fixtures as ordinary completed results. Document any special handling.

---

## 4. Model architecture proposal — not yet production weights

v1.1 should be modular and return each component probability independently:

1. Elo strength and home advantage.
2. Goals model using team attack/defence rates and xG when compatible data exists.
3. Overall and venue-split form, opponent adjusted.
4. Match context such as rest and travel.
5. Player availability impact only when supported by validated evidence.

The final blend weights must be selected using chronological backtesting, not chosen because they appear intuitively balanced. Keep per-league parameters where evidence supports them, with shrinkage toward shared defaults when league samples are small.

Do not assume all five European leagues and J1 share the same goal distribution, draw rate, xG provider definitions, or home advantage.

## 5. Confidence v1.1 plan

Retain the existing Low / Medium / High interface and the v1.0 confidence fields for old records.

For new predictions, separate:

- **Data quality:** coverage, recency, source reliability and missingness.
- **Model agreement:** disagreement between component distributions.
- **Probability separation:** gap between the top two outcomes.
- **Historical calibration:** observed outcome frequency for predictions in the relevant confidence/probability bucket.

A confidence score must not be described as a probability of winning. Calibrate it on out-of-sample historical predictions and publish sample size per bucket. If the bucket has too few cases, show a provisional/insufficient-sample state rather than implying calibration.

## 6. Backtesting protocol

1. Build chronological fixture/result history for each league.
2. For each historical fixture, freeze a cutoff before kickoff.
3. Construct features only from data available by that cutoff.
4. Generate v1.0 and v1.1 predictions for the same eligible fixtures.
5. Evaluate home/draw/away probabilities with Accuracy, multiclass Brier Score, Log Loss and RPS.
6. Report aggregate and per-league results, sample size, missing-data coverage and confidence calibration.
7. Use rolling/expanding walk-forward validation and a final untouched holdout period.
8. Compare confidence calibration separately from outcome accuracy.
9. Record all model/data versions and random seeds if any stochastic procedure is introduced.

No v1.1 promotion based on a tiny sample or one league only. A promotion decision requires stable improvement across multiple time periods and no material regression in a league without an explicit accepted trade-off.

## 7. Phase 1 acceptance checklist

- [x] Inspect current engine source and app integration.
- [x] Identify current J1-only automatic prediction path.
- [x] Identify heuristic confidence limitations.
- [x] Define normalized six-league data contract.
- [x] Define immutable prediction snapshot and evaluation record.
- [x] Define no-data-fabrication and no-lookahead rules.
- [ ] Inventory actual historical data sources and their coverage/licensing.
- [ ] Validate team/fixture identity mapping for all six leagues.
- [ ] Create a representative, source-backed historical test dataset.

## 8. Next phase

Phase 2 should inventory and validate candidate sources for fixtures, results, team statistics, xG and player availability. Do not implement v1.1 weights or populate missing league datasets until coverage, timestamps, provider definitions and licensing are understood.

Suggested implementation sequence after source validation:

1. Add schema validators and stable league/team/fixture IDs.
2. Add source-aware import adapters.
3. Add feature builders with strict as-of cutoff.
4. Add v1.1 model components behind a feature flag.
5. Add evaluation harness and comparison reports.
6. Integrate only after the acceptance gates pass.
