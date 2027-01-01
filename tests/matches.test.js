// The saved online matches' limits (server/utils/matches.js), on a database in memory: the newest 500, 90 days at most.
//   node tests/matches.test.js
const path=require('path'),{pathToFileURL}=require('url'),{DatabaseSync}=require('node:sqlite');
let failures=0,checks=0;
const check=(ok,what)=>{checks++;if(!ok){failures++;console.log('  FAIL '+what);}};
(async()=>{
  const M=await import(pathToFileURL(path.join(__dirname,'../server/utils/matches.js')));
  const db=new DatabaseSync(':memory:');
  // as a Durable Object's sql.exec answers (?1 twice is one value)
  const sql={exec(q,...v){const st=db.prepare(q);const rows=/^\s*SELECT/i.test(q)?st.all(...v):(st.run(...v),[]);return{toArray:()=>rows};}};
  const day=864e5,t0=1e12,who=(w,b)=>({w:{name:'W',uid:w},b:{name:'B',uid:b}}),game=M.cleanMatch({data:'0'+'a'.repeat(30),win:'x',turns:3,theme:'ocean'},['forest','ocean']);
  check(game.win==='d'&&game.theme==='ocean','a winner that is no side is no winner');
  check(M.cleanMatch({data:'0'+'a'.repeat(300000)},['forest'])===null&&M.cleanMatch({data:'<script>'},['forest'])===null&&M.cleanMatch(null,['forest'])===null,'what is too long or no replay is refused');
  M.createMatchTable(sql);
  check(M.dropOldMatches(sql,t0)===null,'nothing kept: nothing to wait for');
  for(let i=0;i<505;i++)M.storeMatch(sql,who(i%2?'u1':null,null),game,t0+i*1000);
  let list=M.listMatches(sql);
  check(list.length===500&&list[0].at===t0+504000&&list[499].at===t0+5000,'the newest 500 stay, newest first');
  check(M.dropOldMatches(sql,t0+10*day)===t0+5000+90*day,'the next to go is the oldest, 90 days on');
  M.dropOldMatches(sql,t0+104000+90*day);
  list=M.listMatches(sql);
  check(list.length===400&&list.every(m=>m.at>t0+104000),'past 90 days they go');
  M.forgetMatches(sql,'u1');
  check(M.listMatches(sql).length===200&&M.listMatches(sql).every(m=>m.wGuest),'an account takes its own and nobody else\'s');
  console.log(failures?failures+' of '+checks+' failed':'all '+checks+' saved-match tests passed');
  process.exit(failures?1:0);
})();
