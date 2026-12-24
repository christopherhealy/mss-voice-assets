import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createFlashcardCacheOnly} from '../lib/flashcard-cache-only.js';
const secret='s'.repeat(43),env={RENDER_SERVICE_ID:'srv-db7ll5q5b2lc738d9upg',RENDER_SERVICE_NAME:'mss-voice-assets-qa',INGLE_FLASHCARD_CACHE_ENABLED:'true',INGLE_FLASHCARD_CACHE_SECRET:secret};
const h=v=>createHash('sha256').update(v).digest('hex'),text='hello',body={member_id:'56',text_id:'ingle-flashcard-56-'+h(text).slice(0,24),text,accent:'ca'};
function fixture({hit=true,envOverride={}}={}){
 let queries=0,assets=0;
 const fn=createFlashcardCacheOnly({env:{...env,...envOverride},pool:{query:async(sql,args)=>{queries++;assert.match(sql,/^SELECT/);assert.deepEqual(args,[body.text_id,h(text)]);return {rows:hit?[{id:7}]:[]}}},resolveVoice:async v=>{assert.deepEqual(v,{practiceLanguage:'en',accent:'ca',genderStyle:'female'});return {voiceProfile:{id:8}}},normalizeText:v=>v,hashText:h,findExistingAsset:async v=>{assets++;assert.deepEqual(v,{textItemId:7,voiceProfileId:8,textHash:h(text)});return {asset_status:'ready',audio_url:'https://example.invalid/clip.mp3'}}});
 return {fn,counts:()=>[queries,assets]};
}
const request={authorization:'Bearer '+secret,body};
test('existing recording resolves exact voice and member-bound text; no generation',async()=>{const f=fixture();assert.deepEqual(await f.fn(request),{url:'https://example.invalid/clip.mp3'});assert.deepEqual(f.counts(),[1,1]);});
test('cache miss does not create text or call provider',async()=>{const f=fixture({hit:false});assert.equal(await f.fn(request),null);assert.deepEqual(f.counts(),[1,0]);});
test('unauthenticated, browser, wrong member and wrong service fail before any database read',async()=>{const f=fixture();for(const req of [{...request,authorization:'wrong'},{...request,origin:'https://example.invalid'},{...request,body:{...body,member_id:'57'}}])await assert.rejects(f.fn(req));assert.deepEqual(f.counts(),[0,0]);const other=fixture({envOverride:{RENDER_SERVICE_NAME:'mss-voice-assets'}});await assert.rejects(other.fn(request));assert.deepEqual(other.counts(),[0,0]);});
