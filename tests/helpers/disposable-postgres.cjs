'use strict';
// Self-contained synthetic integration fixture. Never reads DATABASE_URL or dotenv.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process'),{Client}=require('pg');
async function createDisposablePostgres(t,{database='ingle_qa_db',user=os.userInfo().username,port=56471}={}){
 assert.equal(process.env.NODE_ENV,'test');assert(process.env.TASK_A_FIXTURES&&process.env.TASK_A_GUARD,'Guarded Task A fixture manager required');assert(['ingle_qa_db','voice_studio_design_test'].includes(database));assert(/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(user));
 const bin=process.env.TEST_PG_BIN;assert(bin&&path.isAbsolute(bin),'explicit_test_pg_bin_required');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'task-a-pg-'));fs.chmodSync(root,0o700);const data=path.join(root,'data'),socket=path.join(root,'socket');fs.mkdirSync(socket,{mode:0o700});
 const physicalRoot=fs.realpathSync(root),captured=fs.lstatSync(root),owner=os.userInfo().username;let started=false,dataStat;
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('PG')&&!/^(DATABASE_URL|VOICE_STUDIO_DATABASE_URL|DOTENV_CONFIG_PATH)$/.test(k)));env.PGPASSFILE='/dev/null';env.PGSERVICEFILE='/dev/null';
 const run=(name,args)=>execFileSync(path.join(bin,name),args,{env,encoding:'utf8',stdio:'pipe',timeout:20000});
 const verifyRoot=()=>{const s=fs.lstatSync(root);assert(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===process.getuid()&&(s.mode&0o077)===0);assert.equal(s.dev,captured.dev);assert.equal(s.ino,captured.ino);assert.equal(fs.realpathSync(root),physicalRoot);if(dataStat){const d=fs.lstatSync(data);assert.equal(d.ino,dataStat.ino);assert.equal(d.dev,dataStat.dev);assert(!d.isSymbolicLink());}};
 async function close(){
  verifyRoot();
  if(started){
   const lines=fs.readFileSync(path.join(data,'postmaster.pid'),'utf8').split('\n');assert(/^\d+$/.test(lines[0]));assert.equal(fs.realpathSync(lines[1]),fs.realpathSync(data));assert(path.resolve(root).startsWith(path.resolve(process.env.TASK_A_FIXTURES)+path.sep));
   // The sandbox intentionally cannot inspect arbitrary process metadata.
   // Leave this private owned cluster to the existing outer validator, which
   // verifies PID/executable/data-directory identity before stopping it after
   // this file. Never relax the sandbox or signal a PID from inside this test.
   fs.writeFileSync(path.join(root,'cleanup-handoff.json'),JSON.stringify({pid:Number(lines[0]),data,physicalRoot,cleanup:'outer-validator-owned-cluster-verification-required'}),{mode:0o600});return;
  }
  fs.rmSync(root,{recursive:true,force:true});
 }

 try{
  assert(Buffer.byteLength(socket+'/.s.PGSQL.'+port)<104,'short owned socket required');
  run('initdb',['-D',data,'--auth-local=trust','--auth-host=reject','--no-locale','--encoding=UTF8']);dataStat=fs.lstatSync(data);
  run('pg_ctl',['-D',data,'-l',path.join(root,'postgres.log'),'-o',`-k ${socket} -p ${port} -c listen_addresses='' -c unix_socket_permissions=0700`,'-w','start']);started=true;
  const admin=new Client({host:socket,port,user:owner,database:'postgres',ssl:false});await admin.connect();
  try{
   const identity=(await admin.query("SELECT current_setting('data_directory') AS directory,current_setting('listen_addresses') AS listen,inet_server_addr() AS address,current_user AS principal")).rows[0];assert.equal(fs.realpathSync(identity.directory),fs.realpathSync(data));assert.equal(identity.listen,'');assert.equal(identity.address,null);assert.equal(identity.principal,owner);
   if(user!==owner)await admin.query('CREATE ROLE "'+user+'" LOGIN');await admin.query('CREATE DATABASE '+database+' OWNER "'+user+'"');
  }finally{await admin.end();}
  const config={host:socket,port,user,database,ssl:false,connectionTimeoutMillis:5000,options:'-c statement_timeout=15000 -c lock_timeout=5000'};
  t.after(close);return {root,physicalRoot,data,socket,port,config,run,verifyRoot};
 }catch(e){try{await close();}catch(cleanup){e.cleanup=cleanup;}throw e;}
}
module.exports={createDisposablePostgres};
