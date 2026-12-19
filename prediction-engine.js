/* Football Time Prediction Engine v1.0.0
 * Deterministic hybrid 1X2 calculator. No live provider is assumed.
 * Missing inputs remain missing; neutral context is explicit.
 */
(function (root) {
  "use strict";
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const sum = a => a.reduce((x, y) => x + y, 0);
  function normalize(p) {
    const s = sum(p);
    if (!Number.isFinite(s) || s <= 0) return [1/3, 1/3, 1/3];
    return p.map(x => x / s);
  }
  function poisson(k, lambda) {
    if (k === 0) return Math.exp(-lambda);
    let v = Math.exp(-lambda);
    for (let i = 1; i <= k; i++) v *= lambda / i;
    return v;
  }
  function poisson1x2(homeGoals, awayGoals, maxGoals) {
    const h = Array.from({length:maxGoals+1}, (_,k)=>poisson(k,homeGoals));
    const a = Array.from({length:maxGoals+1}, (_,k)=>poisson(k,awayGoals));
    let home=0, draw=0, away=0;
    for(let i=0;i<=maxGoals;i++) for(let j=0;j<=maxGoals;j++) {
      const v=h[i]*a[j];
      if(i>j) home+=v; else if(i===j) draw+=v; else away+=v;
    }
    return normalize([home,draw,away]);
  }
  function elo1x2(homeElo, awayElo, homeAdvantage) {
    const diff = homeElo + homeAdvantage - awayElo;
    const expectedHome = 1 / (1 + Math.pow(10, -diff/400));
    // Convert expected score into a conservative 1X2 distribution.
    const draw = clamp(0.27 - Math.abs(diff)/2500, 0.16, 0.29);
    const home = expectedHome * (1-draw) + draw/2;
    return normalize([home, draw, 1-home-draw]);
  }
  function calculate(input) {
    const required = ["homeElo","awayElo","homeGF","homeGA","awayGF","awayGA","leagueGoals"];
    const missing = required.filter(k => !Number.isFinite(Number(input[k])) || input[k] === null || input[k] === "");
    if (missing.length) return {ok:false, missing, message:"กรอกข้อมูลสถิติและ Elo ให้ครบก่อนคำนวณ"};
    const v = Object.fromEntries(required.map(k=>[k,Number(input[k])]));
    if (required.some(k=>!Number.isFinite(v[k])) ||
        v.homeElo<500 || v.homeElo>3000 || v.awayElo<500 || v.awayElo>3000 ||
        [v.homeGF,v.homeGA,v.awayGF,v.awayGA,v.leagueGoals].some(x=>x<0 || x>8) || v.leagueGoals===0) {
      return {ok:false, missing:[], message:"ตรวจสอบค่าอีกครั้ง: Elo 500–3000 และค่าเฉลี่ยประตู 0–8"};
    }
    const elo = elo1x2(v.homeElo,v.awayElo,65);
    const homeAttack = v.homeGF / v.leagueGoals;
    const awayDefence = v.awayGA / v.leagueGoals;
    const awayAttack = v.awayGF / v.leagueGoals;
    const homeDefence = v.homeGA / v.leagueGoals;
    const lambdaHome = clamp(v.leagueGoals*homeAttack*awayDefence*1.08,0.15,4.5);
    const lambdaAway = clamp(v.leagueGoals*awayAttack*homeDefence*0.92,0.15,4.5);
    const poi = poisson1x2(lambdaHome,lambdaAway,10);
    // Context is deliberately neutral until sourced structured context is supplied.
    const context = [1/3,1/3,1/3];
    const blended = normalize(elo.map((x,i)=>x*.35 + poi[i]*.50 + context[i]*.15));
    const probs = blended.map(x=>Math.round(x*1000)/10);
    const residual = Math.round((1000-probs.reduce((a,b)=>a+Math.round(b*10),0))/10*10)/10;
    const largest = probs.indexOf(Math.max(...probs));
    probs[largest] = Math.round((probs[largest]+residual)*10)/10;
    const diff = Math.abs(v.homeElo-v.awayElo);
    const confidence = missing.length ? "low" : (diff>180 ? "medium" : "low");
    const factors = [
      {label:"ความแข็งแกร่ง Elo",detail:"เจ้าบ้าน "+v.homeElo+" · ทีมเยือน "+v.awayElo,weight:Math.abs(elo[0]-elo[2])},
      {label:"ค่าเฉลี่ยเกมรุกเจ้าบ้าน",detail:v.homeGF.toFixed(2)+" ประตู/นัด",weight:Math.abs(v.homeGF-v.leagueGoals)},
      {label:"ค่าเฉลี่ยเกมรับทีมเยือน",detail:v.awayGA.toFixed(2)+" เสีย/นัด",weight:Math.abs(v.awayGA-v.leagueGoals)},
      {label:"ค่าเฉลี่ยเกมรุกทีมเยือน",detail:v.awayGF.toFixed(2)+" ประตู/นัด",weight:Math.abs(v.awayGF-v.leagueGoals)},
      {label:"ค่าเฉลี่ยเกมรับเจ้าบ้าน",detail:v.homeGA.toFixed(2)+" เสีย/นัด",weight:Math.abs(v.homeGA-v.leagueGoals)}
    ].sort((a,b)=>b.weight-a.weight).slice(0,5);
    return {ok:true,probabilities:probs,expectedGoals:{home:lambdaHome,away:lambdaAway},confidence,missingData:["form_window_not_configured","player_availability","verified_context"],componentProbabilities:{elo:elo.map(x=>x*100),poisson:poi.map(x=>x*100),context:context.map(x=>x*100)},factors,weights:{elo:.35,poisson:.50,context:.15},modelVersion:"1.0.0"};
  }
  root.FTPredictionEngine = {calculate,version:"1.0.0"};
})(window);
