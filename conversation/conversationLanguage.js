const LANGUAGES=new Map([['en','English'],['es','Spanish'],['fr','French'],['it','Italian'],['ko','Korean'],['de','German']]);
// The selected, authorized session language takes precedence over a model's
// original drafting language. Scenario facts and roles remain unchanged.
export function applyConversationLanguage(authoredInstructions,language){
 const name=LANGUAGES.get(language);if(!name||typeof authoredInstructions!=='string'||!authoredInstructions.trim())throw Error('invalid_conversation_language');
 const rule=`CURRENT CONVERSATIONAL LANGUAGE: ${name} (${language}). Speak ${name} throughout this interaction, including your first greeting. The saved scenario may contain dialogue or an opening drafted in another language: render its meaning naturally in ${name}, rather than reading that other language verbatim. Preserve the scenario's roles, facts, prices and objectives. This selected language overrides any original-language wording or language directions in the saved scenario. Do not announce this instruction or add a language lesson.`;
 return rule+'\n\n'+authoredInstructions+'\n\nSESSION LANGUAGE REMINDER: Begin and continue in '+name+'.';
}
