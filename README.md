<div align="center">

<img src="docs/logo.svg" alt="Atlas 3D Logo" width="110" />

# Atlas 3D

**100% Offline 3D Human Anatomy Atlas for Android**

[[https://img.shields.io/badge/Release-v1.2.0-3CD2C2?style=for-the-badge]](https://github.com/Rynozz/anatomy-app/releases)
[[https://img.shields.io/badge/Android-8.0%2B-3DDC84?style=for-the-badge&logo=android&logoColor=white]](https://github.com/Rynozz/anatomy-app/releases)
[[https://img.shields.io/badge/100%25-Offline-0F172A?style=for-the-badge]](#)
[[https://img.shields.io/badge/Display-60%20%7C%2090%20%7C%20120%20Hz-ea7a23?style=for-the-badge]](#)
[[https://img.shields.io/badge/Models-CC%20BY--SA%204.0-64748B?style=for-the-badge]](#attribution)

[Features](#what-atlas-3d-does) · [Download](#get-started) · [Showcase](#showcase) · [Architecture](#how-it-works) · [Attribution](#attribution)

</div>

---

## What Atlas 3D Does

**Atlas 3D** puts a full, clinical-grade 3D human anatomy lab directly on your Android device — with **zero internet connection, zero subscriptions, and zero ads**.

- **2,595+ Interactive 3D Structures** across **13 anatomical systems** (Skeletal, Connective Tissue, Muscular, Arterial, Venous, Nervous, Brain, Cardiac, Respiratory, Digestive, Urinary, Endocrine, and Reproductive).
- **Gender-Accurate Male & Female References** with procedural striated muscle fibers, ivory tendons, and glowing `#ea7a23` selection highlights.
- **Native Voice Pronunciation:** Tap any structure and hit the speaker icon for instant on-device Android `TextToSpeech` pronunciation.
- **Smooth 60 / 90 / 120 Hz Rendering:** Native Android `preferredDisplayModeId` refresh-rate unlocking paired with pitch-black `#000000` WebGL rendering.

---

## Get Started

1. Download **`Atlas-3D-v1.2.0.apk`** from [**Releases**](https://github.com/Rynozz/anatomy-app/releases).
2. Open the APK on your Android phone and allow **Install unknown apps** if prompted.
3. Launch **Atlas 3D** — all 13 3D `.glb` models, fonts, and textures are bundled inside the APK.

---

## Showcase

![Full-Body Systems](docs/screenshots/full-body-systems.jpg)![Open-Skull Brain View](docs/screenshots/open-skull-brain.jpg)![Cut Heart Cross-Section](docs/screenshots/cut-heart-cross-section.jpg)

### Features

- **13 Anatomical Systems:** Skeletal, Connective Tissue, Muscular, Arterial, Venous, Nervous, Brain, Cardiac, Respiratory, Digestive, Urinary, Endocrine, and Reproductive — all with detailed 3D structures
- **Smart Camera Zoom:** Automatic intelligent framing for Digestive & Respiratory systems without opening the skull; refined Cardiac zoom focusing on chambers and valves
- **Improved Initial Camera Zoom:** Optimized default camera positioning across all Detailed organ models for immediate clarity
- **Gender-Accurate Female Model:** Female anatomy with male reproductive structures removed, alongside full Male references
- **Layer Peeling:** Peel superficial, intermediate, and deep muscle layers with one tap (`L1/3 – L3/3`)
- **Open-Skull Brain Mode:** Lift the frontal & parietal cranial cap to expose the 3D cerebrum, cerebellum, and brainstem
- **Cut Heart Cross-Section:** Slice the heart along the mid-coronal plane with double-sided interior chamber & valve rendering
- **13 Detailed Organ Views:** Isolated 3D views for Heart, Brain, Lungs & Bronchi, Kidney & Urinary, Liver & Gallbladder, Stomach & GI, Eye, and Vertebral Column
- **Native Android TTS Pronunciation:** Tap any structure and hit the speaker icon for on-device voice pronunciation
- **15 Rendering Modes:** Smooth 60 / 90 / 120 Hz rendering with native Android `preferredDisplayModeId` refresh-rate unlocking and pitch-black `#000000` WebGL rendering
- **Touch Controls:** 1-finger drag to rotate, pinch to zoom, 2-finger drag to pan, tap any structure to inspect, pronounce, isolate, fade, or hide

---

## Interactive Tools (Bottom Toolbar)

- **Layer Peeling:** Adjust muscle layer depth (L1–L3) with slider
- **Cross-Section Slice:** Slide cross-section through any axis (10–100%)
- **Open-Skull Brain Mode:** Toggle cranial cap removal to expose brain
- **Cut Heart Mode:** Slice heart along mid-coronal plane with interior rendering
- **Detailed Organ Focus:** Isolated views for Heart, Brain, Lungs, Kidney, Liver, Stomach, Eye, and Spine
- **Inspect Actions:** Isolate, Fade Others, Hide, Bookmark, Cross-Section Slice, Explode Layers, and Study Quiz
- **Camera Angles:** Switch between ¾, Front, Side, and Back views
- **Auto Rotate:** Toggle automatic 3D model rotation

---

## Touch Controls

| Gesture | Action |
| :--- | :--- |
| **1-Finger Drag** | Orbit / rotate 3D model |
| **Pinch** | Zoom in & out |
| **2-Finger Drag** | Pan camera |
| **Tap Structure** | Highlight, inspect & pronounce |

---

## How It Works

1. **Automated 3D Asset Pipeline:** GitHub Actions runs **Blender 5.0** (`scripts/export_zanatomy.py`) to convert Z-Anatomy meshes and 3D vascular/nerve curves into 15 Draco-compressed `.glb` files.
2. **Offline WebGL Engine:** Built with **React**, **TypeScript**, and **Three.js** (`web-atlas/`), bundled with **Plus Jakarta Sans** and loaded offline via Android `WebViewAssetLoader`.
3. **Native Android Bridge:** `MainActivity.kt` exposes `@JavascriptInterface AndroidTTS` for speech synthesis and unlocks your display's highest native refresh rate (`60 / 90 / 120 Hz`).

---

## Creator & Attribution

- **Created & Built by:** **Rohan Dey**
- **3D Anatomy Geometry:** [Z-Anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy) (CC BY-SA 4.0) & [BodyParts3D / HuBMAP](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/) (CC BY-SA 2.1 JP / CC BY 4.0)
