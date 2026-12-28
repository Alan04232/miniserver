import {restore,workspace} from './src/privacy.mjs';
import React,{useEffect,useState} from 'react';
import {SafeAreaView,View,Text,TextInput,Pressable,ScrollView,StyleSheet,Image,Linking,Alert,Platform,AppState,Switch} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import * as Notifications from 'expo-notifications';
import {StatusBar} from 'expo-status-bar';
import {DEFAULT_MODEL,parseLocalDate,upcoming,mergeFeed,validLink,linkHost,approvedImage} from './src/core.mjs';
import appConfig from './app.json';
import {compareVersions,defaults,preferences,quickDate} from './src/updates.mjs';
import {fetchLatestRelease,listFreeModels,chat,signIn,refreshToken,fetchNews,draftTask,loadApprovedImage} from './src/api';
Notifications.setNotificationHandler({handleNotification:async()=>({shouldShowBanner:true,shouldShowList:true,shouldPlaySound:true,shouldSetBadge:false})});
const C={bg:'#0A101B',panel:'#131F30',border:'#22334A',text:'#E6F0FC',muted:'#91A4BE',blue:'#42C7F5',green:'#43D6AB',amber:'#F6B956'};
const Button=({label,onPress,secondary=false,disabled=false})=><Pressable disabled={disabled} onPress={onPress} style={[s.button,secondary&&s.secondary,disabled&&{opacity:.5}]}><Text style={[s.buttonText,secondary&&{color:C.blue}]}>{label}</Text></Pressable>;
const Field=({label,...props})=><View style={{gap:6}}><Text style={s.small}>{label}</Text><TextInput autoCapitalize="none" placeholderTextColor="#657B97" style={s.input} {...props}/></View>;
const SafeNewsImage=({url})=>{const [data,setData]=useState(null),[status,setStatus]=useState('');if(!approvedImage(url))return null;return data?<Image source={{uri:data}} style={s.image}/>:<View style={{gap:5}}><Button secondary disabled={status==='Loading…'} label={status==='Loading…'?status:'Load article photo'} onPress={async()=>{setStatus('Loading…');try{setData(await loadApprovedImage(url));setStatus('');}catch{setStatus('Photo unavailable or blocked.');}}}/>{status&&status!=='Loading…'?<Text style={s.small}>{status}</Text>:null}</View>};
const openArticle=(url)=>{const host=linkHost(url);if(!host)return;Alert.alert('Open external article?',`You will leave HELIX and visit ${host}.`,[{text:'Cancel',style:'cancel'},{text:'Open',onPress:()=>Linking.openURL(url).catch(()=>Alert.alert('Could not open article'))}]);};
const Panel=({children})=><View style={s.panel}>{children}</View>;
const Title=({children})=><Text style={s.heading}>{children}</Text>;
async function notifyAt(title,date){if(Platform.OS==='android')await Notifications.setNotificationChannelAsync('reminders',{name:'Reminders',importance:Notifications.AndroidImportance.HIGH});let p=await Notifications.getPermissionsAsync();if(!p.granted)p=await Notifications.requestPermissionsAsync();if(!p.granted)return null;return Notifications.scheduleNotificationAsync({content:{title:'HELIX reminder',body:title,sound:true},trigger:{type:Notifications.SchedulableTriggerInputTypes.DATE,date,...(Platform.OS==='android'?{channelId:'reminders'}:{})}});}
export default function App(){const [tab,setTab]=useState('Home'),[ready,setReady]=useState(false),[tasks,setTasks]=useState([]),[feed,setFeed]=useState([]),[messages,setMessages]=useState([]),[model,setModel]=useState(DEFAULT_MODEL),[models,setModels]=useState([DEFAULT_MODEL]),[key,setKey]=useState(''),[project,setProject]=useState(''),[fbKey,setFbKey]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[session,setSession]=useState(null),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[task,setTask]=useState(''),[taskRequest,setTaskRequest]=useState(''),[when,setWhen]=useState(''),[prompt,setPrompt]=useState(''),[filter,setFilter]=useState('All'),[release,setRelease]=useState(null),[updateStatus,setUpdateStatus]=useState('Not checked'),[checking,setChecking]=useState(false);
const [editor,setEditor]=useState(''),[draftKey,setDraftKey]=useState(''),[restoreFailed,setRestoreFailed]=useState(false);
const closeEditor=()=>{setEditor('');setDraftKey('');setProject('');setFbKey('');setEmail('');setPassword('');};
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
 const restored=await restore(AsyncStorage,SecureStore);
 const d=restored.clean;
 setTasks(d.tasks);setFeed(mergeFeed([],d.feed));setMessages(d.messages);setModel(d.model||DEFAULT_MODEL);
 setKey(restored.key);setSession(restored.session);setReady(true);
 }catch{setRestoreFailed(true);}})();},[]);
useEffect(()=>{if(ready)AsyncStorage.setItem('helix.v1',JSON.stringify(workspace({tasks,feed,messages,model,cacheId:session?.cacheId}))).catch(()=>setStatus('Local save failed.'));},[ready,tasks,feed,messages,model,session]);
const run=async(fn)=>{if(busy)return;setBusy(true);setStatus('');try{await fn();}catch(e){setStatus(e.message);}finally{setBusy(false);}};
const optional=['Intel','Chat','AI task drafts','Completed tasks'];
const [hidden,setHidden]=useState([]),[preset,setPreset]=useState(defaults),[offer,setOffer]=useState(null);
const visible=name=>!hidden.includes(name);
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
const openUpdate=()=>{if(!release)return;Alert.alert('Install HELIX update','Open the official GitHub release in your browser. Android will verify the APK signing certificate when you install it.',[{text:'Cancel',style:'cancel'},{text:'Open release',onPress:()=>Linking.openURL(release.url).catch(()=>Alert.alert('Could not open release'))}]);};
const saveKey=()=>run(async()=>{
 const value=draftKey.trim();
 if(value){await SecureStore.setItemAsync('openrouter',value);setKey(value);}
 else if(!key)throw Error('Enter an API key.');
 closeEditor();setStatus('OpenRouter saved.');
});
const forget=(router)=>Alert.alert('Delete '+(router?'OpenRouter':'Firebase')+' connection?',
 router?'Remove the saved key from this phone?':'Remove the saved session and cached articles from this phone? Your Firebase account will remain active.',
 [{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>run(async()=>{
   if(router){await SecureStore.deleteItemAsync('openrouter');setKey('');setModels([DEFAULT_MODEL]);setModel(DEFAULT_MODEL);}
   else {await SecureStore.deleteItemAsync('firebase.session');setSession(null);setFeed([]);setFilter('All');}
   closeEditor();setStatus('Connection removed from this phone.');
 })}]);
const actions=(router,saved)=><View style={s.row}>
 <Button secondary label={saved?'Edit':'Set up'} disabled={busy} onPress={()=>{closeEditor();setStatus('');setEditor(router?'router':'firebase');}}/>
 {saved&&<Button secondary disabled={busy} label="Delete" onPress={()=>forget(router)}/>}
</View>;
const makeDraft=()=>run(async()=>{if(!taskRequest.trim())throw Error('Describe your task first.');const draft=await draftTask(key.trim(),model,taskRequest.trim());setTask(draft.title);setWhen(draft.due);setStatus('Draft ready. Review the title and date, then tap Add task.');});
const addTask=()=>run(async()=>{const title=task.trim();if(!title)throw Error('Enter a task title.');const date=when.trim()?parseLocalDate(when):null;if(when.trim()&&(!date||date.getTime()<=Date.now()))throw Error('Use a future date: YYYY-MM-DD HH:mm.');let notif=null,warning='';if(date)try{notif=await notifyAt(title,date);if(!notif)warning=' Notification permission was not granted.';}catch(e){warning=' Reminder could not be scheduled: '+e.message;}setTasks(old=>[...old,{id:Date.now().toString(),title,due:date?.toISOString()||null,done:false,notif}]);setTask('');setWhen('');setTaskRequest('');setStatus('Task saved.'+warning);});
const complete=async(t)=>{if(t.notif){try{await Notifications.cancelScheduledNotificationAsync(t.notif);}catch(e){setStatus('Could not cancel reminder: '+e.message);return;}}setTasks(old=>old.map(x=>x.id===t.id?{...x,done:true,notif:null}:x));};
const remove=async(t)=>{if(t.notif)try{await Notifications.cancelScheduledNotificationAsync(t.notif);}catch(e){setStatus(e.message);return;}setTasks(old=>old.filter(x=>x.id!==t.id));};
const login=()=>run(async()=>{if(!project.trim()||!fbKey.trim())throw Error('Enter Firebase project ID and web API key.');const d=await signIn(fbKey.trim(),email.trim(),password);if(typeof d.localId!=='string'||typeof d.refreshToken!=='string')throw Error('Invalid Firebase sign-in response.');const next={uid:d.localId,refresh:d.refreshToken,project:project.trim(),apiKey:fbKey.trim(),cacheId:String(Date.now())};await SecureStore.setItemAsync('firebase.session',JSON.stringify(next));if(session?.uid!==next.uid||session?.project!==next.project)setFeed([]);setSession(next);closeEditor();setStatus('Firebase signed in.');});
const sync=()=>run(async()=>{if(!session)throw Error('Connect Firebase in Settings first.');const auth=await refreshToken(session.apiKey,session.refresh);const next={...session,refresh:auth.refresh_token||session.refresh};await SecureStore.setItemAsync('firebase.session',JSON.stringify(next));setSession(next);const news=await fetchNews(session.project,auth.id_token,session.uid);setFeed(old=>mergeFeed(old,news));setStatus('Synced '+news.length+' articles.');});
const send=()=>run(async()=>{const text=prompt.trim();if(!text)return;if(text.length>8000)throw Error('Message is too long.');const next=[...messages,{role:'user',content:text}];setMessages(next);setPrompt('');const reply=await chat(key.trim(),model,[{role:'system',content:'You are HELIX, a personal engineering and productivity assistant. Be honest. Do not claim to have scheduled tasks or fetched current information unless supplied. Provide concise helpful answers.'},...next.slice(-12)]);setMessages(old=>[...old,{role:'assistant',content:reply}]);});
const next=upcoming(tasks)[0],categories=['All',...new Set(feed.map(a=>a.category))];
const articles=(items)=>items.length?items.map(a=><Panel key={a.id}>{a.image?<SafeNewsImage key={a.image} url={a.image}/>:null}<Text style={s.eyebrow}>{a.category.toUpperCase()} · {a.source}</Text><Title>{a.title}</Title><Text style={s.small}>{a.summaryType}</Text><Text style={s.body}>{a.summary||'No summary available.'}</Text>{a.published?<Text style={s.small}>{a.published}</Text>:null}<Button secondary label="Read original article ↗" onPress={()=>openArticle(a.url)}/></Panel>):<Panel><Text style={s.body}>No articles yet. Connect Firebase and sync after running the news workflow.</Text></Panel>;
const taskRows=(items)=>items.length?items.map(t=><Panel key={t.id}><View style={s.row}><View style={{flex:1}}><Text style={[s.body,t.done&&{textDecorationLine:'line-through',color:C.muted}]}>{t.title}</Text><Text style={s.small}>{t.due?new Date(t.due).toLocaleString(): 'No deadline'}{t.notif?' · reminder set':''}</Text></View>{!t.done&&<Pressable accessibilityLabel="Complete task" onPress={()=>complete(t)}><Text style={s.action}>✓</Text></Pressable>}<Pressable accessibilityLabel="Delete task" onPress={()=>Alert.alert('Delete task?',t.title,[{text:'Cancel'},{text:'Delete',style:'destructive',onPress:()=>remove(t)}])}><Text style={[s.action,{color:C.amber}]}>×</Text></Pressable></View></Panel>):<Text style={s.small}>No tasks yet.</Text>;
return <SafeAreaView style={s.safe}><StatusBar style="light"/><View style={s.header}><View><Text style={s.brand}>H E L I X</Text><Text style={s.small}>PERSONAL INTELLIGENCE</Text></View><View style={s.pill}><Text style={{color:C.green,fontSize:11,fontWeight:'700'}}>{session?'CLOUD LINKED':'LOCAL MODE'}</Text></View></View><ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">{!ready?<Text style={s.body}>{restoreFailed?'Could not open saved data. Close and reopen HELIX to retry.':'Loading local workspace…'}</Text>:<>{tab==='Home'&&<><Text style={s.hero}>Your overview</Text><Text style={s.small}>{new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</Text><View style={s.stats}>{[['TASKS',tasks.filter(t=>!t.done).length],['NEWS',feed.length],['DONE',tasks.filter(t=>t.done).length]].filter(([name])=>name!=='NEWS'||visible('Intel')).map(([label,n])=><View key={label} style={[s.panel,{flex:1,padding:12}]}><Text style={s.number}>{n}</Text><Text style={s.eyebrow}>{label}</Text></View>)}</View><Panel><Text style={s.eyebrow}>NEXT REMINDER</Text><Title>{next?.title||'No upcoming reminders'}</Title>{next&&<Text style={s.body}>{new Date(next.due).toLocaleString()}</Text>}<Button secondary label="Manage schedule" onPress={()=>setTab('Tasks')}/></Panel>{visible('Intel')&&<><View style={s.row}><Title>Intelligence feed</Title><Pressable onPress={()=>setTab('Intel')}><Text style={s.action}>View all →</Text></Pressable></View>{articles(feed.slice(0,preset.stories))}</>}</>}{tab==='Intel'&&<><View style={s.row}><Title>Intelligence feed</Title><Button label={busy?'Working…':'Sync'} disabled={busy} onPress={sync}/></View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>{categories.map(c=><Pressable key={c} onPress={()=>setFilter(c)} style={[s.pill,filter===c&&{backgroundColor:'#17465A'}]}><Text style={{color:C.text}}>{c}</Text></Pressable>)}</ScrollView>{articles(feed.filter(a=>filter==='All'||a.category===filter))}</>}{tab==='Tasks'&&<><Title>Tasks & reminders</Title>{visible('AI task drafts')&&<Panel><Field label="Describe your task to HELIX" value={taskRequest} onChangeText={setTaskRequest} multiline placeholder="Remind me tomorrow at 9 AM to study signals…"/><Button secondary label="Draft task with AI" onPress={makeDraft} disabled={busy||!taskRequest.trim()}/><Text style={s.small}>Review the draft below before saving. Manual entry works offline.</Text></Panel>}<Panel><Field label="Task" value={task} onChangeText={setTask} placeholder="What needs doing?"/><Field label="Due date (optional, local time)" value={when} onChangeText={setWhen} placeholder="2027-01-01 09:30"/><ScrollView horizontal contentContainerStyle={{gap:8}}>{preset.minutes.map(m=><Button key={m} secondary label={'+'+m+' min'} onPress={()=>setWhen(quickDate(m))}/>)}</ScrollView><Button label="Add task"  onPress={addTask} disabled={busy}/></Panel><Title>Pending</Title>{taskRows(tasks.filter(t=>!t.done))}{visible('Completed tasks')&&<><Title>Completed</Title>{taskRows(tasks.filter(t=>t.done))}</>}</>}{tab==='Chat'&&<><Title>Ask HELIX</Title><Text style={s.small}>Model: {model}. Chat sends your message and recent conversation to OpenRouter. Do not share passwords, API keys or confidential information.
Chat does not execute reminders or fetch live news automatically.</Text>{messages.map((m,i)=><View key={i} style={[s.panel,m.role==='user'&&{backgroundColor:'#15394B'}]}><Text style={s.eyebrow}>{m.role==='user'?'YOU':'HELIX'}</Text><Text selectable style={s.body}>{m.content}</Text></View>)}<Field label="Message" value={prompt} onChangeText={setPrompt} multiline placeholder="Ask a question…"/><Button label={busy?'Thinking…':'Send message'} onPress={send} disabled={busy||!prompt.trim()}/><Button secondary label="Clear conversation" onPress={()=>Alert.alert('Clear chat?','Remove local messages?',[{text:'Cancel'},{text:'Clear',onPress:()=>setMessages([])}])}/></>}{tab==='Settings'&&<><Title>Settings</Title><Panel><Title>App updates</Title><Text style={s.eyebrow}>v{appConfig.expo.version} · Presets {preset.revision}</Text><Text accessibilityLiveRegion="polite" style={[s.body,{color:release?C.green:C.muted}]}>{updateStatus}</Text><Button label={checking?'Checking…':'Check for updates'} disabled={checking} onPress={checkUpdate}/>{offer&&<Button label="Apply presets now" disabled={busy||checking} onPress={()=>saveDisplay(hidden,offer)}/>}
{release&&<Button secondary label={'Android update v'+release.version+' ↗'}  onPress={openUpdate}/>}<Text style={s.small}>Reminder shortcuts and feed size update here. Code changes require an Android update.</Text></Panel>
<Panel><Title>Customize HELIX</Title>
{optional.map(name=><View key={name} style={s.row}><Text style={s.body}>{name}</Text><Switch accessibilityLabel={name} disabled={busy} value={visible(name)} onValueChange={enabled=>saveDisplay(enabled?hidden.filter(x=>x!==name):[...hidden,name],preset)}/></View>)}
<Text style={s.small}>Hide features without losing their data. Turn them back on anytime.</Text>
</Panel><Title>Connections</Title><Panel><Title>OpenRouter</Title>
{editor!=='router'?actions(true,!!key):<>
<Field label={key?'Replacement key (leave blank to keep current key)':'API key'} value={draftKey} onChangeText={setDraftKey} secureTextEntry autoComplete="off" importantForAutofill="no" autoCorrect={false}/>
<Button label="Save" disabled={busy||(!key&&!draftKey.trim())} onPress={saveKey}/>
<Button secondary label="Cancel" disabled={busy} onPress={closeEditor}/>
<Button secondary label="Get API key ↗" onPress={()=>Linking.openURL('https://openrouter.ai/keys')}/><Button secondary label="Discover free models" disabled={busy} onPress={()=>run(async()=>{setModels(await listFreeModels());setStatus('Free models loaded.');})}/><Text style={s.small}>Selected: {model}</Text><ScrollView style={{maxHeight:180}} nestedScrollEnabled>{models.map(m=><Pressable key={m} onPress={()=>setModel(m)} style={{padding:10,backgroundColor:m===model?'#17465A':'transparent'}}><Text style={s.body}>{m}</Text></Pressable>)}</ScrollView><Button secondary label="Test connection (uses one AI request)" disabled={busy} onPress={()=>run(async()=>{await chat(draftKey.trim()||key,model,[{role:'user',content:'Reply OK.'}]);setStatus('OpenRouter request succeeded.');})}/>
</>}</Panel>
<Panel><Title>Firebase</Title>
{editor!=='firebase'?actions(false,!!session):<>
<Text style={s.small}>Enter the connection details. Your password is used once to sign in.</Text>
{[['Project ID',project,setProject],['Web API key',fbKey,setFbKey],['Email',email,setEmail],['Password',password,setPassword]].map(([label,value,set])=>
<Field key={label} label={label} value={value} onChangeText={set} secureTextEntry autoComplete="off" importantForAutofill="no" autoCorrect={false}/>)}
<Button label="Sign in and save" disabled={busy||!email.trim()||!password||!project.trim()||!fbKey.trim()} onPress={login}/>
<Button secondary label="Cancel" disabled={busy} onPress={closeEditor}/>
</>}</Panel></>}{status?<Text accessibilityLiveRegion="polite" style={[s.body,{color:C.amber}]}>{status}</Text>:null}</>}</ScrollView><View style={s.nav}>{['Home','Intel','Tasks','Chat','Settings'].map((t,i)=>visible(t)&&<Pressable key={t} accessibilityRole="tab" accessibilityState={{selected:tab===t}} onPress={()=>{closeEditor();setStatus('');setTab(t);}} style={s.navItem}><Text style={[s.navIcon,{color:tab===t?C.blue:C.muted}]}>{['⌂','◉','▤','◈','⚙'][i]}</Text><Text style={{color:tab===t?C.blue:C.muted,fontSize:11}}>{t}</Text></Pressable>)}</View></SafeAreaView>}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:C.bg,paddingTop:Platform.OS==='android'?28:0},header:{paddingHorizontal:18,paddingVertical:14,borderBottomWidth:1,borderColor:C.border,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},brand:{fontSize:24,fontWeight:'800',color:C.blue},small:{fontSize:12,color:C.muted,lineHeight:17},eyebrow:{fontSize:10,letterSpacing:1,color:C.blue,fontWeight:'700'},hero:{fontSize:30,fontWeight:'800',color:C.text},heading:{fontSize:19,fontWeight:'700',color:C.text},body:{fontSize:15,color:C.text,lineHeight:22},content:{padding:16,gap:13,paddingBottom:32},panel:{backgroundColor:C.panel,borderColor:C.border,borderWidth:1,borderRadius:16,padding:15,gap:10},stats:{flexDirection:'row',gap:8},number:{fontSize:27,fontWeight:'800',color:C.blue},row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:12},pill:{backgroundColor:'#172B3A',borderRadius:16,paddingHorizontal:10,paddingVertical:7},button:{backgroundColor:C.blue,borderRadius:10,padding:12,alignItems:'center'},secondary:{backgroundColor:'transparent',borderWidth:1,borderColor:'#2B647E'},buttonText:{fontWeight:'700',color:'#071723'},input:{borderWidth:1,borderColor:C.border,borderRadius:10,padding:12,color:C.text,backgroundColor:C.bg,fontSize:15},image:{height:160,width:'100%',borderRadius:10,backgroundColor:C.border},action:{color:C.blue,fontSize:16,fontWeight:'700',padding:5},nav:{flexDirection:'row',borderTopWidth:1,borderColor:C.border,backgroundColor:C.panel,paddingVertical:8},navItem:{flex:1,alignItems:'center',gap:3},navIcon:{fontSize:24,fontWeight:'600'}});
