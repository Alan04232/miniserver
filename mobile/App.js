import {readFeeds,sources} from './src/rss.mjs';
import {threadOf,conversations,context,reminder} from './src/threads.mjs';
import rings from './glass/rings';
import {authenticate,syncNews,dashboard} from './src/supabase.mjs';
import {restore,workspace} from './src/privacy.mjs';
import Feather from '@expo/vector-icons/Feather';
import React,{useEffect,useState,useRef} from 'react';
import {SafeAreaView,View,Text,TextInput,Pressable,ScrollView,StyleSheet,Image,Linking,Alert,Platform,AppState,Switch,NativeModules,DeviceEventEmitter,Keyboard,StatusBar as DeviceBar} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import * as Notifications from 'expo-notifications';
import {StatusBar} from 'expo-status-bar';
import {DEFAULT_MODEL,parseLocalDate,focusTask,mergeFeed,validLink,linkHost,approvedImage} from './src/core.mjs';
import appConfig from './app.json';
import {compareVersions,defaults,preferences,quickDate} from './src/updates.mjs';
import {fetchLatestRelease,listFreeModels,chat,json,draftTask,loadApprovedImage} from './src/api';
Notifications.setNotificationHandler({handleNotification:async()=>({shouldShowBanner:true,shouldShowList:true,shouldPlaySound:true,shouldSetBadge:false})});
const C={bg:'#080E1B',panel:'rgba(12,21,56,0.72)',border:'rgba(194,215,255,0.32)',text:'#F2F7FF',muted:'#C0CDE9',blue:'#92E5FF',green:'#58E9C1',amber:'#FFC776',red:'#FF98AE'};
const Glass=({strength=1})=><Image accessible={false} pointerEvents="none" source={require('./glass/pane.png')}
 resizeMode="stretch" style={[s.fill,{opacity:strength}]}/>;
const Flow=()=> <Image pointerEvents="none" source={require('./glass/flow.png')} resizeMode="stretch" style={s.fill}/>;
function Completion({tasks}){
 const done=tasks.filter(t=>t.done).length;
 const percent=tasks.length?Math.round(100*done/tasks.length):0;
 return <View accessible accessibilityLabel={done+' of '+tasks.length+' tasks complete'} style={s.dial}>
   <Image source={rings[percent]} style={s.flow}/>
   <Text adjustsFontSizeToFit numberOfLines={1} style={s.percent}>{percent}%</Text>
   <Text style={{color:C.muted,fontSize:11,fontWeight:'600'}}>Done</Text>
 </View>;
}
const icons={Home:'home',Intel:'globe',Tasks:'check-square',Chat:'message-circle',Settings:'settings'};
const Button=({label,onPress,secondary=false,disabled=false,icon,danger=false})=>
 <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
 style={({pressed})=>[s.button,secondary&&s.secondary,danger&&{borderColor:'#86455F'},disabled&&{opacity:.5},pressed&&s.pressed]}>
 {secondary&&<Glass strength={0.52}/>}
 {icon&&<Feather name={icon} size={17} color={danger?C.red:secondary?C.text:'#101C40'}/>}
 <Text style={[s.buttonText,secondary&&{color:C.text},danger&&{color:C.red}]}>{label}</Text></Pressable>;
function Field({label,...props}){
 const [focus,setFocus]=useState(false);
 return <View style={{gap:7}}><Text style={s.label}>{label}</Text>
 <TextInput accessibilityLabel={label} autoCapitalize="none" placeholderTextColor="#8CA4BF" selectionColor={C.blue}
 onFocus={()=>setFocus(true)} onBlur={()=>setFocus(false)} style={[s.input,focus&&{borderColor:C.blue},props.multiline&&{maxHeight:124}]} {...props}/></View>;
}
const formatTime=value=>new Date(value).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
function dueText(value){
 if(!value)return 'No deadline';
 const d=new Date(value),today=new Date(),tomorrow=new Date();tomorrow.setDate(today.getDate()+1);
 const day=d.toDateString()===today.toDateString()?'Today':d.toDateString()===tomorrow.toDateString()?'Tomorrow':
 d.toLocaleDateString(undefined,{month:'short',day:'numeric',...(today.getFullYear()!==d.getFullYear()?{year:'numeric'}:{})});
 return day+' · '+formatTime(value);
}
const art={
 Space:[require('./glass/orbit.png'),'#89DEFF','aperture'],
 Software:[require('./glass/code.png'),'#C8B4FF','code'],
 Robotics:[require('./glass/robot.png'),'#FFCB93','settings'],
 'Embedded & FPGA':[require('./glass/chip.png'),'#78E6C4','cpu'],
 'AI Research':[require('./glass/signal.png'),'#A7C0FF','activity']
};
function Section({icon,children,count}){
 return <View style={s.section}>
   <View style={s.badgeIcon}><Feather name={icon} color={C.blue} size={18}/></View>
   <Text accessibilityRole="header" style={s.heading}>{children}</Text>
   {count!=null&&<Text style={s.total}>{count}</Text>}
 </View>;
}
function Story({article:a,lead,busy,onReminder}){
 const [expanded,setExpanded]=useState(false);
 const [photo,setPhoto]=useState(null),[loading,setLoading]=useState(false),[failed,setFailed]=useState(false);
 const [cover,accent,icon]=art[a.category]||art['AI Research'];
 const canLoad=approvedImage(a.image);
 const date=Date.parse(a.published);
 const toggle=async()=>{
   if(loading)return;
   if(photo){setPhoto(null);return;}
   setFailed(false);setLoading(true);
   try{setPhoto(await loadApprovedImage(a.image));}catch{setFailed(true);}
   finally{setLoading(false);}
 };
 const summary=a.summary?.replace(/\s+/g,' ').trim();
 return <View style={s.story}><Glass strength={0.74}/>
   {(lead||photo)&&<Image accessible accessibilityLabel={photo?'Publisher photo for '+a.title:a.category+' illustration'}
     source={photo?{uri:photo}:cover} resizeMode="cover" style={[s.cover,photo&&{aspectRatio:1.85}]}
     onError={()=>{if(photo){setPhoto(null);setFailed(true);}}}/>}
   <View style={s.storyBody}>
     <View style={[s.row,{flexWrap:'wrap',gap:6}]}>
       <View style={[s.topic,{backgroundColor:accent+'18'}]}>
         <Feather name={icon} size={14} color={accent}/>
         <Text style={[s.micro,{color:accent,flexShrink:1}]}>{a.category.toUpperCase()}</Text>
       </View>
       <Text style={s.byline}>{a.source}{Number.isFinite(date)?'  ·  '+new Date(date).toLocaleDateString(undefined,{day:'numeric',month:'short'}):''}</Text>
     </View>
     <Text selectable accessibilityRole="header" style={[s.headline,lead&&{fontSize:22,lineHeight:28}]}>{a.title}</Text>
     {summary?<View style={{gap:5}}>
       <Text style={s.micro}>{a.summaryType==='Source excerpt'?'FROM THE SOURCE':'SUMMARY'}</Text>
       <Text selectable style={s.excerpt}>{!expanded&&summary.length>185?summary.slice(0,180).replace(/\s+\S*$/,'')+'…':summary}</Text>
       {summary.length>185&&<Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setExpanded(v=>!v)} style={s.inline}>
         <Text style={s.inlineText}>{expanded?'Show less':'More details'}</Text>
         <Feather name={expanded?'chevron-up':'chevron-down'} size={16} color={C.blue}/>
       </Pressable>}
     </View>:<Text style={s.small}>Open the article for the full story.</Text>}
     {failed&&<Text accessibilityLiveRegion="polite" style={s.small}>Photo unavailable. You can still read the article.</Text>}
     <View style={[s.row,s.rule,{gap:4,flexWrap:'wrap'}]}>
       <Pressable accessibilityRole="button" onPress={()=>openArticle(a.url)} style={s.inline}>
         <Text style={s.inlineText}>Read article</Text><Feather name="arrow-up-right" size={17} color={C.blue}/>
       </Pressable>
       <View style={{flexDirection:'row',gap:4}}>
         {canLoad&&<Pressable accessibilityRole="button" accessibilityLabel={photo?'Hide publisher photo':'Load publisher photo'} disabled={loading} onPress={toggle} style={s.mini}>
           <Feather name="image" size={17} color={C.text}/><Text style={s.miniText}>{loading?'…':photo?'Hide':'Photo'}</Text>
         </Pressable>}
         <Pressable accessibilityRole="button" accessibilityLabel="Remind me to read" onPress={onReminder} disabled={busy} style={s.mini}><Feather name="bell" color={C.text} size={18}/></Pressable>
       </View>
     </View>
   </View>
 </View>;
}
const openArticle=(url)=>{const host=linkHost(url);if(!host)return;Alert.alert('Open external article?',`You will leave HELIX and visit ${host}.`,[{text:'Cancel',style:'cancel'},{text:'Open',onPress:()=>Linking.openURL(url).catch(()=>Alert.alert('Could not open article'))}]);};
const Panel=({children})=><View style={s.panel}><Glass/>{children}</View>;
const Title=({children})=><Text style={s.heading}>{children}</Text>;
async function notifyAt(title,date){if(Platform.OS==='android')await Notifications.setNotificationChannelAsync('reminders',{name:'Reminders',importance:Notifications.AndroidImportance.HIGH,lockscreenVisibility:Notifications.AndroidNotificationVisibility.PRIVATE});let p=await Notifications.getPermissionsAsync();if(!p.granted)p=await Notifications.requestPermissionsAsync();if(!p.granted)return null;return Notifications.scheduleNotificationAsync({content:{title:'HELIX reminder',body:title,sound:true},trigger:{type:Notifications.SchedulableTriggerInputTypes.DATE,date,...(Platform.OS==='android'?{channelId:'reminders'}:{})}});}
export default function App(){const [tab,setTab]=useState('Home'),[ready,setReady]=useState(false),[tasks,setTasks]=useState([]),[privateFeed,setFeed]=useState([]),[messages,setMessages]=useState([]),[model,setModel]=useState(DEFAULT_MODEL),[models,setModels]=useState([DEFAULT_MODEL]),[key,setKey]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[session,setSession]=useState(null),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[task,setTask]=useState(''),[taskRequest,setTaskRequest]=useState(''),[when,setWhen]=useState(''),[prompt,setPrompt]=useState(''),[filter,setFilter]=useState('All'),[release,setRelease]=useState(null),[updateStatus,setUpdateStatus]=useState('Not checked'),[checking,setChecking]=useState(false);
const [editor,setEditor]=useState(''),[draftKey,setDraftKey]=useState(''),[restoreFailed,setRestoreFailed]=useState(false);
const [typing,setTyping]=useState(false),[sending,setSending]=useState(false),[chatError,setChatError]=useState('');
const inFlight=useRef(false);
useEffect(()=>{
 const show=Keyboard.addListener('keyboardDidShow',()=>setTyping(true));
 const hide=Keyboard.addListener('keyboardDidHide',()=>setTyping(false));
 return ()=>{show.remove();hide.remove();};
},[]);
useEffect(()=>{
 if(!editor)return;
 NativeModules.HelixVault.protectEditor(true);
 return ()=>NativeModules.HelixVault.protectEditor(false);
},[editor]);
const closeEditor=()=>{setEditor('');setDraftKey('');setEmail('');setPassword('');};
useEffect(()=>{
 const sub=AppState.addEventListener('change',state=>{if(state!=='active')closeEditor();});
 return ()=>sub.remove();
},[]);
useEffect(()=>{(async()=>{try{
 try{
 const config=JSON.parse(await AsyncStorage.getItem('helix.display')||'{}');
 setPreset(preferences(config.preset)||defaults);
 setHidden(optional.filter(t=>Array.isArray(config.hidden)&&config.hidden.includes(t)));
 }catch{}
 const restored=await restore(AsyncStorage,SecureStore,NativeModules.HelixVault);
 const d=restored.clean;
 setTasks(d.tasks);setFeed(mergeFeed([],d.feed));setMessages(d.messages);setModel(d.model||DEFAULT_MODEL);
 setKey(restored.key);setSession(restored.session);setReady(true);
 }catch{setRestoreFailed(true);}})();},[]);
useEffect(()=>{if(ready)NativeModules.HelixVault.write(JSON.stringify(workspace({tasks,feed:privateFeed,messages,model,cacheId:session?.cacheId}))).catch(()=>setStatus('Local save failed.'));},[ready,tasks,privateFeed,messages,model,session]);
const run=async(fn)=>{if(busy)return;setBusy(true);setStatus('');try{await fn();}catch(e){setStatus(e.message);}finally{setBusy(false);}};
const optional=['Intel','Chat','AI task drafts','Completed tasks'];
const [hidden,setHidden]=useState([]),[preset,setPreset]=useState(defaults),[offer,setOffer]=useState(null);
const visible=name=>!hidden.includes(name);
const [publicFeed,setPublic]=useState([]),[refreshing,setRefreshing]=useState(false),[newsInfo,setNewsInfo]=useState('');
const [now,setNow]=useState(Date.now());
const fetching=useRef(false),lastFetch=useRef(0);
const feed=session&&privateFeed.length?privateFeed:publicFeed;
const usePublic=ready&&!session&&visible('Intel');
const refreshPublic=async(force=false)=>{
 if(fetching.current||!usePublic)return;
 fetching.current=true;
 try{
   if(!lastFetch.current){
     try{
       const saved=JSON.parse(await AsyncStorage.getItem('helix.rss')||'null');
       if(Array.isArray(saved?.items)&&saved.items.length){
         setPublic(mergeFeed([],saved.items));lastFetch.current=Number(saved.time)||0;
         setNewsInfo('Saved on this phone');
       }
     }catch{}
   }
   const age=Date.now()-lastFetch.current;
   if(!force&&age>=0&&age<3600000)return;
   setRefreshing(true);setNewsInfo('');
   const {results,count}=await readFeeds(url=>NativeModules.HelixNetwork.rss(url),rows=>setPublic(old=>mergeFeed(old,rows).slice(0,80)));
   if(!count){setNewsInfo('Could not reach the feeds. Check your connection and retry.');return;}
   lastFetch.current=Date.now();
   setNewsInfo(count+' of '+sources.length+' sources updated');
   await AsyncStorage.setItem('helix.rss',JSON.stringify({time:lastFetch.current,items:results}));
 }catch{setNewsInfo('Could not save the news cache.');}
 finally{fetching.current=false;setRefreshing(false);}
};
useEffect(()=>{
 const timer=setInterval(()=>setNow(Date.now()),60000);
 if(usePublic)refreshPublic();
 const sub=AppState.addEventListener('change',state=>{if(state==='active'){setNow(Date.now());if(usePublic)refreshPublic();}});
 return ()=>{clearInterval(timer);sub.remove();};
},[usePublic]);

const saveDisplay=(nextHidden,nextPreset)=>run(async()=>{
 await AsyncStorage.setItem('helix.display',JSON.stringify({hidden:nextHidden,preset:nextPreset}));
 setHidden(nextHidden);setPreset(nextPreset);
 if(nextPreset!==preset){setOffer(null);setUpdateStatus('Presets updated.');}
});
const checkUpdate=async()=>{
 if(checking)return;
 setChecking(true);setRelease(null);setOffer(null);setUpdateStatus('Checking…');
 try{
   const found=await fetchLatestRelease();
   const newer=found&&compareVersions(found.version,appConfig.expo.version)>0;
   if(newer)setRelease(found);
   if(found?.preset?.revision>preset.revision){
     const p=found.preset;setOffer(p);
     setUpdateStatus('New reminder shortcuts: '+p.minutes.join(', ')+' min. Home feed: '+p.stories+' articles.');
   }else setUpdateStatus(newer?'An Android update is available.':'You are up to date.');
 }catch{setUpdateStatus('Could not check for updates. Try again later.');}finally{setChecking(false);}
};
const [progress,setProgress]=useState(null);
useEffect(()=>{
 const sub=DeviceEventEmitter.addListener('helixUpdateProgress',setProgress);
 return ()=>sub.remove();
},[]);
const openUpdate=async()=>{
 if(!release?.apk||checking)return;
 setChecking(true);setProgress(0);setUpdateStatus('Downloading…');
 const {version,apk,delta}=release;
 try{
   const result=await NativeModules.HelixUpdates.update(version,apk.size,apk.hash,delta?.size||0,delta?.hash||'');
   setUpdateStatus(result==='permission'?'Allow HELIX to request installation, then return and tap Update again.':'Confirm Update in Android. Your saved data stays in place.');
 }catch(e){
   if(delta){setRelease({...release,delta:null});setUpdateStatus('Small update unavailable. Tap Update to try the full APK.');}
   else setUpdateStatus(e.message||'Update failed. Try again.');
 }finally{setChecking(false);setProgress(null);}
};
const saveKey=()=>run(async()=>{
 const value=draftKey.trim();
 if(value){await SecureStore.setItemAsync('openrouter',value);setKey(value);}
 else if(!key)throw Error('Enter an API key.');
 closeEditor();setStatus('OpenRouter saved.');
});
const forget=(router)=>Alert.alert('Delete '+(router?'OpenRouter':'Supabase')+' connection?',
 router?'Remove the saved key from this phone?':'Remove the saved session and cached articles from this phone? Your Supabase account and cloud articles will remain.',
 [{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>run(async()=>{
   if(router){await SecureStore.deleteItemAsync('openrouter');setKey('');setModels([DEFAULT_MODEL]);setModel(DEFAULT_MODEL);}
   else {await SecureStore.deleteItemAsync('supabase.session');setSession(null);setFeed([]);setFilter('All');}
   closeEditor();setStatus('Connection removed from this phone.');
 })}]);
const actions=(router,saved)=><View style={s.row}>
 <Button secondary icon={saved?'edit-2':'plus'} label={saved?'Edit':'Set up'} disabled={busy} onPress={()=>{closeEditor();setStatus('');setEditor(router?'router':'supabase');}}/>
 {saved&&<Button secondary danger icon="trash-2" disabled={busy} label="Delete" onPress={()=>forget(router)}/>}
</View>;
const makeDraft=()=>run(async()=>{if(!taskRequest.trim())throw Error('Describe your task first.');const draft=await draftTask(key.trim(),model,taskRequest.trim());setTask(draft.title);setWhen(draft.due);setStatus('Draft ready. Review the title and date, then tap Add task.');});
const addTask=()=>run(async()=>{const title=task.trim();if(!title)throw Error('Enter a task title.');const date=when.trim()?parseLocalDate(when):null;if(when.trim()&&(!date||date.getTime()<=Date.now()))throw Error('Use a future date: YYYY-MM-DD HH:mm.');let notif=null,warning='';if(date)try{notif=await notifyAt(title,date);if(!notif)warning=' Notification permission was not granted.';}catch(e){warning=' Reminder could not be scheduled: '+e.message;}setTasks(old=>[...old,{id:Date.now().toString(),title,due:date?.toISOString()||null,done:false,notif}]);setTask('');setWhen('');setTaskRequest('');setStatus('Task saved.'+warning);});
const complete=async(t)=>{if(t.notif){try{await Notifications.cancelScheduledNotificationAsync(t.notif);}catch(e){setStatus('Could not cancel reminder: '+e.message);return;}}setTasks(old=>old.map(x=>x.id===t.id?{...x,done:true,notif:null}:x));};
const remove=async(t)=>{if(t.notif)try{await Notifications.cancelScheduledNotificationAsync(t.notif);}catch(e){setStatus(e.message);return;}setTasks(old=>old.filter(x=>x.id!==t.id));};
const connect=async(previous)=>{
 const auth=await authenticate(json,{email,password},previous);
 // Persist a rotated refresh token before further network requests.
 if(previous){
   await SecureStore.setItemAsync('supabase.session',JSON.stringify(auth.session));
   setSession(auth.session);
 }
 const fresh=previous?(await readFeeds(url=>NativeModules.HelixNetwork.rss(url),()=>{})).results:publicFeed;
 const articles=await syncNews(json,auth.token,fresh);
 if(!previous){
   await SecureStore.setItemAsync('supabase.session',JSON.stringify(auth.session));
   setSession(auth.session);closeEditor();Keyboard.dismiss();
 }
 setFeed(articles);setFilter('All');
 setStatus('Supabase connected · '+articles.length+' stories. '+(fresh.length?'':'Tap Sync in Intel to retry live feeds.'));
};
const login=()=>run(()=>connect(null));
const sync=()=>run(()=>connect(session));
const [selected,setSelected]=useState(null),[history,setHistory]=useState(false),[limit,setLimit]=useState(16);
const threads=React.useMemo(()=>conversations(messages),[messages]);
const active=selected??threads[0]?.id??'original';
const current=React.useMemo(()=>messages.filter(m=>threadOf(m)===active),[messages,active]);
const changeChat=id=>{setChatError('');setSelected(id);setHistory(false);setLimit(16);setPrompt('');setStatus('');};
const newChat=()=>changeChat('chat-'+Date.now());
const clearChat=()=>Alert.alert('Delete this conversation?','Only this chat will be removed from this phone.',[
 {text:'Cancel'},{text:'Delete',style:'destructive',onPress:()=>{
  setMessages(old=>old.filter(m=>threadOf(m)!==active));changeChat(null);
 }}]);
const draftReminder=text=>{
 const draft=reminder(text);
 const apply=()=>{setTask(draft.title);setWhen(draft.due);setTaskRequest('');setPrompt('');navigate('Tasks');setStatus('Review the task and time, then tap Add task.');};
 if(task||when||taskRequest)Alert.alert('Replace unsaved task draft?','Saved tasks will be kept.',[{text:'Cancel'},{text:'Replace',onPress:apply}]);
 else apply();
};
const send=async()=>{
 const text=prompt.trim();
 if(!text||inFlight.current)return;
 if(/^\/remind(?:\s|$)/i.test(text))return draftReminder(text);
 if(!key.trim()){setStatus('Set up OpenRouter in Settings for AI chat. /remind works offline.');return;}
 inFlight.current=true;
 setSending(true);setStatus('');setChatError('');
 try{
   if(text.length>8000)throw Error('Message is too long.');
   const next=[...messages,{role:'user',content:text,thread:active}];
   setSelected(active);setLimit(16);setMessages(next);setPrompt('');
   const reply=await chat(key.trim(),model,[{role:'system',content:'You are HELIX, a personal engineering and productivity assistant. Give concise answers. You cannot schedule tasks or fetch live news. For a reminder, suggest using the Reminder button and reviewing the draft.'},...context(next,active)]);
   setMessages(old=>[...old,{role:'assistant',content:reply,thread:active}]);
 }catch(error){setChatError(error.message||'Could not get a reply.');}
 finally{inFlight.current=false;setSending(false);}
};
const scroll=useRef(null);
const navigate=t=>{Keyboard.dismiss();closeEditor();setHistory(false);setStatus('');if(t!==tab)setFeedLimit(12);setTab(t);if(t===tab)scroll.current?.scrollTo({y:0,animated:true});};
const {task:next,label:focusLabel}=React.useMemo(()=>focusTask(tasks,now),[tasks,now,tab]);
const categories=React.useMemo(()=>['All',...new Set(feed.map(a=>a.category))],[feed]);
const [feedLimit,setFeedLimit]=useState(12);
const [taskLimit,setTaskLimit]=useState(16);
const filtered=tab==='Intel'?feed.filter(a=>filter==='All'||a.category===filter):[];

const articles=items=>items.length?items.map((a,i)=>
 <Story key={a.url+'|'+(a.image||'')} article={a} lead={i===0} busy={busy} onReminder={()=>draftReminder('Read '+a.title)}/>):<Panel><Title>{feed.length?'No matching stories':!session&&refreshing?'Fetching headlines…':'No articles yet'}</Title><Text style={s.small}>{feed.length?'Choose another category.':session?'Open Intel and tap Sync to fetch stories.':refreshing?'NASA · GitHub Blog · arXiv':newsInfo||'Read public news without an account.'}</Text>{!session&&!feed.length&&!refreshing&&<Button secondary icon="refresh-cw" label="Refresh news" onPress={()=>refreshPublic(true)}/>}</Panel>;
const taskRows=(items)=>items.length?<>{items.slice(0,taskLimit).map(t=><View key={t.id} style={[s.panel,s.row,{padding:8,gap:3,borderLeftColor:t.done?C.green:t.due&&Date.parse(t.due)<now?C.amber:C.blue,borderLeftWidth:3}]}><Glass strength={0.65}/>
 <Pressable accessibilityRole="checkbox" accessibilityState={{checked:t.done,disabled:t.done}} disabled={t.done}
 accessibilityLabel={'Complete '+t.title} onPress={()=>complete(t)} style={s.target}>
 <Feather name={t.done?'check-circle':'circle'} size={23} color={t.done?C.green:C.blue}/></Pressable>
 <View style={{flex:1,gap:4}}><Text style={[s.body,t.done&&{textDecorationLine:'line-through',color:C.muted}]}>{t.title}</Text>
 <Text style={[s.small,!t.done&&t.due&&new Date(t.due)<new Date()&&{color:C.amber}]}>{dueText(t.due)}{t.notif?' · Reminder set':''}</Text></View>
 <Pressable accessibilityRole="button" accessibilityLabel={'Delete '+t.title} style={s.target} onPress={()=>Alert.alert('Delete task?',t.title,[{text:'Cancel'},{text:'Delete',style:'destructive',onPress:()=>remove(t)}])}>
 <Feather name="trash-2" size={19} color={C.red}/></Pressable></View>)}{items.length>taskLimit&&<Button secondary label="Show more tasks" onPress={()=>setTaskLimit(n=>n+16)}/>}</>:<Text style={s.small}>No tasks here yet.</Text>;
// Keep selectable messages stable while the composer changes.
const chatRows=React.useMemo(()=>tab==='Chat'&&!history?
 current.slice(-limit).map((m,i)=><View key={current.length-Math.min(limit,current.length)+i} style={[s.panel,{maxWidth:'92%',borderRadius:21,borderBottomLeftRadius:m.role==='user'?21:5,borderBottomRightRadius:m.role==='user'?5:21,gap:6,paddingBottom:5,alignSelf:m.role==='user'?'flex-end':'flex-start'},m.role==='user'&&{backgroundColor:'#163658',borderColor:'#6896CB'}]}><Glass strength={0.72}/>
 <Text style={s.eyebrow}>{m.role==='user'?'YOU':'HELIX'}</Text><Text selectable style={s.body}>{m.content}</Text>
 <Pressable accessibilityRole="button" disabled={busy} style={{flexDirection:'row',gap:7,alignItems:'center',minHeight:44}} onPress={()=>draftReminder(m.content)}>
 <Feather name="bell" color={C.blue} size={16}/><Text style={[s.action,{paddingVertical:0}]}>Reminder</Text></Pressable></View>):null,[tab,history,current,limit,busy,task,when,taskRequest]);
return <SafeAreaView style={s.safe}><StatusBar style="light" backgroundColor="transparent" translucent/>
 <Image pointerEvents="none" style={s.flow} resizeMode="stretch" source={require('./glass/sky.png')}/>
 {!typing&&<View style={s.header}><View style={{flexDirection:'row',gap:9,alignItems:'center'}}><View style={s.mark}><Flow/><Feather name="layers" color="white" size={20}/></View><Text style={s.brand}>HELIX</Text></View><View style={s.mode}>
 <View style={{width:7,height:7,borderRadius:4,backgroundColor:session?C.green:C.muted}}/>
 <Text style={[s.small,{color:session?C.green:C.muted}]}>{session?'Private feed':'On device'}</Text></View></View>}
 {ready&&tab==='Chat'&&<View style={[s.row,{paddingHorizontal:16}]}>
   <Pressable accessibilityRole="button" disabled={sending} onPress={()=>setHistory(!history)} style={{flex:1,flexDirection:'row',gap:8,alignItems:'center',minHeight:48}}>
    <Feather name={history?'chevron-left':'menu'} color={C.blue} size={20}/>
    <Text numberOfLines={1} style={s.heading}>{history?'Conversations':threads.find(t=>t.id===active)?.title||'New chat'}</Text>
   </Pressable>
   <Pressable accessibilityLabel="New chat" accessibilityRole="button" disabled={sending} onPress={newChat} style={s.target}><Feather name="plus" color={C.blue} size={23}/></Pressable>
   {!history&&current.length>0&&<Pressable accessibilityLabel="Delete this chat" accessibilityRole="button" disabled={sending} onPress={clearChat} style={s.target}><Feather name="trash-2" color={C.red} size={19}/></Pressable>}
 </View>}
 <ScrollView ref={scroll} key={tab==='Chat'?(history?'history':active):tab} style={{flex:1}} contentContainerStyle={s.content} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled"
 onLayout={()=>{if(tab==='Chat'&&!history&&limit===16&&current.length)scroll.current?.scrollToEnd({animated:false});}}
 onContentSizeChange={()=>{if(tab==='Chat'&&!history&&limit===16&&current.length)scroll.current?.scrollToEnd({animated:false});}}>
 {!ready?<Text style={s.body}>{restoreFailed?'Could not open saved data. Close and reopen HELIX to retry.':'Loading local workspace…'}</Text>:<>
 {tab==='Home'&&<>
 <View style={[s.row,{flexWrap:'wrap'}]}><Text accessibilityRole="header" style={s.hero}>Today</Text>
 <Text style={s.date}>{new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})}</Text></View>
 <View style={[s.panel,s.focus]}><Glass/>
 <View style={s.row}>
   <View style={{flex:1,gap:7}}>
    <View style={{flexDirection:'row',gap:7,alignItems:'center'}}><Feather name="clock" color={C.blue} size={16}/><Text style={[s.eyebrow,focusLabel==='OVERDUE'&&{color:C.amber}]}>{next?focusLabel:'YOUR SCHEDULE'}</Text></View>
    <Text numberOfLines={3} style={s.focusTitle}>{next?.title||'No pending tasks'}</Text>
    {next&&<Text style={[s.small,{color:focusLabel==='OVERDUE'?C.amber:C.green}]}>{dueText(next.due)}</Text>}
   </View>
   {visible('Completed tasks')&&<Completion tasks={tasks}/>}
 </View>

 <View style={s.stats}>{[['Pending',tasks.filter(t=>!t.done).length,C.blue],['News',feed.length,C.text],['Done',tasks.filter(t=>t.done).length,C.green]].filter(([name])=>(name!=='News'||visible('Intel'))&&(name!=='Done'||visible('Completed tasks'))).map(([label,n,color])=>
 <Pressable accessibilityRole="button" onPress={()=>navigate(label==='News'?'Intel':'Tasks')} key={label} style={({pressed})=>[s.metric,pressed&&s.pressed]}><Glass strength={0.8}/>
   <View style={s.metricValue}><Feather name={{Pending:'clock',News:'globe',Done:'check-circle'}[label]} size={16} color={color}/><Text style={[s.number,{color}]}>{n}</Text></View>
   <Text style={s.caption}>{label}</Text></Pressable>)}</View>
 <Button icon={next?'calendar':'plus'} label={next?'Manage schedule':'Add a task'} onPress={()=>navigate('Tasks')}/></View>
 {visible('Intel')&&<><View style={s.row}><Text accessibilityRole="header" style={s.sectionTitle}>Daily briefing</Text><Pressable accessibilityRole="button" onPress={()=>navigate('Intel')}><Text style={s.action}>All news →</Text></Pressable></View>{articles(feed.slice(0,preset.stories))}</>}</>}
 {tab==='Intel'&&<><View style={s.row}><Text accessibilityRole="header" style={s.hero}>News</Text>{session?<Button icon="refresh-cw" label="Sync" disabled={busy} onPress={sync}/>:<Button secondary icon="refresh-cw" label={refreshing?'Loading…':'Refresh'} disabled={refreshing} onPress={()=>refreshPublic(true)}/>}</View>
 {!session&&feed.length>0&&<Text accessibilityLiveRegion="polite" style={s.small}>{refreshing?'Updating feeds…':newsInfo}</Text>}{categories.length>1&&<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>{categories.map(c=><Pressable key={c} onPress={()=>{setFilter(c);setFeedLimit(12);scroll.current?.scrollTo({y:0,animated:false});}} accessibilityRole="button" accessibilityState={{selected:filter===c}} style={[s.pill,filter===c&&{backgroundColor:'#194263',borderColor:C.blue}]}><Text style={{color:C.text}}>{c}</Text></Pressable>)}</ScrollView>}{articles(filtered.slice(0,feedLimit))}{filtered.length>feedLimit&&<Button secondary label="Show more stories" onPress={()=>setFeedLimit(n=>n+12)}/>}</>}{tab==='Tasks'&&<><Text style={s.hero}>Tasks</Text>{visible('AI task drafts')&&<Panel><Section icon="zap">AI draft</Section><Field label="Describe your task to HELIX" value={taskRequest} onChangeText={setTaskRequest} multiline placeholder="Remind me tomorrow at 9 AM to study signals…"/><Button secondary icon="edit" label="Draft task with AI" onPress={makeDraft} disabled={busy||!taskRequest.trim()}/><Text style={s.small}>Review the draft below before saving. Manual entry works offline.</Text></Panel>}<Panel><Section icon="calendar">New task</Section><Field label="Task" value={task} onChangeText={setTask} placeholder="What needs doing?"/><Field label="Remind me (optional, local time)" value={when} onChangeText={setWhen} placeholder="YYYY-MM-DD HH:mm"/><ScrollView horizontal contentContainerStyle={{gap:8}}>{preset.minutes.map(m=><Button key={m} secondary label={'+'+m+' min'} onPress={()=>setWhen(quickDate(m))}/>)}</ScrollView><Button icon="plus" label="Add task"  onPress={addTask} disabled={busy}/></Panel><Section icon="clock" count={tasks.filter(t=>!t.done).length}>Pending</Section>{taskRows(tasks.filter(t=>!t.done))}{visible('Completed tasks')&&<><Section icon="check-circle" count={tasks.filter(t=>t.done).length}>Completed</Section>{taskRows(tasks.filter(t=>t.done))}</>}</>}{tab==='Chat'&&(history?<>{threads.length===0&&<Text style={s.small}>Your conversations will appear here.</Text>}
 {threads.map(t=><Pressable key={t.id} accessibilityRole="button" onPress={()=>changeChat(t.id)} style={[s.panel,s.row]}><Glass/>
 <Feather name="message-square" size={18} color={C.blue}/><Text numberOfLines={2} style={[s.body,{flex:1}]}>{t.title}</Text>
 {t.id===active&&<Feather name="check" color={C.green} size={18}/>}</Pressable>)}</>:<>
 <View style={{gap:6}}><View style={s.metricValue}><Feather name="cpu" size={15} color={C.green}/><Text numberOfLines={1} style={[s.eyebrow,{flexShrink:1}]}>{model}</Text></View>
 <Text style={s.byline}>OpenRouter receives up to 12 recent messages. Keep secrets out of chat.</Text></View>
 {!current.length&&<Panel><View style={s.assistant}><Flow/><Feather name="layers" size={26} color="white"/></View><Text style={s.focusTitle}>How can I help?</Text>
 <Text style={s.body}>Ask a question or prepare a reminder offline. Review the time before saving it.</Text>
 <Button secondary icon="clock" label="Draft a reminder" onPress={()=>setPrompt('/remind in 30 min ')}/>
 {visible('Intel')&&<Button secondary icon="globe" label="Read my news" onPress={()=>navigate('Intel')}/>}
 {!key&&<Button label="Set up AI chat" onPress={()=>navigate('Settings')}/>}</Panel>}
 {current.length>limit&&<Button secondary label="Earlier messages" onPress={()=>setLimit(n=>n+16)}/>}
 {chatRows}
 {sending&&<Text accessibilityLiveRegion="polite" style={s.small}>Waiting for HELIX…</Text>}
 {chatError?<Text style={s.small}>{chatError}</Text>:null}</>)}{tab==='Settings'&&<><Text style={s.hero}>Settings</Text><Panel><Section icon="download-cloud">App updates</Section><Text style={s.eyebrow}>v{appConfig.expo.version} · Presets {preset.revision}</Text><Text accessibilityLiveRegion="polite" style={[s.body,{color:release?C.green:C.muted}]}>{updateStatus}</Text><Button icon="refresh-cw" label={progress!==null?(progress===100?'Verifying…':progress+'% downloaded'):checking?'Checking…':'Check for updates'} disabled={checking} onPress={checkUpdate}/>{offer&&<Button label="Apply presets now" disabled={busy||checking} onPress={()=>saveDisplay(hidden,offer)}/>}
{progress!==null&&<View style={{height:6,borderRadius:3,backgroundColor:C.border}}><View style={{height:6,borderRadius:3,width:progress+'%',backgroundColor:C.blue}}/></View>}
{release&&release.apk&&progress===null&&<Button icon="download" disabled={checking||busy} label={'Update to v'+release.version+' · '+((release.delta||release.apk).size/1000000).toFixed(1)+' MB'} onPress={openUpdate}/>}
{release&&!release.apk&&<Text style={s.small}>No verified download is available.</Text>}
<Text style={s.small}>{release?.delta?'Only changed parts will download. ':''}Android asks you to confirm installation. If prompted, allow installs from HELIX, then return here.</Text></Panel>
<Panel><Section icon="sliders">Customize HELIX</Section>
{optional.map(name=><View key={name} style={[s.row,s.rule]}><Text style={[s.body,{flexShrink:1}]}>{name}</Text><Switch accessibilityLabel={name} disabled={busy} value={visible(name)} onValueChange={enabled=>saveDisplay(enabled?hidden.filter(x=>x!==name):[...hidden,name],preset)}/></View>)}
<Text style={s.small}>Hide features without losing their data. Turn them back on anytime.</Text>
</Panel><Text style={s.sectionTitle}>Connections</Text><Panel><Section icon="cpu">OpenRouter</Section>
{editor!=='router'?actions(true,!!key):<>
<Field label={key?'Replacement key (leave blank to keep current key)':'API key'} value={draftKey} onChangeText={setDraftKey} secureTextEntry autoComplete="off" importantForAutofill="no" autoCorrect={false}/>
<Button label="Save" disabled={busy||(!key&&!draftKey.trim())} onPress={saveKey}/>
<Button secondary label="Cancel" disabled={busy} onPress={closeEditor}/>
<Button secondary label="Get API key ↗" onPress={()=>Linking.openURL('https://openrouter.ai/keys')}/><Button secondary label="Discover free models" disabled={busy} onPress={()=>run(async()=>{setModels(await listFreeModels());setStatus('Free models loaded.');})}/><Text style={s.small}>Selected: {model}</Text><ScrollView style={{maxHeight:180}} nestedScrollEnabled>{models.map(m=><Pressable key={m} onPress={()=>setModel(m)} style={{padding:10,backgroundColor:m===model?'#194263':'transparent'}}><Text style={s.body}>{m}</Text></Pressable>)}</ScrollView><Button secondary label="Test connection (uses one AI request)" disabled={busy} onPress={()=>run(async()=>{await chat(draftKey.trim()||key,model,[{role:'user',content:'Reply OK.'}]);setStatus('OpenRouter request succeeded.');})}/>
</>}</Panel>
<View onLayout={()=>{if(editor==='supabase')scroll.current?.scrollToEnd({animated:false});}}><Panel><Section icon="database">Supabase</Section>
{!session&&<Text style={s.small}>Optional private feed. Public news works without an account.</Text>}
{editor!=='supabase'?actions(false,!!session):<>
<Text style={s.small}>Only news syncs. Up to 50 RSS stories will be saved in your private feed. Your password is never saved.</Text>
<Text style={s.small}>First time? Open Authentication, choose Add user → Create new user and enable Auto Confirm User. Return here with that email and a separate app password.</Text>
<Button secondary icon="external-link" label="Open Authentication" onPress={()=>Linking.openURL(dashboard).catch(()=>setStatus('Could not open the dashboard.'))}/>
<Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="off" autoCorrect={false}/>
<Field label="App password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="off" importantForAutofill="no" autoCorrect={false}/>
<Button label={busy?'Connecting…':'Connect Supabase'} disabled={busy||!email.trim()||!password} onPress={login}/>
<Button secondary label="Cancel" disabled={busy} onPress={closeEditor}/>
</>}</Panel></View></>}</>}</ScrollView>
 {status?<View style={s.feedback}><Text accessibilityLiveRegion="polite" style={[s.small,{flex:1,color:C.text}]}>{status}</Text>
 <Pressable accessibilityLabel="Dismiss message" accessibilityRole="button" style={s.target} onPress={()=>setStatus('')}><Feather name="x" size={19} color={C.muted}/></Pressable></View>:null}
 {ready&&tab==='Chat'&&!history&&<View style={s.composer}><Glass strength={0.68}/>
 <TextInput accessibilityLabel="Message" placeholder="Message or /remind…" placeholderTextColor="#8CA4BF" value={prompt} onChangeText={setPrompt} multiline
 style={[s.input,{flex:1,maxHeight:120}]} onFocus={()=>requestAnimationFrame(()=>scroll.current?.scrollToEnd({animated:false}))}/>
 <Pressable accessibilityLabel={sending?'Thinking':'Send message'} accessibilityRole="button" disabled={sending||!prompt.trim()} onPress={send}
 style={[s.target,{borderRadius:24,backgroundColor:'#F4F6FF',opacity:!prompt.trim()&&!sending ? .45 : 1}]}><Feather name={sending?'clock':'arrow-up'} size={24} color={C.bg}/></Pressable></View>}
 {!typing&&<View style={s.nav}><Glass/>{Object.keys(icons).map(t=>visible(t)&&<Pressable key={t} accessibilityLabel={t} accessibilityRole="tab" accessibilityState={{selected:tab===t}} onPress={()=>navigate(t)} style={[s.navItem,tab===t&&s.selectedTab]}>{tab===t&&<Glass/>}
 <View style={s.navIcon}><Feather name={icons[t]} size={20} color={tab===t?'#FFFFFF':C.muted}/></View>
 <Text adjustsFontSizeToFit numberOfLines={1} style={{color:tab===t?'#FFFFFF':C.muted,fontWeight:tab===t?'700':'500',fontSize:12,lineHeight:17}}>{t}</Text></Pressable>)}</View>}</SafeAreaView>}
const s=StyleSheet.create({
 focus:{gap:14,padding:16,backgroundColor:'rgba(29,45,112,0.62)',borderTopColor:'#A8CBF6',borderRadius:29},
 story:{overflow:'hidden',backgroundColor:'rgba(9,17,46,0.82)',borderTopColor:'#93A9DA',borderRadius:26,borderColor:C.border,borderWidth:1},
 cover:{width:'100%',height:undefined,aspectRatio:720/272,backgroundColor:'#11233D'},
 storyBody:{padding:16,paddingBottom:10,gap:12},
 topic:{maxWidth:'100%',borderRadius:9,paddingHorizontal:9,paddingVertical:6,flexDirection:'row',alignItems:'center',gap:6},
 headline:{fontSize:19,lineHeight:25,fontWeight:'700',letterSpacing:-0.35,color:C.text},
 micro:{fontSize:11,fontWeight:'700',letterSpacing:1.1,color:C.muted},
 excerpt:{fontSize:15,lineHeight:23,color:'#D3E1F3'},
 byline:{fontSize:13,lineHeight:19,color:C.muted,flexShrink:1},
 rule:{borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:'#36506D',paddingTop:9},
 inline:{minHeight:44,flexDirection:'row',alignSelf:'flex-start',alignItems:'center',gap:6},
 inlineText:{fontSize:15,color:C.blue,fontWeight:'700'},
 mini:{minWidth:48,minHeight:48,borderRadius:16,backgroundColor:'rgba(182,209,255,0.12)',borderWidth:1,borderColor:C.border,flexDirection:'row',alignItems:'center',justifyContent:'center',paddingHorizontal:11,gap:6},
 miniText:{fontSize:13,fontWeight:'600',color:C.text},
 section:{flexDirection:'row',alignItems:'center',gap:10},
 badgeIcon:{backgroundColor:'rgba(175,204,255,0.15)',borderWidth:1,borderColor:C.border,height:36,width:36,borderRadius:13,alignItems:'center',justifyContent:'center'},
 total:{fontSize:15,fontWeight:'700',color:C.blue,marginLeft:'auto'},
 sectionTitle:{fontSize:22,letterSpacing:-0.45,fontWeight:'700',flexShrink:1,color:C.text},
 date:{fontSize:15,fontWeight:'500',color:'#CADCEF'},
 metric:{flex:1,alignItems:'center',justifyContent:'center',gap:3,paddingVertical:9,borderRadius:16,overflow:'hidden',borderWidth:1,borderColor:C.border,borderTopColor:'#9FB6E3',backgroundColor:'rgba(164,196,255,0.10)'},
 metricValue:{flexDirection:'row',gap:7,alignItems:'center'},
 caption:{fontSize:13,color:'#E4EBFF',textAlign:'center'},
 assistant:{width:52,height:52,borderRadius:18,overflow:'hidden',alignItems:'center',justifyContent:'center'},
 selectedTab:{overflow:'hidden',borderWidth:1,borderColor:C.border,borderTopColor:'#A9CBFF',backgroundColor:'rgba(118,186,255,0.24)',borderRadius:20},

 fill:{...StyleSheet.absoluteFillObject,width:undefined,height:undefined},
 flow:{...StyleSheet.absoluteFillObject,width:'100%',height:'100%'},
 mark:{width:36,height:36,borderRadius:13,overflow:'hidden',alignItems:'center',justifyContent:'center'},
 dial:{width:84,height:84,alignItems:'center',justifyContent:'center'},
 percent:{fontSize:22,maxWidth:68,color:C.text,fontWeight:'800'},
 safe:{flex:1,backgroundColor:C.bg,paddingTop:DeviceBar.currentHeight||28},
 header:{paddingHorizontal:20,paddingVertical:10,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
 brand:{fontSize:21,letterSpacing:4,fontWeight:'800',color:C.blue},
 mode:{borderColor:C.border,borderWidth:1,backgroundColor:C.panel,borderRadius:22,paddingHorizontal:12,paddingVertical:6,flexDirection:'row',alignItems:'center',gap:7},small:{fontSize:14,color:C.muted,lineHeight:20},
 label:{fontWeight:'600',fontSize:14,color:C.text,lineHeight:20},
 eyebrow:{fontSize:12,letterSpacing:1,color:C.blue,fontWeight:'700'},
 hero:{fontSize:31,letterSpacing:-0.7,flexShrink:1,fontWeight:'800',color:C.text},focusTitle:{fontSize:22,lineHeight:28,fontWeight:'700',color:C.text},
 heading:{fontSize:19,fontWeight:'700',flexShrink:1,color:C.text},body:{fontSize:16,color:C.text,lineHeight:24},
 content:{paddingHorizontal:16,paddingTop:9,gap:14,paddingBottom:36},panel:{overflow:'hidden',backgroundColor:C.panel,borderColor:C.border,borderWidth:1,borderRadius:25,borderTopColor:'#879FD1',padding:16,gap:12},
 stats:{flexDirection:'row',gap:7},number:{fontSize:21,fontWeight:'700',fontVariant:['tabular-nums']},
 row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10},
 pill:{backgroundColor:C.panel,borderWidth:1,borderColor:C.border,borderRadius:24,paddingHorizontal:16,minHeight:48,justifyContent:'center'},
 button:{backgroundColor:'#F4F6FF',borderRadius:32,overflow:'hidden',minHeight:49,paddingVertical:12,paddingHorizontal:14,flexDirection:'row',gap:8,alignItems:'center',justifyContent:'center'},
 pressed:{opacity:.72},secondary:{backgroundColor:'rgba(133,175,255,0.09)',borderWidth:1,borderColor:C.border,borderTopColor:'#809CCA'},
 buttonText:{fontWeight:'700',color:'#101C40',fontSize:15,textAlign:'center',flexShrink:1},
 input:{borderWidth:1,borderColor:'rgba(196,213,255,0.44)',borderBottomColor:'#829BCC',borderRadius:25,paddingHorizontal:18,paddingVertical:12,color:C.text,backgroundColor:'rgba(5,9,32,0.48)',fontSize:16,minHeight:50},
 action:{color:C.blue,fontSize:15,fontWeight:'700',paddingVertical:14},
 target:{width:48,height:48,alignItems:'center',justifyContent:'center'},
 feedback:{flexDirection:'row',alignItems:'center',paddingLeft:18,backgroundColor:'#172940',borderTopWidth:1,borderColor:C.border},
 composer:{overflow:'hidden',marginHorizontal:10,marginVertical:6,borderWidth:1,borderColor:C.border,borderRadius:31,flexDirection:'row',gap:8,padding:7,alignItems:'flex-end',backgroundColor:C.panel},
 nav:{overflow:'hidden',borderRadius:26,marginHorizontal:10,marginBottom:8,flexDirection:'row',padding:5,backgroundColor:'rgba(14,24,58,0.85)',borderWidth:1,borderColor:C.border,borderTopColor:'#8FAAE1'},
 navItem:{flex:1,alignItems:'center',justifyContent:'center',gap:2,paddingVertical:4,minHeight:56},navIcon:{borderRadius:16,width:'80%',maxWidth:56,height:30,alignItems:'center',justifyContent:'center'}
});
