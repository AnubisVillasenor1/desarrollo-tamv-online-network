import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateMuoTamv } from '../lib/governance/muo-tamv.ts';

const valid = {
 federation:'F1', level:'L2', sublevel:'P3', mode:'online', intent:'scientific_documentation',
 identity:{authenticated:true,subjectId:'researcher:local'},
 authority:{granted:true,scope:['read']},
 policy:{accepted:true,license:'CC-BY-4.0',policyVersion:'1.0'},
 evidence:{present:true,refs:['doi:10.5281/example'],hashes:['a'.repeat(64)]},
 safety:{passed:true,timeUpClear:true}, requestedAction:'read'
};
test('valid evidence and scope allows preliminary read',()=>assert.equal(evaluateMuoTamv(valid).disposition,'ALLOW'));
test('missing identity rejects fail-closed',()=>assert.equal(evaluateMuoTamv({...valid,identity:{authenticated:false}}).disposition,'REJECT'));
test('invalid hash rejects',()=>assert.equal(evaluateMuoTamv({...valid,evidence:{present:true,refs:['ref'],hashes:['bad']}}).disposition,'REJECT'));
test('island mode rejects external publication',()=>assert.equal(evaluateMuoTamv({...valid,mode:'island',requestedAction:'publish',authority:{granted:true,scope:['publish']}}).disposition,'REJECT'));
test('publish requires explicit scope',()=>assert.equal(evaluateMuoTamv({...valid,requestedAction:'publish'}).disposition,'REJECT'));
test('null input rejects without throwing',()=>{
 assert.doesNotThrow(()=>evaluateMuoTamv(null));
 assert.equal(evaluateMuoTamv(null).disposition,'REJECT');
});
test('malformed authority scope rejects without throwing',()=>{
 for (const authority of [null, {granted:true,scope:null}, {granted:true,scope:['']}, {granted:true,scope:[42]}]) {
  assert.doesNotThrow(()=>evaluateMuoTamv({...valid,authority}));
  assert.equal(evaluateMuoTamv({...valid,authority}).disposition,'REJECT');
 }
});
test('malformed evidence references reject',()=>{
 for (const refs of [[], [''], [null], [42], ['valid', '']]) {
  assert.equal(evaluateMuoTamv({...valid,evidence:{...valid.evidence,refs}}).disposition,'REJECT');
 }
});
