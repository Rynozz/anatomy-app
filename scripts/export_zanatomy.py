import bpy, json, os, re
from pathlib import Path
from mathutils import Vector

OUT_DIR = Path(os.environ.get("ZANATOMY_OUT", "web-atlas/public/models/zanatomy"))
OUT_DIR.mkdir(parents=True, exist_ok=True)

SYSTEM_RULES = [
    ("brain", ["brain", "encephal", "cerebr", "cerebell", "diencephal", "telencephal", "brainstem", "ventricl"]),
    ("cardiac", ["heart", "cardiac", "pericard", "coronar", "myocard", "atrium", "ventricle"]),
    ("arterial", ["arter", "aort", "carotid", "subclavian", "iliac artery", "femoral artery"]),
    ("venous", ["vein", "venous", "vena cava", "jugular", "portal", "sinus"]),
    ("lymphatic", ["lymph", "spleen", "thymus", "tonsil", "thoracic duct"]),
    ("nervous", ["nerv", "plexus", "gangli", "spinal cord", "cranial", "sciatic", "vagus", "brachial"]),
    ("respiratory", ["respirat", "lung", "pulmo", "bronch", "trachea", "laryn", "pharyn", "pleura", "nasal", "diaphragm"]),
    ("digestive", ["digest", "stomach", "gaster", "liver", "hepar", "intestin", "jejun", "ileum", "colon", "caecum", "cecum", "esophag", "oesophag", "pancrea", "gallbladder", "biliar", "oral", "gingiv", "gum", "tooth", "teeth", "tongue", "lingua", "salivar", "parotid", "palat", "periton", "rectum", "duoden"]),
    ("urinary", ["urinar", "kidney", "renal", "ren ", "ureter", "bladder", "urethra"]),
    ("endocrine", ["endocrin", "thyroid", "adrenal", "suprarenal", "pituitary", "pineal"]),
    ("reproductive", ["reproduct", "genital", "testis", "prostate", "epididym", "seminal", "penis", "scrot"]),
    ("sensory", ["eye", "bulbus", "ocul", "iris", "choroid", "ciliar", "vitre", "lacrim", "conjunctiv", "macula", "pupil", "ear", "cochlea", "retina", "optic", "olfact", "sclera", "cornea", "lens", "tympan", "ossicle"]),
    ("connective", ["joint", "ligament", "cartilag", "capsule", "bursa", "fascia", "mening", "dura", "arachnoid", "falx", "tentorium", "tendon", "aponeuro", "menisc", "disc", "disk", "symphys", "membrane", "retinac"]),
    ("muscular", ["muscular", "myolog", "vastus", "sartorius", "gracilis", "brachialis", "psoas", "iliacus", "serratus", "rhomboid", "teres", "tibialis", "fibularis", "peroneus", "pronator", "supinator", "muscl", "muscul", "bicep", "tricep", "deltoid", "pectoral", "glute", "quadricep", "hamstring", "gastrocnem", "soleus", "trapezius", "latissimus", "rectus", "oblique", "masseter", "temporalis", "flexor", "extensor", "adductor", "abductor", "rotator"]),
    ("skeletal", ["skelet", "bone", "skull", "cranium", "vertebra", "rib", "sternum", "pelvi", "femur", "tibia", "fibula", "humerus", "radius", "ulna", "scapula", "clavicle", "patella", "carpal", "tarsal", "phalan", "sacrum", "coccyx", "mandible", "maxilla", "os ", "ossa"]),
    ("integumentary", ["skin", "integument", "hair", "nail", "region", "body surface"]),
]

SKIP_PATTERNS = re.compile(
    r"((label|line|arrow|text|txt|cursor|camera|light|lamp|empty|slice|plane|grid|box|helper|ref|outline|pointer|pin|axis|widget|system|systems|joints|visceral|lymphoid|organs|movement|general|how to|menu|shortcut|title|icon|cross|overview)|_line$|-line$|\.t$|\.g$|\.g\.\d+$)",
    re.IGNORECASE,
)

def clean_name(raw: str) -> str:
    n = re.sub(r"\.\d{3}$", "", raw).strip()
    side = ""
    if re.search(r"(\.l|_l| left)$", n, re.I):
        side = " (Left)"
        n = re.sub(r"(\.l|_l| left)$", "", n, flags=re.I).strip()
    elif re.search(r"(\.r|_r| right)$", n, re.I):
        side = " (Right)"
        n = re.sub(r"(\.r|_r| right)$", "", n, flags=re.I).strip()
    n = re.sub(r"\s+", " ", n.replace("_", " ").replace("-", " ")).strip()
    return (n[:1].upper() + n[1:] if n else "Structure") + side

def unexclude(lc):
    lc.exclude = False
    lc.hide_viewport = False
    for ch in lc.children:
        unexclude(ch)

unexclude(bpy.context.view_layer.layer_collection)
for col in bpy.data.collections:
    col.hide_viewport = False
    col.hide_render = False
for obj in bpy.data.objects:
    obj.hide_viewport = False
    obj.hide_render = False
    obj.hide_set(False)

parent_map = {ch: col for col in bpy.data.collections for ch in col.children}
def full_col_path(obj):
    out = []
    for c in obj.users_collection:
        seen = set()
        while c and c not in seen:
            seen.add(c); out.append(c.name); c = parent_map.get(c)
    return " / ".join(out)

vl_objs = set(bpy.context.view_layer.objects)
curves = [
    o for o in list(bpy.data.objects)
    if o in vl_objs and o.type == "CURVE" and o.data
    and (getattr(o.data, "bevel_depth", 0) > 0 or getattr(o.data, "extrude", 0) > 0 or getattr(o.data, "bevel_object", None) is not None)
    and not SKIP_PATTERNS.search(o.name) and not o.name.isupper()
    and not re.search(r"(label|text|annotation|camera|light|ui|gizmo|movement|general|how to|menu|arrow)", full_col_path(o), re.I)
]
if curves:
    bpy.ops.object.select_all(action="DESELECT")
    for o in curves:
        o.select_set(True)
    bpy.context.view_layer.objects.active = curves[0]
    bpy.ops.object.convert(target="MESH")
    print(f"Converted {len(curves)} 3D curves to MESH", flush=True)
vl_objs = set(bpy.context.view_layer.objects)
buckets = {}
parts_manifest = []
concepts_map = {}

_cxs, _zs = [], []
for _o in bpy.data.objects:
    if _o in vl_objs and _o.type == "MESH" and _o.data and len(_o.data.polygons) >= 4:
        _bb = [_o.matrix_world @ Vector(c) for c in _o.bound_box]
        _cxs.append(sum(v.x for v in _bb) / 8.0)
        _zs.extend(v.z for v in _bb)
_cxs.sort()
med_x = _cxs[len(_cxs)//2] if _cxs else 0.0
body_h = (max(_zs) - min(_zs)) if _zs else 1.8

for obj in list(bpy.data.objects):
    if obj not in vl_objs or obj.type != "MESH" or not obj.data or len(obj.data.polygons) < 4:
        continue
    bb = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    xs = [v.x for v in bb]; ys = [v.y for v in bb]; zs = [v.z for v in bb]
    dx, dy, dz = max(xs)-min(xs), max(ys)-min(ys), max(zs)-min(zs)
    cx = sum(xs) / 8.0
    if SKIP_PATTERNS.search(obj.name) or obj.name.isupper() or abs(cx - med_x) > 0.36 * body_h or max(xs) < med_x - 0.23 * body_h or (dy < 0.02 * body_h and max(xs) < med_x - 0.16 * body_h):
        continue
    col_path = full_col_path(obj)
    if re.search(r"(label|text|annotation|camera|light|ui|gizmo|movement|general|how to|menu|arrow)", col_path, re.I):
        continue
    cp, nm = col_path.lower(), obj.name.lower()
    if "fascia" in nm or "fasciae" in cp: sys_id = "connective"
    elif "muscul" in cp or "muscle" in cp: sys_id = "muscular"
    elif "skelet" in cp or "bone" in cp: sys_id = "skeletal"
    elif any(k in cp for k in ("joint","ligament","fascia","bursa","cartilag")): sys_id = "connective"
    elif "lymph" in cp: sys_id = "lymphatic"
    elif "brain" in cp or "encephal" in cp: sys_id = "brain"
    elif "nerv" in cp: sys_id = "nervous"
    elif "arter" in cp: sys_id = "arterial"
    elif "vein" in cp or "venous" in cp: sys_id = "venous"
    elif "cardio" in cp or "heart" in cp: sys_id = "cardiac"
    elif "respir" in cp: sys_id = "respiratory"
    elif "digest" in cp: sys_id = "digestive"
    elif "urinar" in cp or "urogen" in cp: sys_id = "urinary"
    elif "endocrin" in cp: sys_id = "endocrine"
    elif "reprod" in cp or "genit" in cp: sys_id = "reproductive"
    elif any(k in cp for k in ("region","skin","integum")): sys_id = "integumentary"
    else:
        sys_id = next((sid for sid, kws in SYSTEM_RULES if any(k in f"{cp} {nm}" for k in kws)), "other")
    if sys_id in ("integumentary", "other"):
        continue

    label = clean_name(obj.name)
    part_id = f"z_{len(parts_manifest)}"
    obj["z_id"] = part_id
    obj["z_name"] = label
    obj["z_system"] = sys_id

    buckets.setdefault(sys_id, []).append(obj)
    base_concept = re.sub(r"\s*\((Left|Right)\)$", "", label)
    cid = re.sub(r"[^a-z0-9]+", "_", base_concept.lower()).strip("_") or part_id
    parts_manifest.append({"id": part_id, "conceptId": cid, "name": label, "system": sys_id})
    concepts_map.setdefault(cid, {"id": cid, "name": base_concept, "elements": []})["elements"].append(part_id)

exported_systems = []
for sys_id, objs in sorted(buckets.items()):
    valid = [o for o in objs if o.name in bpy.context.view_layer.objects]
    if not valid:
        continue
    bpy.ops.object.select_all(action="DESELECT")
    for o in valid:
        o.select_set(True)
    bpy.context.view_layer.objects.active = valid[0]
    glb_path = OUT_DIR / f"{sys_id}.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(glb_path),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_extras=True,
        export_materials="NONE",
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    size_mb = glb_path.stat().st_size / (1024 * 1024)
    print(f"Exported {sys_id}.glb: {len(valid)} meshes ({size_mb:.2f} MB)", flush=True)
    exported_systems.append({"id": sys_id, "file": f"/models/zanatomy/{sys_id}.glb", "count": len(valid)})
    for o in valid:
        bpy.data.objects.remove(o, do_unlink=True)

manifest = {
    "sex": "male",
    "engine": "zanatomy",
    "systems": exported_systems,
    "parts": parts_manifest,
    "concepts": list(concepts_map.values()),
}
(OUT_DIR / "manifest.json").write_text(json.dumps(manifest))
print(f"Done: {len(parts_manifest)} structures across {len(exported_systems)} systems", flush=True)
