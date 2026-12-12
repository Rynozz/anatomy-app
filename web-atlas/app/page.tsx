import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import {flushSync} from 'react-dom';
import {registerAtlasTools} from './agent-tools';
import {useEffect,useMemo,useRef,useState} from 'react';
import {
  Activity,ArrowLeft,Bookmark,Brain,ChevronLeft,ChevronRight,Compass,Focus,
  HelpCircle,Home as HomeIcon,Info,Layers3,Pause,RotateCcw,RotateCw,
  Scissors,Search,Sparkles,Volume2,X
} from 'lucide-react';
import AnatomyScene from './scene';
import ZAnatomyScene,{type ZAtlas} from './zscene';
import {
  SYSTEMS,defaultVisible,described,edition,edition_,explanation,
  systemName,term,type Atlas,type Concept,type SceneState,type Sex,type SystemId,type View
} from './anatomy';
import {direction,fold,say,type Language} from './i18n';

const initial=(sex:Sex):SceneState=>({
  explode:0,visible:['skeletal','borrowed','muscular'],selected:[],isolate:false,view:'three-quarter',rotate:false,reset:0
});

type Screen='home'|'viewer';
type ModelTab='female'|'male'|'detailed';
type PendingAction={systems?:SystemId[];keywords?:string[];view?:View;isolate?:boolean}|null;

interface RegionCard{
  id:string;
  label:string;
  tall?:boolean;
  view?:View;
  systems?:SystemId[];
  keywords?:string[];
}

const REGION_CARDS:RegionCard[]=[
  {id:'full',label:'Full Body',tall:true,view:'front'},
  {id:'head',label:'Head & Neck',view:'front',keywords:['skull','cranium','mandible','cervical','brain','eye','pharynx','larynx','neck']},
  {id:'upper-r',label:'Upper Limb (Right)',view:'front',keywords:['right humerus','right radius','right ulna','right scapula','right clavicle','right hand','right carpal','right metacarpal','right phalan','right deltoid','right biceps']},
  {id:'upper-l',label:'Upper Limb (Left)',view:'front',keywords:['left humerus','left radius','left ulna','left scapula','left clavicle','left hand','left carpal','left metacarpal','left phalan','left deltoid','left biceps']},
  {id:'thorax',label:'Thorax',view:'front',keywords:['rib','sternum','thoracic','heart','lung','trachea','bronch','diaphragm','aorta']},
  {id:'abdomen',label:'Abdomen',view:'front',keywords:['stomach','liver','intestine','colon','kidney','spleen','pancreas','lumbar','abdominal','gallbladder']},
  {id:'pelvis',label:'Pelvis & Perineum',view:'front',keywords:['pelvi','hip bone','ilium','ischium','pubis','sacrum','coccyx','bladder','uterus','ovary','prostate','rectum']},
  {id:'back',label:'Back',view:'back',keywords:['vertebra','spine','sacrum','scapula','trapezius','latissimus','erector','spinal']},
  {id:'lower-r',label:'Lower Limb (Right)',view:'front',keywords:['right femur','right tibia','right fibula','right patella','right foot','right tarsal','right metatarsal','right glute','right quadriceps','right gastrocnemius']},
  {id:'lower-l',label:'Lower Limb (Left)',view:'front',keywords:['left femur','left tibia','left fibula','left patella','left foot','left tarsal','left metatarsal','left glute','left quadriceps','left gastrocnemius']},
];

const DETAILED_CARDS:{id:string;label:string;keywords:string[];systems?:SystemId[]}[]=[
  {id:'heart',label:'Heart',keywords:['heart','ventricle','atrium','pericardium','myocardium'],systems:['cardiac','muscular']},
  {id:'brain',label:'Brain',keywords:['brain','cerebr','cerebell','brainstem','hippocampus','thalamus'],systems:['brain']},
  {id:'lungs',label:'Lungs & Bronchi',keywords:['lung','bronch','trachea','larynx'],systems:['respiratory']},
  {id:'kidney',label:'Kidney & Urinary',keywords:['kidney','ureter','bladder','nephron'],systems:['urinary']},
  {id:'liver',label:'Liver & Gallbladder',keywords:['liver','gallbladder','hepatic','bile'],systems:['digestive']},
  {id:'stomach',label:'Stomach & GI',keywords:['stomach','duodenum','esophagus','intestine'],systems:['digestive']},
  {id:'eye',label:'Eye',keywords:['eyeball','cornea','lens','iris','pupil','retina','sclera','choroid','ciliary','vitreous','anterior chamber','posterior chamber','macula','fovea','conjunctiva','lacrimal'],systems:['nervous','sensory']},
  {id:'spine',label:'Vertebral Column',keywords:['vertebra','sacrum','coccyx','intervertebral'],systems:['skeletal']},
  {id:'skull',label:'Skull & Cranium',keywords:['skull','cranium','mandible','maxilla','frontal bone','parietal','temporal','occipital'],systems:['skeletal']},
  {id:'pancreas',label:'Pancreas',keywords:['pancreas','pancreatic'],systems:['digestive','endocrine']},
  {id:'thyroid',label:'Thyroid Gland',keywords:['thyroid','parathyroid'],systems:['endocrine']},
  {id:'spleen',label:'Spleen & Lymph',keywords:['spleen','lymph','thymus'],systems:['lymphatic']},
];

const DOCK_SYSTEMS:{id:SystemId;label:string;extra?:SystemId[]}[]=[
  {id:'skeletal',label:'Skeletal',extra:['borrowed']},
  {id:'connective',label:'Connective T.'},
  {id:'muscular',label:'Muscular',extra:['donor-muscle']},
  {id:'arterial',label:'Arteries'},
  {id:'venous',label:'Veins'},
  {id:'nervous',label:'Nervous'},
  {id:'respiratory',label:'Respiratory'},
  {id:'digestive',label:'Digestive'},
  {id:'cardiac',label:'Cardiac'},
  {id:'brain',label:'Brain'},
  {id:'urinary',label:'Urinary'},
  {id:'lymphatic',label:'Lymphatic'},
  {id:'endocrine',label:'Endocrine'},
  {id:'reproductive',label:'Reproductive'},
  {id:'integumentary',label:'Skin'},
];

function RegionIcon({id}:{id:string}){
  const stroke='#dfd8c8';
  if(id==='full')return(
    <svg viewBox="0 0 64 130" className="region-svg tall">
      <circle cx="32" cy="14" r="8" fill="none" stroke={stroke} strokeWidth="2.5"/>
      <path d="M32 22v36M19 30h26M21 36h22M22 42h20M24 48h16" stroke={stroke} strokeWidth="2.2" strokeLinecap="round"/>
      <path d="M19 30l-7 26-3 20M45 30l7 26 3 20" stroke={stroke} strokeWidth="2.2" strokeLinecap="round"/>
      <path d="M22 58c4 8 16 8 20 0" fill="none" stroke={stroke} strokeWidth="2.5"/>
      <path d="M25 64l-3 30-1 26M39 64l3 30 1 26" stroke={stroke} strokeWidth="2.5" strokeLinecap="round"/>
    </svg>
  );
  if(id==='head')return(
    <svg viewBox="0 0 64 64" className="region-svg">
      <circle cx="32" cy="24" r="14" fill="none" stroke={stroke} strokeWidth="2.4"/>
      <circle cx="27" cy="23" r="2.3" fill={stroke}/><circle cx="37" cy="23" r="2.3" fill={stroke}/>
      <path d="M26 33h12M32 38v16M22 48h20" stroke={stroke} strokeWidth="2.2" strokeLinecap="round"/>
    </svg>
  );
  if(id==='thorax'||id==='abdomen'||id==='back')return(
    <svg viewBox="0 0 64 64" className="region-svg">
      <path d="M32 10v44" stroke={stroke} strokeWidth="2.6" strokeLinecap="round"/>
      <path d="M18 18c8-3 20-3 28 0M16 26c9-3 23-3 32 0M17 34c8-2 22-2 30 0M20 42c7-2 17-2 24 0" fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round"/>
      {id==='abdomen'&&<path d="M22 50c5 6 15 6 20 0" fill="none" stroke={stroke} strokeWidth="2.4"/>}
    </svg>
  );
  if(id==='pelvis')return(
    <svg viewBox="0 0 64 64" className="region-svg">
      <path d="M32 12v22M14 28c2-8 14-4 18 4 4-8 16-12 18-4 2 10-6 22-18 22s-20-12-18-22z" fill="none" stroke={stroke} strokeWidth="2.4"/>
    </svg>
  );
  return(
    <svg viewBox="0 0 64 64" className="region-svg">
      <circle cx="32" cy="14" r="5" fill="none" stroke={stroke} strokeWidth="2.4"/>
      <path d="M32 19l-5 18 4 18M32 19l6 17" fill="none" stroke={stroke} strokeWidth="2.4" strokeLinecap="round"/>
    </svg>
  );
}

function SystemGlyph({id}:{id:SystemId}){
  switch(id){
    case 'skeletal':return <svg viewBox="0 0 24 24" className="sys-svg"><circle cx="12" cy="5" r="2.6" fill="currentColor"/><path d="M12 8.5v9M8 11h8M8.5 14h7M9.5 17h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>;
    case 'muscular':return <svg viewBox="0 0 24 24" className="sys-svg"><circle cx="12" cy="5" r="2.4" fill="none" stroke="currentColor" strokeWidth="1.7"/><path d="M7 10c2-1 8-1 10 0l1 9H6l1-9zM12 10v9" fill="none" stroke="currentColor" strokeWidth="1.6"/></svg>;
    case 'cardiac':return <svg viewBox="0 0 24 24" className="sys-svg"><path d="M12 20s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.5-7 10-7 10z" fill="none" stroke="currentColor" strokeWidth="1.8"/></svg>;
    case 'brain':return <Brain size={20}/>;
    default:return <svg viewBox="0 0 24 24" className="sys-svg"><circle cx="12" cy="5" r="2.3" fill="none" stroke="currentColor" strokeWidth="1.7"/><path d="M8 10h8l1 9H7l1-9z" fill="none" stroke="currentColor" strokeWidth="1.7"/><path d="M12 10v9" stroke="currentColor" strokeWidth="1.4"/></svg>;
  }
}

export default function Home(){
  const [screen,setScreen]=useState<Screen>('home');
  const [modelsOpen,setModelsOpen]=useState(false);
  const [modelTab,setModelTab]=useState<ModelTab>('male');
  const [recentsOpen,setRecentsOpen]=useState(false);
  const [toolsOpen,setToolsOpen]=useState(false);
  const [searchOpen,setSearchOpen]=useState(false);
  const [bookmarksOpen,setBookmarksOpen]=useState(false);
  const [quizOpen,setQuizOpen]=useState(false);
  const [aboutOpen,setAboutOpen]=useState(false);

  const [sex,setSex]=useState<Sex>('male');
  const [language]=useState<Language>('en');
  const t=(phrase:Parameters<typeof say>[1])=>say(language,phrase);
  const name=(text:string)=>term(text,language);

  useEffect(()=>{
    document.documentElement.lang=language;
    document.documentElement.dir=direction(language);
  },[language]);

  const [atlas,setAtlas]=useState<Atlas|ZAtlas|null>(null);
  const [state,setState]=useState<SceneState>(()=>initial('male'));
  const [progress,setProgress]=useState(0);
  const [error,setError]=useState('');
  const [details,setDetails]=useState(false);
  const [fadeOthers,setFadeOthers]=useState(false);
  const [hiddenIds,setHiddenIds]=useState<string[]>([]);
  const [focusIds,setFocusIds]=useState<string[]>([]);
  const [heartCut,setHeartCut]=useState(false);
  const [prevRoute,setPrevRoute]=useState<'home'|'models'>('home');
  const [muscleLayer,setMuscleLayer]=useState(3);
  const [slicePct,setSlicePct]=useState(100);
  const [query,setQuery]=useState('');
  const [chosen,setChosen]=useState<Concept|null>(null);
  const [activeRegion,setActiveRegion]=useState<string>('full');
  const [pendingAction,setPendingAction]=useState<PendingAction>(null);

  const [recents,setRecents]=useState<{id:string;name:string;sex:Sex}[]>(()=>{
    try{return JSON.parse(localStorage.getItem('atlas3d_recents')||'[]');}catch{return[];}
  });
  const [bookmarks,setBookmarks]=useState<{id:string;name:string;sex:Sex}[]>(()=>{
    try{return JSON.parse(localStorage.getItem('atlas3d_bookmarks')||'[]');}catch{return[];}
  });

  // Study Quiz state
  const [quizTarget,setQuizTarget]=useState<Concept|null>(null);
  const [quizOptions,setQuizOptions]=useState<Concept[]>([]);
  const [quizAnswer,setQuizAnswer]=useState<string|null>(null);
  const [quizScore,setQuizScore]=useState({right:0,total:0});

  const source=edition_(sex,language);

  useEffect(()=>{
    const abort=new AbortController();
    setProgress(0);setError('');setAtlas(null);setChosen(null);setDetails(false);
    setState(initial(sex));
    (true?fetch('/models/zanatomy/manifest.json',{signal:abort.signal}).then(r=>r.ok?r.json():fetch(edition(sex).manifest,{signal:abort.signal}).then(r2=>r2.json())):fetch(edition(sex).manifest,{signal:abort.signal}).then(r=>{if(!r.ok)throw new Error(say(language,'catalogueError'));return r.json();}))
      .then(data=>setAtlas({...data,sex} as Atlas|ZAtlas))
      .catch(e=>{if(e.name!=='AbortError')setError(e.message);});
    return()=>abort.abort();
  },[sex,language]);

  const parts=useMemo(()=>new Map(atlas?.parts.map(p=>[p.id,p])),[atlas]);
  const counts=useMemo(()=>Object.fromEntries(SYSTEMS.map(s=>[s.id,atlas?.parts.filter(p=>p.system===s.id).length??0])),[atlas]);
  const selectedParts=state.selected.map(id=>parts.get(id)).filter((p):p is NonNullable<typeof p>=>!!p);
  const selected=selectedParts[0];
  const system=SYSTEMS.find(s=>s.id===selected?.system);

  const pushRecent=(c:{id:string;name:string})=>{
    setRecents(prev=>{
      const next=[{id:c.id,name:c.name,sex},...prev.filter(x=>x.id!==c.id)].slice(0,12);
      try{localStorage.setItem('atlas3d_recents',JSON.stringify(next));}catch{}
      return next;
    });
  };

  const toggleBookmark=(c:Concept)=>{
    setBookmarks(prev=>{
      const exists=prev.some(x=>x.id===c.id);
      const next=exists?prev.filter(x=>x.id!==c.id):[{id:c.id,name:c.name,sex},...prev];
      try{localStorage.setItem('atlas3d_bookmarks',JSON.stringify(next));}catch{}
      return next;
    });
  };

  const choose=(c:Concept)=>{
    setChosen(c);
    setState(s=>({...s,selected:c.elements,isolate:false,rotate:false}));
    setDetails(true);
    setSearchOpen(false);
    setScreen('viewer');
    pushRecent(c);
  };

  useEffect(()=>{if(!atlas||'engine' in atlas)return;return registerAtlasTools(atlas,c=>flushSync(()=>choose(c)));},[atlas]);

  const choosePart=(id:string)=>{
    if(state.selected.includes(id)){
      setState(s=>({...s,selected:s.selected.filter(x=>x!==id),isolate:false}));
      setDetails(false);setChosen(null);return;
    }
    const p=parts.get(id);
    if(!p)return;
    const c:Concept={id:p.conceptId,name:p.name,elements:[id]};
    setChosen(c);
    setState(s=>({...s,selected:[id],isolate:false,rotate:false}));
    setDetails(true);
    pushRecent(c);
  };

  // Apply queued focus/region action once atlas is loaded
  const applyAction=(data:Atlas|ZAtlas,act:NonNullable<PendingAction>)=>{
    if(act.keywords&&act.keywords.length>0){
      const kws=act.keywords.map(k=>k.toLowerCase());
      const matchedIds=data.parts
        .filter(p=>kws.some(k=>p.name.toLowerCase().includes(k)))
        .map(p=>p.id);
      if(matchedIds.length>0){
        setState(s=>({
          ...initial(sex),
          visible:act.systems??defaultVisible(sex),
          selected:matchedIds,
          isolate:act.isolate??true,
          view:act.view??'front',
          reset:s.reset+1
        }));
        const firstPart=data.parts.find(p=>p.id===matchedIds[0]);
        if(firstPart&&matchedIds.length<=25){
          setChosen({id:firstPart.conceptId,name:firstPart.name,elements:matchedIds});
        }
        return;
      }
    }
    setState(s=>({
      ...initial(sex),
      visible:act.systems??defaultVisible(sex),
      selected:[],
      isolate:false,
      view:act.view??'front',
      reset:s.reset+1
    }));
  };

  useEffect(()=>{
    if(!atlas||!pendingAction)return;
    applyAction(atlas,pendingAction);
    setPendingAction(null);
  },[atlas,pendingAction]);

  const openRegion=(targetSex:Sex,card:RegionCard)=>{
    setActiveRegion(card.id);
    setPrevRoute('models');setModelsOpen(false);
    setScreen('viewer');
    setDetails(false);
    const act:PendingAction=card.id==='full'
      ?{systems:['skeletal'],view:'front',isolate:false}
      :{keywords:card.keywords,view:card.view??'front',isolate:true};
    if(targetSex!==sex){
      setSex(targetSex);
      setPendingAction(act);
    }else if(atlas){
      applyAction(atlas,act);
    }else{
      setPendingAction(act);
    }
  };

  const openDetailed=(card:typeof DETAILED_CARDS[number])=>{
    setActiveRegion(card.id);
    setPrevRoute('models');setModelsOpen(false);
    setScreen('viewer');
    setDetails(false);
    setFadeOthers(false);
    setHiddenIds([]);
    if(atlas){
      const kws=card.keywords.map(k=>k.toLowerCase());
      const sysSet=new Set(card.systems??[]);
      const matched=atlas.parts.filter(p=>{
        const n=p.name.toLowerCase();
        if(card.id==='heart')return !/fourth ventricle|third ventricle|lateral ventricle|cerebral aqueduct|choroid plexus|tela choroidea|auricularis|inferior vena cava|vena cava inferior/.test(n)&&(p.system==='cardiac'||/heart|myocard|epicard|endocard|pericard|coronar|atrium|ventricle|right auricle|left auricle|chordae|papillar|tricuspid|mitral|bicuspid|semilunar|pulmonary trunk|superior vena cava|vena cava superior|ascending aorta|arch of aorta/.test(n));
        if(card.id==='brain')return p.system==='brain';
        if(card.id==='kidney')return p.system==='urinary';
        if(card.id==='eye')return (p.system==='nervous'||p.system==='sensory')&&/eyeball|cornea|lens|iris|pupil|retina|sclera|choroid|ciliary|vitreous|anterior chamber|posterior chamber|macula|fovea|conjunctiva|lacrimal/i.test(n)&&!/nucleus|nerve|tract|ganglion|artery|vein/i.test(n);
        return (sysSet.size===0||sysSet.has(p.system))&&kws.some(k=>n.includes(k));
      });
      const list=matched.length>0?matched:atlas.parts.filter(p=>sysSet.has(p.system));
      const ids=list.map(p=>p.id);
      const vis=Array.from(new Set(list.map(p=>p.system))) as SystemId[];
      setFocusIds(ids);
      setState(s=>({...s,visible:vis.length?vis:(card.systems??['skeletal']),selected:[],isolate:false,view:'front',reset:s.reset+1}));
    }else{
      const act:PendingAction={keywords:card.keywords,systems:card.systems,view:'front',isolate:true};
      setPendingAction(act);
    }
  };

  const toggleDockSystem=(item:typeof DOCK_SYSTEMS[number])=>{
    setFocusIds([]);setHeartCut(false);
    const ids:SystemId[]=[item.id,...(item.extra??[])];
    setDetails(false);
    setState(s=>{
      const active=s.visible.includes(item.id);
      let next=active
        ?s.visible.filter(v=>!ids.includes(v))
        :[...new Set([...s.visible,...ids])];
      if(!active&&item.id==='brain'){next=['skeletal','brain'];}
      if(item.id==='skeletal'&&!active)setHeartCut(false);
      return{...s,visible:next,isolate:false};
    });
  };

  const restoreFullBody=()=>{
    setActiveRegion('full');
    setChosen(null);
    setDetails(false);
    setRecentsOpen(false);
    setScreen('viewer');
    setFadeOthers(false);setHiddenIds([]);setFocusIds([]);setHeartCut(false);setMuscleLayer(3);setSlicePct(100);setState(s=>({...initial(sex),view:'front',reset:s.reset+1}));
  };

  const startQuizQuestion=()=>{
    if(!atlas||atlas.concepts.length<4)return;
    const pool=atlas.concepts.filter(c=>c.elements.length>0&&c.name.length>3&&c.name.length<38);
    if(pool.length<4)return;
    const picked:Concept[]=[];
    while(picked.length<4){
      const c=pool[Math.floor(Math.random()*pool.length)];
      if(!picked.some(x=>x.id===c.id))picked.push(c);
    }
    const target=picked[Math.floor(Math.random()*4)];
    setQuizTarget(target);
    setQuizOptions(picked);
    setQuizAnswer(null);
    setQuizOpen(true);
    setScreen('viewer');
    setToolsOpen(false);
    setDetails(false);
    setState(s=>({...s,selected:target.elements,isolate:true,explode:0,rotate:false}));
  };

  const results=useMemo(()=>{
    if(!atlas)return[];
    const q=query.toLowerCase().trim();
    if(!q)return edition(atlas.sex??'female').suggestions
      .map(n=>atlas.concepts.find(c=>c.name.toLowerCase()===n))
      .filter((x):x is Concept=>!!x);
    const folded=fold(q);
    return atlas.concepts
      .filter(c=>c.name.toLowerCase().includes(q)||c.id.toLowerCase().includes(q)||fold(name(c.name)).includes(folded))
      .sort((a,b)=>a.name.length-b.name.length)
      .slice(0,60);
  },[atlas,query,language]);

  const isBookmarked=chosen?bookmarks.some(b=>b.id===chosen.id):false;
  const sexSymbol=sex==='female'?'♀':'♂';

  return(
    <main className="atlas-shell">
      {/* Persistent 3D WebGL Engine */}
      <div className={`scene-layer ${screen==='home'?'scene-dim':''}`}>
        {atlas&&('engine' in atlas?(
          <ZAnatomyScene
            atlas={atlas}
            fade={fadeOthers}
            hiddenIds={hiddenIds} focusIds={focusIds} heartCut={heartCut}
            female={sex==='female'}
            muscleLayer={muscleLayer}
            slicePct={slicePct}
            state={{...state,inspectorOpen:details&&selectedParts.length>0}}
            onSelect={choosePart}
            onProgress={n=>{setProgress(n);if(n===100)setError('');}}
            onError={setError}
          />
        ):(
          <AnatomyScene
            atlas={atlas}
            state={{...state,inspectorOpen:details&&selectedParts.length>0}}
            onSelect={choosePart}
            onProgress={n=>{setProgress(n);if(n===100)setError('');}}
            onError={setError}
          />
        ))}
      </div>

      {/* Loading Indicator */}
      {progress<100&&!error&&screen==='viewer'&&(
        <div className="atlas-loading">
          <Activity size={18} className="teal-text"/>
          <div>
            <strong>Loading {source.label} Atlas</strong>
            <span>{progress}% · Offline 3D Reference</span>
            <div className="loading-bar"><i style={{width:`${progress}%`}}/></div>
          </div>
        </div>
      )}
      {error&&(
        <div className="atlas-loading err">
          <p>{error}</p>
          <button className="teal-btn" onClick={()=>location.reload()}>Reload</button>
        </div>
      )}

      {/* HOME HUB SCREEN */}
      {screen==='home'&&(
        <section className="home-hub">
          <header className="hub-topbar">
            <div className="hub-top-left">
              <button className="icon-btn" aria-label="Search" onClick={()=>setSearchOpen(true)}><Search size={20}/></button>
              <button className="icon-btn" aria-label="About Atlas 3D" onClick={()=>setAboutOpen(true)}><HelpCircle size={20}/></button>
            </div>
            <button className="avatar-badge" aria-label="Profile" onClick={()=>setAboutOpen(true)}>A3</button>
          </header>

          <h1 className="hub-title">Atlas 3D</h1>

          <div className="hub-scroll">
            <button className="hub-hero-card" onClick={()=>{setModelTab(sex);setModelsOpen(true);}}>
              <div className="hub-hero-copy">
                <span className="hub-card-title">Models</span>
                <span className="hub-card-sub">Male, Female &amp; Detailed 3D</span>
              </div>
              <div className="hub-hero-art">
                <RegionIcon id="full"/>
              </div>
            </button>

            <div className="hub-grid">
              <button className="hub-card hub-card-tall" onClick={()=>{
                setScreen('viewer');
                setState(s=>({...initial(sex),visible:['brain','cardiac','respiratory','digestive','urinary'],view:'front',reset:s.reset+1}));
              }}>
                <div className="hub-brain-art"><Brain size={54} strokeWidth={1.3}/></div>
                <div className="hub-card-foot">
                  <span className="hub-card-title">Brain &amp;<br/>Organs</span>
                  <span className="unlocked-pill">3D</span>
                </div>
              </button>

              <div className="hub-col-stack">
                <button className="hub-card" onClick={restoreFullBody}>
                  <span className="hub-card-title">Atlas Explorer</span>
                  <Compass size={20} className="teal-text"/>
                </button>
                <button className="hub-card" onClick={()=>setBookmarksOpen(true)}>
                  <span className="hub-card-title">Bookmarks</span>
                  <span className="count-pill">{bookmarks.length}</span>
                </button>
              </div>

              <button className="hub-card" onClick={startQuizQuestion}>
                <span className="hub-card-title">Study Quiz</span>
                <Sparkles size={20} className="teal-text"/>
              </button>

              <button className="hub-card" onClick={()=>{setScreen('viewer');setToolsOpen(true);}}>
                <span className="hub-card-title">Systems</span>
                <Layers3 size={20} className="teal-text"/>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 3D VIEWER OVERLAYS */}
      {screen==='viewer'&&(
        <>
          <div className="viewer-topbar">
            <div style={{display:'flex',alignItems:'center',gap:8}}>
              <button className="glass-icon" aria-label="Back" title="Back" onClick={()=>{setDetails(false);setToolsOpen(false);setQuizOpen(false);if(prevRoute==='models'){setModelsOpen(true);}else{setScreen('home');}}}><ArrowLeft size={17}/></button>
              <button className="glass-icon" aria-label="Home" title="Home" onClick={()=>{setDetails(false);setToolsOpen(false);setQuizOpen(false);setPrevRoute('home');setScreen('home');}}><HomeIcon size={17}/></button>
            </div>
            <div className="viewer-top-right">{hiddenIds.length>0&&<button className="glass-pill teal-text" onClick={()=>setHiddenIds([])}>Unhide ({hiddenIds.length})</button>}
              <button className="glass-pill" onClick={()=>setSearchOpen(true)}><Search size={17}/><span>Search</span></button>
              <button className="glass-icon" onClick={()=>setAboutOpen(true)} aria-label="Info"><Info size={17}/></button>
            </div>
          </div>

          {/* Right-edge collapsible tools tab */}
          <button
            className={`right-edge-tab ${toolsOpen?'open':''}`}
            aria-label="Viewer Tools"
            onClick={()=>setToolsOpen(v=>!v)}
          >
            {toolsOpen?<ChevronRight size={20}/>:<ChevronLeft size={20}/>}
          </button>

          {toolsOpen&&(
            <aside className="tools-drawer">
              <div className="tools-head">
                <span>VIEWER TOOLS</span>
                <button className="icon-btn sm" onClick={()=>setToolsOpen(false)}><X size={16}/></button>
              </div>

              <div className="tool-block">
                <label>Camera Angle</label>
                <div className="view-row">
                  {(['three-quarter','front','side','back'] as View[]).map((v,i)=>(
                    <button
                      key={v}
                      className={`chip-btn ${state.view===v?'active':''}`}
                      onClick={()=>setState(s=>({...s,view:v,reset:s.reset+1,rotate:false}))}
                    >{['¾','Front','Side','Back'][i]}</button>
                  ))}
                </div>
              </div>

              <div className="tool-block">
                <div className="tool-row-between">
                  <label>Explore Layers</label>
                  <span className="teal-text">{Math.round(state.explode*100)}%</span>
                </div>
                <input
                  type="range" min={0} max={100} value={Math.round(state.explode*100)}
                  className="teal-slider"
                  onChange={e=>{
                    const val=Number(e.target.value);
                    setState(s=>({...s,explode:val/100,view:val>80?'front':s.view,rotate:false}));
                  }}
                />
              </div>

              <div className="tool-block"><div className="tool-row-between"><label>Cross-Section Slice</label><span className="teal-text">{slicePct}%</span></div><input type="range" min={10} max={100} value={slicePct} className="teal-slider" onChange={e=>setSlicePct(Number(e.target.value))}/></div>
              <div className="tool-actions">
                <button className="teal-outline-btn" onClick={restoreFullBody}><RotateCcw size={15}/> Reset View</button>
                <button className="teal-btn" onClick={startQuizQuestion}><Sparkles size={15}/> Study Quiz</button>
              </div>
            </aside>
          )}

          {!details&&(<div className='layer-stepper'>{(()=>{const cuts:SystemId[]=['respiratory','digestive','urinary','cardiac','brain','reproductive','endocrine'];const n=cuts.filter(c=>state.visible.includes(c)).length;return !state.visible.includes('skeletal')&&!state.visible.includes('muscular')&&!state.visible.includes('connective')&&(n===1||['heart','brain','lungs','kidney','liver','stomach','pancreas'].includes(activeRegion));})()&&(<button className={`layer-step-btn ${heartCut?'active':''}`} aria-label='Cut Organ' title='Cut Organ' onClick={()=>setHeartCut(c=>!c)}><Scissors size={15}/></button>)}<button className={`layer-step-btn ${state.rotate?'active':''}`} aria-label='Auto Rotate' onClick={()=>setState(st=>({...st,rotate:!st.rotate}))}>{state.rotate?<Pause size={15}/>:<RotateCw size={15}/>}</button>{state.visible.includes('muscular')&&(<><button className='layer-step-btn' disabled={muscleLayer>=3} onClick={()=>setMuscleLayer(l=>Math.min(3,l+1))}>+</button><span className='layer-step-lbl'>L{muscleLayer}/3</span><button className='layer-step-btn' disabled={muscleLayer<=1} onClick={()=>setMuscleLayer(l=>Math.max(1,l-1))}>−</button></>)}</div>)}

          {/* Bottom Scrollable System Bar (matching Complete Anatomy) */}
          <nav className="bottom-sysbar" aria-label="Anatomy Systems">
            <button className="models-dock-btn" onClick={()=>{setModelTab(sex);setModelsOpen(true);}}>
              <span className="sex-corner">{sexSymbol}</span>
              <svg viewBox="0 0 24 24" className="sys-svg"><circle cx="9" cy="6" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.6"/><path d="M6 19v-6a2 2 0 012-2h2a2 2 0 012 2v6" fill="none" stroke="currentColor" strokeWidth="1.6"/><circle cx="16" cy="6.5" r="1.9" fill="none" stroke="currentColor" strokeWidth="1.5"/><path d="M14 19v-5.5a1.5 1.5 0 011.5-1.5h1a1.5 1.5 0 011.5 1.5V19" fill="none" stroke="currentColor" strokeWidth="1.5"/></svg>
              <span>Models</span>
            </button>
            <div className="sys-scroll">
              {DOCK_SYSTEMS.filter(d=>counts[d.id]>0||(d.extra&&d.extra.some(e=>counts[e]>0))).map(item=>{
                const active=state.visible.includes(item.id);
                return(
                  <button
                    key={item.id}
                    className={`sys-item ${active?'active':''}`}
                    onClick={()=>toggleDockSystem(item)}
                  >
                    <SystemGlyph id={item.id}/>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Structure Detail Bottom Sheet */}
          {details&&chosen&&selectedParts.length>0&&(
            <div className="detail-card">
              <div className="detail-card-head">
                <div>
                  <div className="detail-sys-tag">
                    <span className="sys-dot" style={{background:system?.color??'#3CD2C2'}}/>
                    {system?systemName(system.id,language):'Anatomy'}
                  </div>
                  <div style={{display:'flex',alignItems:'center',gap:8}}><h3>{name(chosen.name)}</h3><button className='speak-btn' aria-label='Pronounce' onClick={()=>{const t=name(chosen.name);const a=(window as any).AndroidTTS;if(a?.speak){a.speak(t);}else{try{window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.rate=0.9;window.speechSynthesis.speak(u);}catch{}}}}><Volume2 size={16}/></button></div>
                </div>
                <button className="icon-btn sm" onClick={()=>setDetails(false)}><X size={18}/></button>
              </div>
              <p className="detail-desc">
                {selected?explanation(chosen.name,selected.system,sex,language):''}
              </p>
              {!described(chosen.name)&&<span className="detail-muted">System overview · {state.selected.length} piece(s)</span>}
              <div className="detail-btn-row">
                <button
                  className={`teal-btn ${state.isolate?'solid':''}`}
                  onClick={()=>setState(s=>({...s,isolate:!s.isolate,explode:0}))}
                >
                  <Focus size={15}/> {state.isolate?'Show All':'Isolate'}
                </button>
                <button
                  className={`teal-outline-btn ${isBookmarked?'saved':''}`}
                  onClick={()=>toggleBookmark(chosen)}
                >
                  <Bookmark size={15}/> {isBookmarked?'Saved':'Bookmark'}
                </button>
                <button
                  className="ghost-btn"
                  onClick={()=>{setState(s=>({...s,selected:[],isolate:false}));setDetails(false);}}
                >Clear</button><button className={`ghost-btn ${fadeOthers?'teal-text':''}`} onClick={()=>setFadeOthers(f=>!f)}>{fadeOthers?'Unfade':'Fade'}</button><button className="ghost-btn" onClick={()=>{setHiddenIds(h=>[...new Set([...h,...state.selected])]);setState(s=>({...s,selected:[],isolate:false}));setFadeOthers(false);setDetails(false);}}>Hide</button>
              </div>
            </div>
          )}

          {/* Study Quiz Overlay */}
          {quizOpen&&quizTarget&&(
            <div className="quiz-card">
              <div className="quiz-head">
                <span>STUDY QUIZ · Score {quizScore.right}/{quizScore.total}</span>
                <button className="icon-btn sm" onClick={()=>{setQuizOpen(false);setState(s=>({...s,isolate:false,selected:[]}));}}><X size={16}/></button>
              </div>
              <p className="quiz-q">Identify the isolated 3D structure:</p>
              <div className="quiz-opts">
                {quizOptions.map(opt=>{
                  const picked=quizAnswer===opt.id;
                  const right=opt.id===quizTarget.id;
                  const cls=quizAnswer?(right?'correct':picked?'wrong':''):'';
                  return(
                    <button
                      key={opt.id}
                      disabled={!!quizAnswer}
                      className={`quiz-opt ${cls}`}
                      onClick={()=>{
                        setQuizAnswer(opt.id);
                        setQuizScore(sc=>({right:sc.right+(right?1:0),total:sc.total+1}));
                      }}
                    >{name(opt.name)}</button>
                  );
                })}
              </div>
              {quizAnswer&&(
                <button className="teal-btn full" onClick={startQuizQuestion}>Next Structure</button>
              )}
            </div>
          )}
        </>
      )}

      {/* Left-edge RECENTS handle */}
      <button
        className={`left-edge-handle ${recentsOpen?'open':''}`}
        aria-label="Open Recents"
        onClick={()=>setRecentsOpen(v=>!v)}
      >
        <span/><span/>
      </button>

      {/* RECENTS Slide-Out Drawer */}
      {recentsOpen&&(
        <div className="drawer-backdrop" onClick={()=>setRecentsOpen(false)}>
          <aside className="recents-drawer" onClick={e=>e.stopPropagation()}>
            <div className="recents-head">
              <span>RECENTS</span>
              <button className="icon-btn sm" onClick={()=>setRecentsOpen(false)}><X size={18}/></button>
            </div>
            <button className="restore-card" onClick={restoreFullBody}>
              <div className="restore-thumb"><RegionIcon id="full"/></div>
              <div>
                <strong>RESTORE FULL BODY</strong>
                <span>Restore last model view</span>
              </div>
            </button>
            <div className="recents-list">
              {recents.length===0&&<p className="empty-note">Tap any 3D structure to build your recent history.</p>}
              {recents.map(r=>(
                <button
                  key={`${r.sex}-${r.id}`}
                  className="recent-row"
                  onClick={()=>{
                    setRecentsOpen(false);
                    setScreen('viewer');
                    const act:PendingAction={keywords:[r.name],isolate:false,view:'front'};
                    if(r.sex!==sex){setSex(r.sex);setPendingAction(act);}
                    else if(atlas){
                      const found=atlas.concepts.find(c=>c.id===r.id);
                      if(found)choose(found);else applyAction(atlas,act);
                    }
                  }}
                >
                  <span>{r.name}</span>
                  <small>{r.sex==='female'?'♀':'♂'}</small>
                </button>
              ))}
            </div>
          </aside>
        </div>
      )}

      {/* MODELS PICKER MODAL */}
      {modelsOpen&&(
        <div className="modal-screen">
          <header className="modal-head">
            <span className="modal-spacer"/>
            <h2>Models</h2>
            <button className="icon-btn" onClick={()=>setModelsOpen(false)} aria-label="Close"><X size={22}/></button>
          </header>

          <div className="model-tabs">
            {(['female','male','detailed'] as ModelTab[]).map(tab=>(
              <button
                key={tab}
                className={`model-tab ${modelTab===tab?'active':''}`}
                onClick={()=>setModelTab(tab)}
              >{tab.toUpperCase()}</button>
            ))}
          </div>

          <div className="models-scroll">
            {modelTab!=='detailed'?(
              <div className="models-grid">
                {REGION_CARDS.map(card=>{
                  const isActive=sex===modelTab&&activeRegion===card.id;
                  return(
                    <button
                      key={card.id}
                      className={`model-card ${card.tall?'tall':''} ${isActive?'active':''}`}
                      onClick={()=>openRegion(modelTab,card)}
                    >
                      <div className="model-card-art"><RegionIcon id={card.id}/></div>
                      <span className="model-card-label">
                        {card.label} <em>{modelTab==='female'?'♀':'♂'}</em>
                      </span>
                    </button>
                  );
                })}
              </div>
            ):(
              <div className="models-grid">
                {DETAILED_CARDS.map(card=>(
                  <button
                    key={card.id}
                    className={`model-card ${activeRegion===card.id?'active':''}`}
                    onClick={()=>openDetailed(card)}
                  >
                    <div className="model-card-art"><RegionIcon id={card.id==='skull'?'head':card.id==='spine'?'back':'thorax'}/></div>
                    <span className="model-card-label">{card.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SEARCH MODAL */}
      {searchOpen&&(
        <div className="modal-screen">
          <header className="modal-head">
            <h2>Find Structure</h2>
            <button className="icon-btn" onClick={()=>setSearchOpen(false)}><X size={22}/></button>
          </header>
          <div className="search-wrap">
            <div className="search-input-box">
              <Search size={18} className="muted-icon"/>
              <input
                autoFocus
                value={query}
                onChange={e=>setQuery(e.target.value)}
                placeholder="Search 3,400+ bones, muscles, organs..."
              />
              {query&&<button className="icon-btn sm" onClick={()=>setQuery('')}><X size={15}/></button>}
            </div>
            <div className="search-results">
              {results.map(c=>(
                <button key={c.id} className="search-row" onClick={()=>choose(c)}>
                  <span>{name(c.name)}</span>
                  <small>{c.elements.length} pcs</small>
                </button>
              ))}
              {atlas&&results.length===0&&<p className="empty-note">No matching structures found.</p>}
            </div>
          </div>
        </div>
      )}

      {/* BOOKMARKS MODAL */}
      {bookmarksOpen&&(
        <div className="modal-screen">
          <header className="modal-head">
            <h2>Bookmarks</h2>
            <button className="icon-btn" onClick={()=>setBookmarksOpen(false)}><X size={22}/></button>
          </header>
          <div className="search-wrap">
            {bookmarks.length===0&&<p className="empty-note">No bookmarked structures yet. Tap any structure in the 3D viewer and press Bookmark.</p>}
            {bookmarks.map(b=>(
              <button
                key={`${b.sex}-${b.id}`}
                className="search-row"
                onClick={()=>{
                  setBookmarksOpen(false);
                  setScreen('viewer');
                  const act:PendingAction={keywords:[b.name],isolate:true,view:'front'};
                  if(b.sex!==sex){setSex(b.sex);setPendingAction(act);}
                  else if(atlas){
                    const found=atlas.concepts.find(c=>c.id===b.id);
                    if(found)choose(found);else applyAction(atlas,act);
                  }
                }}
              >
                <span>{b.name}</span>
                <small>{b.sex==='female'?'♀':'♂'}</small>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ABOUT / HELP MODAL */}
      {aboutOpen&&(
        <div className="modal-screen">
          <header className="modal-head">
            <h2>About Atlas 3D</h2>
            <button className="icon-btn" onClick={()=>setAboutOpen(false)}><X size={22}/></button>
          </header>
          <div className="about-wrap">
            <div className="about-hero">
              <div className="about-logo">
                <svg viewBox="0 0 64 64" width="38" height="38"><circle cx="32" cy="14" r="7" fill="none" stroke="#3CD2C2" strokeWidth="2.8"/><path d="M32 21v28M18 28c8-3 20-3 28 0M19 35c8-3 18-3 26 0M21 42c6-2 16-2 22 0" stroke="#3CD2C2" strokeWidth="2.6" strokeLinecap="round" fill="none"/></svg>
              </div>
              <div>
                <h3 style={{margin:0,fontSize:'20px',fontWeight:700,color:'#F8FAFC'}}>Atlas 3D</h3>
                <div style={{fontSize:'12px',color:'#94A3B8',marginTop:2}}>Clinical 3D Human Anatomy</div>
                <span className="about-ver-pill">APK v1.2.0 · Build 3 · Offline</span>
              </div>
            </div>
            <div className="about-stats-grid">
              <div className="about-stat"><strong>2,595+</strong><span>3D Structures</span></div>
              <div className="about-stat"><strong>15 Systems</strong><span>Male &amp; Female</span></div>
              <div className="about-stat"><strong>100% Offline</strong><span>On-Device GLB</span></div>
              <div className="about-stat"><strong>Native TTS</strong><span>Voice Pronunciation</span></div>
            </div>
            <div className="about-card">
              <strong>Developer &amp; Architecture</strong>
              <p>Designed and engineered by <span className="teal-text" style={{fontWeight:600}}>Rohan Dey</span> using Three.js, React, Z-Anatomy, and native Android WebView + TextToSpeech.</p>
            </div>
            <div className="about-card">
              <strong>Direct APK Updates</strong>
              <p className="muted">Download the latest builds and release notes directly from the official repository.</p>
              <a className="about-update-btn" href="https://github.com/Rynozz/anatomy-app/releases" target="_blank" rel="noopener noreferrer">Check for Updates ↗</a>
            </div>
            <div className="about-card">
              <strong>Touch Controls</strong>
              <p className="muted">1-finger drag to rotate · Pinch to zoom · 2-finger drag to pan · Tap any structure to inspect, pronounce, isolate, fade, or hide.</p>
            </div>
            <div className="about-card">
              <strong>Open-Source Attribution</strong>
              <p className="muted">Anatomy geometry derived from Z-Anatomy (CC BY-SA 4.0) &amp; BodyParts3D (DBCLS, CC BY-SA 2.1 JP / CC BY 4.0).</p>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
