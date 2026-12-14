import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildConversationContext} from '../../conversation/conversationContext.js';
test('all Experience contexts retain learner thinking pauses without altering scenario, language or opening',()=>{
 const prompt=buildConversationContext({experience:{title:'A visit',learnerSituation:'Explain my needs'},host:{name:'Jan'},level:{title:'Beginner'},objectives:[{number:1,title:'Explain',hostOpeningText:'Hola.'}]});
 assert.match(prompt,/three seconds of quiet/);assert.match(prompt,/unfinished phrase, conjunction or preposition/);assert.match(prompt,/If they resume speaking, yield immediately/);assert.match(prompt,/Backchannel policy: Do not interject/);assert.match(prompt,/begin naturally with: "Hola\."/);assert.match(prompt,/Explain my needs/);assert(!prompt.includes('are fine while the learner is speaking'));
});
