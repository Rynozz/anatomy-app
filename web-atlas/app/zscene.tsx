import {useEffect,useRef} from 'react';
import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/examples/jsm/loaders/DRACOLoader.js';
import {SYSTEMS,type SceneState,type SystemId} from './anatomy';

export interface ZAtlas {
  sex:'male';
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
}

const SYS_COLOR:Record<string,string>=Object.fromEntries(SYSTEMS.map(s=>[s.id,s.color]));

export default function ZAnatomyScene({atlas,state,onSelect,onProgress,onError}:Props){
  const hostRef=useRef<HTMLDivElement>(null);
  const stateRef=useRef(state);
  const onSelectRef=useRef(onSelect);
  stateRef.current=state;
  onSelectRef.current=onSelect;

  const meshesRef=useRef>(new Map());
  const rootRef=useRef<T.Group|null>(null);
  const cameraRef=useRef<T.PerspectiveCamera|null>(null);
  const controlsRef=useRef<OrbitControls|null>(null);
  const centerRef=useRef<T.Vector3>(new T.Vector3(0,0.9,0));
  const radiusRef=useRef<number>(1.0);
  const lastResetRef=useRef<number>(-1);

  const applyView=(view:SceneState['view'],targetBox?:T.Box3)=>{
    const cam=cameraRef.current,ctrl=controlsRef.current;
    if(!cam||!ctrl)return;
    const c=targetBox?targetBox.getCenter(new T.Vector3()):centerRef.current.clone();
    const s=targetBox?targetBox.getSize(new T.Vector3()):new T.Vector3(0.6,1.8,0.4);
    const maxDim=Math.max(s.x,s.y,s.z,0.12);
    const dist=maxDim*1.85;
    ctrl.target.copy(c);
    if(view==='back')cam.position.set(c.x,c.y,c.z-dist);
    else if(view==='side')cam.position.set(c.x+dist,c.y,c.z);
    else if(view==='front')cam.position.set(c.x,c.y,c.z+dist);
    else cam.position.set(c.x+dist*0.42,c.y+dist*0.1,c.z+dist*0.92);
    ctrl.update();
  };

  useEffect(()=>{
    const el=hostRef.current;
    if(!el)return;
    let disposed=false;
    const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
    renderer.setClearColor('#0F131A');
    renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.18;
    renderer.setSize(el.clientWidth||window.innerWidth,el.clientHeight||window.innerHeight);
    el.innerHTML='';
    el.appendChild(renderer.domElement);

    const scene=new T.Scene();
    scene.add(new T.HemisphereLight(0xffffff,0x2a3342,1.15));
    const key=new T.DirectionalLight(0xfffaf4,2.1);key.position.set(2,4,3);scene.add(key);
    const rim=new T.DirectionalLight(0x7dd3fc,0.85);rim.position.set(-3,2,-3);scene.add(rim);

    const camera=new T.PerspectiveCamera(36,(el.clientWidth||window.innerWidth)/(el.clientHeight||window.innerHeight),0.02,40);
    cameraRef.current=camera;
    const controls=new OrbitControls(camera,renderer.domElement);
    controls.enableDamping=true;
    controls.dampingFactor=0.07;
    controls.minDistance=0.12;
    controls.maxDistance=8;
    controlsRef.current=controls;

    const root=new T.Group();
    scene.add(root);
    rootRef.current=root;
    meshesRef.current.clear();

    const draco=new DRACOLoader();
    draco.setDecoderPath('/draco/');
    const loader=new GLTFLoader();
    loader.setDRACOLoader(draco);

    const raycaster=new T.Raycaster();
    const pointer=new T.Vector2();
    let downX=0,downY=0,downT=0;

    const onDown=(e:PointerEvent)=>{downX=e.clientX;downY=e.clientY;downT=Date.now();};
    const onUp=(e:PointerEvent)=>{
      if(Math.hypot(e.clientX-downX,e.clientY-downY)>9||Date.now()-downT>450)return;
      const rect=renderer.domElement.getBoundingClientRect();
      pointer.x=((e.clientX-rect.left)/rect.width)*2-1;
      pointer.y=-((e.clientY-rect.top)/rect.height)*2+1;
      raycaster.setFromCamera(pointer,camera);
      const visibleMeshes:T.Object3D[]=[];
      meshesRef.current.forEach(entry=>{if(entry.mesh.visible)visibleMeshes.push(entry.mesh);});
      const hits=raycaster.intersectObjects(visibleMeshes,false);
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

    const loadAll=async()=>{
      let loaded=0;
      const total=Math.max(1,atlas.systems.length);
      const fullBox=new T.Box3();
      for(const sys of atlas.systems){
        if(disposed)return;
        try{
          const gltf=await loader.loadAsync(sys.file);
          if(disposed)return;
          const sysColor=new T.Color(SYS_COLOR[sys.id]??'#dfd8c8');
          gltf.scene.traverse(obj=>{
            if(!(obj instanceof T.Mesh))return;
            const ud=obj.userData as {z_id?:string;z_system?:SystemId};
            const zid=ud.z_id;
            if(!zid)return;
            const mat=Array.isArray(obj.material)?obj.material[0]:obj.material;
            const baseMat=mat&&'color' in mat
              ?mat.clone()
              :new T.MeshStandardMaterial({color:sysColor,roughness:0.55,metalness:0.05});
            obj.material=baseMat;
            const box=new T.Box3().setFromObject(obj);
            fullBox.union(box);
            const c=box.getCenter(new T.Vector3());
            meshesRef.current.set(zid,{
              mesh:obj,
              system:ud.z_system??sys.id,
              baseMat,
              homePos:obj.position.clone(),
              dir:c.clone()
            });
          });
          root.add(gltf.scene);
        }catch(err){
          console.warn('Failed system GLB',sys.id,err);
        }
        loaded++;
        onProgress(Math.round((loaded/total)*100));
      }
      if(!fullBox.isEmpty()){
        const c=fullBox.getCenter(new T.Vector3());
        const s=fullBox.getSize(new T.Vector3());
        centerRef.current.copy(c);
        radiusRef.current=Math.max(s.x,s.y,s.z)*0.5;
        meshesRef.current.forEach(entry=>{
          entry.dir.sub(c);
          if(entry.dir.lengthSq()<1e-5)entry.dir.set(0,1,0);
          else entry.dir.normalize();
        });
        applyView(stateRef.current.view);
      }
      syncVisuals();
    };

    const highlightMat=new T.MeshStandardMaterial({color:'#3CD2C2',emissive:'#134e4a',roughness:0.35,metalness:0.1});

    const syncVisuals=()=>{
      const st=stateRef.current;
      const selSet=new Set(st.selected);
      const visSet=new Set(st.visible);
      meshesRef.current.forEach((entry,id)=>{
        const isSel=selSet.has(id);
        entry.mesh.visible=st.isolate?isSel:(visSet.has(entry.system)||isSel);
        entry.mesh.material=isSel?highlightMat:entry.baseMat;
        if(st.explode>0.001){
          entry.mesh.position.copy(entry.homePos).addScaledVector(entry.dir,st.explode*0.45);
        }else{
          entry.mesh.position.copy(entry.homePos);
        }
      });
    };

    loadAll().catch(e=>onError(String(e)));

    let raf=0;
    const tick=()=>{
      raf=requestAnimationFrame(tick);
      if(stateRef.current.rotate&&rootRef.current)rootRef.current.rotation.y+=0.004;
      controls.update();
      renderer.render(scene,camera);
    };
    tick();

    return()=>{
      disposed=true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown',onDown);
      renderer.domElement.removeEventListener('pointerup',onUp);
      draco.dispose();
      renderer.dispose();
    };
  },[atlas]);

  useEffect(()=>{
    const selSet=new Set(state.selected);
    const visSet=new Set(state.visible);
    const highlightMat=new T.MeshStandardMaterial({color:'#3CD2C2',emissive:'#134e4a',roughness:0.35,metalness:0.1});
    const selBox=new T.Box3();
    meshesRef.current.forEach((entry,id)=>{
      const isSel=selSet.has(id);
      entry.mesh.visible=state.isolate?isSel:(visSet.has(entry.system)||isSel);
      entry.mesh.material=isSel?highlightMat:entry.baseMat;
      if(state.explode>0.001){
        entry.mesh.position.copy(entry.homePos).addScaledVector(entry.dir,state.explode*0.45);
      }else{
        entry.mesh.position.copy(entry.homePos);
      }
      if(isSel&&state.isolate){
        selBox.union(new T.Box3().setFromObject(entry.mesh));
      }
    });
    if(state.isolate&&!selBox.isEmpty()){
      applyView(state.view,selBox);
    }else if(state.reset!==lastResetRef.current){
      lastResetRef.current=state.reset;
      if(rootRef.current)rootRef.current.rotation.y=0;
      applyView(state.view);
    }
  },[state]);

  return <div ref={hostRef} className="viewport"/>;
}
