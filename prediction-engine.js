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
  function assessConfidence(probabilities, components, dataQuality=0.72) {
    const vectors = [components?.elo, components?.poisson, components?.context].filter(v=>Array.isArray(v)&&v.length===3);
    const top = v => v.indexOf(Math.max(...v));
    const picks = vectors.map(top);
    let agreement = 0.35;
    if (picks.length >= 2) {
      const counts = [0,1,2].map(i=>picks.filter(x=>x===i).length);
      const maxCount = Math.max(...counts);
      agreement = maxCount===3 ? 1 : (maxCount===2 ? 0.68 : 0.35);
    }
    const sorted = [...probabilities].sort((a,b)=>b-a);
    const margin = Math.max(0, (sorted[0]||0)-(sorted[1]||0));
    const separation = clamp(margin/28,0,1);
    const quality = clamp(dataQuality,0,1);
    const score = Math.round(40*agreement + 35*separation + 25*quality);
    const confidence = score >= 78 ? "high" : (score >= 55 ? "medium" : "low");
    const reasons = [
      "ความเห็นตรงกันของโมเดลย่อย: "+(agreement>=0.99?"สูง":agreement>=0.6?"ปานกลาง":"ต่ำ"),
      "ช่องว่างระหว่างผลอันดับ 1 และ 2: "+margin.toFixed(1)+" จุดเปอร์เซ็นต์",
      "คุณภาพข้อมูลที่ใช้: "+Math.round(quality*100)+"%"
    ];
    return {confidence,confidenceScore:score,confidenceReasons:reasons};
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
    const confidenceMeta=assessConfidence(probs,{elo:elo.map(x=>x*100),poisson:poi.map(x=>x*100),context:context.map(x=>x*100)},0.45);
    return {ok:true,probabilities:probs,expectedGoals:{home:lambdaHome,away:lambdaAway},...confidenceMeta,missingData:["form_window_not_configured","player_availability","verified_context"],componentProbabilities:{elo:elo.map(x=>x*100),poisson:poi.map(x=>x*100),context:context.map(x=>x*100)},factors,weights:{elo:.35,poisson:.50,context:.15},modelVersion:"1.0.2"};
  }

  const J1_2026 = {
    "JEF United Chiba":{p:19,w:6,d:4,l:9,gf:25,ga:32,form:"WLLWW",adjust:0},
    "Cerezo Osaka":{p:19,w:4,d:7,l:8,gf:21,ga:37,form:"LDLDL",adjust:-12},
    "Kyoto Sanga":{p:18,w:6,d:4,l:8,gf:26,ga:29,form:"WWWLL",adjust:12},
    "Fagiano Okayama":{p:19,w:7,d:5,l:7,gf:21,ga:24,form:"WWDDD",adjust:0},
    "Mito Hollyhock":{p:19,w:5,d:5,l:9,gf:18,ga:29,form:"WWWDD",adjust:10},
    "FC Tokyo":{p:19,w:13,d:5,l:1,gf:43,ga:12,form:"WDDWW",adjust:0},
    "Nagoya Grampus":{p:19,w:6,d:5,l:8,gf:19,ga:25,form:"DWWDD",adjust:0},
    "Sanfrecce Hiroshima":{p:19,w:10,d:5,l:4,gf:40,ga:19,form:"DDLLW",adjust:-14},
    "Avispa Fukuoka":{p:19,w:2,d:2,l:15,gf:16,ga:33,form:"LLLLL",adjust:0},
    "Shimizu S-Pulse":{p:19,w:6,d:4,l:9,gf:17,ga:30,form:"DLWDW",adjust:0},
    "V-Varen Nagasaki":{p:19,w:3,d:6,l:10,gf:20,ga:28,form:"DLLDL",adjust:0},
    "Urawa Reds":{p:19,w:7,d:3,l:9,gf:26,ga:37,form:"LDLDL",adjust:-18},
    "Kashima Antlers":{p:19,w:8,d:4,l:7,gf:35,ga:32,form:"DDLLW",adjust:-10},
    "Tokyo Verdy":{p:19,w:4,d:6,l:9,gf:14,ga:28,form:"DLLWL",adjust:-12},
    "Vissel Kobe":{p:18,w:10,d:3,l:5,gf:30,ga:20,form:"DLWWL",adjust:0},
    "Yokohama F. Marinos":{p:19,w:7,d:10,l:2,gf:27,ga:19,form:"DWD DW".replace(/ /g,""),adjust:-12},
    "Kawasaki Frontale":{p:19,w:9,d:4,l:6,gf:35,ga:28,form:"WWLLW",adjust:0},
    "Kashiwa Reysol":{p:19,w:12,d:2,l:5,gf:35,ga:23,form:"LWWDL",adjust:-22},
    "Gamba Osaka":{p:19,w:5,d:7,l:7,gf:20,ga:26,form:"LWDWW",adjust:-18},
    "FC Machida Zelvia":{p:19,w:10,d:7,l:2,gf:37,ga:14,form:"DWDWL",adjust:-22}
  };
  const FORM_POINTS = {W:3,D:1,L:0};
  function teamRating(t) {
    const ppg=(t.w*3+t.d)/t.p, gd=(t.gf-t.ga)/t.p;
    const form=t.form.split("").reduce((s,x)=>s+FORM_POINTS[x],0)/5;
    return clamp(1500+(ppg-1.35)*145+gd*72+(form-1.35)*38+t.adjust,1250,1800);
  }
  function predictJ1Fixture(home,away) {
    const h=J1_2026[home], a=J1_2026[away];
    if(!h||!a) return {ok:false,message:"ยังไม่มีชุดข้อมูล J1 สำหรับทีมนี้"};
    const leagueGoals=1.35;
    const eloH=teamRating(h), eloA=teamRating(a);
    const base=calculate({homeElo:eloH,awayElo:eloA,homeGF:h.gf/h.p,homeGA:h.ga/h.p,awayGF:a.gf/a.p,awayGA:a.ga/a.p,leagueGoals});
    if(!base.ok) return base;
    const homeForm=h.form.split("").reduce((s,x)=>s+FORM_POINTS[x],0);
    const awayForm=a.form.split("").reduce((s,x)=>s+FORM_POINTS[x],0);
    const contextRaw=[Math.exp((h.adjust-a.adjust)/260+((homeForm-awayForm)/5)*.055),1,Math.exp((a.adjust-h.adjust)/260+((awayForm-homeForm)/5)*.055)];
    const context=normalize(contextRaw);
    const elo=base.componentProbabilities.elo.map(x=>x/100);
    const poi=base.componentProbabilities.poisson.map(x=>x/100);
    const blended=normalize(elo.map((x,i)=>x*.35+poi[i]*.50+context[i]*.15));
    const probs=blended.map(x=>Math.round(x*1000)/10);
    const residual=Math.round((1000-probs.reduce((s,x)=>s+Math.round(x*10),0))/10*10)/10;
    probs[probs.indexOf(Math.max(...probs))]=Math.round((Math.max(...probs)+residual)*10)/10;
    const formFactor="ฟอร์ม 5 นัด: "+h.form+" / "+a.form;
    const confidenceMeta=assessConfidence(probs,{elo:elo.map(x=>x*100),poisson:poi.map(x=>x*100),context:context.map(x=>x*100)},0.72);
    return {...base,probabilities:probs,...confidenceMeta,componentProbabilities:{...base.componentProbabilities,context:context.map(x=>x*100)},factors:[
      {label:"อันดับและผลงานฤดูกาล",detail:"คะแนน/เกม "+((h.w*3+h.d)/h.p).toFixed(2)+" vs "+((a.w*3+a.d)/a.p).toFixed(2)},
      {label:"ฟอร์ม 5 นัดล่าสุด",detail:formFactor},
      ...base.factors.slice(0,3)
    ],source:"J.LEAGUE official standings (16 Dec 2026) + J League Scout team news (17 Dec 2026)",modelVersion:"1.0.2",inputs:{homeElo:eloH,awayElo:eloA,homeGF:h.gf/h.p,homeGA:h.ga/h.p,awayGF:a.gf/a.p,awayGA:a.ga/a.p,leagueGoals},dataQuality:"season + last-five form; no live player tracking"};
  }
  root.FTPredictionEngine = {calculate,predictJ1Fixture,assessConfidence,version:"1.0.2"};

})(window);
