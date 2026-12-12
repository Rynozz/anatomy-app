import {useEffect,useRef} from 'react';
import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/examples/jsm/loaders/DRACOLoader.js';
import {SYSTEMS,type SceneState,type SystemId} from './anatomy';

export interface ZAtlas {
  sex:'male'|'female';
  engine:'zanatomy';
  systems:{id:SystemId;file:string;count:number}[];
  parts:{id:string;conceptId:string;name:string;system:SystemId}[];
  concepts:{id:string;name:string;elements:string[]}[];
}

interface Props {
  atlas:ZAtlas;
  state:SceneState&{inspectorOpen:boolean};
  onSelect:(id:string)=>void;
  onProgress:(pct:number)=>void;
  onError:(msg:string)=>void;
  fade?:boolean;
  hiddenIds?:string[];
  female?:boolean;
  muscleLayer?:number;
  slicePct?:number;focusIds?:string[];heartCut?:boolean;heartCut?:boolean;
}

let entryFadeMat:T.MeshStandardMaterial|null=null;
const SYS_COLOR:Record<string,string>={
  ...Object.fromEntries(SYSTEMS.map(s=>[s.id,s.color])),
  skeletal:'#e6decb', borrowed:'#e6decb', connective:'#d5cfc2',
  muscular:'#9e3b36', arterial:'#c93636', venous:'#3566b8',
  nervous:'#e8c958', brain:'#d8a0aa', cardiac:'#a6343a',
  respiratory:'#c9878e', digestive:'#b8836b', urinary:'#9c6654', lymphatic:'#6ea87d'
};

function makeFiberMap(){
  const c=document.createElement('canvas');c.width=128;c.height=128;
  const ctx=c.getContext('2d');if(!ctx)return null;
  ctx.fillStyle='#808080';ctx.fillRect(0,0,128,128);
  for(let x=0;x<128;x+=2){
    const v=105+Math.floor(Math.sin(x*0.9)*28+(x%4===0?18:-12));
    ctx.fillStyle=`rgb(${v},${v},${v})`;ctx.fillRect(x,0,2,128);
  }
  const tex=new T.CanvasTexture(c);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(6,6);
  return tex;
}

export default function ZAnatomyScene({atlas,state,onSelect,onProgress,onError,fade=false,hiddenIds=[],female=false,muscleLayer=3,slicePct=100,focusIds=[],heartCut=false}:Props){
  const femaleRef=useRef(female);femaleRef.current=female;
  const layerRef=useRef(muscleLayer);layerRef.current=muscleLayer;
  const sliceRef=useRef(slicePct);sliceRef.current=slicePct;
  const focusRef=useRef(focusIds);focusRef.current=focusIds;
  const heartCutRef=useRef(heartCut);heartCutRef.current=heartCut;
  const heartZRef=useRef<{minZ:number;maxZ:number}>({minZ:-0.1,maxZ:0.1});
  const brainXRef=useRef<{minX:number;maxX:number}>({minX:-0.1,maxX:0.1});
  const rendererRef=useRef<T.WebGLRenderer|null>(null);
  const boundsRef=useRef<{minY:number;maxY:number}>({minY:0,maxY:1.8});
  const bodyMedXRef=useRef<number|null>(null);
  const clipPlaneRef=useRef(new T.Plane(new T.Vector3(0,-1,0),10));
  const fadeRef=useRef(fade);fadeRef.current=fade;
  const hiddenRef=useRef(hiddenIds);hiddenRef.current=hiddenIds;
  const hostRef=useRef<HTMLDivElement>(null);
  const stateRef=useRef(state);
  const onSelectRef=useRef(onSelect);
  const onProgressRef=useRef(onProgress);
  const onErrorRef=useRef(onError);
  stateRef.current=state;
  onSelectRef.current=onSelect;
  onProgressRef.current=onProgress;
  onErrorRef.current=onError;

  const meshesRef=useRef(new Map() as any);
  const loadedSysRef=useRef(new Set<string>());
  const loadingSysRef=useRef(new Set<string>());
  const loaderRef=useRef<GLTFLoader|null>(null);
  const rootRef=useRef<T.Group|null>(null);
  const cameraRef=useRef<T.PerspectiveCamera|null>(null);
  const controlsRef=useRef<OrbitControls|null>(null);
  const centerRef=useRef<T.Vector3>(new T.Vector3(0,0.9,0));
  const camGoalPosRef=useRef<T.Vector3|null>(null);
  const camGoalTargetRef=useRef<T.Vector3|null>(null);
  const framedRef=useRef(false);
  const lastResetRef=useRef(-1);
  const lastFocusKeyRef=useRef('');
  const singleSysRef=useRef('');
  const hiMatRef=useRef<T.MeshStandardMaterial|null>(null);

  const applyView=(view:SceneState['view'],targetBox?:T.Box3,zoomMult=1)=>{
    const cam=cameraRef.current,ctrl=controlsRef.current;
    if(!cam||!ctrl)return;
    const c=targetBox?targetBox.getCenter(new T.Vector3()):centerRef.current.clone();
    const s=targetBox?targetBox.getSize(new T.Vector3()):new T.Vector3(0.6,1.8,0.4);
    const asp=Math.max(cam.aspect||0.5,0.45);
    const half=Math.max(s.y*0.5,s.x*0.5/asp);
    const fitDist=(half/Math.tan((cam.fov*Math.PI)/360))*1.28*zoomMult;
    const dist=Math.max(fitDist,Math.max(s.x,s.y,s.z)*1.15*zoomMult,0.045);
    const goalPos=new T.Vector3();
    if(view==='back')goalPos.set(c.x,c.y,c.z-dist);
    else if(view==='side')goalPos.set(c.x+dist,c.y,c.z);
    else if(view==='front')goalPos.set(c.x,c.y,c.z+dist);
    else goalPos.set(c.x+dist*0.38,c.y+dist*0.08,c.z+dist*0.92);
    if(!framedRef.current){
      ctrl.target.copy(c);
      cam.position.copy(goalPos);
      camGoalPosRef.current=null;
      camGoalTargetRef.current=null;
      ctrl.update();
    }else{
      camGoalTargetRef.current=c.clone();
      camGoalPosRef.current=goalPos;
    }
  };

  const syncVisuals=()=>{
    const st=stateRef.current;
    const selSet=new Set(st.selected);
    const visSet=new Set(st.visible);
    const hi=hiMatRef.current;
    const fList=focusRef.current;
    const fSet=fList.length>0?new Set(fList):null;
    const fKey=fList.length>0?`${fList.length}:${fList[0]}`:'';
    const focusBox=new T.Box3();
    const CUTS=['respiratory','digestive','urinary','cardiac','brain','reproductive','endocrine'];
    const chestOpen=false;
    const ribCapIds=chestOpen?new Set(atlas.parts.filter(p=>p.system==='skeletal'&&/\b(sternum|xiphoid|manubrium|costal|rib [1-7]|1st rib|2nd rib|3rd rib|4th rib|5th rib|6th rib|7th rib)\b/i.test(p.name)).map(p=>p.id)):new Set<string>();
    const activeCuts=CUTS.filter(c=>visSet.has(c as SystemId));
    const singleSys=(!fSet&&activeCuts.length===1&&!visSet.has('muscular')&&!visSet.has('connective'))?activeCuts[0]:'';
    const singleBox=new T.Box3();heartZRef.current={minZ:99,maxZ:-99};brainXRef.current={minX:99,maxX:-99};
    const brainOn=visSet.has('brain');
    const skullCapIds=new Set(atlas.parts.filter(p=>p.system==='skeletal'&&/\b(frontal|frontale|parietal|parietale|calvaria)\b/i.test(p.name)).map(p=>p.id));
    const selBox=new T.Box3();
    meshesRef.current.forEach((entry:any,id:string)=>{
      const pid=entry.partId??id;
      const isSel=selSet.has(pid);
      const isHid=hiddenRef.current.includes(pid)&&!isSel;
      if(!entryFadeMat)entryFadeMat=new T.MeshStandardMaterial({color:'#8b95a5',transparent:true,opacity:0.16,depthWrite:false,roughness:0.7});
      const layerOk=entry.system!=='muscular'||entry.layer<=layerRef.current||isSel;
      const isMalePart=femaleRef.current&&/\b(penis|penile|testis|testes|testicular|scrotum|scrotal|epididymis|ductus deferens|vas deferens|prostate|prostatic|seminal vesicle|bulbourethral|corpus cavernosum|corpus spongiosum|glans penis|prepuce|foreskin|spermatic cord|cremaster|ejaculatory duct)\b/i.test(entry.name??'');
      const skullLift=!fSet&&brainOn&&skullCapIds.has(pid);const hideSinus=skullLift&&/sinus/i.test(entry.name??'');if(!entry.cachedBox)entry.cachedBox=new T.Box3().setFromObject(entry.mesh);
      const isStrayVentricle = (entry.system==='cardiac'||(fSet&&fSet.has(pid)&&visSet.has('cardiac')))&&(/fourth ventricle|third ventricle|lateral ventricle|cerebral aqueduct|choroid plexus|tela choroidea|auricularis/i.test(entry.name??'')||entry.cachedBox.min.y>1.36);
      entry.mesh.visible=!isMalePart&&!isHid&&!hideSinus&&!isStrayVentricle&&layerOk&&(fSet?(fSet.has(pid)||isSel):(st.isolate?isSel:(visSet.has(entry.system)||isSel)));
      entry.mesh.material=isSel&&hi?hi:(fadeRef.current&&selSet.size>0?entryFadeMat:entry.baseMat);
      if(st.explode>0.001){
        entry.mesh.position.copy(entry.homePos).addScaledVector(entry.dir,st.explode*0.75);
      }else{
        entry.mesh.position.copy(entry.homePos);
        if(skullLift)entry.mesh.position.add(new T.Vector3(0,0.18,-0.10));
        else if(chestOpen&&ribCapIds.has(pid)){
          const nm=entry.name??'';
          const sx=/\(left\)/i.test(nm)?0.14:/\(right\)/i.test(nm)?-0.14:0;
          const sy=/sternum|xiphoid|manubrium/i.test(nm)?0.18:0.04;
          entry.mesh.position.add(new T.Vector3(sx,sy,0.12));
        }
      }
      const isHeartView=visSet.has('cardiac')&&!visSet.has('skeletal')&&!visSet.has('digestive')&&!visSet.has('respiratory');
      const isVenaCavaTail=isHeartView&&(/inferior vena cava|vena cava inferior|inferior segment/i.test(entry.name??'')||entry.cachedBox.min.y<1.06);
      if((isSel&&st.isolate)||(fSet&&fSet.has(pid)&&entry.mesh.visible)||(singleSys&&entry.system===singleSys&&entry.mesh.visible)){
        if(!entry.cachedBox)entry.cachedBox=new T.Box3().setFromObject(entry.mesh);
        if(isSel&&st.isolate)selBox.union(entry.cachedBox);
        if(fSet&&fSet.has(pid)&&entry.mesh.visible&&!isVenaCavaTail)focusBox.union(entry.cachedBox);
        if(singleSys&&entry.system===singleSys&&entry.mesh.visible&&!isVenaCavaTail)singleBox.union(entry.cachedBox);
      }
      if(isHeartView&&entry.mesh.visible&&!isVenaCavaTail&&(entry.system==='cardiac'||(fSet&&fSet.has(pid)))){
        const cb=entry.cachedBox;
        if(!cb.isEmpty())heartZRef.current={minZ:Math.min(heartZRef.current.minZ,cb.min.z),maxZ:Math.max(heartZRef.current.maxZ,cb.max.z)};
      }
      if(entry.system==='brain'&&entry.mesh.visible){const bb=new T.Box3().setFromObject(entry.mesh);if(!bb.isEmpty())brainXRef.current={minX:Math.min(brainXRef.current.minX,bb.min.x),maxX:Math.max(brainXRef.current.maxX,bb.max.x)};}
    });
    if(st.isolate&&!selBox.isEmpty()){
      applyView(st.view,selBox);
    }else if(fKey&&!focusBox.isEmpty()){
      const allReady=[...visSet].every(sid=>loadedSysRef.current.has(sid));
      const fullKey=`${fKey}:${allReady?'1':'0'}`;
      if(lastFocusKeyRef.current!==fullKey){
        lastFocusKeyRef.current=fullKey;
        framedRef.current=true;
        applyView(st.view,focusBox,0.92);
      }
    }else if(singleSys&&!singleBox.isEmpty()&&singleSysRef.current!==singleSys){
      singleSysRef.current=singleSys;if(singleSys==='brain'||visSet.has('skeletal'))singleBox.expandByScalar(visSet.has('skeletal')?0.14:0.08);applyView(st.view,singleBox);
    }else if(st.reset!==lastResetRef.current){
      lastResetRef.current=st.reset;
      if(rootRef.current)rootRef.current.rotation.y=0;
      applyView(st.view);
    }
  };

  const ensureSystemsLoaded=async(neededIds:SystemId[])=>{
    const loader=loaderRef.current,root=rootRef.current;
    if(!loader||!root)return;
    const toLoad=atlas.systems.filter(s=>neededIds.includes(s.id)&&!loadedSysRef.current.has(s.id)&&!loadingSysRef.current.has(s.id));
    if(toLoad.length===0){onProgressRef.current(100);syncVisuals();return;}
    onProgressRef.current(15);
    let done=0;
    for(const sys of toLoad){
      loadingSysRef.current.add(sys.id);
      try{
        const gltf=await loader.loadAsync(sys.file);
        const sysColor=new T.Color(SYS_COLOR[sys.id]??'#dfd8c8');
        const isM=sys.id==='muscular',isB=sys.id==='skeletal'||sys.id==='connective';const sysMat=new T.MeshStandardMaterial({color:isM?'#a34338':sysColor,roughness:isM?0.46:isB?0.36:0.48,metalness:isM?0.04:0.03,side:['cardiac','respiratory','digestive','urinary','brain','reproductive'].includes(sys.id)?T.DoubleSide:T.FrontSide});const tendonMat=new T.MeshStandardMaterial({color:'#dcd7cc',roughness:0.34,metalness:0.06});
        const box=new T.Box3();
        gltf.scene.updateMatrixWorld(true);
        if(bodyMedXRef.current===null){
          const xs:number[]=[];
          gltf.scene.traverse(o=>{if(o instanceof T.Mesh){const b0=new T.Box3().setFromObject(o);xs.push(b0.getCenter(new T.Vector3()).x);}});
          xs.sort((a,b)=>a-b);
          if(xs.length)bodyMedXRef.current=xs[Math.floor(xs.length/2)];
        }
        const medX=bodyMedXRef.current??0;
        const bH=Math.max(0.5,boundsRef.current.maxY-boundsRef.current.minY);
        gltf.scene.traverse(obj=>{
          if(!(obj instanceof T.Mesh))return;
          const ud=obj.userData as {z_id?:string;z_name?:string;z_system?:SystemId};
          const zid=ud.z_id;
          if(!zid||/\.g$/i.test(ud.z_name??''))return;
          const useMat=(isM&&/(tendon|aponeuro|fascia|retinac|sheath|tract|band|linea|ligament)/i.test(ud.z_name??''))?tendonMat:sysMat;
          obj.material=useMat;
          const b=new T.Box3().setFromObject(obj);
          const bs=b.getSize(new T.Vector3());
          if(b.max.x<medX-0.23*bH||(bs.z<0.02*bH&&b.max.x<medX-0.16*bH)){obj.visible=false;return;}
          box.union(b);
          const c=b.getCenter(new T.Vector3());
          const nm=ud.z_name??'';
          const layer=/(trapezius|latissimus|pectoralis major|rectus abdominis|external oblique|deltoid|biceps|triceps|gluteus maximus|rectus femoris|sartorius|gastrocnemius|sternocleidomastoid|frontalis|platysma|epicranius)/i.test(nm)?3:/(serratus|rhomboid|internal oblique|brachialis|vastus|soleus|gluteus medius|teres|hamstring|semitendinosus|semimembranosus|biceps femoris|tibialis|fibularis|extensor|flexor)/i.test(nm)?2:1;
          const mkey=meshesRef.current.has(zid)?`${zid}__${meshesRef.current.size}`:zid;
          meshesRef.current.set(mkey,{mesh:obj,partId:zid,name:nm,system:ud.z_system??sys.id,baseMat:useMat,homePos:obj.position.clone(),dir:c,layer});
        });
        root.add(gltf.scene);
        loadedSysRef.current.add(sys.id);
        if(!framedRef.current&&focusRef.current.length===0&&!box.isEmpty()){
          framedRef.current=true;
          const center=box.getCenter(new T.Vector3());
          centerRef.current.copy(center);
          boundsRef.current={minY:box.min.y,maxY:box.max.y};
          applyView(stateRef.current.view,box);
        }
        const c=centerRef.current;
        meshesRef.current.forEach((e:any)=>{
          if(!e.normed){
            e.dir.set(e.dir.x-c.x, 0, (e.dir.z-c.z)*0.6);
            if(e.dir.lengthSq()<1e-4)e.dir.set(0,0,1);else e.dir.normalize();
            const mult=e.system==='skeletal'?0:e.system==='connective'?0.28:e.system==='muscular'?(0.45+e.layer*0.22):0.4;
            e.dir.multiplyScalar(mult);
            e.normed=true;
          }
        });
      }catch(err){
        onErrorRef.current(`Failed loading ${sys.id}: ${String(err)}`);
      }finally{
        loadingSysRef.current.delete(sys.id);
      }
      done++;
      onProgressRef.current(Math.round((done/toLoad.length)*100));
      syncVisuals();
    }
  };

  useEffect(()=>{
    const el=hostRef.current;
    if(!el)return;
    const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',powerPreference:'high-performance'});
    rendererRef.current=renderer;
    renderer.localClippingEnabled=true;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.35));
    renderer.setClearColor('#000000');
    renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.18;
    renderer.setSize(el.clientWidth||window.innerWidth,el.clientHeight||window.innerHeight);
    el.innerHTML='';
    el.appendChild(renderer.domElement);

    const scene=new T.Scene();
    scene.add(new T.HemisphereLight(0xffffff,0x2a3342,1.2));
    const key=new T.DirectionalLight(0xfffaf4,2.1);key.position.set(2,4,3);scene.add(key);
    const rim=new T.DirectionalLight(0x7dd3fc,0.8);rim.position.set(-3,2,-3);scene.add(rim);

    const camera=new T.PerspectiveCamera(36,(el.clientWidth||window.innerWidth)/(el.clientHeight||window.innerHeight),0.02,40);
    cameraRef.current=camera;
    const controls=new OrbitControls(camera,renderer.domElement);
    controls.enableDamping=true;controls.dampingFactor=0.07;controls.minDistance=0.03;controls.maxDistance=8;
    controlsRef.current=controls;

    const root=new T.Group();scene.add(root);rootRef.current=root;
    meshesRef.current.clear();loadedSysRef.current.clear();loadingSysRef.current.clear();framedRef.current=false;
    hiMatRef.current=new T.MeshStandardMaterial({color:'#ea7a23',emissive:'#7c2d12',roughness:0.35,metalness:0.1});

    const draco=new DRACOLoader();
    draco.setDecoderPath('/draco/');
    draco.setDecoderConfig({type:'js'});
    draco.setWorkerLimit(1);
    const loader=new GLTFLoader();
    loader.setDRACOLoader(draco);
    loaderRef.current=loader;

    const raycaster=new T.Raycaster(),pointer=new T.Vector2();
    let downX=0,downY=0,downT=0;
    const onDown=(e:PointerEvent)=>{downX=e.clientX;downY=e.clientY;downT=Date.now();camGoalPosRef.current=null;camGoalTargetRef.current=null;};
    const onUp=(e:PointerEvent)=>{
      if(Math.hypot(e.clientX-downX,e.clientY-downY)>9||Date.now()-downT>450)return;
      const rect=renderer.domElement.getBoundingClientRect();
      pointer.x=((e.clientX-rect.left)/rect.width)*2-1;
      pointer.y=-((e.clientY-rect.top)/rect.height)*2+1;
      raycaster.setFromCamera(pointer,camera);
      const vis:T.Object3D[]=[];
      meshesRef.current.forEach((e:any)=>{if(e.mesh.visible)vis.push(e.mesh);});
      const rawHits=raycaster.intersectObjects(vis,false);
      const pls=rendererRef.current?.clippingPlanes??[];
      const hits=pls.length?rawHits.filter(h=>pls.every(pl=>pl.distanceToPoint(h.point)>=0)):rawHits;
      if(hits.length>0){
        const zid=(hits[0].object.userData as {z_id?:string}).z_id;
        if(zid)onSelectRef.current(zid);
      }
    };
    renderer.domElement.addEventListener('pointerdown',onDown);
    renderer.domElement.addEventListener('pointerup',onUp);

    const resize=()=>{
      const w=el.clientWidth||window.innerWidth,h=el.clientHeight||window.innerHeight;
      camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);
    };
    const ro=new ResizeObserver(resize);ro.observe(el);

    let raf=0;
    const tick=()=>{
      raf=requestAnimationFrame(tick);
      if(stateRef.current.rotate&&rootRef.current)rootRef.current.rotation.y+=0.004;
      if(camGoalPosRef.current&&camGoalTargetRef.current){
        camera.position.lerp(camGoalPosRef.current,0.16);
        controls.target.lerp(camGoalTargetRef.current,0.16);
        if(camera.position.distanceToSquared(camGoalPosRef.current)<1e-6&&controls.target.distanceToSquared(camGoalTargetRef.current)<1e-6){
          camera.position.copy(camGoalPosRef.current);
          controls.target.copy(camGoalTargetRef.current);
          camGoalPosRef.current=null;
          camGoalTargetRef.current=null;
        }
      }
      controls.update();
      renderer.render(scene,camera);
    };
    tick();

    ensureSystemsLoaded(stateRef.current.visible);

    return()=>{
      cancelAnimationFrame(raf);ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown',onDown);
      renderer.domElement.removeEventListener('pointerup',onUp);
      draco.dispose();renderer.dispose();
    };
  },[atlas]);

  useEffect(()=>{
    const needed=new Set<SystemId>(state.visible);
    if(state.selected.length>0){
      const byId=new Map(atlas.parts.map(p=>[p.id,p.system]));
      state.selected.forEach(id=>{const s=byId.get(id);if(s)needed.add(s);});
    }
    ensureSystemsLoaded([...needed]);
    if(rootRef.current)rootRef.current.scale.set(female?0.93:1,female?0.96:1,female?0.95:1);
    syncVisuals();
    if(rendererRef.current){
      if(heartCut){
        const isBrainCut=state.visible.includes('brain')&&!state.visible.includes('cardiac');
        if(isBrainCut){
          const {minX,maxX}=brainXRef.current;
          const midX=(maxX>minX)?(minX+maxX)*0.5:0;
          clipPlaneRef.current.normal.set(-1,0,0);
          clipPlaneRef.current.constant=midX;
        }else{
          const {minZ,maxZ}=heartZRef.current;
          clipPlaneRef.current.normal.set(0,0,-1);
          clipPlaneRef.current.constant=(maxZ>minZ)?(minZ+(maxZ-minZ)*0.62):0;
        }
        rendererRef.current.clippingPlanes=[clipPlaneRef.current];
      }else if(slicePct<100){
        clipPlaneRef.current.normal.set(0,-1,0);
        const {minY,maxY}=boundsRef.current;
        clipPlaneRef.current.constant=minY+(maxY-minY)*(slicePct/100);
        rendererRef.current.clippingPlanes=[clipPlaneRef.current];
      }else{rendererRef.current.clippingPlanes=[];}
    }
  },[state,atlas,fade,hiddenIds,female,muscleLayer,slicePct,focusIds,heartCut]);

  return <div ref={hostRef} className="viewport"/>;
}
