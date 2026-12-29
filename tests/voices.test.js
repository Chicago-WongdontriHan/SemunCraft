// The pieces' recorded lines (js/utils/voices.js): node tests/voices.test.js
'use strict';
const assert=require('assert'),fs=require('fs'),path=require('path'),dir=path.join(__dirname,'../voices');
const s=fs.readFileSync(path.join(__dirname,'../js/utils/voices.js'),'utf8').replace(/\r\n/g,'\n'),a=s.indexOf('const PIECE_LINES');
const LINES=new Function(s.slice(a,s.indexOf('\n};',a)+3)+'return PIECE_LINES')();
const words=Object.fromEntries(Object.keys(LINES).map(k=>[k,[...LINES[k].say,...LINES[k].cross]]));
assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(dir,'lines.json'),'utf8')),words,'a line changed: run voices/make_voices.py');
const want=Object.keys(words).flatMap(k=>words[k].map((_,n)=>k+'-'+n+'.mp3')).sort(),have=fs.readdirSync(dir).filter(f=>f.endsWith('.mp3')).sort();
assert.deepStrictEqual(have,want);
for(const f of have){const n=fs.statSync(path.join(dir,f)).size;assert(n>2000&&n<40000,f+' '+n);}
for(const k in words)assert.strictEqual(new Set(words[k]).size,words[k].length,k+' says a line twice');   // SFX.speak finds a recording by its words
console.log(have.length+' recordings match their lines');
