import {randomBytes} from 'node:crypto';
import {KeyAuthority,CrownPolicy,CryptoCore,NvidaAuthority,Telemetry,SecurityLedger,SkillGateway} from './core.js';
const keys=new KeyAuthority(randomBytes(32));
const policy=new CrownPolicy([{effect:'allow',tenant:'tamv',action:'research.run',resource:'isabella',owner:'agent01'}]);
const telemetry=new Telemetry(randomBytes(32));const ledger=new SecurityLedger();
const gateway=new SkillGateway({keys,policy,telemetry,ledger});
gateway.registerPlugin({id:'isabella-research',tenant:'tamv',action:'research.run',resource:'isabella',execute:async(input,principal)=>({accepted:true,query:String(input.query).slice(0,100),actor:principal.owner})});
const {token,id}=keys.issue({owner:'agent01',tenant:'tamv',scopes:['research.run']});
console.log('Plugin:',await gateway.invokePlugin(token,'isabella-research',{query:'TAMV'}));
const crypto=new CryptoCore(randomBytes(32));const encrypted=crypto.encrypt({secret:'protected'},'tamv:demo');console.log('Cifrado y descifrado:',crypto.decrypt(encrypted,'tamv:demo'));
const nvida=new NvidaAuthority();const credential=nvida.issue({subject:'agent01'});console.log('NVIDA valida:',nvida.verify(credential));
keys.revoke(id);try{await gateway.invokePlugin(token,'isabella-research',{});}catch(e){console.log('Revocacion:',e.code);}
console.log('Telemetria:',telemetry.summary());console.log('Ledger valido:',ledger.verify());
