import {createHash,timingSafeEqual} from 'node:crypto';
const failure=(code,status)=>Object.assign(Error(code),{code,status});
export function createFlashcardCacheOnly({env=process.env,pool,resolveVoice,normalizeText,hashText,findExistingAsset}={}){
 return async function cacheOnly({authorization,origin,fetchSite,body}){
  if(env.RENDER_SERVICE_ID!=='srv-db7ll5q5b2lc738d9upg'||env.RENDER_SERVICE_NAME!=='mss-voice-assets-qa'||env.INGLE_FLASHCARD_CACHE_ENABLED!=='true')throw failure('not_found',404);
  const secret=env.INGLE_FLASHCARD_CACHE_SECRET;
  if(typeof secret!=='string'||secret.length<43)throw failure('cache_not_configured',503);
  if(origin||fetchSite||typeof authorization!=='string')throw failure('unauthorised',401);
  const a=Buffer.from(authorization),b=Buffer.from('Bearer '+secret);
  if(a.length!==b.length||!timingSafeEqual(a,b))throw failure('unauthorised',401);
  const {member_id,text_id,text,accent}=body||{};
  if(Object.keys(body||{}).sort().join(',')!=='accent,member_id,text,text_id'||typeof member_id!=='string'||!/^\d{1,15}$/.test(member_id)||typeof text!=='string'||!text.trim()||Buffer.byteLength(text)>8192||typeof accent!=='string'||!['ca','us','uk','au','in','canadian','american','british','australian','indian','usa'].includes(accent))throw failure('invalid_flashcard',400);
  const rawHash=createHash('sha256').update(text).digest('hex');
  if(text_id!=='ingle-flashcard-'+member_id+'-'+rawHash.slice(0,24))throw failure('invalid_flashcard',400);
  const normal=normalizeText(text),textHash=hashText(normal);
  // Exact text, member-bound locator, and approved English voice. SELECT only.
  const {voiceProfile}=await resolveVoice({practiceLanguage:'en',accent,genderStyle:'female'});
  if(!voiceProfile?.id)throw failure('voice_unavailable',503);
  const item=(await pool.query("SELECT id FROM voice_text_items WHERE text_id=$1 AND text_hash=$2 AND text_type='ingle_flashcard' AND storage_type='cache'",[text_id,textHash])).rows[0];
  if(!item)return null;
  const asset=await findExistingAsset({textItemId:item.id,voiceProfileId:voiceProfile.id,textHash});
  if(asset?.asset_status!=='ready'||!asset.audio_url)return null;
  const url=new URL(asset.audio_url);if(url.protocol!=='https:'||url.username||url.password)throw failure('invalid_audio_url',503);
  return {url:url.href,...(asset.provider_request_id?{providerRequestId:asset.provider_request_id,model:asset.generation_model,characters:asset.character_count,cost:asset.generation_cost_usd}: {})};
 };
}
