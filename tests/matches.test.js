// The online matches once saved go when they were promised to (server/utils/matches.js), on a database in memory.
//   node tests/matches.test.js
const path=require('path'),{pathToFileURL}=require('url'),{DatabaseSync}=require('node:sqlite');
let failures=0,checks=0;
const check=(ok,what)=>{checks++;if(!ok){failures++;console.log('  FAIL '+what);}};
(async()=>{
  const M=await import(pathToFileURL(path.join(__dirname,'../server/utils/matches.js')));
  const db=new DatabaseSync(':memory:');
  const sql={exec(q,...v){const st=db.prepare(q);const rows=/^\s*SELECT/i.test(q)?st.all(...v):(st.run(...v),[]);return{toArray:()=>rows};}};
  const day=864e5,t0=1e12,left=()=>sql.exec('SELECT at FROM matches').toArray().length;
  M.createMatchTable(sql);
  check(M.dropOldMatches(sql,t0)===null,'nothing kept: nothing to wait for');
  for(const[at,uid]of[[t0,null],[t0+day,'u1'],[t0+2*day,null]])sql.exec("INSERT INTO matches (at,w,b,w_uid,b_uid,win,turns,theme,data) VALUES (?,'W','B',?,NULL,'w',3,'forest','0')",at,uid);
  check(M.dropOldMatches(sql,t0+10*day)===t0+90*day&&left()===3,'the next to go is the oldest, 90 days on');
  check(M.dropOldMatches(sql,t0+90*day)===t0+91*day&&left()===2,'then it goes');
  M.forgetMatches(sql,'u1');
  check(left()===1,'an account takes its own and nobody else\'s');
  check(M.dropOldMatches(sql,t0+92*day)===null&&left()===0,'in the end none is left');
  console.log(failures?failures+' of '+checks+' failed':'all '+checks+' saved-match tests passed');
  process.exit(failures?1:0);
})();
