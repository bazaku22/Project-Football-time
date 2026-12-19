> **แนวทางล่าสุด (2026-12-19): SUPERSEDED — ไม่ใช้ API integration**  
> ผู้ใช้ยกเลิกแนวทางเชื่อมต่อ API แล้ว เอกสารนี้เก็บไว้เป็นบันทึกการสำรวจแหล่งข้อมูลเท่านั้น ไม่ใช่ข้อกำหนดการพัฒนา  
> ต่อจากนี้ผู้ช่วยจะค้นคว้าสถิติจากแหล่งสาธารณะ วิเคราะห์ก่อนแข่งในแชท และส่งเฉพาะผลวิเคราะห์/ค่าที่ตรวจสอบแล้วเข้าสู่แอปเมื่อผู้ใช้สั่ง  
> ห้ามเพิ่ม API key, provider adapter, background sync หรือระบบดึงข้อมูลอัตโนมัติจากงานตามแนวทางเดิม เว้นแต่ผู้ใช้เปลี่ยนใจอย่างชัดเจน

---

# Football Time Prediction Engine v1.1
## Phase 2 — Data Source Inventory and Validation Plan

**Reviewed:** 2026-12-19  
**Branch:** `feature/prediction-engine-v1-1-phase1`  
**Status:** Research inventory; provider access and sample payloads are not yet validated in the app.  
**Scope:** ENG-PL, ESP-LL, ITA-SA, GER-BL, FRA-L1, JPN-J1.  
**Constraint:** Prefer free access; do not introduce a paid dependency without an explicit decision.

---

## 1. Executive decision

The research identifies one promising cross-league API candidate and several useful independent/fallback datasets:

1. **PitchAPI — primary candidate for a controlled technical trial.** Its published catalogue claims coverage of 77 competitions, including J. League, with fixtures, results, match/team/player data and shot-level xG. Its free plan currently advertises 15,000 requests/day, 600 requests/minute, and the current plus previous season. The provider's own pages also state that service is supplied as-is and has no uptime promise. These are vendor claims, not yet independently verified by this project.
2. **football-data.org — fallback for fixtures, results and standings in the five European leagues.** The free tier explicitly includes all five target European leagues, but scores/schedules are delayed, the limit is 10 requests/minute, and the free plan does not advertise detailed player statistics or xG.
3. **open-matchday — useful independent CSV cross-check for the five European leagues.** It publishes daily fixtures/results and unevenly available match statistics. Its own terms limit use to informational, non-commercial purposes; it has no xG, lineups or injury data, and it is not a suitable authoritative live feed.
4. **football-data.co.uk — historical baseline for the five European leagues.** It provides historical results and basic match statistics, but not J1 League or xG.
5. **StatsBomb Open Data — research/backtest supplement only.** Selected competitions/seasons have event and lineup JSON. It is not a complete, continuously updated feed for all six target leagues. Published analysis must attribute StatsBomb and use its logo as requested by its repository terms.

**No provider is approved for production yet.** First complete the validation checklist in section 7. Do not hard-code a provider into the prediction engine based only on marketing coverage pages.

---

## 2. Source register

| Source | Target coverage | Available data claimed / observed | Access and limits | Proposed role | Status |
|---|---|---|---|---|---|
| PitchAPI | Five European leagues + J1; provider lists 77 competitions | Fixtures, results, match summaries, team stats, player stats, lineups/events and shot-level xG/xGOT; J1 page lists 2022–2027 archive | Free plan: 15,000 requests/day and 600/minute; current and previous season only. API key required. Terms are permissive for use/redistribution but provide no uptime or field-availability warranty | First technical trial for all six leagues, subject to validation | Candidate — unverified |
| football-data.org | ENG-PL, ESP-LL, ITA-SA, GER-BL, FRA-L1 | Fixtures, delayed scores, schedules and league tables in free tier | Free: 12 competitions, 10 calls/minute; no free live scores. Deep statistics are paid/add-on territory | Independent fallback/cross-check for European fixtures/results | Coverage confirmed on provider page |
| open-matchday | Five European leagues | Daily CSV fixtures/results; some goals and basic match stats; coverage varies by league and match | Free for informational, non-commercial use. Daily refresh; not live. Stats are sparse; no xG, lineups, injuries or play-by-play | Secondary cross-check and convenient historical CSV inspection | Candidate — inspect each league index before use |
| football-data.co.uk | Five European leagues | Historical results, half-time/full-time scores, shots, shots on target, corners, fouls, cards and bookmaker odds in CSVs | Direct CSV access; season/league files; no J1 and no xG. Upstream usage/redistribution terms must be reviewed before redistribution | Historical backtest baseline and basic-stat supplement | Candidate — validate current files and terms |
| StatsBomb Open Data | Selected competitions/seasons; not guaranteed to cover every target league or current season | Match lists, event JSON, lineups and selected 360 data | Public research dataset; selected coverage only. Published research/analysis must cite StatsBomb and use its logo | Research and event-level backtest supplement only | Research source — not production feed |
| Official league / club channels | All leagues in principle, but fragmented | Official schedules, match reports and selected team/player announcements | Formats, access, automation rights and historical depth differ by source | Verification authority for disputed fixture/result and official announcements | Manual verification only until a documented integration exists |

### 2.1 Important distinctions

- **Fixtures/results are not the same as live scores.** A source that refreshes daily or delays scores must never be labelled live.
- **Match statistics are not xG.** Shots, shots on target, corners and possession cannot be substituted for expected goals.
- **Player statistics are not player availability.** A player having season statistics does not prove that they are injured, suspended, available or expected to start.
- **A provider's league catalogue does not guarantee equal depth for every season or match.** Validate actual response fields and missingness by competition and season.
- **A source page is not proof of production reliability.** We still need sample API responses, repeatable imports, and discrepancy checks.

---

## 3. Per-league coverage plan

| League ID | Fixtures/results candidate | Independent cross-check | xG candidate | Current limitation |
|---|---|---|---|---|
| ENG-PL | PitchAPI; football-data.org | open-matchday; football-data.co.uk | PitchAPI | No verified production payload yet |
| ESP-LL | PitchAPI; football-data.org | open-matchday; football-data.co.uk | PitchAPI | No verified production payload yet |
| ITA-SA | PitchAPI; football-data.org | open-matchday; football-data.co.uk | PitchAPI | No verified production payload yet |
| GER-BL | PitchAPI; football-data.org | open-matchday; football-data.co.uk | PitchAPI | No verified production payload yet |
| FRA-L1 | PitchAPI; football-data.org | open-matchday; football-data.co.uk | PitchAPI | No verified production payload yet |
| JPN-J1 | PitchAPI | Official J.League results/manual check | PitchAPI | No equivalent free J1 source confirmed for complete historical/basic-stat coverage |

The xG column is explicitly a **candidate**, not a validated field guarantee. If xG is absent for a fixture, the engine must mark it missing and use the documented non-xG model path; it must not infer or fabricate xG.

---

## 4. Recommended source strategy

### Stage A — minimum viable, no-cost data foundation

- Use a common internal provider adapter so the engine is not coupled to a single vendor's response shape.
- Trial PitchAPI for all six leagues, because its published coverage is the only source found in this review that claims both J1 and shot-level xG on its free tier.
- Use football-data.org as an independent European fixtures/results check.
- Use football-data.co.uk and open-matchday only as historical/secondary validation inputs after checking the exact competition, season, and source terms.
- Use StatsBomb only where a matching competition-season exists and the dataset's attribution requirements can be met.
- Do not add bookmaker odds to the prediction model in this phase. They are not required for the core engine and introduce a separate source/feature-bias question.

### Stage B — player availability

No complete, consistently free, verified injury/suspension/expected-lineup source has been established for all six leagues in this research pass.

Until one is validated:
- Do not create automatic injury penalties from rumours, scraped snippets, or inferred absences.
- Store player availability as `unknown` unless there is dated, source-backed evidence.
- Keep player-impact contribution neutral when status is unknown.
- Record source URL, observed time, publication time, status, and confidence for any manual entry.
- Separate confirmed suspension, confirmed injury, doubtful, available, and expected-to-start states.

### Stage C — production selection

Select a primary provider only after:
- all six league IDs resolve correctly;
- fixture/result coverage is tested for representative completed and upcoming matches;
- timestamps and time zones are confirmed;
- xG and player-stat field availability are measured;
- duplicate, postponed, abandoned and rescheduled fixtures are handled;
- terms and redistribution rights are reviewed;
- rate limits and failure handling are exercised;
- the app can keep credentials out of public client-side code.

---

## 5. Architecture and security constraints

The current app is a static browser application hosted on GitHub Pages and stores records in Local Storage. A provider API key placed in `index.html`, JavaScript bundles, browser storage, or a public GitHub repository is exposed to users.

Therefore:
- **Do not put a private provider key in the frontend.**
- A direct browser call is allowed only if the provider explicitly issues a public/restricted browser key and CORS/usage rules support it.
- Otherwise, use a server-side proxy or a controlled import process. A proxy requires a hosting/backend decision and secure environment variables.
- Until a backend is approved, prefer an explicit manual CSV/JSON import with source metadata rather than exposing credentials.
- Preserve existing Local Storage records and immutable prediction snapshots. Data imports must update fixture/source data without rewriting historical prediction snapshots.

Suggested normalized import envelope:

```json
{
  "providerId": "pitchapi",
  "providerVersion": "recorded-api-version",
  "retrievedAt": "ISO-8601 timestamp",
  "competitionId": "provider-competition-id",
  "seasonId": "provider-season-id",
  "fixtures": [],
  "sourceChecksum": "sha256-if-computed",
  "validationStatus": "pending"
}
```

Every imported field should retain field-level provenance where practical: provider, source record ID, retrievedAt, publishedAt (if supplied), and verification status.

---

## 6. Data quality rules before model use

1. **Stable identity:** map provider competition/team/match IDs to internal IDs. Never join by display name alone.
2. **Time correctness:** store kickoff as UTC ISO-8601; preserve the provider's original timestamp and timezone metadata.
3. **As-of cutoff:** only use information published/retrieved before the prediction cutoff. Later corrections must not leak into historical backtests.
4. **Null semantics:** blank/null means unknown, not zero. Do not silently fill missing xG, shots, player status or lineups with zero.
5. **Fixture state:** distinguish scheduled, postponed, delayed, live, finished, abandoned and cancelled.
6. **Score verification:** final scores require a trusted source and a recorded verification timestamp.
7. **Conflict handling:** when sources disagree, retain both values and flag the fixture for review; do not silently overwrite.
8. **Freshness:** store last successful sync and source age; show stale data clearly.
9. **Coverage reporting:** calculate missing-field rates separately for each league and season.
10. **Snapshot immutability:** imports after kickoff must never modify a previously saved prediction's input snapshot.

Suggested minimum confidence gates for the data layer (not the model confidence score):
- Fixture identity and kickoff verified.
- Both team IDs mapped.
- Recent results available for both teams, with their source and cutoff recorded.
- Required model inputs present or explicitly marked missing.
- Source data not stale beyond the configured threshold.

If a gate fails, the app should either refuse to create an automatic prediction or clearly downgrade the data-quality label. It must not disguise missing inputs as high confidence.

---

## 7. Validation checklist — next engineering task

### Provider smoke test
- [ ] Create a provider account/key outside the public repository (only if the user approves).
- [ ] Retrieve the league catalogue and confirm all six internal league mappings.
- [ ] Retrieve at least one upcoming fixture and one finished fixture per league.
- [ ] Retrieve team statistics for a finished fixture in each league.
- [ ] Retrieve shot/xG data for a sample of fixtures in each league.
- [ ] Check lineups/player statistics and identify which fields are absent.
- [ ] Record request counts, rate-limit headers, error responses and retry behaviour.
- [ ] Confirm timestamps, season naming and postponed-match semantics.
- [ ] Compare a sample of results with an independent source.
- [ ] Review terms, attribution, and redistribution rights before storing or publishing provider data.

### Acceptance criteria
- All six competitions map to stable internal IDs.
- Every imported record has provider/source provenance.
- No fixture is duplicated by alternate team spellings or provider IDs.
- No missing value is converted to zero.
- No prediction snapshot is rewritten by later imports.
- The UI can show source, last-updated time, missing-data warnings and data-quality status.
- A repeatable test report records pass/fail and sample sizes per league.

**Phase 2 status:** Source inventory and validation design completed. API smoke tests, account authorization, representative data import, and legal review remain pending. No app code, live provider integration, or production prediction weights were changed in this phase.

---

## 8. References

- football-data.org coverage: https://www.football-data.org/coverage
- football-data.org pricing: https://www.football-data.org/pricing
- PitchAPI J. League coverage: https://pitchapi.dev/leagues/j-league-japan
- PitchAPI pricing and free-plan limits: https://pitchapi.dev/pricing
- PitchAPI match API documentation: https://pitchapi.dev/docs/matches
- PitchAPI terms of use: https://pitchapi.dev/terms
- open-matchday repository and data dictionary: https://github.com/oladeeayo/open-matchday
- football-data.co.uk: https://www.football-data.co.uk/
- StatsBomb Open Data and terms: https://github.com/statsbomb/open-data

Research snapshot date: 2026-12-19. Provider plans, coverage and terms may change; re-check before implementation.
