# Football Time — Prediction Engine v1.0

Status: SPEC LOCKED / implementation preparation  
Target repository: `bazaku22/Project-Football-time`  
Target app: Football Ace (GitHub Pages, current single-page HTML/JS prototype)  
Model version: `1.0.0`

## 1. Locked product requirements

- Prediction type: 1X2 (home win / draw / away win).
- Architecture: hybrid ensemble using Elo, Poisson/expected goals, and contextual analysis.
- Initial blend weights: Elo 35%, Poisson 50%, Context 15%. These are provisional engineering defaults, not validated performance claims.
- Form window: configurable. No match count is locked. Until configured or enough valid form data is available, the form feature is marked unavailable and is not fabricated; the engine continues with available components and lowers data completeness/confidence.
- Missing player availability: use a neutral/league-peer baseline impact (not assume fit or injured), record the imputation and show a missing-data warning.
- Prediction timing: one immutable pre-match prediction per match/model run. No automatic in-play update in v1.0.
- UI: show 3–5 most influential, evidence-backed factors, 1X2 probabilities summing to 100%, data completeness, confidence, and missing-data notices.
- Evaluation: store actual result separately; calculate accuracy, multiclass Brier score, and log loss.
- Versioning: every prediction stores model version, configuration version, input snapshot, timestamps, and source/freshness metadata.

## 2. Architecture

1. Match adapter: reads existing Football Time match records by their existing `match_id`; does not create duplicate fixtures.
2. Data normalizer: validates types, units, team identity, timestamps, and missing values.
3. Feature builder: builds form, home/away, attack/defence, Elo, player availability, rest/travel, H2H, and tactical features where available.
4. Model components:
   - Elo component: converts rating difference and home advantage into a 1X2 probability distribution.
   - Poisson component: estimates home/away goal rates and derives 1X2 probabilities from scoreline probabilities.
   - Context component: derives a conservative 1X2 distribution from verified context features only. It must not double-count home advantage already included in Elo/goal rates.
5. Ensemble: combines component probability distributions using 0.35 / 0.50 / 0.15, renormalizes, then applies calibration only when a validated calibration artifact is available.
6. Explanation builder: ranks evidence-backed feature contributions and returns 3–5 concise reasons.
7. Snapshot store: writes immutable prediction records.
8. Evaluator: joins completed results to snapshots and calculates evaluation metrics.

No live data provider or backend is assumed by this specification. The first implementation can use adapters and Local Storage, but the storage interface must allow a future backend without changing the model contract.

## 3. Data contracts

All timestamps are ISO-8601 UTC strings. Unknown values are `null`, never silently converted to zero. IDs are stable strings. Numeric rates and probabilities must be finite.

### 3.1 Match

```json
{
  "match_id": "MATCH_001",
  "league_id": "LEAGUE_001",
  "home_team_id": "TEAM_001",
  "away_team_id": "TEAM_002",
  "kickoff_at": "2026-12-20T12:00:00Z",
  "status": "scheduled",
  "venue_id": null
}
```

The existing app's match ID is authoritative. Adapter mapping must preserve original match objects and user-added fields.

### 3.2 Team profile and rating

```json
{
  "team_id": "TEAM_001",
  "league_id": "LEAGUE_001",
  "elo_rating": 1500,
  "elo_updated_at": "2026-12-19T00:00:00Z",
  "attack_strength": null,
  "defence_strength": null,
  "home_advantage_rating": null,
  "updated_at": "2026-12-19T00:00:00Z"
}
```

Rating scales and units must be documented by the data source. Missing attack/defence values are not assumed to be zero.

### 3.3 Team match statistics

```json
{
  "team_id": "TEAM_001",
  "as_of": "2026-12-19T00:00:00Z",
  "matches_played": 20,
  "goals_for": 35,
  "goals_against": 22,
  "home": { "played": 10, "wins": 7, "draws": 2, "losses": 1 },
  "away": { "played": 10, "wins": 4, "draws": 3, "losses": 3 },
  "xg_for_per_match": null,
  "xg_against_per_match": null,
  "source": "provider_or_manual",
  "source_updated_at": "2026-12-19T00:00:00Z"
}
```

### 3.4 Form configuration and form records

```json
{
  "form_window_matches": null,
  "form_window_configurable": true,
  "records": [
    {
      "match_id": "PAST_001",
      "team_id": "TEAM_001",
      "played_at": "2026-12-12T14:00:00Z",
      "venue_type": "home",
      "goals_for": 2,
      "goals_against": 0,
      "opponent_team_id": "TEAM_003",
      "opponent_elo_at_match": null
    }
  ]
}
```

A null window means not configured. The form feature then reports `unavailable_not_configured`; it must not silently choose 5 or 10 matches. Once configured, use only matches completed before the prediction cutoff.

### 3.5 Player availability

```json
{
  "team_id": "TEAM_001",
  "player_id": "PLAYER_001",
  "availability": "unknown",
  "importance": "high",
  "source": null,
  "verified": false,
  "updated_at": null
}
```

Allowed availability values: `available`, `doubtful`, `injured`, `suspended`, `unknown`. If unavailable/unknown, use a neutral baseline impact estimated from comparable player/team data when available; otherwise apply zero directional adjustment and mark the feature missing. Never interpret unknown as available.

### 3.6 Context features

```json
{
  "match_id": "MATCH_001",
  "home_rest_days": null,
  "away_rest_days": null,
  "home_travel_distance_km": null,
  "away_travel_distance_km": null,
  "head_to_head": {
    "home_wins": null,
    "draws": null,
    "away_wins": null,
    "sample_size": 0
  },
  "tactical_notes": [],
  "source_updated_at": null
}
```

Only structured and sourced features may influence probabilities. Free-text tactical notes are explanation-only until a validated structured encoding exists.

### 3.7 Prediction snapshot

```json
{
  "prediction_id": "PRED_MATCH_001_1_0_0",
  "match_id": "MATCH_001",
  "model_version": "1.0.0",
  "config_version": "1.0.0",
  "created_at": "2026-12-19T10:00:00Z",
  "cutoff_at": "2026-12-19T10:00:00Z",
  "probabilities": {
    "home_win": 0.52,
    "draw": 0.26,
    "away_win": 0.22
  },
  "expected_goals": { "home": 1.65, "away": 1.10 },
  "confidence": "medium",
  "data_completeness": 0.85,
  "missing_data": ["player_availability", "form_window_not_configured"],
  "top_factors": [],
  "component_probabilities": {
    "elo": null,
    "poisson": null,
    "context": null
  },
  "input_snapshot": {}
}
```

Probabilities must be stored as decimals between 0 and 1 and sum to 1 within tolerance 1e-8. The example values are illustrative only.

### 3.8 Evaluation record

```json
{
  "prediction_id": "PRED_MATCH_001_1_0_0",
  "actual_result": "home_win",
  "actual_home_goals": 2,
  "actual_away_goals": 1,
  "evaluated_at": "2026-12-20T14:00:00Z",
  "accuracy": 1,
  "brier_score": null,
  "log_loss": null
}
```

Evaluation records are append-only and never rewrite the original prediction snapshot.

## 4. Calculation contract

### 4.1 Elo

Use standard expected-score calculation:

`E_home = 1 / (1 + 10 ^ (-(R_home + H - R_away) / 400))`

where `H` is a configured home-advantage rating adjustment. Elo expected score is not itself a 1X2 distribution; convert it to home/draw/away probabilities using a documented draw-rate model fitted on historical league data. If no fitted draw-rate model exists, use a conservative league baseline and flag it as fallback.

### 4.2 Poisson

Estimate expected goals `lambda_home` and `lambda_away` from available attack/defence, home/away and league scoring baselines. Prefer source xG if reliable; otherwise use goal-based estimates. Calculate scoreline probabilities with independent Poisson distributions, sum scorelines for home/draw/away, and cap the score grid only when the remaining tail probability is negligible. Normalize the resulting distribution.

### 4.3 Context

Context component must return a complete 1X2 distribution. Use conservative bounded adjustments from verified features such as rest disadvantage and confirmed key-player absences. Avoid double-counting features already used by Elo/Poisson. If there is insufficient context, return a neutral league baseline distribution and mark the component as low-information.

### 4.4 Ensemble

`P_final = 0.35 * P_elo + 0.50 * P_poisson + 0.15 * P_context`

Each component is a three-value distribution in the same order (home win, draw, away win). Normalize final values and guard against NaN, Infinity, negatives, or missing components. If a component cannot be computed, do not silently reassign its weight: record the failure, renormalize only across valid components, and reduce confidence/data completeness. If no valid component remains, return `not_enough_data` rather than fabricated percentages.

### 4.5 Calibration

Calibration is a separate post-processing stage. Do not enable it until trained and evaluated on a chronological holdout set with no leakage. Store calibration artifact/version in each prediction. Never claim the initial weights are empirically optimal.

## 5. Confidence and missing data

Confidence is a data/model reliability label, not the chance of winning.

- High: required core inputs are fresh and complete, multiple independent components available, and no material data-quality warnings.
- Medium: some secondary inputs missing or imputed, but core team statistics and model components are usable.
- Low: material inputs are stale/missing, one component is unavailable, or estimates rely heavily on fallback baselines.
- Not enough data: no valid probability distribution can be generated.

The initial thresholds for completeness/freshness must be explicit configuration values and calibrated against observed reliability; do not invent an evidence-backed threshold in the UI.

## 6. Explanation contract

Return 3–5 factors, each with:
- `key`
- `label_th`
- `direction` (`home`, `away`, `neutral`)
- `summary_th`
- `evidence` (numeric/source-backed values)
- `data_status` (`observed`, `imputed`, `missing`)

Only show factors that actually influenced the prediction. Missing-data warnings are shown separately and must not be presented as positive/negative evidence.

## 7. Storage keys (prototype phase)

Use namespaced keys to avoid collision with current Local Storage:
- `football_time_prediction_config_v1`
- `football_time_prediction_snapshots_v1`
- `football_time_prediction_evaluations_v1`

Storage adapter API:
- `getConfig()`
- `saveConfig(config)`
- `getPrediction(matchId, modelVersion)`
- `savePredictionSnapshot(snapshot)` (immutable; reject duplicate key)
- `saveEvaluation(evaluation)`
- `listPredictions(filters)`

Do not clear or migrate existing match, fixture, crest, or user-created data.

## 8. Module API proposal

Pure calculation module (no DOM, Local Storage, network, or global state):

- `validateMatchInput(input)`
- `buildFeatures(input, config)`
- `calculateEloProbabilities(features, config)`
- `calculatePoissonProbabilities(features, config)`
- `calculateContextProbabilities(features, config)`
- `combineProbabilities(components, weights)`
- `buildTopFactors(features, components, finalProbabilities)`
- `predictMatch(input, config)`

Return a structured result with `status`, `probabilities`, `expected_goals`, `confidence`, `data_completeness`, `missing_data`, `top_factors`, `component_probabilities`, and `model_version`.

## 9. Test requirements before integration

1. Probability outputs are finite, non-negative, and sum to 1.
2. Swapping home/away inputs swaps home/away win probabilities (draw remains equivalent) when venue advantage is disabled.
3. Stronger home team should not reduce its Elo expected score under otherwise equal inputs.
4. Poisson scoreline aggregation matches known small-grid test cases within tolerance.
5. Missing player status is neutral-imputed and reported, never assumed available.
6. Unconfigured form window is reported unavailable and does not select an implicit match count.
7. No data leakage: only records before `cutoff_at` are used.
8. Duplicate prediction snapshot writes are rejected.
9. Re-evaluation does not modify the prediction snapshot.
10. Invalid/insufficient data returns a clear non-prediction status, not made-up percentages.

## 10. Implementation sequence

1. Add pure prediction module and configuration defaults.
2. Add unit tests for probability math, data validation, and missing-data behavior.
3. Add storage adapter using the namespaced Local Storage keys.
4. Add match adapter for the existing fixture schema without changing fixture records.
5. Add prediction detail UI with probabilities, confidence, 3–5 reasons, and missing-data notices.
6. Add evaluation UI and metrics after actual results are available.
7. Validate against historical fixtures using chronological train/validation/test splits before enabling calibration or claiming accuracy.

## 11. Explicit non-goals for v1.0

- No automatic online learning or self-modifying model.
- No live/in-play probability updates.
- No fabricated player injuries, lineups, xG, or tactical data.
- No paid data API assumption.
- No replacement or deletion of existing match records.
- No betting recommendation or guarantee of outcomes.
