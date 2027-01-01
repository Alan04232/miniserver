import {quickDate} from './updates.mjs';

// v0.6 messages have no thread ID. Preserve the entire existing conversation.
export const threadOf = message => message?.thread || 'original';
export function conversations(messages){
  const titles=new Map();
  for(const m of messages){
    const id=threadOf(m);
    const title=titles.get(id)||m.content.trim().replace(/\s+/g,' ').slice(0,48)||'Conversation';
    titles.delete(id);
    titles.set(id,title);
  }
  return Array.from(titles,([id,title])=>({id,title})).reverse();
}
export function context(messages,id){
  return messages.filter(m=>threadOf(m)===id).slice(-12).map(({role,content})=>({role,content}));
}
export function reminder(text,now=Date.now()){
  const raw=text.trim().replace(/^\/remind(?:\s+|$)/i,'').trim();
  const match=raw.match(/^in (\d{1,4})\s*(m|min|minutes?|h|hours?)\s+(.+)$/i);
  if(!match||!Number(match[1]))return {title:raw.slice(0,160),due:''};
  const minutes=Number(match[1])*(/^h/i.test(match[2])?60:1);
  return {title:match[3].slice(0,160),due:quickDate(minutes,now)};
}
