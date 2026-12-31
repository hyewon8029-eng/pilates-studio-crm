// SNOW DRIFT 3D V3 — open-world streamed drive with 5 biomes, auto-drive + manual PDK,
// exit/enter on-foot mode, 4 cameras, cockpit, 13-category garage tuning, FX pipeline & HUD.
import * as THREE from 'three';
import { buildTrack, makeWorldMaterials, buildWorld } from './world.js';
import { makePlayerCar, makeVinishPlayerCar, makeRealisticPlayerCar, makeTrafficFactory } from './car.js';
import { CAR_META } from './car_meta.js';
import { createPost } from './post.js';
import {
  makeGlowTexture, makeSoftDotTexture, makePowderAtlasTexture, makeFlakeTexture, makeTreadNormalTexture, makeRainTexture, mulberry32,
} from './textures.js';
import { GameAudio } from './audio.js';
import { loadAssets, loadCarGltf, dropCarGltf, carGltfStats, loadNoncarGltf, cloneNoncar, noncarStats, NONCAR_KEYS } from './assets.js';
import {
  NCH, BIOME_CHUNKS, BIOMES, BIOME_VIS, BIOME_SKY, GARAGE_SPEC, GARAGE_DEFAULT, GEAR_GAIN, DEST_FRAC,
  PAINTS, CALIPERS, WHEELS, WINGS, TINTS, DRLS, SUSPENSIONS, CAMBERS, EXHAUSTS, ENGINES, TIRES, AMBIENTS, findOpt,
  CARS, CAR_CATS, findCar, TIME_MODES, TIME_VIS, WEATHER_MODES, WEATHER_VIS, RADIO_CHANNELS,
} from './config.js';
import {
  SAVE_KEY, BILLING_PENDING_MESSAGE, createBilling, loadSave, persistSave, defaultSave, migrateSave,
  addCoins, addDiamonds, spendCoins, spendDiamonds, ownsCar as saveOwnsCar, ownCar, ownsPart as saveOwnsPart, ownPart, STARTER_COINS,
} from './billing.js';
import {
  STARTER_CAR_IDS, PART_PRICES, PART_DIAMONDS, PACKS, JOBS, JOB_CATS, STAMP_REWARD, STAMP_IDS, PHOTO_FILTERS, priceOfCar, priceOfPart, COIN_PRICES, PREMIUM_CARS,
} from './shopdata.js';
import { buildNpcCrew, NPC_ROLES } from './npc.js';
import { createProperties, buildPropertyDefs, PROP_TEMPLATES, TEMPLATE_IDS } from './properties.js';
import { createFsd } from './fsd.js';
import { buildBuildingInterior, BUILDING_TEMPLATES } from './building_interiors.js';
import { loadPlayerCharacter, CHARACTER_OPTIONS, DEFAULT_SPEC, loadCharacterSpec, saveCharacterSpec, CHAR_STORAGE_KEY } from './character.js';
import { createJobUI } from './job_ui.js';
import { createJobMechanics, JOB_MECHANICS } from './job_mechanics.js';
// V4.1.5: per-group engine/exhaust voices · group tuning parts · virtual brands · in-app credits modal
import { createEngineVoice, getAudioProfile, getProfileSummary, getEngineSynthParams } from './audio_profiles.js';
import {
  computeTuningStats, applyTuningToPhysics, getTuningProfile, priceOfPart as tuningPriceOfPart,
  describePart as describeTuningPart, describeMultiplier as describeMultiplierTuning, validateLoadout, getAllParts as getAllTuningParts, TUNING_SLOT_NAMES, TUNING_GROUPS, GROUP_INFO,
} from './tuning_profiles.js';
import { getBrandInfo, createEmblemNode } from './brand_map.js';
import { createCreditsModal, NONCAR_CREDITS, SUPPLEMENTAL_CREDITS } from './credits_view.js';
// V4.2.0: octane fuel & tyres · livery editor · car wash & dyno · Inje mountain circuit · non-car CC0 props
import * as FUEL from './fuel_tires.js';
import * as LIV from './livery_editor.js';
import * as CW from './carwash_dyno.js';
import * as INJE from './inje_circuit.js';
import { createInjeTrackAdapter } from './inje_adapter.js';
import { createV420UI } from './v420_ui.js';
// V4.2.1: 30 km floating-origin world (world30 layout + fixed chunk pool) and the Cloudflare multiplayer client
import { WORLD30, ZONES, ZONE_BY_ID, zoneOfS, zoneOfChunk, generateWorld30Layout, layoutSummary, makeObb, obbSeparation, obbRoadDistance } from './world30_layout.js';
import { FloatingOrigin, ChunkLodPool } from './floating_origin.js';
import { createMpUI } from './mp_ui.js';
// V4.2.2: 2D dynamic bicycle handling model (slip angles → Pacejka lateral force → yaw rate & body lateral speed)
import { V422, v422CreateState, v422ResetState, v422BuildParams, v422Step, v422PurePursuit, v422SteerLimit } from './vehicle_dynamics.js';
// V4.3: season leaderboard (local + online protocol) · BOV / anti-lag audio system · spectator drone camera
import { createLeaderboard, LB_BOARDS, LB_BOARD_IDS, boardDef, fmtLbValue, LB_STORAGE_KEY } from './leaderboard.js';
import { createBovSystem, bovClassFor, BOV_LIFT_RPM } from './bov_system.js';
import { createDrone } from './drone.js';
// V4.4: multiplayer pursuit · used-car market · in-car Web Audio rhythm · dawn rest stop foods & photo stamps
import { createPursuitSystem, createPursuitSiren, CHECKPOINT_DEFS as V44_CHECKPOINT_DEFS, PURSUIT as V44_PURSUIT } from './pursuit_system.js';
import { createUsedMarket, MARKET_STORAGE_KEY, MARKET_LIMITS } from './used_market.js';
import { createAudioRhythm, RHYTHM_TRACKS, RHYTHM_MOODS, moodHex } from './audio_rhythm.js';
import { createRestStop, REST_STOPS as V44_REST_STOPS, PHOTO_SPOTS as V44_PHOTO_SPOTS, FOOD_MENU as V44_FOOD_MENU, foodById as v44FoodById, spotById as v44SpotById, stopById as v44StopById, buildPhotoDataUrl as v44BuildPhotoDataUrl, REST_STOP_DEFAULTS as V44_REST_DEFAULTS } from './rest_stop.js';
// V4.5: season/road physics & chains · showroom · winding ghost · crew · car camping + interior props
import * as SP from './season_physics.js';
import { createShowroom, SHOWROOM_SLOTS, SHOWROOM_LIGHTS, SHOWROOM_FLOORS, SHOWROOM_CAMERAS, SHOWROOM_ROOM, LIFT as SR_LIFT, lightById as srLightById, floorById as srFloorById, cameraById as srCameraById } from './showroom.js';
import { buildWindingTrack, WINDING_COURSE_ID, WINDING_NAME, WINDING_EN, WINDING_HALF_WIDTH, WINDING_GRID_S, WINDING_START_S, WINDING_LENGTH, GHOST_STORAGE_KEY, GHOST_DEFAULTS, createGhostBook, createGhostRecorder, createGhostPlayer, formatLap } from './winding_ghost.js';
import { createCrewSystem, CREW_STORAGE_KEY, CREW_LIMITS, CREW_ACCENTS, CREW_AJIT, formatTag as crewFormatTag, accentById as crewAccentById } from './crew_system.js';
import { createCamping, createInteriorCustom, CAMP_ZONES, CAMP, campZoneById, INTERIOR_SLOTS, INTERIOR_SLOT_IDS, INTERIOR_ITEMS, interiorItemById } from './camping_interior.js';
// V4.6: detail · life · monetization — 3D self car wash bay · breakdown & tow call · real Korea time/weather · hair salon · fashion boutique
import * as L46 from './v46_life.js';
import * as BRK from './breakdown.js';
// V4.7: rare plate auction · guerrilla events · home party
import { createPlateBook, RARE_PLATES, PLATE_RULES } from './plate_auction.js';
import { createGuerrillaSystem, GUERRILLA, GUERRILLA_TYPES } from './guerrilla_event.js';
import { createPartySystem, PARTY_MOODS, PARTY_BGM, PARTY_TV_CHANNELS, PARTY_RULES, moodById as v47MoodById, bgmById as v47BgmById, validateCode as v47PartyCode } from './home_party.js';
// V4.8: high-end assets — commercial buildings · yacht · helicopter · limited supercars (#001/100) · billionaire board
import { createLuxurySystem, placeV48, COMMERCIAL_DEFS, COMMERCIAL_IDS, commercialDef, YACHT_DEF, HELI_DEF, LIMITED_DEFS, LIMITED_IDS, limitedDef, MEMBERSHIP_TIERS, V48_RULES, serialPrice, serialTier, fmtSerial, serialKey, tierForTotal } from './luxury_assets.js';
// V4.9: ownership & landmark display — private island villa · custom brand + tuning franchise · city LED billboards
import { createOwnershipSystem, placeV49, V49_RULES, ISLAND_DEF, ISLAND_MOODS, ISLAND_VIEWS, islandMoodDef, islandViewDef, FRANCHISE_DEFS, FRANCHISE_IDS, BRAND_EMBLEMS, BRAND_COLORS, BILLBOARD_DEFS, BILLBOARD_IDS, BILLBOARD_SLOTS, billboardDef, billboardSlotDef, franchiseDef, validateBrandName, brandEmblemDef, brandColorDef, franchiseIncome } from './ownership_v49.js';

const params = new URLSearchParams(location.search);
const AUTORUN = params.get('autorun') === '1';
const CAM_OVERRIDE = params.get('cam');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ------------------------------------------------------------------ DOM
const $ = (id) => document.getElementById(id);
const canvas = $('gl');
const elSpd = $('spd'), elGearBadge = $('gearBadge'), elRpmFill = $('rpmFill');
const elBiomeName = $('biomeName'), elDist = $('dist');
const elNitroFill = $('nitroFill'), elNitroBar = $('nitroBar');
const elFxMain = $('fxMain'), elFxMainTxt = $('fxMainTxt'), elFxPanel = $('fxPanel'), elFxChevron = $('fxChevron');
const elMute = $('muteBtn'), elToast = $('toast');
const startOverlay = $('startOverlay');
const elNav = $('nav'), elMinimap = $('minimap'), elNavDestName = $('navDestName'), elNavRemain = $('navRemain'), elNavBiome = $('navBiome');
const elNavDests = $('navDests'), elNavNormal = $('navNormal'), elNavSport = $('navSport');
const elAutoBtn = $('autoBtn'), elAutoBtnTxt = $('autoBtnTxt'), elCamBtn = $('camBtn'), elCamTxt = $('camTxt');
const elGarageBtn = $('garageBtn'), elGaragePanel = $('garagePanel'), elGarageBody = $('garageBody'), elGarageClose = $('garageClose');
const elDriveManual = $('driveManual'), elDriveHud = $('driveHud'), elWalkUI = $('walkUI'), elExitBtn = $('exitBtn'), elEnterBtn = $('enterBtn');
const elWheel = $('steerWheel'), elWheelSpin = $('wheelSpin'), elGearBar = $('gearBar'), elPedalBrake = $('pedalBrake'), elPedalGas = $('pedalGas'), elPedalHand = $('pedalHand');
const elJoyBase = $('joyBase'), elJoyKnob = $('joyKnob');
const elEnvBtn = $('envBtn'), elEnvPanel = $('envPanel'), elEnvSummary = $('envSummary');
const elEnvTime = $('envTime'), elEnvWeather = $('envWeather'), elEnvRadio = $('envRadio');
const elRadioVol = $('radioVol'), elRadioVolTxt = $('radioVolTxt'), elRadioNow = $('radioNow');
// V3.5 DOM
const elWallet = $('wallet'), elCoinTxt = $('coinTxt'), elGemTxt = $('gemTxt'), elStampTxt = $('stampTxt');
const elShopBtn = $('shopBtn'), elShopPanel = $('shopPanel'), elShopBody = $('shopBody'), elShopClose = $('shopClose'), elShopWallet = $('shopWallet'), elShopTabs = $('shopTabs');
const elJobsBtn = $('jobsBtn'), elJobsPanel = $('jobsPanel'), elJobsBody = $('jobsBody'), elJobsClose = $('jobsClose');
const elMissionHud = $('missionHud'), elMTitle = $('mTitle'), elMObj = $('mObj'), elMDist = $('mDist'), elMTime = $('mTime'), elMTimeFill = $('mTimeFill'), elMAbort = $('mAbort');
const elPhotoBtn = $('photoBtn'), elPhotoBar = $('photoBar'), elPhotoFilters = $('photoFilters'), elPhotoSave = $('photoSave'), elPhotoExit = $('photoExit'), elPhotoZoom = $('photoZoom');
const elHazardBtn = $('hazardBtn');
const elNpcBox = $('npcBox'), elNpcName = $('npcName'), elNpcLine = $('npcLine'), elNpcAction = $('npcAction');
const elNearbyBtn = $('nearbyBtn');
const elPremiumModal = $('premiumModal'), elPremiumMsg = $('premiumMsg'), elPremiumClose = $('premiumClose');
const elStampsPanel = $('stampsPanel'), elStampsBody = $('stampsBody'), elStampsClose = $('stampsClose');
const elGarageToShop = $('garageToShop');
// V3.6 DOM
const elRadar = $('radar'), elRadarWrap = $('radarWrap'), elRadarFilters = $('radarFilters'), elRadarRange = $('radarRange');
// V4.3 DOM: car meet · body panels · passenger · drone · leaderboard
const elMeetBtn = $('meetBtn'), elMeetMenuVal = $('meetMenuVal'), elMeetPanel = $('meetPanel'), elMeetBody = $('meetBody'), elMeetClose = $('meetClose'), elMeetStatus = $('meetStatus');
const elDroneBtn = $('droneBtn'), elDroneMenuVal = $('droneMenuVal'), elBoardBtn = $('boardBtn'), elBoardMenuVal = $('boardMenuVal');
const elBoardPanel = $('boardPanel'), elBoardBody = $('boardBody'), elBoardClose = $('boardClose'), elBoardTabs = $('boardTabs'), elBoardNote = $('boardNote'), elBoardFoot = $('boardFoot'), elBoardReset = $('boardReset');
const elMeetHud = $('meetHud'), elMeetHudName = $('meetHudName'), elMeetHudInfo = $('meetHudInfo'), elMeetPrompt = $('meetPrompt');
const elDroneHud = $('droneHud'), elDhAlt = $('dhAlt'), elDhSpd = $('dhSpd'), elDhDist = $('dhDist'), elDhMode = $('dhMode'), elDhTarget = $('dhTarget'), elDhModeBtn = $('dhModeBtn'), elDhUp = $('dhUp'), elDhDown = $('dhDown'), elDhTargetBtn = $('dhTargetBtn'), elDhExit = $('dhExit'), elDhHint = $('dhHint');
const elPaxHud = $('paxHud'), elPaxTag = $('paxTag'), elPaxHint = $('paxHint'), elPaxExit = $('paxExit');
// V4.4 DOM: pursuit · used-car market · drive audio rhythm · dawn rest stop
const elPursuitBtn = $('pursuitBtn'), elPursuitMenuVal = $('pursuitMenuVal'), elPursuitPanel = $('pursuitPanel'), elPursuitBody = $('pursuitBody'), elPursuitClose = $('pursuitClose'), elPursuitStatus = $('pursuitStatus');
const elMarketBtn = $('marketBtn'), elMarketMenuVal = $('marketMenuVal'), elMarketPanel = $('marketPanel'), elMarketBody = $('marketBody'), elMarketClose = $('marketClose'), elMarketNote = $('marketNote');
const elRhythmBtn = $('rhythmBtn'), elRhythmMenuVal = $('rhythmMenuVal'), elAudioPanel = $('audioPanel'), elAudioBody = $('audioBody'), elAudioClose = $('audioClose'), elAudioNote = $('audioNote');
const elRestBtn = $('restBtn'), elRestMenuVal = $('restMenuVal'), elRestPanel = $('restPanel'), elRestBody = $('restBody'), elRestClose = $('restClose'), elRestNote = $('restNote');
const elPursuitHud = $('pursuitHud'), elPuRole = $('puRole'), elPuStars = $('puStars'), elPuPhase = $('puPhase'), elPuRoleBtn = $('puRoleBtn'), elPuBustFill = $('puBustFill'), elPuDist = $('puDist'), elPuBustTxt = $('puBustTxt'), elPuEscapeTxt = $('puEscapeTxt');
const elRhythmHud = $('rhythmHud'), elRhTrack = $('rhTrack'), elRhBass = $('rhBass'), elRhBars = $('rhBars'), elRhMoodDots = $('rhMoodDots');
const elRestHud = $('restHud'), elRestHudName = $('restHudName'), elRestHudInfo = $('restHudInfo'), elRestHudRow = $('restHudRow'), elRestEatFill = $('restEatFill'), elRestPrompt = $('restPrompt');
// V4.5 DOM: season/road · showroom · winding ghost · crew · camping & interior props
const elSeasonBtn = $('seasonBtn'), elSeasonMenuVal = $('seasonMenuVal'), elSeasonPanel = $('seasonPanel'), elSeasonBody = $('seasonBody'), elSeasonClose = $('seasonClose'), elSeasonNote = $('seasonNote');
const elShowroomBtn = $('showroomBtn'), elShowroomMenuVal = $('showroomMenuVal'), elShowroomPanel = $('showroomPanel'), elShowroomBody = $('showroomBody'), elShowroomClose = $('showroomClose'), elShowroomNote = $('showroomNote');
const elWindingBtn = $('windingBtn'), elWindingMenuVal = $('windingMenuVal'), elWindingPanel = $('windingPanel'), elWindingBody = $('windingBody'), elWindingClose = $('windingClose'), elWindingNote = $('windingNote');
const elCrewBtn = $('crewBtn'), elCrewMenuVal = $('crewMenuVal'), elCrewPanel = $('crewPanel'), elCrewBody = $('crewBody'), elCrewClose = $('crewClose'), elCrewNote = $('crewNote');
const elCampBtn = $('campBtn'), elCampMenuVal = $('campMenuVal'), elCampPanel = $('campPanel'), elCampBody = $('campBody'), elCampClose = $('campClose'), elCampNote = $('campNote');
const elSeasonHud = $('seasonHud'), elShSeason = $('shSeason'), elShGrip = $('shGrip'), elShHydro = $('shHydro');
const elGhostHud = $('ghostHud'), elGhTitle = $('ghTitle'), elGhLap = $('ghLap'), elGhBest = $('ghBest'), elGhGhost = $('ghGhost');
const elShowroomHud = $('showroomHud'), elSrhTitle = $('srhTitle'), elSrhInfo = $('srhInfo');
const elCampPrompt = $('campPrompt'), elCampHud = $('campHud'), elChName = $('chName'), elChInfo = $('chInfo'), elChFill = $('chFill'), elChRest = $('chRest'), elChFold = $('chFold');
let v44 = null;   // V4.4 runtime (assigned at the bottom, before boot)
let v45 = null;   // V4.5 runtime (assigned at the bottom, before boot)
const elWanted = $('wanted'), elWantedStars = $('wantedStars'), elWantedInfo = $('wantedInfo');
const elHealthFill = $('healthFill'), elFuelFill = $('fuelFill');
const elPhoneBtn = $('phoneBtn'), elPhonePanel = $('phonePanel'), elPhoneBody = $('phoneBody'), elPhoneClose = $('phoneClose'), elPhoneClock = $('phoneClock'), elPhoneApps = $('phoneApps');
const elPropPanel = $('propPanel'), elPropBody = $('propBody'), elPropTabs = $('propTabs'), elPropClose = $('propClose'), elPropWallet = $('propWallet');
const elHomeBtn = $('homeBtn'), elInteriorUI = $('interiorUI'), elInteriorName = $('interiorName'), elInteriorRest = $('interiorRest'), elInteriorExit = $('interiorExit');
const elFlash = $('flash'), elNpcChoices = $('npcChoices');
const elMenuBtn = $('menuBtn'), elMenuTray = $('menuTray'), elMuteTxt = $('muteTxt');
// V4.1.4 developer test mode + 60 s free car trial
const elTestModeBtn = $('testModeBtn'), elTestModeTxt = $('testModeTxt');
// V4.1.5 in-app license & credits modal trigger (≡ menu)
const elCreditsBtn = $('creditsBtn');
const elTrialHud = $('trialHud'), elTrialName = $('trialName'), elTrialTxt = $('trialTxt'), elTrialEnd = $('trialEnd');
// V4.1.1 character customisation
const elCharBtn = $('charBtn'), elCharPanel = $('charPanel'), elCharBody = $('charBody'), elCharClose = $('charClose'), elCharReset = $('charReset'), elCharSpecTxt = $('charSpecTxt');
// V4.1
const elFsdHud = $('fsdHud'), elFsdState = $('fsdState'), elFsdLead = $('fsdLead'), elFsdViewBtn = $('fsdViewBtn'), elFsdCanvas = $('fsdCanvas');
const elBldgBtn = $('bldgBtn'), elInteriorAct = $('interiorAct'), elInteriorBtnRow = $('interiorBtns');
const elWalkCamBtn = $('walkCamBtn');
const fsdCtx = elFsdCanvas ? elFsdCanvas.getContext('2d', { willReadFrequently: true }) : null;   // CPU-backed: a SwiftShader WebGL context reset must not blank the vector overlay

// ------------------------------------------------------------------ V4.0: command tray (≡) · vector wanted stars · mute icon state
function setMenuOpen(on) {
  elMenuTray.classList.toggle('open', on); elMenuBtn.classList.toggle('open', on);
  elFxPanel.classList.remove('open'); elEnvPanel.classList.remove('open');
}
elMenuBtn.addEventListener('click', (e) => { e.stopPropagation(); setMenuOpen(!elMenuTray.classList.contains('open')); });
elMenuTray.addEventListener('pointerdown', (e) => e.stopPropagation());
// V4.1.5: in-app CC BY 4.0 / CC0 1.0 license & credits modal (credits_view.js injects its own CSS, zero innerHTML)
const creditsModal = createCreditsModal({ carMeta: CAR_META, cars: CARS, extraCredits: { ...SUPPLEMENTAL_CREDITS, ...NONCAR_CREDITS }, version: 'SNOW DRIFT 3D · V4.4' });
if (elCreditsBtn) elCreditsBtn.addEventListener('click', (e) => { e.stopPropagation(); setMenuOpen(false); creditsModal.open(); audio.click(520); });
const STAR_PATH = 'M12 3.4l2.55 5.4 5.9.75-4.35 4.15 1.1 5.9L12 16.75 6.8 19.6l1.1-5.9L3.55 9.55l5.9-.75z';
function setWantedStars(n) { if (elWantedStars) elWantedStars.innerHTML = [0, 1, 2].map((i) => `<svg class="${i < n ? 'lit' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR_PATH}"/></svg>`).join(''); }
function updateMuteUI() {
  if (!elMute) return;
  const on = !audio.muted;
  elMute.dataset.muted = on ? '0' : '1';
  if (elMuteTxt) elMuteTxt.textContent = on ? 'ON' : 'OFF';
  const so = elMute.querySelector('.snd-on'), sf = elMute.querySelector('.snd-off');
  if (so) so.style.display = on ? '' : 'none';
  if (sf) sf.style.display = on ? 'none' : '';
}

// ------------------------------------------------------------------ local assets
const assets = await loadAssets();
$('tapBtn').textContent = '탭하여 출발';

// ------------------------------------------------------------------ quality presets
const QUALITY = {
  HIGH: { dpr: 2.0, refl: 0.50, shadow: 2048, particles: 1.00, snow: 1.00 },
  MED: { dpr: 1.5, refl: 0.35, shadow: 1024, particles: 0.65, snow: 0.60 },
  LOW: { dpr: 1.0, refl: 0.25, shadow: 512, particles: 0.42, snow: 0.35 },
};
let qualityName = 'HIGH';

// ------------------------------------------------------------------ renderer / scene
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); }, false);

const scene = new THREE.Scene();
// V4.2.1 floating origin: every world-space object lives under worldRoot, whose position is −origin
// (origin snaps to a 400 m lattice whenever the car drifts > 1,500 m away → GPU-visible coords stay ≤ ±1,500 m).
// worldContent holds the main-world stream (chunks · props · NPCs · traffic · interiors · FX) and is what gets
// hidden while the Inje circuit is active; car / camera / sky / lights / precipitation stay direct children of worldRoot.
const worldRoot = new THREE.Group(); worldRoot.name = 'worldRoot';
const worldContent = new THREE.Group(); worldContent.name = 'worldContent';
worldRoot.add(worldContent);
scene.add(worldRoot);
const camera = new THREE.PerspectiveCamera(60, 1, 0.25, 3200);
camera.layers.enable(1);

// ------------------------------------------------------------------ track / world
const mainTrack = buildTrack();
let track = mainTrack;      // V4.2.0: swapped to the Inje circuit adapter while on the circuit
let L = mainTrack.L;

const sharedTime = { value: 0 };
const shared = {
  uUseNormal: { value: 1 }, uNoise: { value: 1 }, uSss: { value: 1 }, uRefl: { value: 1 }, uWet: { value: 1 },
  uSunDir: { value: new THREE.Vector3(0.40, 0.14, 0.90).normalize() },
  tReflect: { value: null }, uReflMatrix: { value: new THREE.Matrix4() },
  uReflTexel: { value: new THREE.Vector2(1 / 640, 1 / 400) },   // V4.9: planar-reflection texel size (sea blur taps)
};
const sunDir = shared.uSunDir.value;
const mats = makeWorldMaterials(shared, assets);
const createTraffic = makeTrafficFactory(assets);
const glowTex = makeGlowTexture('rgba(255,214,150,1)', 'rgba(255,120,60,0.35)');
// V3.6: 76 real-estate listings are generated first so the city tower row can reserve their footprints
// V4.2.1: 30 km layout (seed 30075) — civic 17 · properties 76 · fuel 5 · landmarks 12 · tolls 2 · cameras 10
const worldLayout = generateWorld30Layout({ track: mainTrack });
const propDefs = worldLayout.properties;
// V4.6: 3 enterable lifestyle venues (hair salon · street casual shop · luxury boutique) resolved against the layout
const v46VenuePlace = L46.placeV46Venues(mainTrack, worldLayout);
// V4.8: 4 acquirable commercial buildings + 1 helipad resolved against the full footprint set (incl. the V4.6 venues)
const v48Place = placeV48(mainTrack, worldLayout, v46VenuePlace.footprints);
// V4.9: 2 franchise buildings (city · coast) + billboard tower & pylon resolved against the full footprint set (incl. V4.8 new footprints)
const v49Place = placeV49(mainTrack, worldLayout, v46VenuePlace.footprints.concat(v48Place.newFootprints));
const world = buildWorld(worldContent, track, mats, assets, {
  layout: worldLayout,
  venues: v46VenuePlace.venues,
  commercial: v48Place.commercial,
  glowTex, uTime: sharedTime, uSunDir: shared.uSunDir,
  tReflect: shared.tReflect, uReflMatrix: shared.uReflMatrix, uReflTexel: shared.uReflTexel,
  parkedCar: (kind, i) => createTraffic(kind, i),
  reservations: propDefs.filter((p) => p.cityFront).map((p) => ({ ci: p.ci, side: p.side, s: p.s, len: p.w })),
});
const props = createProperties(worldContent, track, world, { defs: propDefs, mats, assets });
// V4.2.1 floating origin (1,500 m threshold · 400 m snap lattice)
const w30Origin = new FloatingOrigin({ threshold: 1500, snap: 400 });
w30Origin.applyRoot(worldRoot);
// V4.2.1: camera lives inside worldRoot (world position = local − origin). Every lookAt target in this file is
// written in the same absolute frame as camera.position, so the target must be shifted by −origin for THREE.lookAt.
function camLookAt(x, y, z) {
  // V4.2.1: accepts either numeric x,y,z or a Vector3 (snapCamera / cinematic orbit pass camLook) — the world-space
  // target is shifted by the floating-origin offset because the camera lives inside worldRoot.
  if (x && typeof x === 'object') camera.lookAt(x.x - w30Origin.ox, x.y, x.z - w30Origin.oz);
  else camera.lookAt(x - w30Origin.ox, y, z - w30Origin.oz);
}
function w30Recenter(x, z) {
  if (inje.active) return null;
  const ev = w30Origin.update(x, z);
  if (ev) { w30Origin.applyRoot(worldRoot); state.w30 = { ox: ev.ox, oz: ev.oz, recenters: ev.count }; }
  return ev;
}

// ------------------------------------------------------------------ sky (Poly Haven CC0 HDRIs + dark) & PMREM env maps
function makeDarkSkyTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 32;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 32);
  g.addColorStop(0, '#05070f'); g.addColorStop(0.55, '#0a0d18'); g.addColorStop(1, '#04050a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}
function makeCityNightSkyTex() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#03050b'); g.addColorStop(0.38, '#060b16'); g.addColorStop(0.49, '#101b2e'); g.addColorStop(0.52, '#1a2638');
  g.addColorStop(0.585, '#0a111d'); g.addColorStop(1, '#03050a');
  x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
  const hg = x.createLinearGradient(0, 244, 0, 280);
  hg.addColorStop(0, 'rgba(255,190,120,0)'); hg.addColorStop(0.5, 'rgba(255,176,104,0.26)'); hg.addColorStop(1, 'rgba(120,190,200,0)');
  x.fillStyle = hg; x.fillRect(0, 244, 1024, 36);
  const rnd = mulberry32(4242);
  for (let i = 0; i < 240; i++) { const sx = rnd() * 1024, sy = rnd() * 232; x.fillStyle = `rgba(206,218,240,${0.12 + rnd() * 0.48})`; const sz = rnd() < 0.14 ? 2 : 1; x.fillRect(sx, sy, sz, sz); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}
const skyTex = { alpine: assets.hdri.alpine, coast: assets.hdri.coast, city: makeCityNightSkyTex(), dark: makeDarkSkyTex() };
const envMaps = {};
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  for (const k of ['alpine', 'coast', 'city', 'dark']) envMaps[k] = pmrem.fromEquirectangular(skyTex[k]).texture;
  pmrem.dispose();
}
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { tA: { value: skyTex.alpine }, tB: { value: skyTex.alpine }, uMix: { value: 0 }, uInt: { value: 0.6 }, uTint: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`,
  fragmentShader: `
    uniform sampler2D tA; uniform sampler2D tB; uniform float uMix; uniform float uInt; uniform vec3 uTint;
    varying vec3 vDir;
    vec2 eq(vec3 d){ return vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5); }
    void main(){
      vec3 d = normalize(vDir);
      vec2 uv = eq(d);
      vec3 c = mix(texture2D(tA, uv).rgb, texture2D(tB, uv).rgb, uMix) * uInt * uTint;
      gl_FragColor = vec4(c, 1.0);
    }`,
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), skyMat);
skyDome.scale.setScalar(2500); skyDome.frustumCulled = false; skyDome.renderOrder = -10;
worldRoot.add(skyDome);
scene.environment = envMaps.alpine;
scene.environmentIntensity = 0.55;

const fog = new THREE.FogExp2(0xab818a, 0.00055);
scene.fog = fog;
const hemi = new THREE.HemisphereLight(0x8aa2dc, 0x94809a, 0.30);
worldRoot.add(hemi);
const sun = new THREE.DirectionalLight(0xffa25e, 4.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -46; sun.shadow.camera.right = 46;
sun.shadow.camera.top = 46; sun.shadow.camera.bottom = -46;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 330;
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
worldRoot.add(sun); worldRoot.add(sun.target);

const sunHaze = new THREE.Group();
{
  const hazeTex = makeGlowTexture('rgba(255,214,150,1)', 'rgba(255,120,60,0.35)');
  const m1 = new THREE.SpriteMaterial({ map: hazeTex, color: 0xffc07a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const s1 = new THREE.Sprite(m1); s1.scale.set(460, 460, 1); s1.position.copy(sunDir).multiplyScalar(1180);
  const m2 = new THREE.SpriteMaterial({ map: hazeTex, color: 0xff8a54, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const s2 = new THREE.Sprite(m2); s2.scale.set(1500, 1100, 1); s2.position.copy(sunDir).multiplyScalar(1150).setY(140);
  sunHaze.add(s1, s2);
}
worldRoot.add(sunHaze);

// tunnel ceiling fill lights (enabled while driving through the tunnel)
const tunnelLights = [0, 1].map(() => {
  const l = new THREE.PointLight(0xfff0d8, 0, 55, 1.6);
  worldRoot.add(l); return l;
});

const post = createPost(renderer);

// V3.1 rear-view mirror camera (renders the actual road behind + following traffic into a low-res target)
const mirrorRT = new THREE.WebGLRenderTarget(320, 96, { depthBuffer: true, stencilBuffer: false });
mirrorRT.texture.userData.shared = true;   // V3.4: one RT texture shared by every car's rear-view mirror material
const mirrorCam = new THREE.PerspectiveCamera(30, 320 / 96, 0.15, 700);
mirrorCam.layers.enable(1);   // road ribbon, glow points & beams live on layer 1
const mirrorRTState = { rendered: 0 };

// ------------------------------------------------------------------ V3.5 save: wallet / owned cars & parts + billing adapter
// snowdrift3d.save.v1 holds the money & ownership state; snowdrift3d.garage keeps the fitted parts.
const save = loadSave();
// V4.1.4: developer test mode is an OVERLAY — its flag lives in its own key (snowdrift3d.testmode.v1), the
// real save snowdrift3d.save.v1 and garage key are never written while it is on, and OFF restores the snapshot.
const TEST_MODE_KEY = 'snowdrift3d.testmode.v1';
let testMode = false, testSnapshot = null;
function readTestModePref() { try { return localStorage.getItem(TEST_MODE_KEY) === '1'; } catch (e) { return false; } }
function writeTestModePref(on) { try { if (on) localStorage.setItem(TEST_MODE_KEY, '1'); else localStorage.removeItem(TEST_MODE_KEY); } catch (e) { /* */ } }
const billing = createBilling({ save, persist: () => persist() });
function ownsCar(id) { return saveOwnsCar(save, id); }
function ownsPart(key, id) { return saveOwnsPart(save, key, id); }
function persist() { if (testMode) return; persistSave(save); }   // V4.1.4: never write save.v1 from the test overlay
// free / stock option of every tuning category (fresh save default — only these are free in the shop)
const FREE_DEFAULT = {
  car: STARTER_CAR_IDS[0], paint: 'factory', caliper: 'red', wheel: 'silver', wing: 'none', tint: 'clear',
  drl: 'white', plate: '12가 3456', suspension: 'stock', camber: 'stock', exhaust: 'stock', engine: 'stock', tires: 'snow', ambient: 'red',
};

// ------------------------------------------------------------------ garage state (localStorage)
let garage = { ...FREE_DEFAULT };
try {
  const saved = JSON.parse(localStorage.getItem('snowdrift3d.garage') || 'null');
  if (saved && typeof saved === 'object') {
    for (const k of Object.keys(GARAGE_DEFAULT)) if (saved[k] !== undefined) garage[k] = saved[k];
  }
} catch (e) { /* ignore */ }
// V3.5: only owned cars / parts may be equipped — anything else falls back to the starter car & stock parts
if (!ownsCar(garage.car)) garage.car = save.ownedCars[0] || STARTER_CAR_IDS[0];
for (const k of Object.keys(FREE_DEFAULT)) {
  if (k === 'car') continue;
  if (k === 'plate') { if (!ownsPart('plate', 'custom')) garage.plate = FREE_DEFAULT.plate; continue; }
  if (!ownsPart(k, garage[k])) garage[k] = FREE_DEFAULT[k];
}
function saveGarage() { if (testMode) return; try { localStorage.setItem('snowdrift3d.garage', JSON.stringify(garage)); } catch (e) { /* */ } }
// boot: re-enter the test overlay if the separate flag is still set (save.v1 itself was never touched)
if (readTestModePref()) { testMode = true; testSnapshot = { save: JSON.parse(JSON.stringify(save)), garage: { ...garage } }; applyTestOverlay(); }

// ------------------------------------------------------------------ hero car (V3.3: 13 selectable cars)
// 911 = bespoke rig (makePlayerCar). The other 12 are vinish.dev CC BY 4.0 realistic cars built with the
// generic rig (makeVinishPlayerCar): 4 reuse the traffic GLBs already in the bundle, 8 lazy-load from
// assets/cars/ on first selection so the initial bundle stays the same size.
const loadedGlb = {};          // lazy GLB cache key -> gltf (V3.4: LRU capped at CAR_CACHE_LIMIT)
const loadedGlbOrder = [];     // LRU order — oldest first, most recently selected last
const CAR_CACHE_LIMIT = 8;     // V3.4: at most 8 lazy car GLBs stay in RAM (low-RAM phones)
let carReqId = 0;              // V3.4: request token — only the newest selectCar() may mount its rig
const carPending = {};         // key -> in-flight selectCar() count (guards stale-request cleanup)
const carVisits = {};          // id -> times built (test/diagnostic)
let carBuilds = 0;
let carCacheEvictions = 0;
const carDisposeStats = { rigs: 0, ownGeos: 0, ownMats: 0, textures: 0, canvasTexs: 0, sharedGeos: 0, sharedMats: 0, sharedTexs: 0 };
const carCacheFreed = { geos: 0, mats: 0, texs: 0 };
let car = makePlayerCar(assets.playerCar, assets);
worldRoot.add(car.group);
// V4.1.1: rigged CC0 third-person character (Idle / Walk / Run) for on-foot play, homes and job buildings.
// The look is a small JSON spec { gender, skin, hairStyle, hairColor, topColor, bottomColor } saved in
// localStorage `snowdrift3d.character.v1` (shared with the ≡ → 캐릭터 panel).
let playerChar = null;
try { playerChar = await loadPlayerCharacter(scene, { spec: loadCharacterSpec() }); } catch (e) { playerChar = null; }
// V4.1: job-building reception NPC uses a lazy second copy (loaded on first entry, so boot memory stays at one
// character). V4.1.1: the receptionist keeps a fixed, distinct look.
let bldgNpc = null, bldgNpcLoading = false;
const NPC_CHAR_SPEC = { gender: 'f', skin: 1, hairStyle: 2, hairColor: 0, topColor: 2, bottomColor: 0, topStyle: 0 };
function placeBldgNpc() {
  const bi = state.buildingInterior; if (!bi || !bldgNpc) return;
  const O = props.INTERIOR_ORIGIN;
  bldgNpc.group.position.set(O.x + bi.npcPos.x, O.y, O.z + bi.npcPos.z);
  bldgNpc.group.rotation.y = 0.15; bldgNpc.group.visible = true; bldgNpc.setMode('idle'); bldgNpc.update(0.016);
}
function ensureBldgNpc() {
  if (bldgNpc || bldgNpcLoading) return;
  bldgNpcLoading = true;
  loadPlayerCharacter(scene, { name: 'bldgNpc', spec: NPC_CHAR_SPEC }).then((c) => {
    bldgNpc = c; bldgNpc.group.name = 'bldgNpc'; bldgNpc.group.visible = false; bldgNpc.setMode('idle'); bldgNpcLoading = false;
    if (state.appMode === 'interior' && state.interior.kind === 'building') placeBldgNpc();
  }).catch(() => { bldgNpcLoading = false; });
}
car.applyGarage(garage);

// V4.0: contact-shadow AO decal under the player car — dense core under the body, feathered edge (GTA / Forza grounding)
const contactShadow = (() => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const x = c.getContext('2d'); const img = x.createImageData(128, 256); const d = img.data;
  for (let yy = 0; yy < 256; yy++) for (let xx = 0; xx < 128; xx++) {
    const u = (xx + 0.5) / 64 - 1, v = (yy + 0.5) / 128 - 1;
    const q = Math.pow(Math.pow(Math.abs(u), 2.8) + Math.pow(Math.abs(v), 2.8), 1 / 2.8);
    const a = Math.max(0, Math.min(1, 1 - (q - 0.40) / 0.60));
    const i = (yy * 128 + xx) * 4; d[i] = 0; d[i + 1] = 0; d[i + 2] = 0; d[i + 3] = Math.round(Math.pow(a, 1.6) * 0.92 * 255);
  }
  x.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.NoColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 1, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const grp = new THREE.Group(); grp.name = 'contactShadow'; grp.renderOrder = 1;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); plane.rotation.x = -Math.PI / 2; grp.add(plane);
  worldRoot.add(grp);
  // warm headlight pool on the asphalt in front of the car (visible at night / dusk / rain)
  const hpC = document.createElement('canvas'); hpC.width = 128; hpC.height = 128; const hx = hpC.getContext('2d');
  const hg = hx.createRadialGradient(64, 64, 2, 64, 64, 62); hg.addColorStop(0, 'rgba(255,236,200,0.95)'); hg.addColorStop(0.45, 'rgba(255,214,160,0.35)'); hg.addColorStop(1, 'rgba(255,200,140,0)');
  hx.fillStyle = hg; hx.fillRect(0, 0, 128, 128);
  const hpTex = new THREE.CanvasTexture(hpC); hpTex.colorSpace = THREE.SRGBColorSpace;
  const hpMat = new THREE.MeshBasicMaterial({ map: hpTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
  const headPool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), hpMat); headPool.rotation.x = -Math.PI / 2; headPool.position.set(0, 0.05, -3.6); headPool.scale.set(6.2, 9.5, 1); headPool.layers.set(1); headPool.renderOrder = 2;
  grp.add(headPool);
  return { grp, plane, mat, headPool, hpMat };
})();
function updateContactShadow() {
  const spec = state.carSpec || CARS[0];
  const w = (spec.width || 2.0) * 1.02 + 0.26, l = (spec.len || 4.6) * 1.02 + 0.26;
  contactShadow.grp.position.set(car.group.position.x, car.group.position.y + 0.04, car.group.position.z);
  contactShadow.grp.rotation.y = car.group.rotation.y;
  contactShadow.plane.scale.set(w, l, 1);
  contactShadow.headPool.position.z = -(l * 0.5 + 1.2);
  contactShadow.hpMat.opacity = FX.volumetric ? Math.max(0, Math.min(1, (state.lightK - 0.28) / 0.6)) * 0.75 : 0;
  contactShadow.grp.visible = state.appMode !== 'interior';
}

function buildCarRig(spec, raw) {
  if (spec.source === '911') return makePlayerCar(assets.playerCar, assets);
  // V4.1.3: the 33 replaced realistic GLBs (tevy.dev / mint.gg / Khronos) have their own rig
  if (CAR_META[spec.id]) return makeRealisticPlayerCar(raw, spec, assets, CAR_META[spec.id]);
  return makeVinishPlayerCar(raw, spec, assets);
}
// V3.4: free everything a car rig created for itself when it is swapped out — not only the canvas textures
// (plate / cluster / grille / carbon) but also every own Geometry / Material (!userData.shared).
// Shared source-asset resources (cached GLTF geometry/materials/textures, boot textures, mirror RT) are kept.
function disposeCarRig(rig) {
  if (!rig || !rig.group) return;
  const mats = new Set(), geos = new Set(), texs = new Set();
  rig.group.traverse((o) => {
    if (o.geometry) geos.add(o.geometry);
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) if (m) mats.add(m);
  });
  // explicit material tables (M.*, T.* — e.g. Lambert variants that may be detached while PBR is on)
  for (const tbl of [rig.M, rig.T]) if (tbl) for (const m of Object.values(tbl)) if (m && m.isMaterial) mats.add(m);
  for (const m of mats) {
    if (m.userData && m.userData.shared) { carDisposeStats.sharedMats++; continue; }
    for (const k in m) { const t = m[k]; if (t && t.isTexture) texs.add(t); }
  }
  for (const t of texs) {
    if (t.userData && t.userData.shared) { carDisposeStats.sharedTexs++; continue; }
    if (t.isCanvasTexture) carDisposeStats.canvasTexs++;
    t.dispose(); carDisposeStats.textures++;
  }
  for (const m of mats) {
    if (m.userData && m.userData.shared) continue;
    m.dispose(); carDisposeStats.ownMats++;
  }
  for (const g of geos) {
    if (g.userData && g.userData.shared) { carDisposeStats.sharedGeos++; continue; }
    g.dispose(); carDisposeStats.ownGeos++;
  }
  carDisposeStats.rigs++;
}
// key of the lazy GLB currently mounted (911 / bundled traffic cars are not in the lazy cache)
function currentCarGlbKey() {
  const sp = state.carSpec;
  return (sp && sp.source && sp.source.startsWith('car:')) ? sp.source.slice(4) : null;
}
function touchLoadedGlb(key) {
  const i = loadedGlbOrder.indexOf(key);
  if (i >= 0) loadedGlbOrder.splice(i, 1);
  loadedGlbOrder.push(key);
}
// dispose all GPU resources of a source GLTF that just left the LRU cache
function disposeGltf(gltf) {
  if (!gltf || !gltf.scene) return { geos: 0, mats: 0, texs: 0 };
  const geos = new Set(), mats = new Set(), texs = new Set();
  gltf.scene.traverse((o) => {
    if (o.geometry) geos.add(o.geometry);
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) if (m) mats.add(m);
  });
  for (const m of mats) for (const k in m) { const t = m[k]; if (t && t.isTexture) texs.add(t); }
  for (const t of texs) t.dispose();
  for (const m of mats) m.dispose();
  for (const g of geos) g.dispose();
  return { geos: geos.size, mats: mats.size, texs: texs.size };
}
// V3.4 LRU eviction: keep at most CAR_CACHE_LIMIT lazy GLBs; never evict the mounted car
function evictLoadedGlb() {
  while (loadedGlbOrder.length > CAR_CACHE_LIMIT) {
    const cur = currentCarGlbKey();
    const idx = loadedGlbOrder.findIndex((k) => k !== cur && loadedGlb[k]);
    if (idx < 0) break;                    // only the mounted car is left — protected
    const key = loadedGlbOrder.splice(idx, 1)[0];
    const gltf = loadedGlb[key];
    delete loadedGlb[key];
    dropCarGltf(key);                      // keep assets.js cache in lock-step
    const f = disposeGltf(gltf);
    carCacheFreed.geos += f.geos; carCacheFreed.mats += f.mats; carCacheFreed.texs += f.texs;
    carCacheEvictions++;
  }
}
function carCacheState() {
  return {
    limit: CAR_CACHE_LIMIT, size: Object.keys(loadedGlb).length, order: loadedGlbOrder.slice(),
    currentKey: currentCarGlbKey(), evictions: carCacheEvictions, pending: Object.keys(carPending).length,
    loads: carGltfStats(), freed: { ...carCacheFreed }, disposed: { ...carDisposeStats },
    reqId: carReqId,
  };
}
function selectCar(id, opts = {}) {
  const spec = findCar(id);
  // V4.1.4: picking any other car while a free trial is running ends the trial (the player chose something else)
  if (carTrial && id !== carTrial.carId && !opts.trial && !opts.fromTrial) clearCarTrialState();
  const reqId = ++carReqId;                 // V3.4: every call invalidates older in-flight loads
  const finish = (raw) => {
    if (reqId !== carReqId) return false;   // a newer selection won the race — drop this late response
    let next;
    try { next = buildCarRig(spec, raw); } catch (e) { console.warn('car build failed', e); toast('차량 생성 실패 — ' + getBrandInfo(spec.id).fullName, 1.5); return false; }
    next.applyGarage(garage);
    next.setBlinkers(false, false);
    disposeCarRig(car);
    worldRoot.remove(car.group);
    car = next;
    worldRoot.add(car.group);
    state.carId = spec.id; state.carSpec = spec;
    try { v43BuildPanels(car); } catch (e) { /* V4.3 body panels: never block a car swap */ }
    v420OnCarChange();     // V4.2.0: fuel tank · tyre set · wash state · saved livery follow the mounted car
    carVisits[spec.id] = (carVisits[spec.id] || 0) + 1;
    carBuilds++;
    garage.car = spec.id; if (!opts.trial) saveGarage(); syncGarageUI();
    // V4.1.5: swap the engine voice (6 profiles) to the new car; legacy synth is muted while attached
    attachCarVoice(spec.id);
    snapCamera();
    // V4.5.1: the crew decal is anchored to the rig's own plate — re-attach it whenever the car swaps (boot: v45 not built yet)
    try { if (v45Crew.state().joined) v45ApplyCrewTag(); } catch (e) { /* V4.5 state not initialised yet */ }
    if (!opts.silent) { audio.click(opts.initial ? 300 : 460); if (!opts.initial) toast(`${getBrandInfo(spec.id).fullName} — 탑승 완료`); }
    return true;
  };
  if (spec.source === '911') return Promise.resolve(finish(null));
  if (spec.source.startsWith('traffic:')) return Promise.resolve(finish(assets.traffic[spec.source.slice(8)]));
  const key = spec.source.slice(4);
  if (loadedGlb[key]) {
    touchLoadedGlb(key);
    const ok = finish(loadedGlb[key]);
    evictLoadedGlb();
    return Promise.resolve(ok);
  }
  return (async () => {
    carPending[key] = (carPending[key] || 0) + 1;
    try {
      toast('차량 불러오는 중… ' + getBrandInfo(spec.id).fullName, 1.4);
      const raw = await loadCarGltf(key);
      if (reqId !== carReqId) return false; // V3.4: stale response — the last selection wins
      loadedGlb[key] = raw; touchLoadedGlb(key);
      const ok = finish(raw);
      evictLoadedGlb();                     // after state.carSpec moved to this car, so it is protected
      return ok;
    } catch (e) {
      if (reqId !== carReqId) return false;
      console.warn('car lazy load failed', e);
      toast('차량 로드 실패 — ' + getBrandInfo(spec.id).fullName, 1.5);
      garage.car = state.carId; saveGarage(); syncGarageUI();
      return false;
    } finally {
      carPending[key]--;
      if (!carPending[key]) delete carPending[key];
      // superseded request finished late: drop its orphaned GLTF so it never lingers in RAM/caches
      if (!loadedGlb[key] && !carPending[key]) {
        const orphan = dropCarGltf(key);
        if (orphan) { const f = disposeGltf(orphan); carCacheFreed.geos += f.geos; carCacheFreed.mats += f.mats; carCacheFreed.texs += f.texs; }
      }
    }
  })();
}

// ------------------------------------------------------------------ traffic
const trafficPool = [];
{
  const kinds = ['sedan', 'suv', 'hatch', 'sedan', 'suv', 'sport', 'hatch', 'sedan', 'suv', 'truck'];
  const halfLen = { sedan: 2.5, sport: 2.4, suv: 2.48, hatch: 2.11, truck: 3.85 };
  for (let i = 0; i < kinds.length; i++) {
    const kind = kinds[i];
    const mesh = createTraffic(kind, i);
    mesh.visible = false;
    worldContent.add(mesh);
    trafficPool.push({ mesh, kind, active: false, s: 0, lat: 0, v: 0, prevDs: 999, hitT: 0, halfLen: halfLen[kind] || 2.3 });
  }
}
const TRAFFIC_TARGET = 8;
const LANES = [-3.6, 0, 3.6];
const fsd = createFsd(worldContent, { track, lanes: LANES });

function wrapDelta(a, b) { let d = (a - b) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L; return d; }

function spawnTraffic(aheadMin = 300, aheadMax = 700, forceLat = null) {
  const t = trafficPool.find((p) => !p.active);
  if (!t) return null;
  const lanes = forceLat !== null ? [forceLat] : [...LANES].sort(() => Math.random() - 0.5);
  let placed = false, s = 0, lat = 0;
  for (const lane of lanes) {
    s = (((state.s + aheadMin + Math.random() * (aheadMax - aheadMin)) % L) + L) % L;
    let ok = true;
    for (const o of trafficPool) if (o.active && Math.abs(wrapDelta(o.s, s)) < 55 && Math.abs(o.lat - lane) < 2.2) { ok = false; break; }
    if (ok) { lat = lane + (Math.random() - 0.5) * 0.4; placed = true; break; }
  }
  if (!placed) { s = (state.s + aheadMin + Math.random() * (aheadMax - aheadMin)) % L; lat = lanes[0]; }
  t.active = true; t.s = s; t.lat = lat; t.hitT = 0;
  t.v = t.kind === 'truck' ? 19 + Math.random() * 4 : 24 + Math.random() * 7;
  t.mesh.visible = true;
  t.prevDs = wrapDelta(t.s, state.s);
  return t;
}
function resetTraffic() {
  for (const t of trafficPool) { t.active = false; t.mesh.visible = false; }
  for (let i = 0; i < TRAFFIC_TARGET; i++) spawnTraffic(140 + i * 55, 190 + i * 55);
}

// ------------------------------------------------------------------ particles (snow spray / sparks / flames / snowfall)
function makeParticleSystem(count, blending, additive = false) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3), size = new Float32Array(count), alpha = new Float32Array(count);
  const color = new Float32Array(count * 3), rot = new Float32Array(count), variant = new Float32Array(count);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
  geo.setAttribute('aRot', new THREE.BufferAttribute(rot, 1));
  geo.setAttribute('aVar', new THREE.BufferAttribute(variant, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending,
    uniforms: { tMap: { value: null }, uPointScale: { value: 600 }, uAtlas: { value: 1 }, uWarm: { value: 0 } },
    vertexShader: `
      attribute float aSize; attribute float aAlpha; attribute vec3 aColor; attribute float aRot; attribute float aVar;
      varying float vAlpha; varying vec3 vColor; varying float vRot; varying float vVar;
      uniform float uPointScale;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uPointScale / max(0.2, -mv.z), 1.0, 240.0);
        vAlpha = aAlpha; vColor = aColor; vRot = aRot; vVar = aVar;
      }`,
    fragmentShader: `
      uniform sampler2D tMap; uniform float uAtlas; uniform float uWarm;
      varying float vAlpha; varying vec3 vColor; varying float vRot; varying float vVar;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float c = cos(vRot), s = sin(vRot);
        vec2 r = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
        vec2 inCell = (r + 0.5) * 0.96 + 0.02;
        vec2 cell = vec2(mod(vVar, 2.0), floor(vVar / 2.0));
        vec4 t = texture2D(tMap, (inCell + cell) / uAtlas);
        float a = t.a * vAlpha;
        if (a < 0.004) discard;
        vec3 col = t.rgb * vColor;
        col = mix(col, col * vec3(1.12, 0.84, 0.66), uWarm * (1.0 - smoothstep(0.08, 0.72, t.a)));
        gl_FragColor = vec4(col, a);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false; points.layers.set(1);
  points.renderOrder = additive ? 8 : 6;
  worldRoot.add(points);
  return { points, geo, mat, pos, size, alpha, color, rot, variant, count, active: count, cursor: 0 };
}
const dotTex = makeSoftDotTexture();
const powderTex = makePowderAtlasTexture();
const spray = makeParticleSystem(720, THREE.NormalBlending);
spray.mat.uniforms.tMap.value = powderTex; spray.mat.uniforms.uAtlas.value = 2; spray.mat.uniforms.uWarm.value = 1;
const sparks = makeParticleSystem(160, THREE.AdditiveBlending, true);
sparks.mat.uniforms.tMap.value = dotTex; sparks.mat.uniforms.uAtlas.value = 1;
const flames = makeParticleSystem(220, THREE.AdditiveBlending, true);
flames.mat.uniforms.tMap.value = dotTex; flames.mat.uniforms.uAtlas.value = 1;
for (const s of [spray, sparks, flames]) {
  s.extra = {
    vel: new Float32Array(s.count * 3), life: new Float32Array(s.count).fill(1e9), maxLife: new Float32Array(s.count).fill(1e9),
    baseSize: new Float32Array(s.count), grow: new Float32Array(s.count), fade: new Float32Array(s.count), peak: new Float32Array(s.count),
  };
}
function emitPS(sys, p, v, life, sz, r, g, b, grow = 2.6, fade = 1.35, peak = 1, rot = 0, variant = 0) {
  const i = sys.cursor; sys.cursor = (sys.cursor + 1) % sys.active;
  sys.pos[i * 3] = p.x; sys.pos[i * 3 + 1] = p.y; sys.pos[i * 3 + 2] = p.z;
  const ex = sys.extra;
  ex.vel[i * 3] = v.x; ex.vel[i * 3 + 1] = v.y; ex.vel[i * 3 + 2] = v.z;
  ex.life[i] = 0; ex.maxLife[i] = life; ex.baseSize[i] = sz;
  ex.grow[i] = grow; ex.fade[i] = fade; ex.peak[i] = peak;
  sys.color[i * 3] = r; sys.color[i * 3 + 1] = g; sys.color[i * 3 + 2] = b;
  sys.rot[i] = rot; sys.variant[i] = variant;
  sys.size[i] = sz; sys.alpha[i] = 0;
}
function updatePS(sys, dt, gravity, drag) {
  const ex = sys.extra;
  for (let i = 0; i < sys.count; i++) {
    if (ex.life[i] >= ex.maxLife[i]) { sys.alpha[i] = 0; continue; }
    ex.life[i] += dt;
    const t = ex.life[i] / ex.maxLife[i];
    if (t >= 1) { sys.alpha[i] = 0; continue; }
    ex.vel[i * 3 + 1] += gravity * dt;
    const d = Math.max(0, 1 - drag * dt);
    ex.vel[i * 3] *= d; ex.vel[i * 3 + 1] *= d; ex.vel[i * 3 + 2] *= d;
    sys.pos[i * 3] += ex.vel[i * 3] * dt;
    sys.pos[i * 3 + 1] += ex.vel[i * 3 + 1] * dt;
    sys.pos[i * 3 + 2] += ex.vel[i * 3 + 2] * dt;
    if (sys.pos[i * 3 + 1] < 0.02) { sys.pos[i * 3 + 1] = 0.02; ex.vel[i * 3 + 1] *= -0.15; }
    sys.size[i] = ex.baseSize[i] * (1 + ex.grow[i] * t);
    sys.alpha[i] = Math.min(1, t * 11) * ex.peak[i] * Math.pow(1 - t, ex.fade[i]);
  }
  const a = sys.geo.attributes;
  a.position.needsUpdate = true; a.aSize.needsUpdate = true; a.aAlpha.needsUpdate = true;
  a.aColor.needsUpdate = true; a.aRot.needsUpdate = true; a.aVar.needsUpdate = true;
}

// falling snow (opacity follows the snow amount of the current biome)
const snowfall = (() => {
  const N = 950;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3);
  const rnd = mulberry32(99);
  const seed = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (rnd() - 0.5) * 64; pos[i * 3 + 1] = rnd() * 24; pos[i * 3 + 2] = (rnd() - 0.5) * 64;
    seed[i * 3] = rnd() * 6.28; seed[i * 3 + 1] = 0.7 + rnd() * 1.5; seed[i * 3 + 2] = 1.2 + rnd() * 1.6;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    map: makeFlakeTexture(), size: 0.15, sizeAttenuation: true, transparent: true, depthWrite: false,
    opacity: 0.75, color: 0xf2f6ff, blending: THREE.NormalBlending, fog: true,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; pts.layers.set(1); pts.renderOrder = 4;
  worldRoot.add(pts);
  return { pts, geo, pos, seed, N, base: pos.slice(), mat };
})();

// V3.3 rain (streaks falling fast around the camera — only active with weather = 비)
const rainfall = (() => {
  const N = 1300;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3), seed = new Float32Array(N * 2);
  const rnd = mulberry32(131);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (rnd() - 0.5) * 46; pos[i * 3 + 1] = rnd() * 22; pos[i * 3 + 2] = (rnd() - 0.5) * 46;
    seed[i * 2] = 0.8 + rnd() * 0.5; seed[i * 2 + 1] = rnd() * 6.28;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    map: makeRainTexture(), size: 0.62, sizeAttenuation: true, transparent: true, depthWrite: false,
    opacity: 0.55, color: 0xbcd4f2, blending: THREE.NormalBlending, fog: true,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; pts.layers.set(1); pts.renderOrder = 4; pts.visible = false;
  worldRoot.add(pts);
  return { pts, geo, pos, seed, N, base: pos.slice(), mat };
})();

// tyre trails
const TRAIL_MAX = 150;
const trailMat = new THREE.MeshStandardMaterial({
  color: 0xa9b6cd, normalMap: makeTreadNormalTexture(), normalScale: new THREE.Vector2(1.25, 1.25),
  roughness: 0.62, metalness: 0.05, transparent: true, opacity: 0.5, vertexColors: true,
  depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, envMapIntensity: 0.6,
});
function makeTrailStrip() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_MAX * 2 * 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(TRAIL_MAX * 2 * 2), 2));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL_MAX * 2 * 4), 4));
  const nrm = new Float32Array(TRAIL_MAX * 2 * 3);
  for (let i = 0; i < TRAIL_MAX * 2; i++) nrm[i * 3 + 1] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  const idx = [];
  for (let i = 0; i < TRAIL_MAX - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, trailMat);
  mesh.frustumCulled = false; mesh.layers.set(1); mesh.renderOrder = 1;
  worldRoot.add(mesh);
  return { mesh, geo: g, pts: [], lastX: 1e9, lastZ: 1e9, dist: 0 };
}
const trailL = makeTrailStrip(), trailR = makeTrailStrip();
function clearTrails() { for (const tr of [trailL, trailR]) { tr.pts.length = 0; tr.lastX = 1e9; tr.lastZ = 1e9; tr.dist = 0; tr.geo.setDrawRange(0, 0); } }
function writeTrail(tr) {
  const n = tr.pts.length;
  const pos = tr.geo.attributes.position.array, uv = tr.geo.attributes.uv.array, col = tr.geo.attributes.color.array;
  for (let i = 0; i < TRAIL_MAX; i++) {
    const j = Math.min(i, n - 1);
    const p = tr.pts[j] || { lx: 0, lz: 0, rx: 0, rz: 0, v: 0 };
    pos[i * 6] = p.lx; pos[i * 6 + 1] = 0.02; pos[i * 6 + 2] = p.lz;
    pos[i * 6 + 3] = p.rx; pos[i * 6 + 4] = 0.02; pos[i * 6 + 5] = p.rz;
    uv[i * 4] = 0; uv[i * 4 + 1] = p.v; uv[i * 4 + 2] = 1; uv[i * 4 + 3] = p.v;
    const a = i < n ? Math.min(1, (i / Math.max(1, n - 1)) / 0.35) * Math.min(1, (n - 1 - i) / 2 + 0.0001) : 0;
    col[i * 8] = 1; col[i * 8 + 1] = 1; col[i * 8 + 2] = 1; col[i * 8 + 3] = Math.max(0, Math.min(1, a));
    col[i * 8 + 4] = 1; col[i * 8 + 5] = 1; col[i * 8 + 6] = 1; col[i * 8 + 7] = Math.max(0, Math.min(1, a));
  }
  tr.geo.attributes.position.needsUpdate = true;
  tr.geo.attributes.uv.needsUpdate = true;
  tr.geo.attributes.color.needsUpdate = true;
  tr.geo.setDrawRange(0, Math.max(0, n - 1) * 6);
}

// ------------------------------------------------------------------ FX toggles
const FX_KEYS = ['noise', 'normal', 'texture', 'pbr', 'hdri', 'shadow', 'reflection', 'sss', 'particles', 'volumetric', 'motionblur', 'grade'];
const FX = {}; for (const k of FX_KEYS) FX[k] = true;
const FX_LIST = [
  ['noise', 'Procedural noise', '절차적 눈·설원 노면/지형'],
  ['normal', 'Normal map', '타이어 자국 입체 음영·노면 범프'],
  ['texture', 'Texture map', '전나무·소나무·건물·표지판·바다'],
  ['pbr', 'PBR material', '클리어코트 카본 스포츠카'],
  ['hdri', 'HDRI sky', 'Poly Haven CC0 HDRI 환경맵'],
  ['shadow', 'Soft shadows', 'PCF 소프트 사선 그림자'],
  ['reflection', 'Planar reflection', '젖은 노면·아스팔트 평면 반사'],
  ['sss', 'Subsurface', '노을이 스며드는 눈 산란광'],
  ['particles', 'Particles', '뒷바퀴 눈가루 + 강설 + 백파이어'],
  ['volumetric', 'Volumetric light', '전조등 빛줄기 + 태양 헤이즈'],
  ['motionblur', 'Motion blur', '속도 방사형 모션 블러'],
  ['grade', 'Color grade', 'ACES 필믹 + 노을·블루 그레이딩'],
];
let shadowDirty = false;
function applyFX(key, on) {
  FX[key] = on;
  switch (key) {
    case 'noise': shared.uNoise.value = on ? 1 : 0; break;
    case 'normal':
      shared.uUseNormal.value = on ? 1 : 0;
      trailL.mesh.visible = on; trailR.mesh.visible = on;
      break;
    case 'texture': world.setTextureFX(on); break;
    case 'pbr': car.setPBRAll(on); break;
    case 'hdri':
      skyDome.visible = on;
      if (!on) { scene.environment = null; scene.environmentIntensity = 1; }
      else { envKey = ''; }
      break;
    case 'shadow':
      renderer.shadowMap.enabled = on;
      sun.castShadow = on;
      shadowDirty = true;
      break;
    case 'reflection': shared.uRefl.value = on ? 1 : 0; break;
    case 'sss': shared.uSss.value = on ? 1 : 0; break;
    case 'particles':
      snowfall.pts.visible = on; rainfall.pts.visible = on && state.rainAmt > 0.02; spray.points.visible = on; sparks.points.visible = on; flames.points.visible = on;
      break;
    case 'volumetric':
      car.beams.visible = on; sunHaze.visible = on;
      applyCarLighting(state.lightK ?? 0.2);
      break;
    case 'motionblur': if (!on) post.mat.uniforms.uMotion.value = 0; break;
    case 'grade': post.mat.uniforms.uGrade.value = on ? 1 : 0; break;
  }
  updateFxChip();
}
function fxCount() { let c = 0; for (const k of FX_KEYS) if (FX[k]) c++; return c; }
function updateFxChip() {
  const c = fxCount();
  elFxMainTxt.textContent = `FX ${c}/12`;
  elFxMain.classList.toggle('off', c === 0);
  for (const k of FX_KEYS) { const row = document.querySelector(`.fx-row[data-k="${k}"]`); if (row) row.classList.toggle('on', FX[k]); }
}
function applyAll(on) { for (const k of FX_KEYS) applyFX(k, on); }
function toggleAll() { applyAll(fxCount() > 0 ? false : true); }
{
  const rows = $('fxRows');
  for (const [key, label, sub] of FX_LIST) {
    const row = document.createElement('div');
    row.className = 'fx-row on'; row.dataset.k = key;
    row.innerHTML = `<div class="fx-name"><b>${label}</b><span>${sub}</span></div><div class="sw"></div>`;
    row.addEventListener('click', (e) => { e.stopPropagation(); applyFX(key, !FX[key]); });
    rows.appendChild(row);
  }
}

// quality presets
const elQBtns = document.querySelectorAll('.q-btn');
function applyQuality(name) {
  if (!QUALITY[name]) name = 'HIGH';
  qualityName = name;
  const q = QUALITY[name];
  elQBtns.forEach((b) => b.classList.toggle('on', b.dataset.q === name));
  sun.shadow.mapSize.set(q.shadow, q.shadow);
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  post.setReflectScale(q.refl);
  const spN = Math.max(80, Math.floor(spray.count * q.particles));
  spray.active = spN;
  for (let i = spN; i < spray.count; i++) { spray.extra.life[i] = 1e9; spray.alpha[i] = 0; }
  spray.geo.attributes.aAlpha.needsUpdate = true;
  sparks.active = Math.max(40, Math.floor(sparks.count * q.particles));
  flames.active = Math.max(60, Math.floor(flames.count * q.particles));
  const snN = Math.max(150, Math.floor(snowfall.N * q.snow));
  snowfall.pos.set(snowfall.base);
  for (let i = snN; i < snowfall.N; i++) snowfall.pos[i * 3 + 1] = -999;
  snowfall.geo.attributes.position.needsUpdate = true;
  resize();
  updateFxChip();
}
elQBtns.forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); applyQuality(b.dataset.q); }));
$('qBtns').addEventListener('pointerdown', (e) => e.stopPropagation());
elFxMain.addEventListener('click', (e) => { e.stopPropagation(); toggleAll(); });
elFxChevron.addEventListener('click', (e) => { e.stopPropagation(); elFxPanel.classList.toggle('open'); });
elMute.addEventListener('click', (e) => {
  e.stopPropagation();
  audio.setMuted(!audio.muted);
  updateMuteUI();
});
elFxPanel.addEventListener('pointerdown', (e) => e.stopPropagation());

// ------------------------------------------------------------------ V3.3 environment panel: time of day / weather / drive radio
const envChips = { time: {}, weather: {}, radio: {} };
function buildEnvUI() {
  for (const m of TIME_MODES) {
    const b = document.createElement('button'); b.className = 'env-chip'; b.dataset.v = m.id; b.textContent = m.name;
    b.addEventListener('click', (e) => { e.stopPropagation(); setTimeOfDay(m.id); });
    elEnvTime.appendChild(b); envChips.time[m.id] = b;
  }
  for (const m of WEATHER_MODES) {
    const b = document.createElement('button'); b.className = 'env-chip'; b.dataset.v = m.id; b.textContent = m.name;
    b.addEventListener('click', (e) => { e.stopPropagation(); setWeather(m.id); });
    elEnvWeather.appendChild(b); envChips.weather[m.id] = b;
  }
  for (const m of RADIO_CHANNELS) {
    const b = document.createElement('button'); b.className = 'env-chip radio-chip'; b.dataset.v = m.id; b.textContent = m.name;
    b.addEventListener('click', (e) => { e.stopPropagation(); setRadio(m.id); });
    elEnvRadio.appendChild(b); envChips.radio[m.id] = b;
  }
  elRadioVol.value = String(Math.round(state.radioVol * 100));
  elRadioVolTxt.textContent = Math.round(state.radioVol * 100) + '%';
  elRadioVol.addEventListener('input', () => { setRadioVolume(Number(elRadioVol.value) / 100); });
  elRadioVol.addEventListener('pointerdown', (e) => e.stopPropagation());
  elEnvBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = !elEnvPanel.classList.contains('open');
    elEnvPanel.classList.toggle('open', open);
    if (open) elFxPanel.classList.remove('open');
  });
  elEnvPanel.addEventListener('pointerdown', (e) => e.stopPropagation());
  syncEnvUI();
}
function syncEnvUI() {
  for (const k of ['time', 'weather', 'radio']) for (const id of Object.keys(envChips[k])) envChips[k][id].classList.toggle('on', state[k === 'time' ? 'timeOfDay' : k === 'weather' ? 'weather' : 'radio'] === id);
  const tn = (TIME_MODES.find((m) => m.id === state.timeOfDay) || TIME_MODES[0]);
  const wn = (WEATHER_MODES.find((m) => m.id === state.weather) || WEATHER_MODES[0]);
  const rn = (RADIO_CHANNELS.find((m) => m.id === state.radio) || RADIO_CHANNELS[0]);
  if (elEnvSummary) elEnvSummary.textContent = `${tn.name} · ${wn.name}`;
  if (elRadioNow) elRadioNow.textContent = state.radio === 'off' ? 'RADIO · OFF' : `RADIO · ${rn.name} · ${Math.round(state.radioVol * 100)}%`;
  if (elRadioVolTxt) elRadioVolTxt.textContent = Math.round(state.radioVol * 100) + '%';
}
function setTimeOfDay(id) {
  if (!TIME_MODES.some((m) => m.id === id)) id = 'auto';
  state.timeOfDay = id;
  const m = TIME_MODES.find((x) => x.id === id);
  syncEnvUI();
  if (state.mode === 'playing') { toast(`시간대 · ${m.name}`, 1.0); audio.click(400); }
}
function setWeather(id) {
  if (!WEATHER_MODES.some((m) => m.id === id)) id = 'auto';
  state.weather = id;
  const m = WEATHER_MODES.find((x) => x.id === id);
  syncEnvUI();
  if (state.mode === 'playing') { toast(`날씨 · ${m.name}`, 1.0); audio.click(440); }
}
function setRadio(id) {
  if (!RADIO_CHANNELS.some((m) => m.id === id)) id = 'off';
  state.radio = id;
  if (id !== 'off') audio.unlock();
  audio.setRadio(id);
  syncEnvUI();
  const m = RADIO_CHANNELS.find((x) => x.id === id);
  if (state.mode === 'playing' && id !== 'off') toast(`라디오 · ${m.name}`, 1.0);
}
function setRadioVolume(v) {
  state.radioVol = Math.max(0, Math.min(1, Number(v) || 0));
  audio.setRadioVolume(state.radioVol);
  syncEnvUI();
}

// ------------------------------------------------------------------ audio
const audio = new GameAudio();

// ------------------------------------------------------------------ V4.1.5: per-car engine voice (audio_profiles.js)
// createEngineVoice() builds the 6-profile Web Audio graph (flat6 · v10_v12 · v8_muscle · turbo_i4 · ev_whine · diesel_heavy)
// on top of audio.master. While it is attached the legacy 2-oscillator engine synth is held silent (engineVoiceAttached).
let carVoice = null;
function pushAudioLog(entry) { audio.log.push(entry); if (audio.log.length > 60) audio.log.shift(); }
function attachCarVoice(carId) {
  if (!audio.ready || !audio.ctx || !audio.master) return null;
  if (carVoice) { try { carVoice.dispose(); } catch (e) { /* already gone */ } carVoice = null; }
  try { carVoice = createEngineVoice(audio.ctx, audio.master, carId, { volume: 1 }); } catch (e) { carVoice = null; return null; }
  audio.engineVoiceAttached = true;
  state.isEV = getAudioProfile(carId).profileId === 'ev_whine';
  // mirror the voice's shift / pop / blowoff / airBrake events into audio.log (same shape as the legacy synth log)
  const v = carVoice;
  const wrap = (name, logFn) => {
    const orig = v[name].bind(v);
    v[name] = (...args) => { const r = orig(...args); if (r) logFn(r, args); return r; };
  };
  wrap('shift', (r, a) => pushAudioLog({ e: 'shift', profile: a[1] ? 'SPORT' : 'NORMAL', up: !!a[0] }));
  wrap('downshift', (r, a) => pushAudioLog({ e: 'downshift', sport: !!a[0] }));
  wrap('pop', (r, a) => pushAudioLog({ e: 'pop', intensity: a[0] }));
  wrap('blowoff', (r, a) => pushAudioLog({ e: 'blowoff', intensity: a[0] }));
  wrap('airBrake', (r, a) => pushAudioLog({ e: 'airBrake', intensity: a[0] }));
  return carVoice;
}
function updateEngineVoice(dt) {
  if (!carVoice) return;
  if (state.appMode === 'walk' || state.appMode === 'interior') { carVoice.update({ walking: true }, dt); return; }
  carVoice.update({
    rpm: state.rpm,
    throttle: state.mode === 'playing' ? state.throttle : 0,
    nitro: state.nitroActive ? 1 : 0,
    speedNorm: Math.min(1, Math.abs(state.speed) / 90),
    braking: state.braking ? 1 : 0,
    exhaust: garage.exhaust,
  }, dt);
}
// V4.1.5: shift / pop sounds through the engine voice (falls back to the legacy synth before audio is unlocked)
function playShiftSound(profile, up, speedNorm) { if (carVoice) { carVoice.shift(!!up, profile === 'SPORT'); return; } audio.shift(profile, up, speedNorm); }
function playDownshiftSound(sport) { if (carVoice) { carVoice.downshift(!!sport); return; } audio.downshift(!!sport); }
function playPopSound(intensity) { if (carVoice) { carVoice.pop(intensity); return; } audio.pop(intensity); }

// ------------------------------------------------------------------ V4.1.5: group tuning (tuning_profiles.js)
// save.tuningOwned: { [partId]: true } (owned per group · works on every car of that group)
// save.carTuning:  { [carId]: [partId, …] } (one part per slot; validated against the car's group)
let tuningCache = { key: '', stats: null };
let tunedPhysicsCache = { key: '', ph: null };
function resetTuningCaches() { tuningCache = { key: '', stats: null }; tunedPhysicsCache = { key: '', ph: null }; }
function tuningStatsFor(carId) {
  const raw = (save.carTuning && Array.isArray(save.carTuning[carId])) ? save.carTuning[carId] : [];
  const applied = validateLoadout(carId, raw).applied;
  const valid = applied.filter((p) => save.tuningOwned && save.tuningOwned[p.id] === true).map((p) => p.id);
  return { stats: computeTuningStats(carId, valid), valid, raw };
}
function currentTuningStats() {
  const carId = state.carId;
  const rawList = (save.carTuning && Array.isArray(save.carTuning[carId])) ? save.carTuning[carId] : [];
  const rawKey = carId + '|' + rawList.join(',');
  if (tuningCache.key !== rawKey) {
    const { stats, valid } = tuningStatsFor(carId);
    if (valid.length !== rawList.length) { if (!save.carTuning) save.carTuning = {}; save.carTuning[carId] = valid.slice(); }
    tuningCache = { key: carId + '|' + valid.join(','), stats };
  }
  return tuningCache.stats;
}

// V3.3: engine/tire values scaled per selected car class (top speed, acceleration, lateral grip)
// V4.1.5: multiplied by the fitted group-tuning parts (applyTuningToPhysics → top/accel/grip/steer/roll + brake)
function baseCarPhysics() { return (state.carSpec && state.carSpec.physics) || CARS[0].physics; }
function carPhysics() {
  const stats = currentTuningStats();
  const key = state.carId + '|' + stats.equipped.join(',');
  if (tunedPhysicsCache.key !== key) tunedPhysicsCache = { key, ph: applyTuningToPhysics(baseCarPhysics(), stats) };
  return tunedPhysicsCache.ph;
}

// ------------------------------------------------------------------ game state
const state = {
  mode: 'ready',           // ready | playing
  appMode: 'drive',        // drive | walk
  auto: false,
  autoProfile: 'NORMAL',   // NORMAL | SPORT
  autoLane: 1,
  cameraMode: 'chase',     // chase | cockpit | hood | cinematic
  gear: 'P',               // P | R | D
  gearIdx: 1,
  rpm: 0.12,
  shiftCut: 0,
  camKick: 0,
  s: 0, lat: 0, latVel: 0, speed: 0, steer: 0, steerVis: 0,
  throttle: 0, braking: false, nitro: 1, nitroActive: false,
  v422Assist: V422.SPIN_ASSIST,   // V4.2.2: counter-steer stability assist (0 = raw, 1 = max)
  v422Hud: false,                 // V4.2.2: handling telemetry HUD visibility — OFF by default (toggle in ≡ → 주행 물리)
  dist: 0, shake: 0, time: 0, slip: 0, fovKick: 0,
  destIdx: 3, tunnel: 0, biome: 0, snowAmt: 1, airFrac: 0.5,
  hitCd: 0, lap: 0,
  shiftsUp: 0, shiftsDown: 0, lastShift: null, flamesEmitted: 0, shiftCd: 0,
  prevThrottle: 0, gearMaxSeen: 1,
  signalL: false, signalR: false, blinkPhase: 0, autoBlink: 0, autoBlinkT: 0, lastCollide: null,
  lightK: 0.2, trailBiome: -1,
  carId: '911', carSpec: CARS[0],
  timeOfDay: 'day', weather: 'auto', radio: 'off', radioVol: 0.6,
  rainAmt: 0, weatherWind: 1, wetVal: 1,
  hazard: false,               // V3.5 hazard lights (H)
  photo: { on: false, yaw: 0.72, pitch: 0.26, dist: 7.2, filter: 'none' },   // V3.5 photo mode
  walk: { s: 0, lat: 0, yaw: 0, pitch: -0.04, bob: 0, carDist: 99, moveSpeed: 0, moveYaw: null, eyeY: 1.65, camDist: 3.9 },
  // ---- V3.6
  wanted: 0, wantedEscape: 0, fine: 0, lastCrime: null, wrongWayT: 0, lastWrongWay: -99,
  health: 100, fuel: 100, smoke: false, limping: false, lowFuel: false, headlightsOn: false, ambientK: 1.1,
  fatigue: 18,             // V4.5: driver fatigue 0..100 (rises with real driving, camp rest resets it)
  autoTimePhase: 0,
  interior: { active: false, kind: null, propId: null, bldgId: null, x: 0, z: 0, yaw: 0, pitch: -0.05, bob: 0, owned: false,
    lightPreset: 0, tvOn: true, tvCh: 0, sitting: false, showerT: 0, coffeeCd: -99, curtainOpen: false },
  fsd: { vectorOn: false }, fsdSignalHold: false, curvK: 0, bldgNear: null,
  buildingInterior: null, interiorAct: null,
  // V4.1 3rd-person on-foot character
  walkCam: 'third', character: { loaded: false, mode: 'idle', speed: 0 },
  skid: { cursor: 0, count: 0, emitted: 0, smoke: 0 },
  phone: { open: false, view: 'home', backup: '' },
  radar: { expanded: false, filter: 'all' },
  prevS: 0, signalLast: null, tollLast: null, camLast: null, camBest: {}, topSpeedKmh: 0,
  policeActive: 0, sirenOn: false,
  jobSiren: false,            // V4.1.2: siren from a job (paramedic / police) — OR'ed into the wanted siren state
  w30: { ox: 0, oz: 0, recenters: 0 },   // V4.2.1 floating-origin snapshot (render root offset = −ox,−oz)
  // ---- V4.3: car meet · body panels (0 닫힘 → 1 열림) · passenger (조수석) · spectator drone
  meet: { active: false, spotId: null, near: null, rev: false, revPhase: 0, revRpm: 0.12, prevRevRpm: 0, antilagT: 0, entered: 0, remote: {}, msg: null, lastSend: -9 },
  panels: { hood: 0, trunk: 0, doorL: 0, doorR: 0 },
  passenger: { mode: null, targetId: null, targetName: null, lookYaw: 0, lookPitch: 0, incoming: [], onboard: [], requests: 0, boardings: 0, since: 0 },
  droneOn: false,
};

// V4.1.2: per-job unique mechanic system (created at the bottom once every module helper exists)
let jobUI = null, jobMech = null;
const keys = { left: false, right: false, up: false, down: false, nitro: false, sprint: false, handbrake: false };
let touchGas = false, touchBrake = false, touchNitro = false, touchHandbrake = false;
// V3.4 steering scale — ONE angle constant for finger drag, on-screen wheel and the 3D cockpit wheel:
// dragging the touch wheel by MAX_WHEEL_DEG (=135°) is full lock, and the screen wheel turns by the
// exact same angle as the finger (1:1).
const MAX_WHEEL_DEG = 135;
const MAX_WHEEL_RAD = MAX_WHEEL_DEG * Math.PI / 180;
const WHEEL_DEAD_DEG = 2;            // centre dead zone (no steering twitch around 0°)
const WHEEL_CENTER_PX = 18;          // pointer inside this radius must never feed atan2 (hub singularity)
const WHEEL_MAX_STEP_RAD = 0.45;     // max rotation accepted from one pointermove event (~25.8°)
let wheelSteer = 0;        // -1..1 from the on-screen steering wheel
let wheelAngle = 0;        // radians accumulated while dragging the wheel (springs back to 0 on release)
let wheelAngleVel = 0;     // spring velocity for the speed-proportional self-centring
let dragLookId = null, lookLastX = 0, lookLastY = 0;

// ------------------------------------------------------------------ V4.2.2 2D bicycle model (handling physics)
const vd = v422CreateState();               // bicycle state (θ heading offset · r yaw rate · v lateral velocity · δ steer · roll/pitch)
let v422CurParams = null;                   // params for the current frame (car class · tuning · tyres · surface)
let v422LastParams = null;                  // last params handed to the step (for inspection / tests)
let v422UPrev = 0;                          // state.speed before the longitudinal update (→ a_long for weight transfer)
let v422LastRes = null;                     // last v422Step result
let v422LastImpacts = 0;
function v422Real() { return save.drivePhysics !== 'arcade'; }

const frame = {}, frameT = {}, frameW = {};
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpV3 = new THREE.Vector3();

// ------------------------------------------------------------------ helpers: distance / biome
function fmtDist(m) { return m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.floor(m) + ' m'; }
let toastTimer = 0;
function toast(text, dur = 1.5) {
  elToast.textContent = text;
  elToast.classList.remove('show'); void elToast.offsetWidth;
  elToast.classList.add('show');
}
function destS() { return DEST_FRAC[state.destIdx] * L; }
function remainToDest() { return (((destS() - state.s) % L) + L) % L; }
function biomeAtS(s) { return world.biomeAt(s); }
function currentBiomeIdx() { return state.biome; }

// ------------------------------------------------------------------ garage UI
const garageChips = {};
let carFilter = 'all';
let carFilterChips = [];
function fmtNum(n) { return Math.floor(n).toLocaleString('ko-KR'); }
function carPriceText(id) { const p = priceOfCar(id); return p.free ? '무료' : (p.diamonds ? ` 젬${p.diamonds}· 코인${fmtNum(p.coins)}` : ` 코인${fmtNum(p.coins)}`); }
function applyCarFilter() {
  for (const b of (garageChips.car || [])) b.style.display = (carFilter === 'all' || b.dataset.cat === carFilter) ? '' : 'none';
  for (const fb of carFilterChips) fb.classList.toggle('on', fb.dataset.cat === carFilter);
}
function buildGarageUI() {
  for (const spec of GARAGE_SPEC) {
    const sec = document.createElement('div'); sec.className = 'g-sec';
    const head = document.createElement('div'); head.className = 'g-head';
    head.innerHTML = `<b>${spec.label}</b><span>${spec.sub}</span>`;
    sec.appendChild(head);
    if (spec.key === 'car') {
      // V3.3 vehicle picker: 46 cars (911 GTS + 12 vinish realistic + 33 CC0 low-poly) with category filter chips
      const filt = document.createElement('div'); filt.className = 'g-opts g-car-filter'; filt.id = 'carFilter';
      carFilterChips = [];
      for (const cat of CAR_CATS) {
        const fb = document.createElement('button'); fb.className = 'g-chip cat-chip' + (cat.id === carFilter ? ' on' : ''); fb.dataset.cat = cat.id;
        fb.textContent = cat.name;
        fb.addEventListener('click', (e) => { e.stopPropagation(); carFilter = cat.id; applyCarFilter(); });
        filt.appendChild(fb); carFilterChips.push(fb);
      }
      sec.appendChild(filt);
      const opts = document.createElement('div'); opts.className = 'g-opts g-cars'; opts.id = 'carChips';
      garageChips.car = [];
      // V3.5: owned cars are listed first in the garage (locked shop cars follow in catalogue order)
      for (const c of [...CARS].sort((a, b) => (ownsCar(b.id) ? 1 : 0) - (ownsCar(a.id) ? 1 : 0))) {
        const owned = ownsCar(c.id);
        const bi = getBrandInfo(c.id);
        const b = document.createElement('button'); b.className = 'g-chip car-chip' + (owned ? '' : ' locked'); b.dataset.v = c.id; b.dataset.cat = c.cat;
        // V4.1.5: virtual brand emblem (DOMParser SVG node) + virtual brand display name — c.id stays the save key
        const em = createEmblemNode(c.id, { size: 22, className: 'car-emblem' });
        if (em) b.appendChild(em);
        const nmEl = document.createElement('span'); nmEl.className = 'car-name'; nmEl.textContent = bi.fullName; b.appendChild(nmEl);
        if (!owned) { const lt = document.createElement('span'); lt.className = 'g-lock-tag'; lt.textContent = carPriceText(c.id); b.appendChild(lt); }
        b.title = `${bi.brand} ${bi.modelName} · ${bi.segment} · ${bi.countryKo} · ${c.len.toFixed(2)}m${owned ? '' : ' · 상점에서 잠금 해제'}`;
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          if (!ownsCar(c.id)) { toast(`상점에서 잠금 해제 — ${bi.fullName}`, 1.4); openShop('cars'); return; }
          setGarageValue('car', c.id);
        });
        opts.appendChild(b); garageChips.car.push(b);
      }
      sec.appendChild(opts);
      const note = document.createElement('div'); note.className = 'g-car-note'; note.id = 'carNote'; sec.appendChild(note);
      applyCarFilter();
      elGarageBody.appendChild(sec);
      continue;
    }
    if (spec.key === 'plate') {
      const row = document.createElement('div'); row.className = 'g-plate-row';
      const inp = document.createElement('input');
      inp.id = 'plateInput'; inp.maxLength = 12; inp.placeholder = '번호판 문구 (예: 12가 3456)'; inp.value = garage.plate;
      inp.addEventListener('input', () => { if (!ownsPart('plate', 'custom')) return; setGarageValue('plate', inp.value); });
      row.appendChild(inp); sec.appendChild(row);
    } else {
      const opts = document.createElement('div'); opts.className = 'g-opts';
      garageChips[spec.key] = [];
      for (const opt of spec.list) {
        const owned = ownsPart(spec.key, opt.id);
        const b = document.createElement('button'); b.className = 'g-chip' + (owned ? '' : ' locked'); b.dataset.v = opt.id;
        let sw = '';
        if (spec.get(opt) !== null && typeof spec.get(opt) === 'number' && (spec.key === 'paint' || spec.key === 'caliper' || spec.key === 'wheel' || spec.key === 'drl' || spec.key === 'ambient')) {
          sw = `<span class="g-swatch" style="background:#${opt.hex.toString(16).padStart(6, '0')}"></span>`;
        }
        const pp = priceOfPart(spec.key, opt.id);
        b.innerHTML = sw + opt.name + (owned ? '' : `<span class="g-lock-tag">${pp.coins ? fmtNum(pp.coins) + ' 코인' : '상점'}</span>`);
        b.title = owned ? opt.name : `상점에서 잠금 해제 — ${opt.name}`;
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          if (!ownsPart(spec.key, opt.id)) { toast(`상점에서 구매 후 장착 — ${opt.name}`, 1.4); openShop('parts'); return; }
          setGarageValue(spec.key, opt.id);
        });
        opts.appendChild(b); garageChips[spec.key].push(b);
      }
      sec.appendChild(opts);
    }
    elGarageBody.appendChild(sec);
  }
  // V4.1.5: group-specific tuning section (own class — not .g-sec, so the legacy 14-section layout & nth-child tests stay intact)
  const tsec = document.createElement('div'); tsec.className = 'g-tune'; tsec.id = 'garageTuning';
  elGarageBody.appendChild(tsec);
  syncGarageUI();
}
// V4.1.5: group tuning section — slots & parts exclusive to the current car's group (supercar / muscle / luxury_sedan / suv_offroad / commercial_special)
function tuningModsText(p) {
  const L = { top: '최고속', accel: '가속', grip: '그립', weight: '무게', brake: '제동' };
  return Object.keys(L).map((k) => `${L[k]} ${describeMultiplierTuning(p.mods[k])}`).join(' · ');
}
function renderGarageTuning() {
  const host = $('garageTuning'); if (!host) return;
  while (host.firstChild) host.removeChild(host.firstChild);
  const carId = garage.car;
  const prof = getTuningProfile(carId);
  const ts = tuningStatsFor(carId);
  const eff = ts.stats.effective;
  const equipped = ts.valid;
  const head = document.createElement('div'); head.className = 'g-head';
  const hb = document.createElement('b'); hb.textContent = '차급별 맞춤 튜닝';
  const hs = document.createElement('span'); hs.textContent = `${prof.nameEn || prof.name} · ${prof.parts.length} PARTS`;
  head.appendChild(hb); head.appendChild(hs); host.appendChild(head);
  const desc = document.createElement('div'); desc.className = 'g-tune-desc';
  desc.textContent = `${prof.name} — ${prof.desc}`;
  host.appendChild(desc);
  const sum = document.createElement('div'); sum.className = 'g-tune-sum'; sum.id = 'tuningSummary';
  sum.textContent = `장착 ${equipped.length}/${prof.slots.length} · 최종 배수 최고속 ×${eff.top.toFixed(3)} · 가속 ×${eff.accel.toFixed(3)} · 그립 ×${eff.grip.toFixed(3)} · 무게 ×${eff.weight.toFixed(3)} · 제동 ×${eff.brake.toFixed(3)}${ts.stats.clamped.length ? ' · 상한 적용: ' + ts.stats.clamped.join(', ') : ''}`;
  host.appendChild(sum);
  for (const slot of prof.slots) {
    const parts = prof.parts.filter((p) => p.slot === slot);
    const row = document.createElement('div'); row.className = 'g-tune-slot'; row.dataset.slot = slot;
    const lbl = document.createElement('div'); lbl.className = 'g-tune-slot-name'; lbl.textContent = TUNING_SLOT_NAMES[slot] || slot;
    row.appendChild(lbl);
    const wrap = document.createElement('div'); wrap.className = 'g-opts g-tune-chips';
    for (const p of parts) {
      const owned = !!(save.tuningOwned && save.tuningOwned[p.id] === true);
      const on = equipped.includes(p.id);
      const b = document.createElement('button');
      b.className = 'g-chip g-tchip' + (on ? ' on' : '') + (owned ? '' : ' locked');
      b.dataset.part = p.id; b.dataset.slot = slot; b.dataset.tier = String(p.tier);
      const nm = document.createElement('span'); nm.className = 't-name'; nm.textContent = p.name; b.appendChild(nm);
      if (!owned) {
        const pr = tuningPriceOfPart(p); const tag = document.createElement('span'); tag.className = 'g-lock-tag';
        tag.textContent = pr.coins ? fmtNum(pr.coins) + ' 코인' : (pr.diamonds ? '젬 ' + pr.diamonds : '상점'); b.appendChild(tag);
      } else {
        const tg = document.createElement('span'); tg.className = 't-tier'; tg.textContent = 'T' + p.tier; b.appendChild(tg);
      }
      b.title = `${p.name} — ${p.desc} · ${p.effect} · ${tuningModsText(p)}${owned ? (on ? ' · 클릭: 해제' : ' · 클릭: 장착') : ' · 클릭: 구매 후 장착'}`;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!owned) { const r = buyTuningPart(p.id, { carId }); if (r && r.ok) toast(`구매 완료 · ${p.name} 장착`, 1.5); }
        else equipTuningPart(p.id, carId);
      });
      wrap.appendChild(b);
    }
    row.appendChild(wrap);
    host.appendChild(row);
  }
}
function syncGarageUI() {
  for (const k of Object.keys(garageChips)) for (const b of garageChips[k]) b.classList.toggle('on', b.dataset.v === garage[k]);
  const inp = $('plateInput'); if (inp && inp.value !== garage.plate) inp.value = garage.plate;
  const note = $('carNote');
  if (note) {
    const sp = findCar(garage.car);
    const bi = getBrandInfo(sp.id); const ps = getProfileSummary(sp.id);
    const ts = tuningStatsFor(sp.id).stats.effective;
    const ph = applyTuningToPhysics(sp.physics, tuningStatsFor(sp.id).stats);
    note.textContent = `${bi.fullName} · ${bi.countryKo} · 길이 ${sp.len.toFixed(2)} m · 최고속 ×${ph.top.toFixed(3)} · 가속 ×${ph.accel.toFixed(3)} · 조향 ×${ph.steer.toFixed(3)} · 롤 ×${ph.roll.toFixed(3)} · 제동 ×${ph.brake.toFixed(3)} · 배기음 ${ps.name} · 튜닝 최고속×${ts.top.toFixed(3)} 가속×${ts.accel.toFixed(3)} 그립×${ts.grip.toFixed(3)} 무게×${ts.weight.toFixed(3)} 제동×${ts.brake.toFixed(3)}${loadedGlb[sp.source.replace(/^car:/, '')] || sp.source !== 'car:' ? '' : ' · 첫 선택 시 로드'}`;
  }
  syncGarageLocks();
}
// V3.5: lock badges + disabled plate input follow the owned cars / parts in save
function syncGarageLocks() {
  for (const c of CARS) {
    const b = (garageChips.car || []).find((x) => x.dataset.v === c.id); if (!b) continue;
    const owned = ownsCar(c.id);
    b.classList.toggle('locked', !owned);
    const nm = b.querySelector('.car-name'); if (nm) nm.textContent = getBrandInfo(c.id).fullName;
    let tag = b.querySelector('.g-lock-tag');
    if (!owned) { if (!tag) { tag = document.createElement('span'); tag.className = 'g-lock-tag'; b.appendChild(tag); } tag.textContent = carPriceText(c.id); }
    else if (tag) tag.remove();
  }
  for (const spec of GARAGE_SPEC) {
    if (spec.key === 'car' || spec.key === 'plate' || !spec.list) continue;
    for (const b of (garageChips[spec.key] || [])) {
      const owned = ownsPart(spec.key, b.dataset.v);
      b.classList.toggle('locked', !owned);
      let tag = b.querySelector('.g-lock-tag');
      if (!owned) {
        if (!tag) { tag = document.createElement('span'); tag.className = 'g-lock-tag'; b.appendChild(tag); }
        const pp = priceOfPart(spec.key, b.dataset.v); tag.textContent = '' + (pp.coins ? fmtNum(pp.coins) + ' 코인' : '상점');
      } else if (tag) tag.remove();
    }
  }
  const inp = $('plateInput');
  if (inp) {
    const okP = ownsPart('plate', 'custom');
    inp.disabled = !okP;
    inp.placeholder = okP ? '번호판 문구 (예: 12가 3456)' : '상점에서 해금 — 커스텀 번호판 (100 코인)';
  }
  const cnt = $('garageOwned'); if (cnt) cnt.textContent = `보유 차량 ${save.ownedCars.length} / ${CARS.length}대`;
  renderGarageTuning();
}
function setGarageValue(key, val) {
  if (key === 'car') {
    if (val === state.carId && garage.car === val) return;
    garage.car = val; saveGarage(); syncGarageUI();
    selectCar(val);
    return;
  }
  garage[key] = val;
  if (key === 'plate' && save.v47 && save.v47.plates && save.v47.plates.equipped) { save.v47.plates.equipped = null; try { v47Plate.save.equipped = null; } catch (e) { /* */ } persist(); try { v47AfterPlateChange(); } catch (e) { /* */ } }
  car.applyGarage({ [key]: val });
  saveGarage();
  syncGarageUI();
}
function setGarageAll(obj) { Object.assign(garage, obj); car.applyGarage(garage); saveGarage(); syncGarageUI(); }
function resetGarage() {
  const cur = garage.car;
  // V3.5: reset tuning to the defaults. When the flagship 911 is owned, the legacy V3.3 default
  // (911 + full showroom tuning) is restored exactly as before; otherwise the fitted car is kept and
  // every category returns to its free stock option.
  const legacy = ownsCar('911');
  const next = { ...(legacy ? GARAGE_DEFAULT : FREE_DEFAULT), car: cur };
  for (const k of Object.keys(garage)) delete garage[k];
  Object.assign(garage, next);
  if (legacy && cur !== '911') selectCar('911', { silent: true });
  else car.applyGarage(garage);
  saveGarage(); syncGarageUI();
}
buildGarageUI();

elGarageBtn.addEventListener('click', (e) => { e.stopPropagation(); setMenuOpen(false); elGaragePanel.classList.toggle('open'); if (elGaragePanel.classList.contains('open')) { elShopPanel.classList.remove('open'); elJobsPanel.classList.remove('open'); syncGarageLocks(); } });
elGarageClose.addEventListener('click', (e) => { e.stopPropagation(); elGaragePanel.classList.remove('open'); });
elGaragePanel.addEventListener('pointerdown', (e) => e.stopPropagation());
if (elGarageToShop) elGarageToShop.addEventListener('click', (e) => { e.stopPropagation(); openShop('cars'); });

// ------------------------------------------------------------------ nav UI (dest chips)
const destChips = [];
BIOMES.forEach((b, i) => {
  const chip = document.createElement('button');
  chip.className = 'dest-chip'; chip.dataset.i = i;
  chip.textContent = b.short;
  chip.addEventListener('click', (e) => { e.stopPropagation(); setDestIdx(i); });
  elNavDests.appendChild(chip); destChips.push(chip);
});
function setDestIdx(i) { state.destIdx = ((i % BIOMES.length) + BIOMES.length) % BIOMES.length; destChips.forEach((c, k) => c.classList.toggle('on', k === state.destIdx)); }
setDestIdx(state.destIdx);

function setAutoProfile(p) {
  state.autoProfile = p === 'SPORT' ? 'SPORT' : 'NORMAL';
  elNavNormal.classList.toggle('on', state.autoProfile === 'NORMAL');
  elNavSport.classList.toggle('on', state.autoProfile === 'SPORT');
}
elNavNormal.addEventListener('click', (e) => { e.stopPropagation(); setAutoProfile('NORMAL'); toast('AUTO · NORMAL — 안전거리 유지'); });
elNavSport.addEventListener('click', (e) => { e.stopPropagation(); setAutoProfile('SPORT'); toast('AUTO · SPORT — 추월 모드'); });
elNav.addEventListener('pointerdown', (e) => e.stopPropagation());
// V4.1: FSD vector view toggle
if (elFsdViewBtn) elFsdViewBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  state.fsd.vectorOn = fsd.setVector(!state.fsd.vectorOn);
  elFsdViewBtn.classList.toggle('on', state.fsd.vectorOn);
  document.body.classList.toggle('fsd-vector', state.fsd.vectorOn);
  toast(state.fsd.vectorOn ? 'FSD 벡터 뷰 ON' : 'FSD 벡터 뷰 OFF', 1.0);
  audio.click(520);
});
function updateFsd(dt) {
  const on = state.auto && state.appMode === 'drive' && state.mode === 'playing';
  fsd.update(dt, {
    on, profile: state.autoProfile, s: state.s, lat: state.lat, speed: state.speed, autoLane: state.autoLane,
    blink: state.autoBlink, time: state.time, braking: state.braking, signalHold: !!state.fsdSignalHold, curveK: state.curvK || 0,
    trafficPool, policePool: policePool.filter(Boolean), npcList: npcCrew.list, trafficLights: world.trafficLights, speedCameras: world.speedCameras,
    walk: state.appMode !== 'drive', interior: state.appMode === 'interior',
    canvas2d: fsdCtx, vw: elFsdCanvas ? elFsdCanvas.width : 0, vh: elFsdCanvas ? elFsdCanvas.height : 0,
  });
  if (elFsdHud) elFsdHud.classList.toggle('open', on);
  if (on) {
    const st = fsd.state;
    if (elFsdState.textContent !== st.status) elFsdState.textContent = st.status;
    elFsdState.className = st.status === '신호 대기' ? 'red' : st.status === '감속 중' ? 'amber' : st.status === '추월 중' ? 'blue' : '';
    const lead = st.leadLabel || '앞차 없음';
    if (elFsdLead.textContent !== lead) elFsdLead.textContent = lead;
  }
  if (elFsdCanvas) elFsdCanvas.classList.toggle('open', !!(state.fsd.vectorOn && on));
  document.body.classList.toggle('fsd-vector', !!(state.fsd.vectorOn && on));
}

function setAuto(on) {
  if (state.appMode !== 'drive') return;
  on = !!on;
  if (state.auto === on) return;
  state.auto = on;
  if (on) {
    if (state.gear !== 'D') state.gear = 'D';
    let bi = 0, bd = 1e9;
    for (let i = 0; i < 3; i++) { const d = Math.abs(LANES[i] - state.lat); if (d < bd) { bd = d; bi = i; } }
    state.autoLane = bi;
    toast(`AUTO-DRIVE · ${state.autoProfile}`);
  } else {
    toast('MANUAL — 직접 운전');
    state.gear = 'D';
  }
  audio.click(on ? 520 : 360);
  refreshModeUI();
}
elAutoBtn.addEventListener('click', (e) => { e.stopPropagation(); setAuto(!state.auto); });

function refreshModeUI() {
  const walk = state.appMode === 'walk';
  const auto = state.auto && !walk;
  elNav.classList.toggle('open', auto);
  document.body.classList.toggle('auto-mode', auto);
  document.body.classList.toggle('walk-mode', walk);
  if (auto && elEnvPanel) elEnvPanel.classList.remove('open');
  elDriveManual.classList.toggle('hidden', auto || walk);
  elDriveHud.style.opacity = (auto || walk) ? '0' : '1';
  elDriveHud.style.visibility = (auto || walk) ? 'hidden' : 'visible';
  elWalkUI.classList.toggle('open', walk);
  elAutoBtn.classList.toggle('on', auto);
  elAutoBtnTxt.textContent = auto ? 'AUTO ON' : 'AUTO';
  elAutoBtn.style.display = walk ? 'none' : '';
  elCamBtn.style.display = walk ? 'none' : '';
  elGearBar.querySelectorAll('.gear-btn').forEach((b) => b.classList.toggle('on', b.dataset.g === state.gear));
  elNavNormal.classList.toggle('on', state.autoProfile === 'NORMAL');
  elNavSport.classList.toggle('on', state.autoProfile === 'SPORT');
  if (walk || state.appMode === 'interior') { elNearbyBtn.classList.remove('open'); nearBuilding = null; }
  // V3.4: EXIT is always tappable — dimmed (not disabled) while moving / not in drive mode
  elExitBtn.disabled = false;
  elExitBtn.classList.toggle('dim', !canExit());
}

// ------------------------------------------------------------------ cameras
const CAM_ORDER = ['chase', 'cockpit', 'hood', 'cinematic'];
const CAM_NAMES = { chase: '추격', cockpit: '운전석', hood: '보닛', cinematic: '시네마', drone: '드론', passenger: '조수석' };
// V3.3: cockpit / hood eye positions come from car.cameraRig (per-car: 911 constants, vinish cars derived
// from the model's steering wheel + roof height).
function setCamera(m) {
  // V4.3: 'drone' (spectator drone) and 'passenger' (조수석) are extra camera modes on top of the 4 driving cameras
  if (!CAM_ORDER.includes(m) && m !== 'drone' && m !== 'passenger') return;
  if (m === 'drone') { droneEnter(); return; }
  if (state.cameraMode === 'drone') droneExit(false);
  if (state.passenger.mode && m !== 'passenger') passengerExit(false);
  if (m === 'passenger') { state.cameraMode = m; elCamTxt.textContent = CAM_NAMES[m]; car.setCockpitGlass(false); snapCamera(); return; }
  state.cameraMode = m;
  elCamTxt.textContent = CAM_NAMES[m];
  car.setCockpitGlass(m === 'cockpit');
  document.body.classList.toggle('cam-cockpit', m === 'cockpit' || m === 'hood');
  snapCamera();
}
function cycleCamera() { const i = CAM_ORDER.indexOf(state.cameraMode); setCamera(CAM_ORDER[(i + 1) % CAM_ORDER.length]); }
elCamBtn.addEventListener('click', (e) => { e.stopPropagation(); cycleCamera(); });

const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
let camInit = false;
function carWorldPos(f, lat, out) { out.set(f.px + f.rx * lat, 0.015, f.pz + f.rz * lat); return out; }
function desiredCamera(f, outPos, outLook) {
  const cx = f.px + f.rx * state.lat, cz = f.pz + f.rz * state.lat;
  const ty = inje.active ? (f.y || 0) : 0;    // V4.2.0: ride the Inje elevation (90.42 m)
  if (CAM_OVERRIDE === 'closeup') {
    outPos.set(cx - f.tx * 4.75 - f.rx * 2.85, ty + 1.16, cz - f.tz * 4.75 - f.rz * 2.85);
    outLook.set(cx - f.tx * 0.30 - f.rx * 0.05, ty + 0.52, cz - f.tz * 0.30 - f.rz * 0.05);
    return;
  }
  if (CAM_OVERRIDE === 'front') {
    outPos.set(cx + f.tx * 4.4 + f.rx * 1.5, ty + 1.18, cz + f.tz * 4.4 + f.rz * 1.5);
    outLook.set(cx, ty + 0.55, cz);
    return;
  }
  if (CAM_OVERRIDE === 'rear') {
    outPos.set(cx - f.tx * 4.35 - f.rx * 1.35, ty + 1.02, cz - f.tz * 4.35 - f.rz * 1.35);
    outLook.set(cx - f.tx * 0.1, ty + 0.62, cz - f.tz * 0.1);
    return;
  }
  const portrait = camera.aspect < 0.82;
  // V4.1.6: long rigs (> 6 m: aerial-ladder fire truck 11 m, box truck 8 m, bus 12.4 m, semi 20 m) keep the chase camera
  // behind their own tail instead of burying it inside the rear body. For every car <= 6 m (911 4.42 … sedan 5.01)
  // longAdd is 0, so the legacy 6.2 m / 2.62 m / 9.1 m framing is byte-identical.
  const longAdd = Math.max(0, ((car && car.spec ? car.spec.len : 4.5) * 0.5) - 3.0);
  // V4.4 mobile portrait: pull the chase camera back slightly so the compact bottom HUD never covers the car
  const dist = (portrait ? (window.innerWidth <= 600 ? 7.2 : 6.4) : 6.2) + longAdd * 1.15;
  const height = (portrait ? (window.innerWidth <= 600 ? 3.1 : 2.75) : 2.62) + longAdd * 0.42;
  const lookAhead = (portrait ? 9.6 : 9.1) + longAdd * 1.3;
  outPos.set(cx - f.tx * dist, ty + height, cz - f.tz * dist);
  outLook.set(cx + f.tx * lookAhead, ty + (portrait ? 0.72 : 1.15) + longAdd * 0.30, cz + f.tz * lookAhead);
}
function snapCamera() {
  const f = track.sample(state.s, frame);
  desiredCamera(f, camPos, camLook);
  camera.position.copy(camPos); camLookAt(camLook); camInit = true;
}

function updateCamera(dt, f) {
  const portrait = camera.aspect < 0.82;
  let fovT = 58;
  // V4.1.4: aspect-aware cockpit FOV — 82° on wide screens, up to 88° on narrow/portrait screens so the sides
  // of the cabin are not cropped; applied every frame (V4.1.3 computed fovT but never wrote it to the camera).
  const aspectF = Math.max(0, Math.min(1, (1.35 - camera.aspect) / 0.55));
  const mode = CAM_OVERRIDE && CAM_OVERRIDE !== 'chase' ? CAM_OVERRIDE : state.cameraMode;
  if (mode === 'drone') {
    // V4.3 spectator drone: camera sits at the drone's absolute coords (render pos = pos − floating origin)
    v43Drone.applyCamera(camera, w30Origin, camLookAt);
    camera.near = 0.25;
    fovT = 62;
    camera.fov += (fovT - camera.fov) * Math.min(1, dt * 5);
    camera.updateProjectionMatrix();
    camPos.copy(camera.position);
    camLook.set(v43Drone._st.x + v43Drone.info().fwd[0] * 10, v43Drone._st.y + v43Drone.info().fwd[1] * 10, v43Drone._st.z + v43Drone.info().fwd[2] * 10);
    return;
  }
  if (mode === 'passenger') { updatePassengerCamera(dt, f); return; }
  const near = (mode === 'cockpit' || mode === 'hood') ? 0.06 : 0.25;
  if (Math.abs(camera.near - near) > 1e-4) { camera.near = near; camera.updateProjectionMatrix(); }

  if (mode === 'cockpit' || mode === 'hood') {
    const rig = car.cameraRig;
    const local = (mode === 'cockpit' ? rig.cockpit : rig.hood).clone();
    // pitch kick & shake
    const kick = state.camKick * (mode === 'cockpit' ? 0.016 : 0.012);
    local.y += car.body.position.y + kick * 0.25;
    tmpV.copy(local); car.group.localToWorld(tmpV); // V4.2.1: localToWorld returns render space (world − origin) → back to the absolute frame
    tmpV.x += w30Origin.ox; tmpV.z += w30Origin.oz;
    camera.position.copy(tmpV);
    if (state.shake > 0.001) {
      const s = state.shake * 0.10;
      camera.position.x += (Math.random() - 0.5) * s; camera.position.y += (Math.random() - 0.5) * s * 0.7; camera.position.z += (Math.random() - 0.5) * s;
    }
    // look direction = car forward (+steer look-in, + pitch kick)
    const yaw = f.yaw + state.steerVis * (mode === 'cockpit' ? -0.11 : -0.05) * (state.speed > 2 ? 1 : 0);
    const pitch = (mode === 'cockpit' ? rig.cockpitPitch : rig.hoodPitch) - kick * 2.0 - (state.camKick > 0.01 ? state.camKick * 0.01 : 0);
    const dx = -Math.sin(yaw) * Math.cos(pitch), dz = -Math.cos(yaw) * Math.cos(pitch), dy = Math.sin(pitch);
    camLookAt(camera.position.x + dx * 10, camera.position.y + dy * 10, camera.position.z + dz * 10);
    camera.rotation.z += car.body.rotation.z * 0.25;
    fovT = (mode === 'cockpit' ? 82 + aspectF * 6 : 70 + aspectF * 4) + Math.min(1, state.speed / 90) * 3;
    camera.fov += (fovT - camera.fov) * Math.min(1, dt * 6);
    camera.updateProjectionMatrix();
    camPos.copy(camera.position); camLook.set(camera.position.x + dx * 10, camera.position.y + dy * 10, camera.position.z + dz * 10);
    camera.updateMatrixWorld();
    return;
  }

  if (mode === 'cinematic') {
    const cx = f.px + f.rx * state.lat, cz = f.pz + f.rz * state.lat;
    const t = state.time;
    const ang = t * 0.21 + 0.4;
    const radius = 7.4 + Math.sin(t * 0.13) * 1.7;
    const h = 1.25 + Math.sin(t * 0.17 + 0.7) * 0.7 + Math.sin(t * 0.41) * 0.12;
    const yaw = f.yaw;
    const ox = Math.sin(ang) * radius, oz = Math.cos(ang) * radius;
    const tyC = inje.active ? (f.y || 0) : 0;
    tmpV.set(cx + ox * Math.cos(yaw) + oz * Math.sin(yaw), tyC + h, cz - ox * Math.sin(yaw) + oz * Math.cos(yaw));
    tmpV2.set(cx, tyC + 0.62, cz);
    const k = camInit ? 1 - Math.exp(-dt * 1.8) : 1;
    camPos.lerp(tmpV, k); camLook.lerp(tmpV2, k);
    fovT = 40 + Math.min(1, state.speed / 90) * 5;
    camera.fov += (fovT - camera.fov) * Math.min(1, dt * 3);
    camera.position.copy(camPos);
    camLookAt(camLook);
    camera.updateMatrixWorld();
    return;
  }

  // chase (or closeup override)
  const dispP = tmpV, dispL = tmpV2;
  desiredCamera(f, dispP, dispL);
  const k = CAM_OVERRIDE ? 1 : 1 - Math.exp(-dt * 9);
  camPos.lerp(dispP, k); camLook.lerp(dispL, k);
  const speedNorm = Math.min(1, state.speed / 90);
  if (CAM_OVERRIDE === 'closeup') fovT = 36; else if (CAM_OVERRIDE === 'front' || CAM_OVERRIDE === 'rear') fovT = 38;
  else fovT = (portrait ? 62 : 58) + speedNorm * 7 + (state.nitroActive ? 7 : 0) + state.fovKick * 6;
  camera.fov += (fovT - camera.fov) * Math.min(1, dt * 5);
  camera.position.copy(camPos);
  camera.position.y -= state.camKick * (CAM_OVERRIDE ? 0 : 0.05);
  if (state.shake > 0.001 && !CAM_OVERRIDE) {
    const s = state.shake * 0.32;
    camera.position.x += (Math.random() - 0.5) * s;
    camera.position.y += (Math.random() - 0.5) * s * 0.7;
    camera.position.z += (Math.random() - 0.5) * s;
  }
  camLookAt(camLook.x + (Math.random() - 0.5) * state.shake * 0.5, camLook.y + (Math.random() - 0.5) * state.shake * 0.4 - state.camKick * 0.10, camLook.z);
  camera.updateMatrixWorld();
}

// walk camera — V4.1: default third-person chase behind the rigged character; C toggles first-person
const frameWC = {};
function toggleWalkCam() {
  state.walkCam = state.walkCam === 'first' ? 'third' : 'first';
  if (playerChar) playerChar.group.visible = state.walkCam !== 'first' && state.appMode !== 'drive';
  if (elWalkCamBtn) elWalkCamBtn.textContent = state.walkCam === 'first' ? '시점 1인칭' : '시점 3인칭';
  toast(state.walkCam === 'first' ? '도보 시점 — 1인칭' : '도보 시점 — 3인칭 캐릭터', 1.0);
  audio.click(480);
  return state.walkCam;
}
function updateWalkCamera(dt) {
  const w = state.walk;
  const lim = world.walkLimits(w.s);
  w.lat = clamp(w.lat, lim.min, lim.max);
  const gy = world.groundY(w.s, w.lat);
  const f = track.sample(w.s, frameW);
  const bob = Math.sin(w.bob) * 0.035;
  const px = f.px + f.rx * w.lat, pz = f.pz + f.rz * w.lat;
  const cp = Math.cos(w.pitch), spch = Math.sin(w.pitch);
  const lx = -Math.sin(w.yaw) * cp, lz = -Math.cos(w.yaw) * cp, ly = spch;
  // ---- character placement + Idle/Walk/Run cross-fade
  if (playerChar && dt > 0) {
    const ms = w.moveSpeed || 0, moving = ms > 0.1;
    // V4.5: the avatar group is a direct child of `scene` (not worldRoot), while px/pz are floating-origin track
    // coordinates → convert to rendered world coordinates so the on-foot character stands where the camera looks.
    // V4.5.1: the CC0 base is grounded by its own root.y (−minY ≈ +2.1 mm), so the group sits exactly on the ground
    playerChar.group.position.set(px - w30Origin.ox, gy, pz - w30Origin.oz);
    let faceYaw = moving && w.moveYaw != null ? w.moveYaw : w.yaw + Math.PI;
    if (charPreviewOn && !moving) { charSpin += dt * 0.5; faceYaw = w.yaw + charSpin; }   // character panel preview: face the camera, slow turntable
    let dy = faceYaw - playerChar.group.rotation.y; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
    playerChar.group.rotation.y += dy * Math.min(1, dt * 14);
    playerChar.setMode(moving ? (ms > 2.4 ? 'run' : 'walk') : 'idle');
    // V4.5.1: CC clip natural speeds walk 1.30 m/s · run 2.91 m/s — timeScale keeps the feet from sliding
    if (playerChar.actions.walk) playerChar.actions.walk.timeScale = clamp(ms / 1.30, 0.85, 1.5);
    if (playerChar.actions.run) playerChar.actions.run.timeScale = clamp(ms / 2.91, 0.85, 1.5);
    playerChar.group.visible = state.walkCam !== 'first';
    playerChar.update(dt);
  }
  camera.near = 0.08; camera.fov = 68;
  camera.updateProjectionMatrix();
  if (state.walkCam === 'first') {
    camera.position.set(px, gy + 1.57 + bob, pz);   // V4.5.1: eye height of the 1.676 m CC0 character
    camLookAt(camera.position.x + lx * 10, camera.position.y + ly * 10, camera.position.z + lz * 10);
    camera.updateMatrixWorld();
    w.eyeY = camera.position.y; w.camDist = 0;
    return;
  }
  // third-person chase behind the character — pulled in when a wall / prop / building is in the way
  const fwdS = lx * f.tx + lz * f.tz, fwdL = lx * f.rx + lz * f.rz;
  let dist = 3.9;
  for (let d = 0.5; d <= 3.9; d += 0.3) {
    const cs = w.s - fwdS * d, clat = w.lat - fwdL * d;
    const cl = world.walkLimits(((cs % L) + L) % L);
    if (clat < cl.min + 0.2 || clat > cl.max - 0.2) break;
    if (world.collide(cs, clat, 0.22, 0.22)) break;
    dist = d;
  }
  const camS = w.s - fwdS * dist, camLat = w.lat - fwdL * dist;
  const cf = track.sample(camS, frameWC);
  const camGy = world.groundY(camS, camLat);
  const camY = Math.max(camGy + 0.5, gy + 1.95 + spch * 1.7 + bob * 0.4);
  camera.position.set(cf.px + cf.rx * camLat, camY, cf.pz + cf.rz * camLat);
  camLookAt(px + lx * 4, gy + 1.35 + (spch > 0 ? spch * 2.2 : 0), pz + lz * 4);
  camera.updateMatrixWorld();
  w.eyeY = camera.position.y; w.camDist = dist;
}

// ------------------------------------------------------------------ exit / enter
// V3.4 one-tap exit: stopped or crawling (< 1.2 m/s) → the tap itself engages P and gets you out;
// moving faster → a clear toast explains what to do (the button is never disabled/hidden from taps).
const EXIT_MAX_SPEED = 1.2;
function canExit() { return state.appMode === 'drive' && state.mode === 'playing' && Math.abs(state.speed) < EXIT_MAX_SPEED; }
function exitCar() {
  if (state.appMode !== 'drive' || state.mode !== 'playing') return false;
  if (Math.abs(state.speed) >= EXIT_MAX_SPEED) {
    toast('정차 후 하차할 수 있어요 (브레이크로 멈춘 뒤 눌러 주세요)');
    return false;
  }
  if (state.gear !== 'P') {
    state.gear = 'P'; state.auto = false;
    elGearBadge.textContent = 'P';
    elGearBar.querySelectorAll('.gear-btn').forEach((b) => b.classList.toggle('on', b.dataset.g === 'P'));
  }
  state.speed = 0; state.latVel = 0;
  state.appMode = 'walk';
  const w = state.walk;
  w.s = state.s + 0.6;
  w.lat = clamp(state.lat - 1.9, -5.2, 5.2);
  w.moveSpeed = 0; w.moveYaw = null;
  if (playerChar) { playerChar.group.visible = state.walkCam !== 'first'; playerChar.setMode('idle'); playerChar.update(0.016); }
  const f = track.sample(w.s, frameW);
  const wpx = f.px + f.rx * w.lat, wpz = f.pz + f.rz * w.lat;
  const cf = track.sample(state.s, frame);
  const cpx = cf.px + cf.rx * state.lat, cpz = cf.pz + cf.rz * state.lat;
  w.yaw = Math.atan2(-(cpx - wpx), -(cpz - wpz));
  w.pitch = -0.05; w.bob = 0;
  audio.click(420);
  refreshModeUI();
  updateWalkCamera(0.016);
  toast('도보 모드 — 3인칭 캐릭터로 걸어 보세요 (C 시점 전환)');
  return true;
}
function enterCar() {
  if (state.appMode !== 'walk') return false;
  if (state.walk.carDist > 5.0) { toast('차량에 더 가까이 가세요'); return false; }
  if (playerChar) { playerChar.group.visible = false; playerChar.setMode('idle'); }
  state.walk.moveSpeed = 0; state.walk.moveYaw = null;
  state.appMode = 'drive';
  state.cameraMode = state.cameraMode === 'cinematic' ? 'chase' : state.cameraMode;
  snapCamera();
  audio.click(300);
  refreshModeUI();
  toast('탑승 — P 기어 · D 로 출발');
  return true;
}
elExitBtn.addEventListener('click', (e) => { e.stopPropagation(); exitCar(); });
elEnterBtn.addEventListener('click', (e) => { e.stopPropagation(); enterCar(); });

// ------------------------------------------------------------------ gear
function setGear(g) {
  if (state.appMode !== 'drive') return;
  if (state.auto && g !== 'D') { toast('오토 모드에서는 D 고정'); return; }
  if (g === 'P') {
    if (Math.abs(state.speed) > 6) { toast('브레이크로 정차 후 P'); return; }
    state.gear = 'P';
  } else if (g === 'R') {
    if (Math.abs(state.speed) > 3) { toast('정차 후 R'); return; }
    state.gear = 'R';
  } else if (g === 'D') {
    state.gear = 'D';
  }
  elGearBar.querySelectorAll('.gear-btn').forEach((b) => b.classList.toggle('on', b.dataset.g === state.gear));
  elGearBadge.textContent = state.gear;
  elExitBtn.disabled = false;
  elExitBtn.classList.toggle('dim', !canExit());
}
elGearBar.querySelectorAll('.gear-btn').forEach((b) => {
  b.addEventListener('click', (e) => { e.stopPropagation(); setGear(b.dataset.g); });
});

// ------------------------------------------------------------------ game reset / start
function resetGame() {
  // V4.4: clear pursuit heat / patrol cars / rest-zone state before the reset
  try { if (v44) v44ResetGame(); } catch (e) { /* */ }
  // V4.5: leave the showroom / winding course, retract the camp, reset fatigue
  try { if (v45) v45ResetGame(); } catch (e) { /* */ }
  // V4.8: leave yacht cruise / helicopter flight before the state reset
  try { if (typeof v48ResetModes === 'function') v48ResetModes(); } catch (e) { /* */ }
  // V4.9: leave the private island visit before the state reset
  try { if (typeof v49ResetModes === 'function') v49ResetModes(); } catch (e) { /* */ }
  // V4.3: close car meet / passenger / drone / body panels before the state reset
  try { if (state.meet && state.meet.active) v43ExitMeet(''); } catch (e) { /* */ }
  try { if (state.passenger && state.passenger.mode) v43PassengerExit(false); } catch (e) { /* */ }
  try { if (state.droneOn || state.cameraMode === 'drone') droneExit(false); } catch (e) { /* */ }
  if (state.meet) { state.meet.rev = false; state.meet.revPhase = 0; state.meet.prevRevRpm = 0; state.meet.antilagT = 0; state.meet.remote = {}; }
  if (state.panels) { state.panels.hood = 0; state.panels.trunk = 0; state.panels.doorL = 0; state.panels.doorR = 0; }
  if (state.passenger) { state.passenger.lookYaw = 0; state.passenger.lookPitch = 0; state.passenger.incoming = []; state.passenger.onboard = []; }
  if (typeof v43BuildPanels === 'function' && car) { try { v43BuildPanels(car); } catch (e) { /* */ } }
  state.s = 0; state.lat = 0; state.latVel = 0; state.speed = 0; state.steer = 0; state.steerVis = 0;
  v422ResetState(vd);   // V4.2.2: clear the bicycle state (θ · r · v · δ · roll/pitch)
  wheelAngle = 0; wheelAngleVel = 0; wheelSteer = 0; wheelDragId = null;
  state.nitro = 1; state.nitroActive = false; state.shake = 0; state.fovKick = 0; state.camKick = 0;
  state.gear = 'P'; state.gearIdx = 1; state.rpm = 0.12; state.shiftCut = 0;
  state.dist = 0; state.lap = 0; state.auto = false; state.appMode = 'drive'; state.hitCd = 0;
  state.signalL = false; state.signalR = false; state.autoBlink = 0; state.autoBlinkT = 0; state.blinkPhase = 0; state.lastCollide = null;
  state.hazard = false; if (elHazardBtn) elHazardBtn.classList.remove('on');
  // V3.6 reset
  if (state.appMode === 'interior') closeInterior();
  state.wanted = 0; state.fine = 0; state.wantedEscape = 0; state.lastCrime = null; state.wrongWayT = 0; state.lastWrongWay = -99;
  state.health = 100; state.fuel = 100; state.smoke = false; state.limping = false; state.lowFuel = false; state.topSpeedKmh = 0;
  if (state.fuelTank) v420SetFuelTankPct(100);
  // V4.6: a fresh game start / reset also releases any latched breakdown (hull · fuel · overheat) and hides its HUD / safety triangle
  if (v46State && v46State.bd) {
    const _bd = v46State.bd; _bd.active = false; _bd.reason = null; _bd.call = null; _bd.sinceT = 0; _bd.engineTemp = 0; _bd.hazardsOn = false; _bd.triangle = false;
    if (v46State.tri) v46State.tri.visible = false;
    if (elV46TowHud) elV46TowHud.classList.remove('open');
  }
  state.autoTimePhase = 0; state.signalLast = null; state.tollLast = null; state.camLast = null; state.camBest = {};
  state.timeOfDay = 'day'; state.walkCam = 'third'; state.walk.moveSpeed = 0; state.walk.moveYaw = null;
  if (playerChar) { playerChar.group.visible = false; playerChar.setMode('idle'); }
  if (elWalkCamBtn) elWalkCamBtn.textContent = '시점 3인칭';
  state.prevS = state.s; clearPolice(); clearSkids(); radioEnvLast = { out: -1, dist: -1 }; updateWantedUI(); closePhone(); closeProperties();
  if (state.photo.on) togglePhoto(false);
  if (jobCtx.active) clearJob();
  car.setBlinkers(false, false);
  state.shiftsUp = 0; state.shiftsDown = 0; state.lastShift = null; state.flamesEmitted = 0; state.gearMaxSeen = 1; state.shiftCd = 0;
  state.cameraMode = 'chase'; elCamTxt.textContent = CAM_NAMES.chase; car.setCockpitGlass(false);
  clearTrails(); clearParticles(); resetTraffic();
  world.update(state.s, false);
  props.update(state.s);
  elGearBadge.textContent = state.gear;
  setDestIdx(state.destIdx);
  snapCamera();
  refreshModeUI();
}
function clearParticles() {
  for (const s of [spray, sparks, flames]) { s.extra.life.fill(1e9); s.extra.maxLife.fill(1e9); s.alpha.fill(0); s.geo.attributes.aAlpha.needsUpdate = true; }
}
function startGame() {
  audio.unlock();
  if (audio.ready && !carVoice) attachCarVoice(state.carId);   // V4.1.5: engine voice on after the first gesture
  resetGame();
  state.mode = 'playing';
  startOverlay.classList.add('hidden');
  audio.chime();
  updateHud();
}
startOverlay.addEventListener('click', () => { if (state.mode === 'ready') startGame(); });

// ------------------------------------------------------------------ flame emission (backfire)
function emitFlames(dur = 0.12) {
  if (!FX.particles) return;
  const n = Math.floor(26 * dur / 0.12 * QUALITY[qualityName].particles);
  car.group.updateMatrixWorld(true);
  for (const tip of car.exhaustTips) {
    tmpV.copy(tip); car.group.localToWorld(tmpV);
    tmpV.x += w30Origin.ox; tmpV.z += w30Origin.oz;   // V4.2.1: particles live in the absolute world frame
    for (let k = 0; k < n; k++) {
      const back = 3.5 + Math.random() * 4.5;
      const fwd = car.group.rotation.y;
      const bx = Math.sin(fwd) * back * -1, bz = Math.cos(fwd) * back * -1; // car backward = +Z local → world
      tmpV2.set(bx * 0.2 + (Math.random() - 0.5) * 1.1, 0.4 + Math.random() * 1.2, bz * 0.2 + (Math.random() - 0.5) * 1.1);
      const blue = Math.random() < 0.3;
      emitPS(flames, tmpV, tmpV2, 0.07 + Math.random() * 0.11, 0.11 + Math.random() * 0.12,
        blue ? 0.45 : 1.0, blue ? 0.6 : 0.52 + Math.random() * 0.25, blue ? 1.0 : 0.14, 1.6, 1.1, 0.95, Math.random() * 6.28, 0);
      state.flamesEmitted++;
    }
  }
}

// ------------------------------------------------------------------ gearbox (7-speed PDK)
function shiftEvent(up, profile, eng) {
  if (up) state.shiftsUp++; else state.shiftsDown++;
  state.shiftCut = eng.cut + (profile === 'SPORT' ? 0.025 : 0);
  state.camKick = 1.0;
  state.lastShift = { up, profile, cut: +state.shiftCut.toFixed(3), s: Math.round(state.s), gear: state.gearIdx, t: +state.time.toFixed(2) };
  const ex = garage.exhaust;
  if (up) {
    playShiftSound(profile === 'SPORT' ? 'SPORT' : 'NORMAL', true, Math.min(1, state.speed / eng.top));
    if (ex === 'track') emitFlames(0.16);
    else if (ex === 'sport' && profile === 'SPORT' && Math.random() < 0.6) playPopSound(0.6);
  } else {
    playDownshiftSound(profile === 'SPORT');
    if (ex === 'track') emitFlames(0.10);
  }
}
function updateGearbox(dt, eng, throttle, brake) {
  if (state.shiftCd > 0) state.shiftCd -= dt;
  if (state.gear !== 'D' || Math.abs(state.speed) < 0.6) {
    if (state.shiftCut > 0) state.shiftCut = Math.max(0, state.shiftCut - dt);   // V4.2.2 fix: a shift-cut left open while stopped locked the throttle forever
    state.gearIdx = 1; state.rpm += ((0.12 + throttle * 0.28) - state.rpm) * Math.min(1, dt * 8);
    return;
  }
  const top = eng.top * (state.nitroActive ? 1.10 : 1);
  const sn = clamp(Math.max(0, state.speed) / top, 0, 1.06);
  const profile = state.auto ? state.autoProfile : 'MANUAL';
  const rpmOf = (g, s0) => clamp(s0 * GEAR_GAIN[g - 1], 0.05, 1.06);
  let g = state.gearIdx;
  let rpmN = rpmOf(g, sn);
  const upThr = profile === 'SPORT' ? 0.88 : profile === 'NORMAL' ? 0.34 : (0.36 + 0.28 * throttle);
  const downThr = profile === 'SPORT' ? (brake ? 0.42 : 0.28) : profile === 'NORMAL' ? 0.12 : 0.11;
  const kickdown = (profile === 'SPORT' && throttle > 0.5 && rpmN < 0.58) || (profile === 'MANUAL' && throttle > 0.5 && rpmN < 0.30);
  if (state.shiftCut <= 0) {
    if (rpmN > upThr && g < 7 && state.shiftCd <= 0) {
      state.gearIdx = g + 1; state.shiftCd = 0.5; shiftEvent(true, profile, eng); g = state.gearIdx;
    } else if (g > 1 && state.shiftCd <= 0 && (rpmN < downThr || kickdown)) {
      state.gearIdx = g - 1; state.shiftCd = profile === 'SPORT' ? 0.35 : 0.5; shiftEvent(false, profile, eng); g = state.gearIdx;
    }
  } else {
    state.shiftCut -= dt;
  }
  rpmN = rpmOf(g, sn);
  if (state.shiftCut > 0) rpmN *= 0.84; // torque cut — rpm dips slightly
  state.rpm += (rpmN - state.rpm) * Math.min(1, dt * 15);
  if (state.gearIdx > state.gearMaxSeen) state.gearMaxSeen = state.gearIdx;
  elGearBadge.textContent = state.gearIdx;
  return { sn };
}

// ------------------------------------------------------------------ auto-drive AI (V4.1 FSD-style)
// Living speed planner: curvature-aware corner braking + lookahead, speed-camera zones (SPORT drops to the
// limit then rockets away again), red/yellow traffic-light stop line, lead-vehicle following with overtakes.
// NORMAL cruises the biome limit with gentle modulation; SPORT runs a 120–240 km/h wave with real braking.
const frameAC = {};
function autoControl(dt, f, eng, tire) {
  const sport = state.autoProfile === 'SPORT';
  if (state.autoLane === undefined) state.autoLane = 1;
  const sp = Math.max(0, state.speed);
  // lead vehicle in our lane
  let lead = null, leadGap = 1e9;
  for (const t of trafficPool) {
    if (!t.active) continue;
    const ds = wrapDelta(t.s, state.s);
    if (ds > 2.0 && ds < 170 && Math.abs(t.lat - LANES[state.autoLane]) < 1.95) {
      const gap = ds - (2.25 + t.halfLen);
      if (gap < leadGap) { leadGap = gap; lead = t; }
    }
  }
  // ---- base target: biome speed limit (NORMAL) or full attack (SPORT)
  const kmhLimit = state.biome === 4 ? 60 : state.biome === 3 ? 80 : state.biome === 0 ? 70 : state.biome === 2 ? 70 : 50;
  let speedTarget = sport ? eng.top * 0.94 : Math.min(eng.top * 0.92, (kmhLimit / 3.6));
  // subtle throttle breathing so the speed never sits at one dead-flat number
  speedTarget *= 1 + (sport ? 0.05 : 0.07) * Math.sin(state.time * (sport ? 0.5 : 0.42) + 0.6);
  // ---- curvature: kNorm 0 (straight) → 1 (tightest bend) and a braking lookahead over 150 m
  const aBrake = sport ? 6.4 : 3.4;
  const kNormOf = (k) => clamp((Math.abs(k) - 0.00033) / 0.00092, 0, 1);
  const vAt = (kn) => (sport ? lerp(1.0, 0.50, kn) : lerp(1.0, 0.56, kn)) * (sport ? eng.top * 0.94 : Math.min(eng.top * 0.92, kmhLimit / 3.6));
  let cornerV = 1e9, kNow = 0;
  const lookMax = sport ? 150 : 78;
  for (let d = 0; d <= lookMax; d += 6) {
    const fs = track.sample(state.s + d, frameAC);
    const kn = kNormOf(fs.k);
    if (d === 0) kNow = kn;
    const vC = vAt(kn);
    const allow = Math.sqrt(vC * vC + 2 * aBrake * Math.max(0, d - 6));
    if (allow < cornerV) cornerV = allow;
  }
  state.fsdCurveK = kNow;
  speedTarget = Math.min(speedTarget, cornerV);
  // ---- speed cameras: brake down to the posted limit before the lens (the SPORT wave drops to ~60–80)
  if (world.speedCameras) for (const cam of world.speedCameras) {
    const ds = wrapDelta(cam.s, state.s);
    if (ds < -8 || ds > 170) continue;
    const lim = (cam.limit / 3.6) * (sport ? 1.03 : 0.97);
    const allow = Math.sqrt(lim * lim + 2 * (sport ? 6.8 : 3.2) * Math.max(0, ds - 8));
    if (allow < speedTarget) speedTarget = allow;
  }
  // ---- traffic lights: smooth stop at the stop line on red (and on yellow when we can still stop)
  let signalHold = false, sigDist = 1e9;
  state.fsdSignal = null;
  if (world.trafficLights) for (const tl of world.trafficLights) {
    const ds = wrapDelta(tl.crossS - 4.5, state.s);
    if (ds < -4 || ds > 95) continue;
    if (ds < sigDist && tl.state !== 'green') state.fsdSignal = { ds, state: tl.state };
    if (tl.state === 'green') continue;
    if (tl.state === 'yellow' && ds < sp * 0.85) continue;   // too close to stop — clear the junction
    if (ds < sigDist) { sigDist = ds; signalHold = true; }
  }
  if (signalHold) {
    const stopV = Math.sqrt(2 * aBrake * Math.max(0, sigDist - 1.4));
    if (stopV < speedTarget) speedTarget = stopV;
    if (sigDist < 1.5) { speedTarget = 0; state.fsdSignalHold = true; }
  } else state.fsdSignalHold = false;
  // ---- lead vehicle: follow (and overtake in SPORT)
  const safeGap = sport ? 10 + sp * 0.42 : 8 + sp * 0.8;
  if (lead) {
    const follow = lead.v + (leadGap - safeGap) * 0.45;
    speedTarget = Math.min(speedTarget, Math.max(0, follow));
    if (sport && leadGap < 95) {
      const cands = [state.autoLane - 1, state.autoLane + 1].filter((i) => i >= 0 && i <= 2);
      cands.sort(() => Math.random() - 0.5);
      for (const ci of cands) {
        let clear = true;
        for (const o of trafficPool) {
          if (!o.active) continue;
          const ds = wrapDelta(o.s, state.s);
          if (Math.abs(o.lat - LANES[ci]) < 2.05 && ds > -40 && ds < 120) { clear = false; break; }
        }
        if (clear) {
          if (ci !== state.autoLane) { state.autoBlink = ci > state.autoLane ? 1 : -1; state.autoBlinkT = 1.9; }
          state.autoLane = ci; break;
        }
      }
    } else if (leadGap < 5) {
      speedTarget = Math.min(speedTarget, Math.max(0, lead.v - 2));
    }
  }
  // lane-centering lateral command → steering input
  let steer;
  if (v422Real() && v422CurParams) {
    // V4.2.2: pure pursuit on the 2D bicycle model (look-ahead target on the lane centre → desired wheel angle / lock)
    steer = v422PurePursuit(state, vd, track, LANES[state.autoLane], v422CurParams);
  } else {
    const maxLat = tire.latMax * (0.40 + 0.60 * Math.min(1, Math.abs(state.speed) / 52));
    const laneErr = LANES[state.autoLane] - state.lat;
    let latCmd = clamp(laneErr * 1.25, -maxLat * 0.62, maxLat * 0.62);
    if (Math.abs(laneErr) < 0.05) latCmd = 0;
    const ff = f.k * state.speed * 0.55;  // curvature feed-forward keeps the wheel turning gently with the road
    steer = clamp(latCmd / Math.max(1, maxLat) + ff, -1, 1);
  }
  speedTarget = Math.min(Math.max(0, speedTarget), eng.top * 0.97);
  // living throttle breathing on top of every limit (corner / camera / lead) so the number keeps moving
  if (speedTarget > 1.5) speedTarget *= 1 + (sport ? 0.035 : 0.05) * Math.sin(state.time * (sport ? 0.55 : 0.47) + 0.7);
  return { steer, speedTarget, throttle: speedTarget > state.speed + 0.3 ? 1 : 0, brake: speedTarget < state.speed - 1.2, signalHold: state.fsdSignalHold };
}

// ------------------------------------------------------------------ simulation step
function step(dt) {
  state.time += dt; sharedTime.value = state.time;
  updateCarTrial();   // V4.1.4 free 60 s trial countdown (ends on state.time so advance()/tests drive it)
  // V3.5 photo mode: the sim freezes and a free orbit camera takes over (HUD hidden)
  if (state.photo.on) { updatePhotoCamera(); return; }
  const f = track.sample(state.s, frame);
  state.curvK = f.k;

  // V3.4 self-centring spring for the touch steering wheel (only while no finger is on it).
  // Stiffness scales with speed: parked → slow lazy return; highway → quick snappy return.
  if (wheelDragId === null && (wheelAngle !== 0 || wheelAngleVel !== 0)) {
    const spdN = Math.min(1, Math.abs(state.speed) / 50);
    const k = lerp(2.4, 38, spdN);
    const c = 2 * Math.sqrt(k) * 0.85;
    wheelAngleVel += (-k * wheelAngle - c * wheelAngleVel) * dt;
    wheelAngle += wheelAngleVel * dt;
    if (Math.abs(wheelAngle) < 0.0006 && Math.abs(wheelAngleVel) < 0.01) { wheelAngle = 0; wheelAngleVel = 0; }
    wheelSteer = wheelDeadzone(wheelAngle);
  }

  if (state.appMode === 'interior') {
    // V3.6/V4.1: walk inside a home's or job building's 3D interior (sim of the car/world frozen)
    stepInterior(dt);
    updateParticles(dt, f, true);
    updateWiper(dt);
    updateFsd(dt);
    return;
  }
  // V4.9: private-island villa visit (living / bedroom / infinity pool / mood lights) is its own step branch
  if (v49State.island.active) { v49IslandStep(dt); return; }
  // V4.8: yacht water steering / deck tour and helicopter flight are self-contained step branches
  if (v48State.cruise.active) { v48CruiseStep(dt); v49VehiclePromptTick(); return; }
  if (v48State.heli.active) { v48HeliStep(dt); v49VehiclePromptTick(); return; }
  if (v45 && v45.showroom.active) { v45ShowroomStep(dt); return; }
  if (state.appMode === 'walk') {
    stepWalk(dt);
    stepTraffic(dt, false);
    updateCarVisual(dt, f);
    updateWalkCamera(dt);
    if (!altWorld()) w30Recenter(f.px + f.rx * state.walk.lat, f.pz + f.rz * state.walk.lat);
    updateBiome(dt);
    updateParticles(dt, f, true);
    updateCameraEffectsDecay(dt);
    checkStamps();
    npcCrew.update(dt, npcCtx());
    updateNpcPrompt();
    updateHomePrompt();
    updateWiper(dt);
    updateTolls(dt);
    updateWanted(dt);
    props.update(state.s);
    updateRadioEnv(state.walk.carDist);
    updateFsd(dt);
    audio.update({ rpm: 0.12, speedNorm: 0, throttle: 0, nitro: 0, slip: 0, braking: 0, gear: 1, exhaust: garage.exhaust, tunnel: state.tunnel, walking: true, walkMoving: !!(joy.active ? Math.hypot(joy.x, joy.y) > 0.08 : (keys.left || keys.right || keys.up || keys.down)), walkSpeed: 4.6 });
    if (carVoice) carVoice.update({ walking: true }, dt);
    return;
  }

  const ph = carPhysics();
  const engBase = findOpt(ENGINES, garage.engine);
  // V4.2.0: octane combustion (knock / high-octane map) + tyre compound × surface grip (fuel_tires.js)
  const comb = v420Combustion();
  const gr = v45GripMod(v44GripMod(v420GripNow()));   // V4.5: season/road friction · hydroplaning · snow chains on top of the V4.4 ramen buff
  const legacyTire = findOpt(TIRES, garage.tires);
  // V3.3 car class scaling: top speed, acceleration, lateral grip/max lateral speed
  const eng = { ...engBase, top: engBase.top * ph.top * v45TopMul(), accel: engBase.accel * ph.accel * comb.powerMul };   // V4.5: chains cost a little top speed on dry asphalt
  const tire = { ...legacyTire, latMax: legacyTire.latMax * gr.grip * ph.grip, grip: gr.grip };
  const top = eng.top;
  // V4.2.2: 2D bicycle-model parameters for this frame (car class geometry · tuning weight · tyre×surface grip · garage drift tyre)
  v422CurParams = v422Real() ? v422BuildParams({ spec: state.carSpec, ph, gripRebased: gr.grip, weightMul: currentTuningStats().effective.weight, legacyDrift: legacyTire.drift, assist: state.v422Assist }) : null;
  if (v422CurParams) v422LastParams = v422CurParams;
  v420LastPhysics = { surface: gr.surface, surfName: gr.surfName, grip: +gr.grip.toFixed(4), latMax: +tire.latMax.toFixed(3), powerMul: comb.powerMul, accelMul: +ph.accel.toFixed(4), fuelId: v420EnsureFuelTank().fuelId, knock: !!comb.knock, tireId: gr.tset.tireId, compoundGrip: gr.gi.grip, surfGrip: gr.surfGrip, mode: inje.active ? 'inje' : (v45 && v45.winding.active ? 'winding' : 'main'), model: v422Real() ? 'real' : 'arcade', mu: v422CurParams ? +v422CurParams.mu.toFixed(3) : null, mass: v422CurParams ? Math.round(v422CurParams.mass) : null, wheelbase: v422CurParams ? +v422CurParams.wheelbase.toFixed(3) : null };

  if (state.mode !== 'playing') {
    // ready screen: keep the world alive around the parked car
    updateCarVisual(dt, f);
    updateCamera(dt, f);
    if (!altWorld()) w30Recenter(f.px + f.rx * state.lat, f.pz + f.rz * state.lat);
    updateBiome(dt);
    updateEngineVoice(dt);
    return;
  }

  if (state.hitCd > 0) state.hitCd -= dt;

  // ---------------- inputs
  let steerIn = 0, throttle = 0, brake = false, nitroIn = false, speedTarget = null, handbrake = false;
  if (state.auto) {
    state.gear = 'D';
    const a = autoControl(dt, f, eng, tire);
    steerIn = a.steer; speedTarget = a.speedTarget; throttle = a.throttle; brake = a.brake;
  } else {
    steerIn = clamp(((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) + wheelSteer, -1, 1);
    throttle = (keys.up || touchGas) ? 1 : 0;
    brake = !!(keys.down || touchBrake);
    handbrake = !!(keys.handbrake || touchHandbrake);
    nitroIn = !!(keys.nitro || touchNitro) && state.nitro > 0.02 && !brake && !handbrake && state.gear === 'D';
  }
  if (inje.active && inje.countdown && inje.countdown.t < 3) { steerIn = 0; throttle = 0; brake = true; handbrake = false; state.speed = 0; state.latVel = 0; }
  // V4.3: while the spectator drone is flying, WASD/arrows steer the drone (not the car) — manual driving coasts to rest
  if (state.cameraMode === 'drone' && !state.auto) { steerIn = 0; throttle = 0; brake = false; handbrake = false; nitroIn = false; }
  // V4.6: broken down (fuel 0 · HULL critical · overheat) → engine dead, the car brakes to a real stop
  if (v46State.bd.active) { steerIn = 0; throttle = 0; nitroIn = false; handbrake = false; brake = true; }

  // ---------------- longitudinal
  v422UPrev = state.speed;        // V4.2.2: before the engine/brake update → a_long drives the weight transfer
  state.nitroActive = nitroIn;
  if (nitroIn) state.nitro = Math.max(0, state.nitro - 0.22 * dt); else state.nitro = Math.min(1, state.nitro + 0.03 * dt);
  if (state.shiftCut > 0) throttle = 0;

  if (state.gear === 'P') {
    state.speed = Math.max(0, state.speed - 42 * ph.brake * dt);
    if (state.speed < 0.05) state.speed = 0;
    state.throttle = 0; state.braking = true;
  } else if (state.gear === 'R') {
    const tgt = (keys.up || touchGas) ? -10 : 0;
    if (state.speed > tgt + 0.05) state.speed = Math.max(tgt, state.speed - (state.speed > 0 ? 30 : 7) * dt);
    else state.speed = Math.min(tgt, state.speed + 5 * dt);
    state.throttle = (keys.up || touchGas) ? 1 : 0; state.braking = !!(keys.down || touchBrake);
  } else if (state.auto) {
    const dv = speedTarget - state.speed;
    if (state.shiftCut <= 0) {
      if (dv > 0) {
        const sn = clamp(state.speed / top, 0, 1.1);
        const acc = 7.6 * eng.accel * (1.15 - 0.72 * Math.pow(sn, 1.4));
        state.speed = Math.min(speedTarget, state.speed + Math.min(dv, acc * dt));
      } else {
        state.speed = Math.max(speedTarget, state.speed - Math.min(30, 3 + Math.abs(dv) * 2.4) * ph.brake * dt);
      }
    }
    state.throttle = (throttle > 0 && state.shiftCut <= 0) ? 1 : 0;
    state.braking = state.speed > speedTarget + 1.2;
  } else {
    // manual D
    const sn = clamp(state.speed / top, 0, 1.2);
    if (handbrake) {
      // V4.2.2 handbrake: rear axle locks — speed bleeds off and the rear lateral capacity drops to hbRear
      state.speed = Math.max(0, state.speed - (8.5 + sn * 4.0) * ph.brake * dt);
    } else if (brake) {
      state.speed = Math.max(0, state.speed - (30 + sn * 10) * ph.brake * dt);
    } else if (throttle > 0) {
      const acc = 8.8 * eng.accel * (1.18 - 0.78 * Math.pow(sn, 1.4)) * (nitroIn ? 1.45 : 1.0);
      state.speed += acc * dt;
    } else {
      // V4.2.2: in the real model the coast drag is physical (aero + rolling) so lift-off never mimics a 2 g brake dive
      const drag = v422Real() ? (0.30 + 0.0006 * state.speed * state.speed) : (3.2 + 0.012 * state.speed * state.speed);
      state.speed = Math.max(0, state.speed - drag * dt);
    }
    state.speed = Math.min(state.speed, top * (nitroIn ? 1.14 : 1.0));
    state.throttle = throttle; state.braking = brake || (handbrake && state.speed > 0.1);
  }

  // backfire on throttle lift at high rpm (track exhaust)
  if (garage.exhaust === 'track' && state.prevThrottle > 0.5 && state.throttle === 0 && state.rpm > 0.55 && state.gear === 'D') { emitFlames(0.11); playPopSound(1.0); }
  state.prevThrottle = state.throttle;
  // V4.1.2: heavy-load / countdown physics hooks from the active job mechanic (truck · dump · tow · racer)
  if (jobMech) jobMech.physics(dt);

  // ---------------- lateral — V4.2.2: REAL (2D bicycle model) vs ARCADE (legacy 1D rail)
  let dspeed = state.speed;
  if (v422Real() && v422CurParams) {
    const res422 = v422Step(vd, { steerIn, uPrev: v422UPrev, latVelExternal: state.latVel, handbrake, throttle, brake, k: f.k, lat: state.lat, assist: state.v422Assist }, v422CurParams, Math.max(dt, 1e-4), state.speed);
    v422LastRes = res422;
    state.lat += res422.dlatdt * dt;
    dspeed = res422.dsdt;
    state.speed = res422.u;          // body-frame longitudinal speed (energy-preserving coupling during slides)
    state.latVel = vd.latVel;
  } else {
    const maxLat = tire.latMax * (0.40 + 0.60 * Math.min(1, Math.abs(state.speed) / 52));
    state.latVel += (steerIn * maxLat - state.latVel) * Math.min(1, dt * 7.0 * tire.grip * ph.steer);
    state.latVel += -f.k * state.speed * state.speed * 0.13 * dt;
    state.lat += state.latVel * dt;
    dspeed = state.speed;
    // keep the bicycle state parked while the arcade rail is active
    vd.theta = 0; vd.r = 0; vd.v = 0; vd.steer = 0; vd.ay = 0; vd.aLong = 0; vd.roll = 0; vd.rollVel = 0; vd.pitch = 0; vd.pitchVel = 0; vd.rollTarget = 0; vd.pitchTarget = 0;
    vd.latVel = state.latVel; vd.derivedLat = state.latVel; vd.steerDeg = 0; vd.yawRateDeg = 0; vd.driftDeg = Math.atan2(state.latVel, Math.max(4, Math.abs(state.speed))) * 180 / Math.PI;
  }
  const lim = inje.active ? { min: -11.5, max: 11.5 } : ((v45 && v45.winding.active) ? { min: -v45.winding.track.latLimit, max: v45.winding.track.latLimit } : world.latLimits(state.s));
  if (state.lat < lim.min || state.lat > lim.max) {
    const side = state.lat < lim.min ? -1 : 1;
    state.lat = side < 0 ? lim.min : lim.max;
    if (Math.abs(state.latVel) > 2.5) {
      tmpV3.set(f.px + f.rx * state.lat - f.tx * 1.2, 0.55, f.pz + f.rz * state.lat - f.tz * 1.2);
      spawnSparks(tmpV3.x, tmpV3.y, tmpV3.z, 8, 0.7);
      state.shake = Math.max(state.shake, 0.22);
      state.speed *= 0.985;
      damageCar(1.5, 'scrape');
    }
    state.latVel = -side * Math.abs(state.latVel) * 0.3;
    // V4.2.2: scraping the barrier straightens the heading & kills yaw rate (the car aligns with the wall)
    if (v422Real()) { vd.theta *= 0.72; vd.r *= -0.25; }
  }
  state.steerVis += (steerIn - state.steerVis) * Math.min(1, dt * 8.5);

  // ---------------- progress
  state.s += dspeed * dt;
  if (state.s >= L) { state.s -= L; state.lap++; if (inje.active) v420OnLapCross(); }
  if (state.s < 0) state.s += L;
  state.dist += Math.abs(state.speed) * dt;
  // V4.2.0: real driven km → tyre wear (4 corners) + wash dirt accumulation
  { const dkm = Math.abs(state.speed) * dt / 1000; if (dkm > 0 && state.mode === 'playing') v420DriveWear(dkm, gr); }
  // V3.6: forward crossings — traffic-light stop line, toll gate, speed camera
  {
    const dsFrame = state.s - state.prevS;
    if (!altWorld() && dsFrame >= 0 && dsFrame < 25) updateCrossings(dsFrame);
    state.prevS = state.s;
  }
  // V3.6: wrong-way detection (reversing in R gear at speed)
  if (state.gear === 'R' && state.speed < -4) {
    state.wrongWayT += dt;
    if (state.wrongWayT > 1.2 && state.time - state.lastWrongWay > 8) { state.lastWrongWay = state.time; toast('역주행!  수배', 1.5); addWanted(1, '역주행'); }
  } else state.wrongWayT = Math.max(0, state.wrongWayT - dt * 2);

  // ---------------- V3.1 prop collisions (tables, shelter, benches, lamps, firs, parked cars)
  if (state.autoBlinkT > 0) { state.autoBlinkT -= dt; if (state.autoBlinkT <= 0) { state.autoBlink = 0; state.autoBlinkT = 0; } }
  if (!state.auto) state.autoBlink = 0;
  {
    const he = car.halfExtents;
    const hit = altWorld() ? null : world.collide(state.s, state.lat, he.collideS, he.collideLat);
    if (hit) {
      const lateral = hit.penLat <= hit.penS;
      const n = lateral ? (hit.dl >= 0 ? 1 : -1) : (hit.ds >= 0 ? 1 : -1);
      if (lateral) {
        state.lat += n * hit.penLat;
        state.latVel = -state.latVel * 0.2 + n * 1.6;
        state.speed *= 0.9;
      } else {
        state.s += n * hit.penS;
        if (state.s >= L) state.s -= L;
        if (state.s < 0) state.s += L;
        state.speed *= 0.86;
      }
      const impact = Math.abs(state.speed) + Math.abs(state.latVel) * 0.6;
      if (impact > 2.4 && state.hitCd <= 0 && state.mode === 'playing') {
        state.hitCd = 0.75;
        state.speed *= lateral ? 0.62 : 0.42;
        if (lateral) state.latVel = n * 3.0; else state.latVel *= 0.5;
        state.shake = Math.max(state.shake, 0.8); state.fovKick = Math.max(state.fovKick, 0.6);
        state.lastCollide = { kind: hit.col.kind, s: Math.round(state.s), lat: +state.lat.toFixed(2), t: +state.time.toFixed(2), impact: +impact.toFixed(1) };
        const cf = track.sample(state.s, frameT);
        const hx = cf.px + cf.rx * state.lat - cf.tx * 1.9, hz = cf.pz + cf.rz * state.lat - cf.tz * 1.9;
        spawnSparks(hx, 0.6, hz, 18, 0.9);
        audio.crash();
        toast(hit.col.kind === 'table' ? '피크닉 테이블 충돌!' : hit.col.kind === 'shelter' ? '쉼터 충돌!' : hit.col.kind === 'lamp' ? '가로등 충돌!' : '장애물 충돌!', 0.9);
        damageCar(Math.min(30, impact * 1.6));
        if (impact > 9) addWanted(1, '난폭운전');
      }
    }
  }

  // destination arrival (auto tour continues to the next biome)
  const rem = altWorld() ? 1e9 : remainToDest();
  if (rem < 28 && rem > 0 && state.speed > 0) {
    const arrived = BIOMES[state.destIdx];
    if (state.auto) {
      toast(`도착 — ${arrived.name}`);
      setDestIdx((state.destIdx + 1) % BIOMES.length);
    }
  }

  // ---------------- gearbox
  updateGearbox(dt, eng, state.throttle, state.braking);

  // ---------------- slip (V4.2.2: real mode also reads the rear/front tyre slip angles & handbrake lock)
  const slipBase = Math.min(1.4 * tire.drift, Math.abs(state.latVel) / 13 * tire.drift + (state.braking ? 0.55 : 0) + Math.abs(f.k) * state.speed * state.speed * 0.012);
  state.slip = v422Real()
    ? Math.min(1.4 * Math.max(0.7, tire.drift), Math.max(slipBase, Math.abs(vd.alphaR) / 0.20 * Math.min(1.3, tire.drift), Math.abs(vd.alphaF) / 0.26, handbrake ? 0.75 : 0))
    : slipBase;
  state.nitroActive = nitroIn;

  // ---------------- traffic
  if (!altWorld()) stepTraffic(dt, true);

  // ---------------- car visual & world
  updateCarVisual(dt, f);
  if (state.droneOn) v43DroneTick(dt);   // V4.3: fly the spectator drone BEFORE the camera is placed (same-frame camera == drone)
  updateCamera(dt, f);
  if (!altWorld()) w30Recenter(f.px + f.rx * state.lat, f.pz + f.rz * state.lat);
  updateBiome(dt);
  if (!altWorld()) world.update(state.s);
  // V3.5: stamps, job mission, coin earning, building prompts, NPCs, wiper
  checkStamps();
  stepJob(dt);
  earnDrive(dt);
  if (!altWorld()) { checkBuildingProximity(); npcCrew.update(dt, npcCtx()); updateNpcPrompt(); }
  else { nearBuilding = null; elNearbyBtn.classList.remove('open'); if (nearNpc) { nearNpc = null; elNpcBox.classList.remove('open'); } }
  updateWiper(dt);
  updateParticles(dt, f, false);
  updateTrails(dt, f);
  updateSkids(dt, f);
  updateCameraEffectsDecay(dt);
  // V3.6: vehicle health/fuel, wanted chase, toll arms & camera flashes, property streaming, car radio env
  updateVehicle(dt);
  if (!altWorld()) { updateWanted(dt); updateTolls(dt); props.update(state.s); }
  updateRadioEnv(0);

  // ---------------- V4.1 FSD ribbon / perception / vector view (main world only)
  if (!altWorld()) updateFsd(dt);
  // ---------------- V4.2.0 Inje circuit race logic + car-wash machine
  if (inje.active) v420StepInje(dt);
  v420WashTick(dt);
  // V4.2.0: the 5 Poly Haven street props load lazily the first time the car comes near the rest deck (keeps boot light)
  if (!altWorld() && !v420StreetStarted && Math.abs(((state.s - (world.parkS0 + 136) + L * 1.5) % L) - L * 0.5) < 450) { v420StreetStarted = true; v420PlaceStreetProps(); }

  // ---------------- audio
  // V4.3: car meet / panels / drone / passenger / leaderboard per-frame hook (rev showcase overrides rpm+throttle first)
  v43Step(dt, f);
  // V4.4: pursuit · checkpoints · rest stop foods/photo · audio rhythm energy + cabin light sync · used-market auction tick
  v44Step(dt, f);
  // V4.5: season/road HUD · camp zones & rest · crew accumulation · interior props · winding lap/ghost
  v45Step(dt, f);
  // V4.6: self car wash bay · breakdown & tow · real Korea time/weather · salon/fashion preview
  v46Step(dt, f);
  // V4.7: rare plate auction tick & 3D plate texture · guerrilla event 3D spawn/HUD
  v47Step(dt);
  // V4.8: commercial passive income tick · limited auction timer · yacht/heli idle · serial badge · marina/helipad prompt
  v48Step(dt);
  // V4.9: franchise income tick · billboard marquee · brand decal · island road guard prompt
  v49Step(dt);
  audio.update({
    rpm: state.rpm, speedNorm: Math.min(1, Math.abs(state.speed) / 90), throttle: state.mode === 'playing' ? state.throttle : 0,
    nitro: state.nitroActive ? 1 : 0, slip: state.slip, braking: state.braking ? 1 : 0,
    gear: state.gearIdx, exhaust: garage.exhaust, tunnel: state.tunnel,
  });
  // V4.1.5: per-car engine voice — lazily attach as soon as the audio context exists (first gesture)
  if (audio.ready && !carVoice) attachCarVoice(state.carId);
  updateEngineVoice(dt);
  // V4.3: turbo blow-off valve + anti-lag / popcorn bang (proportional to the real boost pressure)
  { const _p = getAudioProfile(state.carId);
    v43Bov.update(dt, { rpm: state.rpm, redline: _p.redline || 7000, throttle: state.mode === 'playing' ? state.throttle : 0, gear: state.gearIdx, exhaust: garage.exhaust, engineStage: garage.engine, profileId: _p.profileId, meetRev: state.meet.active && state.meet.rev }); }
}

function updateCameraEffectsDecay(dt) {
  state.shake = Math.max(0, state.shake - dt * 2.4 - state.shake * dt * 3.0);
  state.fovKick = Math.max(0, state.fovKick - dt * 1.8);
  if (state.camKick > 0) state.camKick = Math.max(0, state.camKick - dt * 4.2);
}

function updateCarVisual(dt, f) {
  const f2 = track.sample(state.s, frame);
  const tire = findOpt(TIRES, garage.tires);
  const real422 = v422Real() && state.appMode === 'drive' && state.mode === 'playing';
  const cy = real422 ? 0 : Math.atan2(state.latVel, Math.max(Math.abs(state.speed), 6)) * 0.6 * tire.drift * (state.appMode === 'drive' && state.mode === 'playing' ? 1 : 0);
  const yOff = altWorld() ? (f2.y || 0) + 0.015 + Math.max(-7.15, Math.min(7.15, state.lat)) * (f2.bank || 0) : 0.015;
  car.group.position.set(f2.px + f2.rx * state.lat, yOff, f2.pz + f2.rz * state.lat);
  // V4.2.2: real mode → the body really points where the bicycle model says (heading offset θ from the road tangent)
  car.group.rotation.y = f2.yaw - (real422 ? vd.theta : cy);
  if (altWorld()) { car.group.rotation.x = -(f2.grade || 0); car.group.rotation.z += (-(f2.bank || 0) - car.group.rotation.z) * Math.min(1, dt * 6); }
  car.updateWheels(state.speed * dt, -state.steerVis * 0.34);
  const leanT = state.steerVis * (0.25 + 0.5 * Math.min(1, Math.abs(state.speed) / 60)) * tire.drift;
  const phC = carPhysics();
  const accelT = state.nitroActive ? 0.022 : state.throttle ? 0.014 : state.braking ? -0.045 : -0.004;
  if (real422) {
    // suspension roll & pitch come from the bicycle model's spring-dampers (driven by lateral G & longitudinal G)
    car.body.rotation.z = vd.roll;
    car.body.rotation.x = vd.pitch;
  } else {
    car.body.rotation.z += (leanT * 0.065 * phC.roll - car.body.rotation.z) * Math.min(1, dt * 6);
    car.body.rotation.x += (accelT * (0.7 + 0.3 * phC.roll) - car.body.rotation.x) * Math.min(1, dt * 5);
  }
  // steering wheel 3D rotation (manual + auto overtake / lane change) — same 135° full-lock scale as the HUD wheel
  const steerAngle = -state.steerVis * MAX_WHEEL_RAD;
  car.steerPivot.quaternion.setFromAxisAngle(car.steerAxis, steerAngle);
  car.setBrake(state.braking || state.gear === 'P' || state.appMode === 'walk', FX.pbr);
  car.group.updateMatrixWorld(true);

  // tunnel ceiling lights near the car
  if (state.tunnel > 0.3) {
    for (let i = 0; i < 2; i++) {
      const sL = state.s + (i === 0 ? 14 : -12);
      track.sample(sL, frameT);
      tunnelLights[i].position.set(frameT.px, 5.2, frameT.pz);
      tunnelLights[i].intensity = 46 * state.tunnel;
    }
  } else {
    for (const l of tunnelLights) l.intensity = 0;
  }

  // sun / shadow frustum follows the car
  sun.position.set(car.group.position.x + sunDir.x * 130, sunDir.y * 130, car.group.position.z + sunDir.z * 130);
  sun.target.position.copy(car.group.position);
  sun.target.updateMatrixWorld();

  // V3.1 turn-signal blinkers (manual Z / X toggles, auto lane-change / overtake indicator)
  state.blinkPhase += dt * 9.2;
  const blinkOn = (state.blinkPhase % (Math.PI * 2)) < Math.PI;
  const haz = !!state.hazard;
  const wantL = haz ? true : (state.auto ? state.autoBlink < 0 : state.signalL);
  const wantR = haz ? true : (state.auto ? state.autoBlink > 0 : state.signalR);
  car.setBlinkers(blinkOn && wantL, blinkOn && wantR);
  state.blinker = { left: blinkOn && wantL, right: blinkOn && wantR, hazard: haz };

  // cluster readout
  const b = BIOMES[state.biome];
  car.updateCluster({
    kmh: Math.round(Math.abs(state.speed) * 3.6), gearLabel: state.gear, gear: state.gearIdx, rpm: state.rpm,
    mode: state.auto ? 'AUTO · ' + state.autoProfile : 'MANUAL',
    sub: b ? b.short : '',
  });
}

function stepTraffic(dt, collide) {
  for (const t of trafficPool) {
    if (!t.active) { continue; }
    t.s += t.v * dt;
    if (t.s >= L) t.s -= L;
    const ds = wrapDelta(t.s, state.s);
    if (t.hitT > 0) t.hitT -= dt;
    if (collide && state.hitCd <= 0 && Math.abs(ds) < car.halfExtents.trafficS + t.halfLen && Math.abs(t.lat - state.lat) < car.halfExtents.trafficLat) {
      t.hitT = 2.0; state.hitCd = 1.5;
      const preSp = Math.abs(state.speed);
      state.speed *= 0.45;
      state.latVel += Math.sign(t.lat - state.lat || (Math.random() - 0.5)) * 7.5;
      state.shake = 1.0; state.fovKick = 1;
      const f = track.sample(state.s, frameW);
      const cx = f.px + f.rx * (state.lat + (t.lat - state.lat) * 0.5) - f.tx * 2.0;
      const cz = f.pz + f.rz * (state.lat + (t.lat - state.lat) * 0.5) - f.tz * 2.0;
      spawnSparks(cx, 0.75, cz, 42, 1.5);
      audio.crash();
      toast('CRASH!', 1.0);
      damageCar(16);
      if (preSp > 14) addWanted(1, '위험 운전');
    }
    t.prevDs = ds;
    if (ds < -140) { t.active = false; t.mesh.visible = false; }
    // traffic mesh transform
    track.sample(t.s, frameT);
    t.mesh.position.set(frameT.px + frameT.rx * t.lat, 0.0, frameT.pz + frameT.rz * t.lat);
    t.mesh.rotation.y = frameT.yaw;
  }
  if (collide || state.appMode === 'walk') {
    let activeCount = 0; for (const t of trafficPool) if (t.active) activeCount++;
    if (activeCount < TRAFFIC_TARGET && Math.random() < 0.12) spawnTraffic(420, 760);
  }
}

function spawnSparks(x, y, z, n = 26, hot = 1) {
  for (let k = 0; k < n; k++) {
    tmpV.set((Math.random() - 0.5) * 9 * hot, 1.5 + Math.random() * 6 * hot, (Math.random() - 0.5) * 9 * hot);
    emitPS(sparks, tmpV2.set(x, y, z), tmpV, 0.35 + Math.random() * 0.45, 0.12 + Math.random() * 0.16, 1.0, 0.55 + Math.random() * 0.35, 0.18, 0.2, 0.7, 1);
  }
}

// ------------------------------------------------------------------ walk step
function stepWalk(dt) {
  const w = state.walk;
  let mx = 0, mz = 0;
  if (joy.active) { mx = joy.x; mz = joy.y; }
  if (keys.left) mx -= 1; if (keys.right) mx += 1; if (keys.up) mz += 1; if (keys.down) mz -= 1;
  const mag = Math.min(1, Math.hypot(mx, mz));
  const f = track.sample(w.s, frameW);
  if (mag > 0.08) {
    const n = Math.hypot(mx, mz) || 1;
    const jx = mx / n, jz = mz / n;
    const fx = -Math.sin(w.yaw), fz = -Math.cos(w.yaw);
    const rx = Math.cos(w.yaw), rz = -Math.sin(w.yaw);
    const wx = fx * jz + rx * jx, wz = fz * jz + rz * jx;
    const speed = (keys.sprint ? 4.3 : 1.9) * mag;    // V4.5.1: matched to the CC clips (walk 1.30 · run 2.91 m/s) — Shift = run
    w.s += (wx * f.tx + wz * f.tz) * speed * dt;
    w.lat += (wx * f.rx + wz * f.rz) * speed * dt;
    if (w.s >= L) w.s -= L; if (w.s < 0) w.s += L;
    const lim = world.walkLimits(w.s);
    w.lat = clamp(w.lat, lim.min, lim.max);
    w.bob += dt * speed * 1.9;
    w.moveSpeed = speed; w.moveYaw = Math.atan2(wx, wz);
  } else { w.moveSpeed = 0; w.moveYaw = null; }
  // V3.1: props block the pedestrian too (tables, shelter, benches, lamps, firs, parked cars)
  {
    const wh = world.collide(w.s, w.lat, 0.3, 0.3);
    if (wh) {
      if (wh.penLat <= wh.penS) w.lat += (wh.dl >= 0 ? 1 : -1) * wh.penLat;
      else { w.s += (wh.ds >= 0 ? 1 : -1) * wh.penS; if (w.s >= L) w.s -= L; if (w.s < 0) w.s += L; }
    }
  }
  // distance to parked car
  const cf = track.sample(state.s, frame);
  const carX = cf.px + cf.rx * state.lat, carZ = cf.pz + cf.rz * state.lat;
  const wf = track.sample(w.s, frameW);
  const px = wf.px + wf.rx * w.lat, pz = wf.pz + wf.rz * w.lat;
  w.carDist = Math.hypot(px - carX, pz - carZ);
  elEnterBtn.disabled = w.carDist > 5.0;
}

// ------------------------------------------------------------------ biome atmosphere & sky
let envKey = '';
const cSunA = new THREE.Color(), cSunB = new THREE.Color(), cHemiA = new THREE.Color(), cHemiB = new THREE.Color();
const cGndA = new THREE.Color(), cGndB = new THREE.Color(), cFogA = new THREE.Color(), cFogB = new THREE.Color();
// V3.2 adaptive exterior lighting curve: 0 = bright daytime, 1 = night / tunnel darkness.
// alpine (bright snow day) < rest < coast sunset < city night = tunnel.
const LIGHT_ENV = [0.16, 0.20, 1.0, 0.48, 0.92];
function applyCarLighting(k) {
  k = clamp(k, 0, 1);
  // headlight beam cone + lens sprites + real spot lights fade back in daylight
  if (car.beamMat && car.beamMat.uniforms && car.beamMat.uniforms.uOpacity) car.beamMat.uniforms.uOpacity.value = 0.12 + 0.84 * k;
  if (car.headSprites) for (const sp of car.headSprites) sp.material.opacity = 0.14 + 0.72 * k;
  const spot = (FX.volumetric ? 75 : 0) * (0.14 + 0.86 * k);
  for (const s of car.spotL) s.intensity = spot;
  // rear red floor glow (brake light point light): per-rig max (911: 14 · vinish: 3.6 so the plate stays readable) scaled to ~12 % in daylight
  const bmax = car.brakeLightMax || 14;
  if (car.brakeLight && car.brakeLight.intensity > 0.01) car.brakeLight.intensity = bmax * (0.12 + 0.88 * k);
  // V3.6: night / tunnel — headlights auto-ON + cabin ambient light auto-illuminates
  state.headlightsOn = k > 0.5;
  state.ambientK = k > 0.5 ? 2.6 : 1.1;
  // V4.4 아메리카노(야간 시야) buff: cabin ambient ×1.35 and headlights forced on even in daylight
  if (v44 && v44.rest && v44.rest.buffActive('americano')) { state.ambientK *= 1.35; if (k > 0.12) state.headlightsOn = true; }
  if (car.ambientLight) car.ambientLight.intensity = state.ambientK * (car.ambientScale !== undefined ? car.ambientScale : 1);
}
// V3.6 auto time-of-day cycle — with 시간대 '자동' the biome look slowly drifts 낮 → 노을 → 밤 → 새벽 and back.
// p < 0.55 is the untouched biome default (identity → V3.x regression screens unchanged).
const AUTO_TIME_CYCLE = 420;      // seconds per full loop
const autoSunDirTmp = new THREE.Vector3();
function autoCycleVis(p) {
  p = ((p % 1) + 1) % 1;
  let tgt = null, w = 0;
  if (p < 0.55) return null;
  if (p < 0.66) { tgt = TIME_VIS.sunset; w = (p - 0.55) / 0.11; }
  else if (p < 0.78) { tgt = TIME_VIS.sunset; w = 1; }
  else if (p < 0.86) { tgt = TIME_VIS.night; w = (p - 0.78) / 0.08; }
  else if (p < 0.95) { tgt = TIME_VIS.night; w = 1; }
  else { tgt = TIME_VIS.sunset; w = 1 - (p - 0.95) / 0.05; }
  return { tgt, w: clamp(w, 0, 1) };
}
function autoTimeLabel(p) { p = ((p % 1) + 1) % 1; return p < 0.55 ? '낮' : p < 0.78 ? '노을' : p < 0.95 ? '밤' : '새벽'; }
function updateBiome(dt) {
  const bs = altWorld() ? 0 : state.s;      // V4.2.0/V4.5: both circuits use the alpine look (biome 0)
  const { a, b, t } = world.smoothstepBlend(bs);
  const va = BIOME_VIS[a], vb = BIOME_VIS[b];
  const T = TIME_VIS[state.timeOfDay] || null;   // V3.3 time-of-day override (null = auto → biome default)
  const W = WEATHER_VIS[state.weather] || null;   // V3.3 weather override (null = auto → biome default)
  let ka, kb, skyInt, skyTint, skyMix, envI, lightK, lampK, hazeAmt, wetVal, snowAmt, rainAmt, fogMul, wind;
  if (T) {
    sun.color.setHex(T.sunColor); sun.intensity = T.sunInt;
    hemi.color.setHex(T.hemiSky); hemi.groundColor.setHex(T.hemiGnd); hemi.intensity = T.hemiInt;
    fog.color.setHex(T.fog); fog.density = T.fogD;
    ka = T.skyKey; kb = T.skyKey; skyMix = 0; skyInt = T.skyInt; skyTint = T.skyTint; envI = T.env;
    sunDir.set(T.sunDir[0], T.sunDir[1], T.sunDir[2]).normalize();
    lightK = T.lightK; lampK = T.lamp;
    hazeAmt = T.skyKey === 'city' ? 0 : 1;
    wetVal = lerp(va.wet, vb.wet, t); // biome wet default (overridden by weather below)
    snowAmt = lerp(va.snow, vb.snow, t); // biome precipitation default (overridden by weather below)
    rainAmt = 0; fogMul = 1; wind = 1;
  } else {
    cSunA.setHex(va.sunColor); cSunB.setHex(vb.sunColor); sun.color.copy(cSunA).lerp(cSunB, t);
    sun.intensity = lerp(va.sunInt, vb.sunInt, t);
    cHemiA.setHex(va.hemiSky); cHemiB.setHex(vb.hemiSky); hemi.color.copy(cHemiA).lerp(cHemiB, t);
    cGndA.setHex(va.hemiGnd); cGndB.setHex(vb.hemiGnd); hemi.groundColor.copy(cGndA).lerp(cGndB, t);
    hemi.intensity = lerp(va.hemiInt, vb.hemiInt, t);
    cFogA.setHex(va.fog); cFogB.setHex(vb.fog); fog.color.copy(cFogA).lerp(cFogB, t);
    fog.density = lerp(va.fogD, vb.fogD, t);
    ka = BIOME_SKY[a]; kb = BIOME_SKY[b]; skyMix = t;
    skyInt = lerp(va.skyInt, vb.skyInt, t);
    skyTint = [lerp(va.skyTint[0], vb.skyTint[0], t), lerp(va.skyTint[1], vb.skyTint[1], t), lerp(va.skyTint[2], vb.skyTint[2], t)];
    envI = lerp(va.env, vb.env, t);
    sunDir.set(0.40, 0.14, 0.90).normalize();
    const kA = LIGHT_ENV[a] ?? 0.2, kB = LIGHT_ENV[b] ?? 0.2;
    lightK = lerp(kA, kB, t); lampK = 0.8;
    const daytime = (k) => (k === 'dark' || k === 'city') ? 0 : 1;
    hazeAmt = lerp(daytime(ka), daytime(kb), t);
    wetVal = lerp(va.wet, vb.wet, t);
    snowAmt = lerp(va.snow, vb.snow, t);
    rainAmt = 0; fogMul = 1; wind = 1;
  }
  // V3.6: auto time-of-day drift (only when timeOfDay === 'auto'; manual day/sunset/night presets stay untouched)
  const cyc = (!T) ? autoCycleVis(state.autoTimePhase) : null;
  if (cyc) {
    const tg = cyc.tgt, w = cyc.w;
    cSunB.setHex(tg.sunColor); sun.color.lerp(cSunB, w); sun.intensity = lerp(sun.intensity, tg.sunInt, w);
    cHemiB.setHex(tg.hemiSky); hemi.color.lerp(cHemiB, w); cGndB.setHex(tg.hemiGnd); hemi.groundColor.lerp(cGndB, w); hemi.intensity = lerp(hemi.intensity, tg.hemiInt, w);
    cFogB.setHex(tg.fog); fog.color.lerp(cFogB, w); fog.density = lerp(fog.density, tg.fogD, w);
    if (w > 0.5) { ka = tg.skyKey; kb = tg.skyKey; skyMix = 0; }
    skyInt = lerp(skyInt, tg.skyInt, w);
    skyTint = [lerp(skyTint[0], tg.skyTint[0], w), lerp(skyTint[1], tg.skyTint[1], w), lerp(skyTint[2], tg.skyTint[2], w)];
    envI = lerp(envI, tg.env, w); lightK = lerp(lightK, tg.lightK, w); lampK = lerp(lampK, tg.lamp, w);
    hazeAmt = lerp(hazeAmt, tg.skyKey === 'city' ? 0 : 1, w);
    autoSunDirTmp.set(tg.sunDir[0], tg.sunDir[1], tg.sunDir[2]).normalize(); sunDir.lerp(autoSunDirTmp, w).normalize();
    state.autoTimeW = w;
  } else state.autoTimeW = 0;
  // weather layer
  if (W) {
    snowAmt = W.snow; rainAmt = W.rain; wetVal = W.wet; fogMul = W.fogMul; wind = W.wind;
    lampK = Math.max(lampK, W.lamp);
    if (W.rain > 0.05 || W.snow > 1.0) lightK = Math.max(lightK, 0.58);   // headlights on in rain / blizzard
  }
  // V4.5 season + road overlay — real environment switch: sun/hemisphere tone · fog colour & density · sky tint ·
  // rain/snow particle amounts · road wetness/gloss shader (uWet). Terrain texture itself is unchanged (stated honestly).
  if (v45 && v45.envOverlay) {
    const ov = v45.envOverlay();   // null when both season & road are 'auto' → exact V4.4 baseline
    if (ov) {
      sun.intensity *= ov.sunMul; hemi.intensity *= ov.hemiMul;
      if (ov.fog != null) { cFogA.setHex(ov.fog); fog.color.lerp(cFogA, 0.55); }
      fogMul *= ov.fogMul;
      if (ov.skyTint) skyTint = [skyTint[0] * ov.skyTint[0], skyTint[1] * ov.skyTint[1], skyTint[2] * ov.skyTint[2]];
      if (ov.snow != null) snowAmt = ov.snow;
      if (ov.rain != null) rainAmt = ov.rain;
      if (ov.wet != null) wetVal = ov.wet;
      if (snowAmt > 1.0 || rainAmt > 0.05) lightK = Math.max(lightK, 0.5);
    }
  }
  fog.density *= fogMul;
  shared.uWet.value = wetVal;
  shared.uSss.value = FX.sss ? 1 : 0;
  state.wetVal = wetVal; state.rainAmt = rainAmt; state.weatherWind = wind; state.snowAmt = snowAmt;
  if (world && world.lampGlowMat) world.lampGlowMat.opacity = lampK;

  skyMat.uniforms.tA.value = skyTex[ka];
  skyMat.uniforms.tB.value = skyTex[kb];
  skyMat.uniforms.uMix.value = skyMix;
  skyMat.uniforms.uInt.value = skyInt * (FX.hdri ? 1 : 0);
  skyMat.uniforms.uTint.value.set(skyTint[0], skyTint[1], skyTint[2]);

  if (FX.hdri) {
    const key = T ? T.envKey : (t < 0.5 ? ka : kb);
    if (key !== envKey) { envKey = key; scene.environment = envMaps[key]; }
    scene.environmentIntensity = envI;
  } else { scene.environmentIntensity = 0; }

  // sun haze sprites follow the sun direction (time of day) & fade at night
  if (sunHaze.children.length >= 2) {
    sunHaze.children[0].position.copy(sunDir).multiplyScalar(1180);
    sunHaze.children[1].position.copy(sunDir).multiplyScalar(1150).setY(140);
  }
  sunHaze.visible = FX.volumetric && hazeAmt > 0.05;
  sunHaze.children.forEach((c) => { c.material.opacity = (c.scale.x > 1000 ? 0.38 : 0.9) * hazeAmt; });

  // precipitation visibility (snowfall / rainfall); snowstorm = denser + windier flakes
  snowfall.mat.opacity = Math.min(0.95, 0.75 * snowAmt);
  snowfall.mat.size = 0.15 * (snowAmt > 1 ? 1.15 : 1);
  snowfall.pts.visible = FX.particles && snowAmt > 0.02;
  rainfall.mat.opacity = 0.55 * rainAmt;
  rainfall.pts.visible = FX.particles && rainAmt > 0.02;

  // biome index
  state.biome = t < 0.5 ? a : b;

  // tunnel amount (echo + lights)
  const inTun = (!altWorld() && world.inTunnel(state.s)) ? 1 : 0;
  state.tunnel += (inTun - state.tunnel) * Math.min(1, dt * (inTun ? 3.2 : 2.2));
  if (Math.abs(state.tunnel) < 0.002) state.tunnel = 0;

  // V3.2: light curve across biomes; inside the tunnel it is always "night" for the car lights
  const lightK2 = Math.max(lightK, state.tunnel);
  state.lightK = lightK2;
  applyCarLighting(lightK2);
  world.updateTrafficLights(state.time);
}

// ------------------------------------------------------------------ particles update
const emitAcc = { spray: 0 };
function updateParticles(dt, f, walking) {
  if (!FX.particles) { updatePS(spray, dt, -4.2, 1.3); updatePS(sparks, dt, -14, 0.9); updatePS(flames, dt, 1.5, 2.5); return; }
  const q = QUALITY[qualityName];
  // falling snow around the camera (snowstorm: weatherWind accelerates the wind + fall speed)
  if (state.snowAmt > 0.02) {
    const { pos, seed, N } = snowfall;
    const n = Math.max(150, Math.floor(N * q.snow));
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    const wW = state.weatherWind || 1;
    const drift = 1 + (wW - 1) * 0.9, fallMul = 1 + (wW - 1) * 0.35;
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      const fall = seed[k + 1] * fallMul, ph = seed[k];
      pos[k] += (1.4 + Math.sin(state.time * 0.9 + ph) * 0.9) * dt * drift;
      pos[k + 1] -= fall * dt;
      pos[k + 2] += (0.6 + Math.cos(state.time * 0.7 + ph) * 0.8) * dt * drift;
      if (pos[k + 1] < cy - 4) pos[k + 1] += 26;
      if (pos[k + 1] > cy + 22) pos[k + 1] -= 26;
      if (pos[k] - cx > 32) pos[k] -= 64; else if (pos[k] - cx < -32) pos[k] += 64;
      if (pos[k + 2] - cz > 32) pos[k + 2] -= 64; else if (pos[k + 2] - cz < -32) pos[k + 2] += 64;
    }
    snowfall.geo.attributes.position.needsUpdate = true;
  }
  // falling rain around the camera (weather = 비): fast drops with a slight wind slant
  if (state.rainAmt > 0.02) {
    const { pos, seed, N } = rainfall;
    const n = Math.max(200, Math.floor(N * q.snow));
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    const wW = state.weatherWind || 1;
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      const fall = (20 + seed[i * 2] * 12), ph = seed[i * 2 + 1];
      pos[k] += (1.1 * wW + Math.sin(state.time * 1.3 + ph) * 0.3) * dt;
      pos[k + 1] -= fall * dt;
      pos[k + 2] += 0.5 * wW * dt;
      if (pos[k + 1] < cy - 4) pos[k + 1] += 24;
      if (pos[k + 1] > cy + 20) pos[k + 1] -= 24;
      if (pos[k] - cx > 24) pos[k] -= 48; else if (pos[k] - cx < -24) pos[k] += 48;
      if (pos[k + 2] - cz > 24) pos[k + 2] -= 48; else if (pos[k + 2] - cz < -24) pos[k + 2] += 48;
    }
    rainfall.geo.attributes.position.needsUpdate = true;
  }
  // tyre snow spray (snow biomes only) + wet road mist in city/coast
  if (!walking && state.mode === 'playing' && Math.abs(state.speed) > 10 && state.snowAmt > 0.15) {
    const speedNorm = Math.min(1, Math.abs(state.speed) / 90);
    const slippery = Math.min(1.3, state.slip) * state.snowAmt;
    const rate = (70 + 420 * speedNorm + slippery * 360 + (state.braking ? 240 : 0)) * q.particles * state.snowAmt;
    emitAcc.spray += rate * dt;
    const follow = 0.07 + 0.20 * speedNorm;
    const lifeBase = 0.22 + 0.42 * speedNorm;
    const cx = f.px + f.rx * state.lat, cz = f.pz + f.rz * state.lat;
    while (emitAcc.spray >= 1) {
      emitAcc.spray -= 1;
      const side = Math.random() < 0.5 ? -1 : 1;
      const px = cx - f.tx * 1.18 + f.rx * side * 0.83 + (Math.random() - 0.5) * 0.34;
      const pz = cz - f.tz * 1.18 + f.rz * side * 0.83 + (Math.random() - 0.5) * 0.34;
      const fwd = state.speed * follow * (0.5 + Math.random() * 1.0);
      const up = 0.6 + Math.random() * 2.5 + slippery * 1.3;
      const latR = side * (0.25 + Math.random() * 1.9) + state.latVel * 0.24;
      tmpV3.set(f.tx * fwd + f.rx * latR, up, f.tz * fwd + f.rz * latR);
      const rot = Math.random() * 6.283;
      const variant = Math.floor(Math.random() * 4);
      if (Math.random() < 0.62) {
        const b = 0.80 + Math.random() * 0.18;
        emitPS(spray, { x: px, y: 0.10, z: pz }, tmpV3, (0.55 + Math.random() * 0.55) * lifeBase,
          0.085 + Math.random() * 0.11, b, b * 0.985, b * 1.03, 3.4 + Math.random() * 1.6, 1.45, 0.92, rot, variant);
      } else {
        tmpV3.x *= 0.72; tmpV3.z *= 0.72; tmpV3.y *= 0.85;
        const b = 0.86 + Math.random() * 0.12;
        emitPS(spray, { x: px, y: 0.16, z: pz }, tmpV3, (0.9 + Math.random() * 0.7) * lifeBase,
          0.22 + Math.random() * 0.20, b, b * 0.96, b * 1.02, 2.0 + Math.random() * 1.1, 1.7, 0.46, rot, variant);
      }
    }
  }
  updatePS(spray, dt, -4.2, 1.3);
  updatePS(sparks, dt, -14, 0.9);
  updatePS(flames, dt, 1.5, 2.6);
}

// V3.2 biome-aware tyre trails: only the snow biomes (alpine / rest) leave the bright white snow trail;
// coast & city get a very faint dark wet smear; the tunnel leaves no trail at all.
const TRAIL_STYLE = [
  { visible: true, snow: true, color: 0xa9b6cd, base: 0.26, gain: 0.34, normal: 1.25 },   // 0 alpine — white snow trail
  { visible: true, snow: true, color: 0xa9b6cd, base: 0.26, gain: 0.34, normal: 1.25 },   // 1 rest — white snow trail
  { visible: false, snow: false, color: 0x151b24, base: 0, gain: 0, normal: 0.4 },         // 2 tunnel — none
  { visible: true, snow: false, color: 0x1b212a, base: 0.05, gain: 0.09, normal: 0.55 }, // 3 coast — faint wet dark
  { visible: true, snow: false, color: 0x151a22, base: 0.06, gain: 0.10, normal: 0.55 }, // 4 city — faint wet dark
];
function updateTrails(dt, f) {
  const b = state.biome;
  const st = TRAIL_STYLE[b] || TRAIL_STYLE[0];
  if (state.trailBiome !== b) {
    state.trailBiome = b;
    clearTrails(); // never carry a white snow strip across a biome border
    trailMat.color.setHex(st.color);
    trailMat.normalScale.set(st.normal, st.normal);
  }
  const vis = !!FX.normal && st.visible;
  trailL.mesh.visible = vis; trailR.mesh.visible = vis;
  if (!vis) { trailMat.opacity = 0; return; }
  if (state.mode !== 'playing' || Math.abs(state.speed) < 4 || state.appMode !== 'drive') { trailMat.opacity = st.base; return; }
  const cx = f.px + f.rx * state.lat, cz = f.pz + f.rz * state.lat;
  const I = state.braking ? 1.0 : 0.45 + 0.55 * Math.min(1, state.slip);
  trailMat.opacity = st.base + st.gain * I;
  for (const [tr, side] of [[trailL, -1], [trailR, 1]]) {
    const wx = cx - f.tx * 1.15 + f.rx * side * 0.86;
    const wz = cz - f.tz * 1.15 + f.rz * side * 0.86;
    const d = Math.hypot(wx - tr.lastX, wz - tr.lastZ);
    if (d > 0.55) {
      tr.dist += d;
      const hw = 0.125;
      tr.pts.push({ lx: wx - f.rx * hw, lz: wz - f.rz * hw, rx: wx + f.rx * hw, rz: wz + f.rz * hw, v: tr.dist / 1.1 });
      if (tr.pts.length > TRAIL_MAX) tr.pts.shift();
      tr.lastX = wx; tr.lastZ = wz;
    }
    writeTrail(tr);
  }
}

// ------------------------------------------------------------------ planar reflection pass
const reflectCam = new THREE.PerspectiveCamera();
reflectCam.layers.set(0);
const reflBias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const _cp = new THREE.Vector3(), _cd = new THREE.Vector3(), _cu = new THREE.Vector3();
function renderReflection() {
  if (!FX.reflection || state.appMode === 'interior') return;
  camera.getWorldPosition(_cp);
  camera.getWorldDirection(_cd);
  _cu.set(0, 1, 0).applyQuaternion(camera.quaternion);
  reflectCam.fov = camera.fov; reflectCam.aspect = camera.aspect; reflectCam.near = camera.near; reflectCam.far = camera.far;
  reflectCam.updateProjectionMatrix();
  reflectCam.position.set(_cp.x, -_cp.y, _cp.z);
  reflectCam.up.set(_cu.x, -_cu.y, _cu.z);
  reflectCam.lookAt(_cp.x + _cd.x, -(_cp.y + _cd.y), _cp.z + _cd.z);
  reflectCam.updateMatrixWorld();
  shared.uReflMatrix.value.copy(reflBias).multiply(reflectCam.projectionMatrix).multiply(reflectCam.matrixWorldInverse);
  shared.tReflect.value = post.rtReflect.texture;
  shared.uReflTexel.value.set(1 / Math.max(1, post.rtReflect.width), 1 / Math.max(1, post.rtReflect.height));
  renderer.setRenderTarget(post.rtReflect);
  renderer.render(scene, reflectCam);
  renderer.setRenderTarget(null);
}

// V3.1 rear-view mirror pass: camera just behind the rear glass looking back down the road
const _mp = new THREE.Vector3(), _ml = new THREE.Vector3();
function renderMirror() {
  const enabled = FX.reflection && qualityName !== 'LOW' && state.cameraMode === 'cockpit' && state.appMode === 'drive' && state.mode === 'playing';
  if (!enabled) { car.setMirrorTexture(null); return; }
  car.group.updateMatrixWorld(true);
  _mp.copy(car.cameraRig.mirrorPos); car.group.localToWorld(_mp);
  _ml.copy(car.cameraRig.mirrorLook); car.group.localToWorld(_ml);
  mirrorCam.position.copy(_mp); mirrorCam.up.set(0, 1, 0); mirrorCam.lookAt(_ml); mirrorCam.updateMatrixWorld();
  const prevVis = car.group.visible, prevTarget = renderer.getRenderTarget();
  car.group.visible = false; skyDome.visible = false;
  renderer.setRenderTarget(mirrorRT);
  renderer.render(scene, mirrorCam);
  renderer.setRenderTarget(prevTarget);
  skyDome.visible = true; car.group.visible = prevVis;
  mirrorRTState.rendered++;
  car.setMirrorTexture(mirrorRT.texture);
}

// ------------------------------------------------------------------ resize
let vw = 1, vh = 1;
function resize() {
  vw = window.innerWidth; vh = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, QUALITY[qualityName].dpr);
  renderer.setPixelRatio(dpr);
  renderer.setSize(vw, vh, false);
  camera.aspect = vw / vh;
  camera.updateProjectionMatrix();
  post.setSize(vw, vh, dpr);
  const scale = (vh * dpr) / (2 * Math.tan((camera.fov * Math.PI / 180) / 2));
  spray.mat.uniforms.uPointScale.value = scale;
  sparks.mat.uniforms.uPointScale.value = scale;
  flames.mat.uniforms.uPointScale.value = scale;
}
window.addEventListener('resize', resize);

// ------------------------------------------------------------------ render frame
let frameCount = 0;
function renderFrame() {
  if (shadowDirty) {
    shadowDirty = false;
    scene.traverse((o) => {
      if (!o.material) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of list) m.needsUpdate = true;
    });
  }
  const mb = FX.motionblur ? Math.min(1, Math.max(0, (Math.abs(state.speed) - 22) / 62)) * (state.nitroActive ? 1.0 : 0.72) : 0;
  post.mat.uniforms.uMotion.value = mb;
  post.mat.uniforms.uTime.value = state.time;
  skyDome.position.copy(camera.position);

  // blinking red aviation obstruction lights on city rooftops
  {
    const ph = Math.sin(state.time * 3.4);
    const k = ph > 0.15 ? 1.0 : 0.12;
    mats.aviationMat.color.setRGB(0.95 * k, 0.13 * k, 0.07 * k);
  }
  updateContactShadow();
  renderReflection();
  renderMirror();
  post.render(scene, camera);
  frameCount++;
  updateHud();
  if (frameCount % 4 === 0) { drawMinimap(); drawRadar(); }
}

// ------------------------------------------------------------------ minimap
const mmCtx = elMinimap.getContext('2d');
let mmBase = null, mmMap = null;
function buildMinimapBase() {
  const W = elMinimap.width, H = elMinimap.height;
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  const pts = [];
  for (let s = 0; s < L; s += 25) {
    const f = track.sample(s, {});
    pts.push([f.px, f.pz, s]);
    minX = Math.min(minX, f.px); maxX = Math.max(maxX, f.px);
    minZ = Math.min(minZ, f.pz); maxZ = Math.max(maxZ, f.pz);
  }
  const pad = 26;
  const sc = Math.min((W - pad * 2) / (maxX - minX), (H - pad * 2) / (maxZ - minZ));
  const ox = (W - (maxX - minX) * sc) / 2 - minX * sc, oz = (H - (maxZ - minZ) * sc) / 2 - minZ * sc;
  mmMap = { sc, ox, oz };
  mmBase = document.createElement('canvas'); mmBase.width = W; mmBase.height = H;
  const c = mmBase.getContext('2d');
  // V4.0 monochrome GTA-style route: hairline ghost casing + single restrained light line
  const seg = (i, w, col, blur) => {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(a[0] * sc + ox, a[1] * sc + oz); c.lineTo(b[0] * sc + ox, b[1] * sc + oz); c.stroke();
  };
  for (let i = 0; i < pts.length; i++) seg(i, 7, 'rgba(0,0,0,0.55)');
  // V4.2.1 30 km overview: each of the 5 zones is drawn in its zone colour (zones from world30_layout ZONES)
  if (altWorld()) {
    for (let i = 0; i < pts.length; i++) seg(i, 3, 'rgba(214,218,224,0.82)');
  } else {
    for (let i = 0; i < pts.length; i++) {
      const s0 = pts[i][2];
      const z = ZONES.find((zz) => s0 >= zz.s0 && s0 < zz.s1) || ZONES[0];
      seg(i, 3.4, z.color || 'rgba(214,218,224,0.82)');
    }
    // zone boundary ticks + tiny labels (canvas text, no DOM)
    const bounds = [0, 17, 28, 40, 59];   // V4.2.1: 5 zone start chunks on the 30 km loop
    c.font = '600 9px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const cIdx of bounds) {
      const sB = cIdx * world.chunkLen; if (sB >= L) continue;
      const fb = track.sample(sB, {});
      c.fillStyle = 'rgba(200,169,106,0.95)'; c.beginPath(); c.arc(fb.px * sc + ox, fb.pz * sc + oz, 2.6, 0, 6.283); c.fill();
    }
    for (const z of ZONES) {
      const mid = (z.s0 + z.s1) / 2;
      const fm = track.sample(mid, {});
      const lx = fm.px * sc + ox, lz = fm.pz * sc + oz;
      const dxc = lx - W / 2, dzc = lz - H / 2; const dl = Math.hypot(dxc, dzc) || 1;
      const tx = W / 2 + dxc * (1 + 34 / dl), tz = H / 2 + dzc * (1 + 34 / dl);
      c.fillStyle = 'rgba(10,12,16,0.72)'; c.fillRect(tx - 21, tz - 7, 42, 14);
      c.fillStyle = z.color || '#F1EFEA';
      c.fillText(z.short || z.id, Math.max(24, Math.min(W - 24, tx)), Math.max(10, Math.min(H - 10, tz)));
    }
  }
}
function drawMinimap() {
  if (!mmBase) buildMinimapBase();
  const W = elMinimap.width, H = elMinimap.height, c = mmCtx;
  c.clearRect(0, 0, W, H);
  c.drawImage(mmBase, 0, 0);
  const { sc, ox, oz } = mmMap;
  // destination marker
  const ds = destS(); const df = track.sample(ds, {});
  const dx = df.px * sc + ox, dz = df.pz * sc + oz;
  c.strokeStyle = 'rgba(200,169,106,0.9)'; c.lineWidth = 1.4;
  c.beginPath(); c.arc(dx, dz, 7.5, 0, 6.283); c.stroke();
  c.fillStyle = '#C8A96A'; c.beginPath(); c.arc(dx, dz, 2.6, 0, 6.283); c.fill();
  // traffic dots
  c.fillStyle = 'rgba(241,239,234,0.5)';
  for (const t of trafficPool) if (t.active) {
    const tf = track.sample(t.s, {});
    c.beginPath(); c.arc(tf.px * sc + ox, tf.pz * sc + oz, 2.4, 0, 6.283); c.fill();
  }
  // player arrow
  const pf = track.sample(state.s, {});
  const px = pf.px * sc + ox, pz = pf.pz * sc + oz;
  const yaw = Math.atan2(-pf.tx, -pf.tz);
  c.save(); c.translate(px, pz); c.rotate(-yaw);
  c.fillStyle = '#F6F4EF'; c.strokeStyle = '#0A0C10'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(0, -9); c.lineTo(5.6, 7); c.lineTo(0, 3.6); c.lineTo(-5.6, 7); c.closePath(); c.fill(); c.stroke();
  c.restore();
}

// ------------------------------------------------------------------ HUD
function updateHud() {
  elSpd.textContent = Math.round(Math.abs(state.speed) * 3.6);
  elGearBadge.textContent = state.gear === 'D' ? state.gearIdx : state.gear;
  elRpmFill.style.width = (Math.min(1, state.rpm) * 100).toFixed(0) + '%';
  const b = BIOMES[state.biome] || BIOMES[0];
  elBiomeName.textContent = b.short;
  elDist.textContent = fmtDist(state.dist);
  elNitroFill.style.width = (state.nitro * 100).toFixed(1) + '%';
  elNitroBar.classList.toggle('active', state.nitroActive);
  // steering wheel visual — identical 135° scale: 1:1 with the finger while dragging, then follows steerVis
  const wheelDeg = wheelDragId !== null ? (wheelAngle * 180 / Math.PI) : (state.steerVis * MAX_WHEEL_DEG);
  elWheelSpin.style.transform = `rotate(${wheelDeg.toFixed(1)}deg)`;
  // auto nav
  if (state.auto && state.appMode === 'drive') {
    const rem = remainToDest();
    elNavRemain.textContent = fmtDist(rem);
    const dest = BIOMES[state.destIdx];
    elNavDestName.textContent = dest.name;
    elNavBiome.textContent = `현재 · ${b.name}`;
  }
  // exit button — always tappable: dimmed only while moving (tap shows an explanation toast)
  const ex = canExit();
  elExitBtn.disabled = false;
  elExitBtn.classList.toggle('dim', !ex);
  // V3.6 HUD: vehicle condition + wanted stars
  if (elHealthFill) { elHealthFill.style.width = clamp(state.health, 0, 100).toFixed(0) + '%'; elHealthFill.classList.toggle('low', state.health < 30); }
  if (elFuelFill) elFuelFill.style.width = clamp(state.fuel, 0, 100).toFixed(0) + '%';
  if (elWanted) {
    const w = state.wanted;
    elWanted.classList.toggle('on', w > 0);
    if (w > 0) {
      setWantedStars(w);
      elWantedInfo.innerHTML = `벌금 <b>${fmtNum(w * FINE_PER_STAR)}</b> 코인 · ${Math.max(0, Math.ceil(WANTED_ESCAPE_SEC - state.wantedEscape))}s`;
    }
  }
  updatePhysHud();
}

// ------------------------------------------------------------------ input: keyboard
// V3.2: while typing in a text field (license plate input etc.) game hotkeys must never fire.
function isTextEntry(e) {
  const t = e.target;
  return !!(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable));
}
window.addEventListener('keydown', (e) => {
  if (isTextEntry(e)) return;
  if (creditsModal && creditsModal.isOpen) return;   // V4.1.5: modal owns ESC / Tab while open
  const c = e.code;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(c)) e.preventDefault();
  if (c === 'ArrowLeft' || c === 'KeyA') keys.left = true;
  if (c === 'ArrowRight' || c === 'KeyD') keys.right = true; // KeyD = steer right ONLY (never a gear key)
  if (c === 'ArrowUp' || c === 'KeyW') keys.up = true;
  if (c === 'ArrowDown' || c === 'KeyS') keys.down = true;
  if (c === 'KeyK') keys.handbrake = true;   // V4.2.2: handbrake / drift lever (rears lock → oversteer)
  if (c === 'Space' || c === 'ShiftLeft' || c === 'ShiftRight') keys.nitro = true;
  if (c === 'ShiftLeft' || c === 'ShiftRight') keys.sprint = true;
  if (e.repeat) return;
  audio.unlock();
  if (v49ModeKeyDown(c)) return;
  if (v48ModeKeyDown(c)) return;
  if (c === 'KeyF') toggleAll();
  if (c === 'KeyM') { audio.setMuted(!audio.muted); updateMuteUI(); }
  if (c === 'KeyC') { if (state.appMode === 'walk' || state.appMode === 'interior') toggleWalkCam(); else cycleCamera(); }
  if (c === 'KeyG') elGaragePanel.classList.toggle('open');
  if (c === 'KeyE') {
    if (state.cameraMode === 'drone') v43DroneKeys.down = true;   // V4.3 drone: E = altitude down
    else if (state.appMode === 'interior') { if (state.interiorAct) runInteriorAction(); else exitInterior(); }
    else if (state.appMode === 'walk') enterCar();
    else if (v46State.bayActive) v46WashStartAuto();
    else if (v46State.bayNear && Math.abs(state.speed) < 2.5) v46WashEnterBay();
    else if (v48BoardNear()) v48PromptInteract();
    else if (v49RoadNear()) v49RoadInteract();
    else if (v47EventNear()) v47EventInteract();
    else exitCar();
  }
  if (c === 'KeyU' && e.repeat === false) { if (state.mode === 'playing' && state.appMode === 'drive') { if (state.cameraMode === 'drone') droneExit(); else droneEnter(); } }   // V4.3 spectator drone toggle
  if (c === 'Tab') { e.preventDefault(); if (state.phone.open) closePhone(); else if (state.mode === 'playing') openPhone(); }
  if (c === 'KeyT') { if (state.appMode === 'drive') setAuto(!state.auto); }
  // V3.3 env hotkeys: L cycles radio, N cycles time of day, B cycles weather
  if (c === 'KeyL') { const o = RADIO_CHANNELS.map((m) => m.id); setRadio(o[(o.indexOf(state.radio) + 1) % o.length]); }
  if (c === 'KeyN') { const o = TIME_MODES.map((m) => m.id); setTimeOfDay(o[(o.indexOf(state.timeOfDay) + 1) % o.length]); }
  if (c === 'KeyB') { const o = WEATHER_MODES.map((m) => m.id); setWeather(o[(o.indexOf(state.weather) + 1) % o.length]); }
  // V3.2 gear keys: P / R / V(D) and 1 / 2 / 3 — unambiguous, no collision with WASD steering
  if (c === 'KeyP' || c === 'Digit1' || c === 'Numpad1') { setGear('P'); if (c === 'KeyP') v44PhotoKey(); }
  if (c === 'KeyR' || c === 'Digit2' || c === 'Numpad2') setGear('R');
  if (c === 'KeyV' || c === 'Digit3' || c === 'Numpad3') setGear('D');
  if (c === 'KeyZ') { if (state.auto) toast('오토 모드에서는 자동 점멸'); else { state.signalL = !state.signalL; state.signalR = false; toast(state.signalL ? '좌측 방향지시등 ON' : '좌측 방향지시등 OFF', 0.8); } }
  if (c === 'KeyX') { if (state.auto) toast('오토 모드에서는 자동 점멸'); else { state.signalR = !state.signalR; state.signalL = false; toast(state.signalR ? '우측 방향지시등 ON' : '우측 방향지시등 OFF', 0.8); } }
  // V3.5 hotkeys: O photo mode · H hazard lights · J interact (NPC on foot / building while driving) · Esc close
  if (c === 'KeyO') togglePhoto();
  if (c === 'KeyH') toggleHazard();
  if (c === 'KeyQ') { if (state.cameraMode === 'drone') v43DroneKeys.up = true; else if (jobMech) jobMech.keyDown(); }
  if (c === 'KeyJ') { if (!state.photo.on) { if (state.appMode === 'interior') { if (state.interiorAct) runInteriorAction(); else if (state.interior.kind !== 'building' && state.interior.owned) restAtHome(); }
    else if (state.appMode === 'walk') { if (nearNpc) interactNpc(nearNpc); else if (nearBldg) enterBuilding(nearBldg); else if (nearDoor) enterProperty(nearDoor); } else interactBuilding(); } }
  if (c === 'Escape') {
    if (state.photo.on) togglePhoto(false);
    else if (state.cameraMode === 'drone') droneExit();
    else if (state.passenger.mode) v43PassengerExit();
    else if (elMeetPanel && elMeetPanel.classList.contains('open')) v43CloseMeet();
    else if (elBoardPanel && elBoardPanel.classList.contains('open')) v43CloseBoard();
    else if (v45AnyPanelOpen && v45AnyPanelOpen()) v45CloseAllPanels();
    else if (v46State.panels.salon || v46State.panels.fashion) { v46CloseSalonPanel(); v46CloseFashionPanel(); }
    else if (v44AnyPanelOpen()) v44CloseAllPanels();
    else if (elPremiumModal.classList.contains('open')) closePremiumModal();
    else if (state.phone.open) closePhone();
    else if (elPropPanel.classList.contains('open')) closeProperties();
    else { closeShop(); closeJobs(); elGaragePanel.classList.remove('open'); closeStamps(); v422ClosePanel(); }
  }
  if (c === 'Enter') { if (state.mode === 'ready') startGame(); }
});
window.addEventListener('keyup', (e) => {
  if (isTextEntry(e)) return;
  const c = e.code;
  if (c === 'ArrowLeft' || c === 'KeyA') keys.left = false;
  if (c === 'ArrowRight' || c === 'KeyD') keys.right = false;
  if (c === 'ArrowUp' || c === 'KeyW') keys.up = false;
  if (c === 'ArrowDown' || c === 'KeyS') keys.down = false;
  if (c === 'KeyK') keys.handbrake = false;
  if (c === 'Space' || c === 'ShiftLeft' || c === 'ShiftRight') keys.nitro = false;
  if (c === 'ShiftLeft' || c === 'ShiftRight') keys.sprint = false;
  if (c === 'KeyQ' && !(state.cameraMode === 'drone')) { if (jobMech) jobMech.keyUp(); }
  if (c === 'KeyQ' && state.cameraMode === 'drone') v43DroneKeys.up = false;
  if (c === 'KeyE' && state.cameraMode === 'drone') v43DroneKeys.down = false;
  v48ModeKeyUp(c);
});

// ------------------------------------------------------------------ input: touch pedals & gear
// V3.2: pointer capture per pedal — a finger sliding slightly off the button keeps the pedal held;
// release happens only on pointerup / pointercancel (and only for the pointerId that pressed it),
// so simultaneous steering-wheel + gas/brake multi-touch never drops the throttle.
function bindHold(el, on, off) {
  let holdId = null;
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (holdId !== null) return; // this pedal is already held by another finger
    holdId = e.pointerId;
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
    on(); el.classList.add('on'); audio.unlock();
  });
  const release = (e) => {
    if (holdId === null || (e && e.pointerId !== undefined && e.pointerId !== holdId)) return;
    holdId = null; off(); el.classList.remove('on');
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('lostpointercapture', release);
}
bindHold(elPedalGas, () => { touchGas = true; }, () => { touchGas = false; });
bindHold(elPedalBrake, () => { touchBrake = true; }, () => { touchBrake = false; });
if (elPedalHand) bindHold(elPedalHand, () => { touchHandbrake = true; }, () => { touchHandbrake = false; });   // V4.2.2 handbrake

// steering wheel: drag to rotate (V3.4)
let wheelDragId = null, wheelPrevAng = 0, wheelPrevX = 0, wheelPrevValid = false;
function wheelCenter() { const r = elWheel.getBoundingClientRect(); return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; }
function pointerAngle(e, c) { return Math.atan2(e.clientY - c.cy, e.clientX - c.cx); }
// 2° centre dead zone, linear up to ±MAX_WHEEL_DEG at full lock (wheelSteer ∈ [-1, 1])
function wheelDeadzone(rad) {
  const dead = WHEEL_DEAD_DEG * Math.PI / 180;
  const a = Math.abs(rad);
  if (a <= dead) return 0;
  return Math.sign(rad) * Math.min(1, (a - dead) / (MAX_WHEEL_RAD - dead));
}
elWheel.addEventListener('pointerdown', (e) => {
  e.preventDefault(); e.stopPropagation(); audio.unlock();
  if (wheelDragId !== null) return;
  wheelDragId = e.pointerId;
  wheelAngle = clamp(state.steerVis * MAX_WHEEL_RAD, -MAX_WHEEL_RAD, MAX_WHEEL_RAD);
  wheelAngleVel = 0; wheelSteer = wheelDeadzone(wheelAngle);
  const c = wheelCenter();
  wheelPrevAng = pointerAngle(e, c); wheelPrevX = e.clientX;
  wheelPrevValid = Math.hypot(e.clientX - c.cx, e.clientY - c.cy) >= WHEEL_CENTER_PX;
  try { elWheel.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
});
elWheel.addEventListener('pointermove', (e) => {
  if (e.pointerId !== wheelDragId) return;
  const c = wheelCenter();
  const dx = e.clientX - c.cx, dy = e.clientY - c.cy;
  const r = Math.hypot(dx, dy);
  let d;
  if (r < WHEEL_CENTER_PX) {
    // V3.4: atan2 flips through ±180° at the hub — never accumulate an angle inside the centre circle;
    // a tiny horizontal nudge keeps the motion alive without snapping the wheel.
    d = clamp((e.clientX - wheelPrevX) / WHEEL_CENTER_PX * 0.06, -0.12, 0.12);
    wheelPrevValid = false;
  } else {
    const ang = Math.atan2(dy, dx);
    if (wheelPrevValid) {
      d = ang - wheelPrevAng;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
    } else d = 0;                          // re-entering the ring resumes from the real angle — no jump
    wheelPrevAng = ang; wheelPrevValid = true;
  }
  wheelPrevX = e.clientX;
  d = clamp(d, -WHEEL_MAX_STEP_RAD, WHEEL_MAX_STEP_RAD);   // per-event spike guard
  wheelAngleVel = 0;
  wheelAngle = clamp(wheelAngle + d, -MAX_WHEEL_RAD, MAX_WHEEL_RAD);
  wheelSteer = wheelDeadzone(wheelAngle);
});
const endWheel = (e) => {
  if (e.pointerId !== wheelDragId) return;
  wheelDragId = null; wheelAngleVel = 0;   // V3.4: no snap to 0 — the speed-proportional spring centres it
};
elWheel.addEventListener('pointerup', endWheel);
elWheel.addEventListener('pointercancel', endWheel);

// ------------------------------------------------------------------ input: look drag (walk) / joystick
const joy = { active: false, id: null, x: 0, y: 0 };
elJoyBase.addEventListener('pointerdown', (e) => {
  e.preventDefault(); e.stopPropagation();
  joy.active = true; joy.id = e.pointerId;
  try { elJoyBase.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
  updateJoy(e);
});
function updateJoy(e) {
  const r = elJoyBase.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2);
  const m = Math.hypot(dx, dy);
  if (m > 1) { dx /= m; dy /= m; }
  joy.x = dx; joy.y = -dy;
  elJoyKnob.style.transform = `translate(${(dx * 34).toFixed(1)}px, ${(dy * 34).toFixed(1)}px)`;
}
elJoyBase.addEventListener('pointermove', (e) => { if (e.pointerId !== joy.id) return; updateJoy(e); });
const endJoy = (e) => {
  if (e.pointerId !== joy.id) return;
  joy.active = false; joy.id = null; joy.x = 0; joy.y = 0;
  elJoyKnob.style.transform = 'translate(0px, 0px)';
};
elJoyBase.addEventListener('pointerup', endJoy);
elJoyBase.addEventListener('pointercancel', endJoy);

function isUiTarget(e) {
  return e.target && e.target.closest && e.target.closest('button, #fxPanel, #nav, #garagePanel, #steerWheel, .pedal, #gearBar, #exitBtn, #enterBtn, #joyBase, .overlay, .hud-tr, #envPanel, #shopPanel, #jobsPanel, #stampsPanel, #premiumModal, #photoBar, #npcBox, #nearbyBtn, #wallet, #missionHud, #radarWrap, #phonePanel, #propPanel, #homeBtn, #bldgBtn, #interiorUI, #interiorAct, #npcChoices, #phoneBtn, #propTabs, #fsdViewBtn, #fsdHud, #jobMech, #jmViewfinder, #trialHud, .sd-credits-overlay, #meetHud, #droneHud, #paxHud, #meetPrompt, #meetPanel, #boardPanel');
}
// walk look drag on the canvas
window.addEventListener('pointerdown', (e) => {
  if (isUiTarget(e)) return;
  audio.unlock();
  if (state.mode === 'ready') { startGame(); return; }
  if (elMenuTray.classList.contains('open')) setMenuOpen(false);
  if (state.photo.on) { photoDragId = e.pointerId; lookLastX = e.clientX; lookLastY = e.clientY; return; }
  // V4.3: passenger look-around drag / spectator drone rotate drag
  if (state.cameraMode === 'passenger') { dragLookId = e.pointerId; lookLastX = e.clientX; lookLastY = e.clientY; return; }
  if (state.cameraMode === 'drone') { dragLookId = e.pointerId; lookLastX = e.clientX; lookLastY = e.clientY; return; }
  if (state.appMode === 'walk' || state.appMode === 'interior') { dragLookId = e.pointerId; lookLastX = e.clientX; lookLastY = e.clientY; }
});
window.addEventListener('pointermove', (e) => {
  if (state.photo.on && e.pointerId === photoDragId) {
    const dx = e.clientX - lookLastX, dy = e.clientY - lookLastY;
    lookLastX = e.clientX; lookLastY = e.clientY;
    PHOTO.yaw -= dx * 0.006;
    PHOTO.pitch = clamp(PHOTO.pitch + dy * 0.004, 0.02, 1.25);
    updatePhotoCamera();
    return;
  }
  // V4.3: passenger look-around (yaw ±120°, pitch ±40°) — held in state.passenger so tests can inspect it
  if (state.cameraMode === 'passenger' && e.pointerId === dragLookId) {
    const dx = e.clientX - lookLastX, dy = e.clientY - lookLastY;
    lookLastX = e.clientX; lookLastY = e.clientY;
    state.passenger.lookYaw = clamp(state.passenger.lookYaw - dx * 0.0042, -2.1, 2.1);
    state.passenger.lookPitch = clamp(state.passenger.lookPitch - dy * 0.0035, -0.7, 0.7);
    return;
  }
  // V4.3: spectator drone rotation (drag dx = yaw, dy = pitch)
  if (state.cameraMode === 'drone' && e.pointerId === dragLookId) {
    const dx = e.clientX - lookLastX, dy = e.clientY - lookLastY;
    lookLastX = e.clientX; lookLastY = e.clientY;
    v43DroneDrag.dyaw += -dx * 0.0042;
    v43DroneDrag.dpitch += -dy * 0.0035;
    return;
  }
  if (state.appMode === 'walk' && e.pointerId === dragLookId) {
    const dx = e.clientX - lookLastX, dy = e.clientY - lookLastY;
    lookLastX = e.clientX; lookLastY = e.clientY;
    state.walk.yaw -= dx * 0.0042;
    state.walk.pitch = clamp(state.walk.pitch - dy * 0.0035, -1.1, 1.1);
  }
  if (state.appMode === 'interior' && e.pointerId === dragLookId) {
    const dx = e.clientX - lookLastX, dy = e.clientY - lookLastY;
    lookLastX = e.clientX; lookLastY = e.clientY;
    state.interior.yaw -= dx * 0.0042;
    state.interior.pitch = clamp(state.interior.pitch - dy * 0.0035, -1.0, 1.0);
  }
});
const endLook = (e) => { if (e.pointerId === dragLookId) dragLookId = null; if (e.pointerId === photoDragId) photoDragId = null; };
window.addEventListener('pointerup', endLook);
window.addEventListener('pointercancel', endLook);
window.addEventListener('contextmenu', (e) => e.preventDefault());

// ==================================================================================================
// V3.5 — wallet · shop (cars / tuning / packs) · jobs (12) · NPC crew · photo mode · wipers · hazard
// ==================================================================================================
function refreshWalletUI() {
  if (elCoinTxt) elCoinTxt.textContent = fmtNum(save.coins);
  if (elGemTxt) elGemTxt.textContent = String(save.diamonds);
  if (elShopWallet) elShopWallet.textContent = `코인 ${fmtNum(save.coins)} · 젬 ${save.diamonds}`;
  if (elStampTxt) elStampTxt.textContent = `${STAMP_IDS.filter((id) => save.stamps[id]).length}/5`;
}
function gainCoins(n, kind = 'bonus') {
  n = Math.floor(n); if (!(n > 0)) return 0;
  addCoins(save, n);
  const bucket = { dist: 'distCoins', drift: 'driftCoins', job: 'jobCoins', stamp: 'stampCoins' }[kind];
  if (bucket && save.stats[bucket] != null) save.stats[bucket] += n;
  persist(); refreshWalletUI();
  return n;
}
function gainDiamonds(n) {
  n = Math.floor(n); if (!(n > 0)) return 0;
  addDiamonds(save, n); persist(); refreshWalletUI();
  return n;
}
// ==================================================================================================
// V4.1.4 — developer TEST MODE (overlay, never writes the real save) + 60 s FREE CAR TRIAL
// ==================================================================================================
function applyTestOverlay() {
  // every car (CARS) and every tuning part unlocked + 999,999 coins shown — everything above lives only in memory
  for (const c of CARS) if (!save.ownedCars.includes(c.id)) save.ownedCars.push(c.id);
  for (const k of Object.keys(PART_PRICES)) {
    if (!save.ownedParts[k]) save.ownedParts[k] = [];
    for (const id of Object.keys(PART_PRICES[k])) if (!save.ownedParts[k].includes(id)) save.ownedParts[k].push(id);
  }
  // V4.1.5: unlock all 59 group-tuning parts too (memory overlay only)
  if (!save.tuningOwned) save.tuningOwned = {};
  for (const p of getAllTuningParts()) save.tuningOwned[p.id] = true;
  save.coins = 999999;
  if (save.diamonds < 999) save.diamonds = 999;
  resetTuningCaches();
}
function refreshTestModeUI() {
  if (elTestModeTxt) elTestModeTxt.textContent = testMode ? 'ON' : 'OFF';
  if (elTestModeBtn) { elTestModeBtn.classList.toggle('on', testMode); elTestModeBtn.setAttribute('aria-pressed', testMode ? 'true' : 'false'); }
  document.body.classList.toggle('test-mode', testMode);
}
function setTestMode(on) {
  on = !!on;
  if (on === testMode) return testMode;
  if (on) {
    testSnapshot = { save: JSON.parse(JSON.stringify(save)), garage: { ...garage } };
    testMode = true;
    applyTestOverlay();
    writeTestModePref(true);
    refreshTestModeUI(); refreshWalletUI(); syncGarageLocks(); if (elGaragePanel && elGaragePanel.classList.contains('open')) syncGarageUI();
    if (elShopPanel && elShopPanel.classList.contains('open')) buildShopBody();
    if (elStampsPanel && elStampsPanel.classList.contains('open')) refreshStampsUI();
    toast('테스트 모드 ON — 전 차종·전 파츠 무료 해금 · 코인 999,999 (원래 세이브는 저장되지 않음)', 2.6);
    audio.click(620);
  } else {
    testMode = false;
    writeTestModePref(false);
    if (testSnapshot) {
      for (const k of Object.keys(save)) delete save[k];
      Object.assign(save, JSON.parse(JSON.stringify(testSnapshot.save)));
      for (const k of Object.keys(garage)) delete garage[k];
      Object.assign(garage, testSnapshot.garage);
      testSnapshot = null;
    }
    if (carTrial) clearCarTrialState();
    persistSave(save); saveGarage();
    if (!ownsCar(state.carId)) { const backCar = ownsCar(garage.car) ? garage.car : ((save.ownedCars && save.ownedCars[0]) || FREE_DEFAULT.car || 'sedan'); selectCar(backCar, { silent: true }); }
    syncGarageLocks(); if (elGaragePanel && elGaragePanel.classList.contains('open')) syncGarageUI();
    refreshWalletUI(); buildShopBody(); buildJobsUI(); refreshStampsUI();
    toast('테스트 모드 OFF — 원래 세이브를 그대로 복원했어요', 2.2);
    audio.click(360);
  }
  resetTuningCaches();
  if (elGaragePanel && elGaragePanel.classList.contains('open')) syncGarageUI();
  if (elShopPanel && elShopPanel.classList.contains('open') && shopTab === 'parts') buildShopBody();
  refreshTestModeUI();
  return testMode;
}

// ---- 60 s free trial of a locked shop car ------------------------------------------------
const CAR_TRIAL_SECONDS = 60;
let carTrial = null;   // { carId, prevCarId, endsAt }
function clearCarTrialState() {
  carTrial = null;
  if (elTrialHud) elTrialHud.classList.remove('open');
}
function updateCarTrial() {
  if (!carTrial) return;
  const left = carTrial.endsAt - state.time;
  if (left <= 0) { endCarTrial('expire'); return; }
  if (elTrialName) elTrialName.textContent = getBrandInfo(carTrial.carId).fullName;
  if (elTrialTxt) elTrialTxt.textContent = `${Math.max(1, Math.ceil(left))}초`;
  if (elTrialHud && !elTrialHud.classList.contains('open')) elTrialHud.classList.add('open');
}
function startCarTrial(id) {
  const c = findCar(id); if (!c) return { ok: false, reason: 'unknown' };
  if (ownsCar(id)) return { ok: false, reason: 'owned' };
  if (jobCtx.active) { toast('미션 중에는 시승할 수 없어요 — 미션을 먼저 끝내 주세요', 1.7); return { ok: false, reason: 'job' }; }
  if (state.photo.on) togglePhoto(false);
  if (state.appMode === 'interior') exitInterior();
  if (state.appMode === 'walk') { state.appMode = 'drive'; refreshModeUI(); snapCamera(); }
  if (carTrial) clearCarTrialState();
  const prevCarId = (garage.car && ownsCar(garage.car)) ? garage.car : (save.ownedCars.find((x) => CARS.some((cc) => cc.id === x)) || STARTER_CAR_IDS[0]);
  carTrial = { carId: id, prevCarId, endsAt: state.time + CAR_TRIAL_SECONDS };
  closeShop();
  selectCar(id, { silent: true, trial: true });
  toast(`무료 시승 ${CAR_TRIAL_SECONDS}초 시작 — ${getBrandInfo(c.id).fullName}`, 1.8);
  audio.click(560);
  return { ok: true, carId: id, prevCarId, seconds: CAR_TRIAL_SECONDS };
}
function endCarTrial(reason = 'expire') {
  if (!carTrial) return false;
  const t = carTrial;
  clearCarTrialState();
  if (reason === 'expire' || reason === 'manual' || reason === 'other') {
    if (state.carId === t.carId) selectCar(ownsCar(t.prevCarId) ? t.prevCarId : (save.ownedCars[0] || STARTER_CAR_IDS[0]), { silent: true, fromTrial: true });
    if (reason === 'expire') toast(`시승 시간 종료 — ${getBrandInfo(t.carId).fullName}을(를) 구매하면 계속 탑승할 수 있어요`, 2.2);
    else if (reason === 'manual') toast(`시승 종료 — ${getBrandInfo(t.prevCarId).fullName} 복귀`, 1.7);
  }
  return true;
}
if (elTestModeBtn) elTestModeBtn.addEventListener('click', (e) => { e.stopPropagation(); setTestMode(!testMode); });
if (elTrialEnd) elTrialEnd.addEventListener('click', (e) => { e.stopPropagation(); endCarTrial('manual'); });
if (elTrialHud) elTrialHud.addEventListener('pointerdown', (e) => e.stopPropagation());
refreshTestModeUI();

// test / dev helper: own every car and every part (keeps coins untouched)
function debugGrantAll() {
  for (const c of CARS) ownCar(save, c.id);
  for (const k of Object.keys(PART_PRICES)) for (const id of Object.keys(PART_PRICES[k])) ownPart(save, k, id);
  if (!save.tuningOwned) save.tuningOwned = {};
  for (const p of getAllTuningParts()) save.tuningOwned[p.id] = true;   // V4.1.5: group tuning parts too
  persist(); refreshWalletUI(); resetTuningCaches(); syncGarageLocks();
  return { cars: save.ownedCars.length, parts: Object.fromEntries(Object.keys(save.ownedParts).map((k) => [k, save.ownedParts[k].length])), tuningParts: Object.keys(save.tuningOwned).length };
}
elWallet.addEventListener('click', (e) => { e.stopPropagation(); openStamps(); });

// reset all progress (wallet, owned cars/parts, stamps, jobs) — back to a fresh save with the starter car
function resetSave() {
  if (carTrial) clearCarTrialState();
  const def = defaultSave();
  for (const k of Object.keys(save)) delete save[k];
  Object.assign(save, def);
  persist();
  // keep the same garage object reference (window.__game.garage & tests hold it) — mutate in place
  const freshGarage = { ...FREE_DEFAULT };
  for (const k of Object.keys(garage)) delete garage[k];
  Object.assign(garage, freshGarage);
  saveGarage();
  resetTuningCaches();
  syncGarageUI();
  selectCar(FREE_DEFAULT.car, { silent: true });
  refreshWalletUI(); refreshStampsUI(); buildShopBody(); buildJobsUI();
  try { if (v44) v44OnSaveReset(); } catch (e) { /* V4.4 market listings voided on save reset */ }
  return { coins: save.coins, diamonds: save.diamonds, ownedCars: save.ownedCars.slice(), car: garage.car };
}

// ---------------------------------------------------------------- premium modal (mock Play Billing slot)
function showPremiumModal(msg) {
  elPremiumMsg.textContent = msg || BILLING_PENDING_MESSAGE;
  elPremiumModal.classList.add('open');
}
function closePremiumModal() { elPremiumModal.classList.remove('open'); }
elPremiumClose.addEventListener('click', (e) => { e.stopPropagation(); closePremiumModal(); });
elPremiumModal.addEventListener('click', (e) => { if (e.target === elPremiumModal) closePremiumModal(); });

// ---------------------------------------------------------------- shop UI
let shopTab = 'cars';
let shopCarFilter = 'all';
let shopTuningGroup = null;   // V4.1.5: group tuning tab in the shop parts list (defaults to the current car's group)
function partName(key, id) {
  if (key === 'plate') return '커스텀 번호판';
  const spec = GARAGE_SPEC.find((s) => s.key === key);
  const opt = spec && spec.list ? spec.list.find((o) => o.id === id) : null;
  return opt ? opt.name : String(id);
}
function openShop(tab) {
  if (tab) shopTab = tab;
  shopTuningGroup = null;   // V4.1.5: the shop group-tuning tab follows the current car's group when the shop opens
  setMenuOpen(false);
  if (elCharPanel) { elCharPanel.classList.remove('open'); charPreviewOn = false; }
  elShopPanel.classList.add('open');
  elGaragePanel.classList.remove('open');
  elJobsPanel.classList.remove('open');
  elStampsPanel.classList.remove('open');
  elShopTabs.querySelectorAll('.s-tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === shopTab));
  buildShopBody();
  audio.click(520);
}
function closeShop() { elShopPanel.classList.remove('open'); }
function setShopTab(tab) {
  if (!['cars', 'parts', 'packs'].includes(tab)) return;
  shopTab = tab;
  elShopTabs.querySelectorAll('.s-tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === shopTab));
  buildShopBody();
}
elShopTabs.addEventListener('click', (e) => {
  const b = e.target.closest ? e.target.closest('.s-tab') : null;
  if (b) { e.stopPropagation(); setShopTab(b.dataset.tab); }
});
elShopClose.addEventListener('click', (e) => { e.stopPropagation(); closeShop(); });
elShopPanel.addEventListener('pointerdown', (e) => e.stopPropagation());
elShopBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  if (elShopPanel.classList.contains('open')) closeShop(); else openShop();
});
function buildShopBody() {
  elShopBody.innerHTML = '';
  elShopBody.scrollTop = 0;
  if (shopTab === 'cars') buildShopCars();
  else if (shopTab === 'parts') buildShopParts();
  else buildShopPacks();
  refreshWalletUI();
}
// ---------------------------------------------------------------- V4.1.1 character customisation (≡ → 캐릭터)
// Spec JSON { gender, skin, hairStyle, hairColor, topColor, bottomColor } (localStorage snowdrift3d.character.v1).
// Opening the panel pops the player out of the car (when stopped) so the live 3D character faces the camera and
// slowly turns while options are switched.
let charPreviewOn = false, charSpin = 0;
function charSpecSummary(s) {
  const O = CHARACTER_OPTIONS;
  const g = s.gender === 'f' ? '여성' : '남성';
  const outfit = O.topStyle && O.topStyle[s.topStyle] ? O.topStyle[s.topStyle].name : '';
  return `${g} · ${O.skin[s.skin].name} · ${O.hairStyle[s.hairStyle].name} 헤어 · ${outfit}`;
}
function refreshCharSpecTxt() { if (elCharSpecTxt && playerChar) elCharSpecTxt.textContent = charSpecSummary(playerChar.spec); }
function buildCharPanel() {
  if (!elCharBody || !playerChar) return;
  const cur = playerChar.spec, O = CHARACTER_OPTIONS;
  // V4.5.1: hair styles belong to a sex (short02/short04 = male · long01/ponytail01 = female) — the list shows the
  // current sex's styles while keeping the ORIGINAL CHARACTER_OPTIONS index as the button value.
  const draw = (hostId, entries, key, kind) => {
    const el = $(hostId); if (!el) return;
    el.innerHTML = '';
    entries.forEach(({ it, val }) => {
      const v = val != null ? val : (it.id != null ? it.id : 0);
      const on = String(cur[key]) === String(v);
      const b = document.createElement('button');
      b.dataset.key = key; b.dataset.val = String(v); b.title = it.name; b.setAttribute('aria-label', it.name);
      if (kind === 'swatch') {
        b.className = 'c-swatch' + (on ? ' on' : '');
        b.style.background = '#' + it.color.toString(16).padStart(6, '0');
      } else {
        b.className = 'c-chip' + (on ? ' on' : ''); b.textContent = it.name;
      }
      el.appendChild(b);
    });
  };
  const idxRows = (arr) => arr.map((it, i) => ({ it, val: i }));
  draw('charGender', O.gender.map((it) => ({ it, val: it.id })), 'gender', 'chip');
  draw('charSkin', idxRows(O.skin), 'skin', 'swatch');
  draw('charHairStyle', idxRows(O.hairStyle).filter((r) => r.it.sex === cur.gender), 'hairStyle', 'chip');
  if ($('charTopStyle')) draw('charTopStyle', idxRows(O.topStyle || []), 'topStyle', 'chip');
  draw('charHairColor', idxRows(O.hairColor), 'hairColor', 'swatch');
  draw('charTop', idxRows(O.topColor), 'topColor', 'swatch');
  draw('charBottom', idxRows(O.bottomColor), 'bottomColor', 'swatch');
  refreshCharSpecTxt();
}
function applyCharacterSpec(patch, o = {}) {
  if (!playerChar) return Promise.resolve(null);
  const p = playerChar.setSpec(patch, o);
  buildCharPanel();
  refreshCharSpecTxt();
  return p;
}
function resetCharacterSpec() { return applyCharacterSpec({ ...DEFAULT_SPEC }); }
function openCharPanel() {
  if (!playerChar) return false;
  setMenuOpen(false);
  elShopPanel.classList.remove('open'); elGaragePanel.classList.remove('open'); elJobsPanel.classList.remove('open'); elStampsPanel.classList.remove('open');
  if (elPropPanel) elPropPanel.classList.remove('open');
  closePhone(); closeInteriorPanelSafe();
  elCharPanel.classList.add('open');
  if (state.appMode === 'drive') { if (!exitCar()) toast('정차 후 하차하면 캐릭터 미리보기가 표시됩니다', 1.4); }
  if (state.appMode === 'walk' && state.walkCam !== 'third') toggleWalkCam();
  charPreviewOn = true; charSpin = 0;
  buildCharPanel(); audio.click(520);
  return true;
}
function closeInteriorPanelSafe() { /* placeholder: character panel never sits on top of an open interior */ }
function closeCharPanel() { elCharPanel.classList.remove('open'); charPreviewOn = false; }
if (elCharBtn) elCharBtn.addEventListener('click', (e) => { e.stopPropagation(); setMenuOpen(false); if (elCharPanel.classList.contains('open')) closeCharPanel(); else openCharPanel(); });
if (elCharClose) elCharClose.addEventListener('click', (e) => { e.stopPropagation(); closeCharPanel(); });
if (elCharPanel) elCharPanel.addEventListener('pointerdown', (e) => e.stopPropagation());
if (elCharReset) elCharReset.addEventListener('click', (e) => { e.stopPropagation(); resetCharacterSpec(); toast('캐릭터 기본값으로 초기화', 1.0); });
if (elCharBody) elCharBody.addEventListener('click', (e) => {
  const b = e.target && e.target.closest ? e.target.closest('button') : null;
  if (!b || !b.dataset || !b.dataset.key) return;
  e.stopPropagation();
  const key = b.dataset.key;
  const val = key === 'gender' ? b.dataset.val : Number(b.dataset.val);
  applyCharacterSpec({ [key]: val });
  audio.click(440);
});
function buildShopCars() {
  const filt = document.createElement('div'); filt.className = 'g-opts'; filt.id = 'shopCarFilter'; filt.style.paddingBottom = '8px';
  for (const cat of CAR_CATS) {
    const fb = document.createElement('button'); fb.className = 's-filter' + (cat.id === shopCarFilter ? ' on' : ''); fb.dataset.cat = cat.id;
    fb.textContent = cat.name;
    fb.addEventListener('click', (e) => { e.stopPropagation(); shopCarFilter = cat.id; buildShopBody(); });
    filt.appendChild(fb);
  }
  elShopBody.appendChild(filt);
  for (const c of CARS) {
    if (shopCarFilter !== 'all' && c.cat !== shopCarFilter) continue;
    const owned = ownsCar(c.id);
    const price = priceOfCar(c.id);
    const card = document.createElement('div'); card.className = 's-card' + (owned ? ' owned' : ''); card.dataset.car = c.id;
    // V4.1.5: virtual brand emblem + display name on shop cards (license strings stay in CAR_META.credit / credits modal only)
    const bi = getBrandInfo(c.id);
    const main = document.createElement('div'); main.className = 's-main';
    const em = createEmblemNode(c.id, { size: 26, className: 'car-emblem s-emblem' });
    if (em) main.appendChild(em);
    const mtx = document.createElement('div'); mtx.className = 's-main-txt';
    const b1 = document.createElement('b'); b1.textContent = bi.fullName;
    const sp = document.createElement('span'); sp.textContent = `${bi.brand} · ${bi.segment} · ${bi.countryKo}`;
    mtx.appendChild(b1); mtx.appendChild(sp);
    main.appendChild(mtx);
    const side = document.createElement('div'); side.className = 's-side';
    if (owned) {
      const tag = document.createElement('span'); tag.className = 's-tag owned'; tag.textContent = '보유 중'; side.appendChild(tag);
      const btn = document.createElement('button'); btn.className = 's-btn'; btn.textContent = state.carId === c.id ? '탑승 중' : '탑승';
      btn.disabled = state.carId === c.id;
      btn.addEventListener('click', (e) => { e.stopPropagation(); equipCar(c.id); });
      side.appendChild(btn);
    } else {
      const btnC = document.createElement('button'); btnC.className = 's-btn coin'; btnC.textContent = `코인 ${fmtNum(price.coins)}`;
      btnC.addEventListener('click', (e) => { e.stopPropagation(); buyCarWithCoins(c.id); });
      side.appendChild(btnC);
      if (price.diamonds) {
        const btnD = document.createElement('button'); btnD.className = 's-btn gem'; btnD.textContent = `젬 ${price.diamonds}`;
        btnD.addEventListener('click', (e) => { e.stopPropagation(); buyCarWithDiamonds(c.id); });
        side.appendChild(btnD);
      }
      // V4.1.4: 60 s free trial on every locked car card
      const trialing = !!(carTrial && carTrial.carId === c.id);
      const btnT = document.createElement('button'); btnT.className = 's-btn trial';
      btnT.textContent = trialing ? `시승 중 · ${Math.max(1, Math.ceil(carTrial.endsAt - state.time))}초` : `무료 시승 (${CAR_TRIAL_SECONDS}초)`;
      btnT.disabled = trialing;
      btnT.addEventListener('click', (e) => { e.stopPropagation(); startCarTrial(c.id); });
      side.appendChild(btnT);
    }
    card.appendChild(main); card.appendChild(side);
    elShopBody.appendChild(card);
  }
}
function shopSwatch(key, opt) {
  if (['paint', 'caliper', 'wheel', 'drl', 'ambient'].includes(key) && opt && typeof opt.hex === 'number') {
    const s = document.createElement('span'); s.className = 'g-swatch'; s.style.background = '#' + opt.hex.toString(16).padStart(6, '0');
    return s;
  }
  return null;
}
function buildShopParts() {
  for (const spec of GARAGE_SPEC) {
    if (spec.key === 'car') continue;
    const sec = document.createElement('div'); sec.className = 's-sec';
    const head = document.createElement('div'); head.className = 's-sec-head';
    const hb = document.createElement('b'); hb.textContent = spec.label;
    const hs = document.createElement('span'); hs.textContent = spec.sub;
    head.appendChild(hb); head.appendChild(hs); sec.appendChild(head);
    if (spec.key === 'plate') {
      const owned = ownsPart('plate', 'custom');
      const row = document.createElement('div'); row.className = 's-opt' + (owned ? '' : ' locked'); row.dataset.key = 'plate'; row.dataset.v = 'custom';
      const nm = document.createElement('span'); nm.className = 's-opt-nm'; nm.textContent = '커스텀 번호판 (자유 입력)';
      const rt = document.createElement('span'); rt.className = 's-opt-r';
      if (owned) {
        const t = document.createElement('span'); t.className = 's-tag owned'; t.textContent = '보유 · 내 차고에서 입력';
        rt.appendChild(t);
      } else {
        const bc = document.createElement('button'); bc.className = 's-btn coin'; bc.textContent = '코인 100';
        bc.addEventListener('click', (e) => { e.stopPropagation(); buyPartWithCoins('plate', 'custom'); });
        rt.appendChild(bc);
      }
      row.appendChild(nm); row.appendChild(rt); sec.appendChild(row);
      elShopBody.appendChild(sec);
      continue;
    }
    for (const opt of spec.list) {
      const owned = ownsPart(spec.key, opt.id);
      const price = priceOfPart(spec.key, opt.id);
      const row = document.createElement('div'); row.className = 's-opt' + (owned ? '' : ' locked'); row.dataset.key = spec.key; row.dataset.v = opt.id;
      const nm = document.createElement('span'); nm.className = 's-opt-nm';
      const sw = shopSwatch(spec.key, opt); if (sw) nm.appendChild(sw);
      nm.appendChild(document.createTextNode(opt.name));
      const rt = document.createElement('span'); rt.className = 's-opt-r';
      if (owned) {
        const t = document.createElement('span'); t.className = 's-tag owned'; t.textContent = garage[spec.key] === opt.id ? '장착 중' : '보유';
        rt.appendChild(t);
        if (garage[spec.key] !== opt.id) {
          const be = document.createElement('button'); be.className = 's-btn'; be.textContent = '장착';
          be.addEventListener('click', (e) => { e.stopPropagation(); equipPart(spec.key, opt.id); buildShopBody(); });
          rt.appendChild(be);
        }
      } else {
        const bc = document.createElement('button'); bc.className = 's-btn coin'; bc.textContent = `코인 ${fmtNum(price.coins)}`;
        bc.addEventListener('click', (e) => { e.stopPropagation(); buyPartWithCoins(spec.key, opt.id); });
        rt.appendChild(bc);
        if (price.diamonds) {
          const bd = document.createElement('button'); bd.className = 's-btn gem'; bd.textContent = `젬 ${price.diamonds}`;
          bd.addEventListener('click', (e) => { e.stopPropagation(); buyPartWithDiamonds(spec.key, opt.id); });
          rt.appendChild(bd);
        }
      }
      row.appendChild(nm); row.appendChild(rt); sec.appendChild(row);
    }
    elShopBody.appendChild(sec);
  }
  // V4.1.5: group-specific tuning parts (59 parts across 5 groups) appended after the legacy 13 categories
  buildShopTuningSection();
}
// V4.1.5: shop '차급별 맞춤 튜닝' — 5 group chips → slots → parts, bought with coins/gems and fitted to the current car
function buildShopTuningSection() {
  const curCar = garage.car;
  const curProf = getTuningProfile(curCar);
  if (!shopTuningGroup || !TUNING_GROUPS.includes(shopTuningGroup)) shopTuningGroup = curProf.group;
  const allParts = getAllTuningParts();
  const sec = document.createElement('div'); sec.className = 's-sec s-tune-sec'; sec.id = 'shopTuning';
  const head = document.createElement('div'); head.className = 's-sec-head';
  const hb = document.createElement('b'); hb.textContent = '차급별 맞춤 튜닝';
  const hs = document.createElement('span'); hs.textContent = 'GROUP TUNING · 5 GROUPS · 59 PARTS';
  head.appendChild(hb); head.appendChild(hs); sec.appendChild(head);
  const gchips = document.createElement('div'); gchips.className = 'g-opts t-group-chips'; gchips.id = 'shopTuningGroups';
  for (const gid of TUNING_GROUPS) {
    const g = GROUP_INFO[gid];
    const cnt = allParts.filter((p) => p.group === gid).length;
    const chip = document.createElement('button'); chip.className = 'g-chip t-group-chip' + (gid === shopTuningGroup ? ' on' : ''); chip.dataset.group = gid;
    chip.textContent = `${g.name} ${cnt}`; chip.title = g.desc;
    chip.addEventListener('click', (e) => { e.stopPropagation(); shopTuningGroup = gid; buildShopBody(); });
    gchips.appendChild(chip);
  }
  sec.appendChild(gchips);
  const ginfo = GROUP_INFO[shopTuningGroup];
  const desc = document.createElement('div'); desc.className = 'g-tune-desc';
  desc.textContent = `${ginfo.name} — ${ginfo.desc}`; sec.appendChild(desc);
  const note = document.createElement('div'); note.className = 'g-car-note';
  note.textContent = `파츠는 같은 차급의 모든 차량에 장착됩니다 · 현재 탑승 차량: ${getBrandInfo(curCar).fullName} (${curProf.name})`; sec.appendChild(note);
  const parts = allParts.filter((p) => p.group === shopTuningGroup);
  const slots = [...new Set(parts.map((p) => p.slot))];
  const inCurGroup = shopTuningGroup === curProf.group;
  const equippedNow = equippedTuning(curCar);
  for (const slot of slots) {
    for (const p of parts.filter((x) => x.slot === slot)) {
      const owned = ownsTuningPart(p.id);
      const row = document.createElement('div'); row.className = 's-opt s-topt' + (owned ? '' : ' locked');
      row.dataset.key = 'tuning'; row.dataset.v = p.id; row.dataset.group = p.group; row.dataset.slot = p.slot;
      const nm = document.createElement('span'); nm.className = 's-opt-nm';
      const slotTag = document.createElement('em'); slotTag.className = 't-slot-tag'; slotTag.textContent = TUNING_SLOT_NAMES[p.slot] || p.slot; nm.appendChild(slotTag);
      nm.appendChild(document.createTextNode(p.name));
      const ef = document.createElement('span'); ef.className = 't-eff'; ef.textContent = p.effect; nm.appendChild(ef);
      row.appendChild(nm);
      const rt = document.createElement('span'); rt.className = 's-opt-r';
      const isEq = inCurGroup && equippedNow.includes(p.id);
      if (owned) {
        const t = document.createElement('span'); t.className = 's-tag owned'; t.textContent = isEq ? '장착 중' : '보유'; rt.appendChild(t);
        if (inCurGroup && !isEq) {
          const be = document.createElement('button'); be.className = 's-btn'; be.textContent = '장착';
          be.addEventListener('click', (e) => { e.stopPropagation(); equipTuningPart(p.id, curCar); });
          rt.appendChild(be);
        }
      } else {
        const price = tuningPriceOfPart(p);
        const bc = document.createElement('button'); bc.className = 's-btn coin'; bc.textContent = `코인 ${fmtNum(price.coins)}`;
        bc.addEventListener('click', (e) => { e.stopPropagation(); buyTuningPart(p.id, { carId: curCar }); });
        rt.appendChild(bc);
        if (price.diamonds) {
          const bd = document.createElement('button'); bd.className = 's-btn gem'; bd.textContent = `젬 ${price.diamonds}`;
          bd.addEventListener('click', (e) => { e.stopPropagation(); buyTuningPartWithDiamonds(p.id, curCar); });
          rt.appendChild(bd);
        }
      }
      row.appendChild(rt); sec.appendChild(row);
    }
  }
  elShopBody.appendChild(sec);
}
function buildShopPacks() {
  for (const pk of PACKS) {
    const card = document.createElement('div'); card.className = 'j-card'; card.dataset.pack = pk.id;
    const top = document.createElement('div'); top.className = 'j-top';
    const nm = document.createElement('b'); nm.textContent = pk.name;
    const pr = document.createElement('span'); pr.className = 'j-rw'; pr.textContent = pk.price;
    top.appendChild(nm); top.appendChild(pr);
    const ds = document.createElement('div'); ds.className = 'j-desc'; ds.textContent = pk.desc;
    const meta = document.createElement('div'); meta.className = 'j-meta'; meta.textContent = pk.benefits.join(' · ');
    const btn = document.createElement('button'); btn.className = 's-btn gem j-start'; btn.textContent = `젬 프리미엄 구매 (${pk.tag})`;
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const r = await billing.purchase(pk.sku, { title: pk.name });
      showPremiumModal((r && r.message) || BILLING_PENDING_MESSAGE);
    });
    card.appendChild(top); card.appendChild(ds); card.appendChild(meta); card.appendChild(btn);
    elShopBody.appendChild(card);
  }
}

// ---------------------------------------------------------------- purchases (mock billing + coin/diamond wallet)
function equipCar(id) {
  if (!ownsCar(id)) { toast('상점에서 잠금 해제하세요', 1.2); return false; }
  if (v44 && v44.market && v44.market.isLocked(id)) { toast('중고차 거래소에 등록 중인 차량입니다 — 등록 취소 후 탑승할 수 있습니다', 1.8); return false; }
  closeShop();
  if (state.carId === id && garage.car === id) return true;
  selectCar(id);
  return true;
}
function equipPart(key, id) {
  if (!ownsPart(key, id)) return false;
  if (key === 'plate') { setGarageValue('plate', garage.plate || FREE_DEFAULT.plate); syncGarageUI(); return true; }
  setGarageValue(key, id);
  return true;
}
function buyCarWithCoins(id) {
  const c = findCar(id); if (!c) return { ok: false, reason: 'unknown' };
  if (ownsCar(id)) return { ok: false, reason: 'owned' };
  if (carTrial && carTrial.carId === id) clearCarTrialState();
  const price = priceOfCar(id);
  if (save.coins < price.coins) {
    toast(`코인 코인이 부족해요 — ${getBrandInfo(id).fullName} (${fmtNum(price.coins)}코인 필요)`, 1.8); audio.click(200);
    return { ok: false, reason: 'coins', need: price.coins, have: save.coins };
  }
  spendCoins(save, price.coins); ownCar(save, id); persist(); refreshWalletUI();
  toast(`구매 완료! ${getBrandInfo(id).fullName}`, 1.5); audio.chime();
  selectCar(id);
  buildShopBody(); syncGarageLocks(); refreshStampsUI();
  return { ok: true, carId: id, coins: save.coins };
}
function buyCarWithDiamonds(id) {
  const c = findCar(id); if (!c) return Promise.resolve({ ok: false, reason: 'unknown' });
  if (ownsCar(id)) return Promise.resolve({ ok: false, reason: 'owned' });
  if (carTrial && carTrial.carId === id) clearCarTrialState();
  const price = priceOfCar(id);
  const need = price.diamonds || 0;
  if (need > 0 && save.diamonds >= need) {
    spendDiamonds(save, need); ownCar(save, id); persist(); refreshWalletUI();
    toast(`젬 다이아로 구매 완료! ${getBrandInfo(id).fullName}`, 1.5); audio.chime();
    selectCar(id); buildShopBody(); syncGarageLocks();
    return Promise.resolve({ ok: true, carId: id, diamonds: save.diamonds });
  }
  return billing.purchase(`snowdrift3d.car.${id}.gem`, { title: getBrandInfo(id).fullName, diamonds: need }).then((r) => {
    showPremiumModal((r && r.message) || BILLING_PENDING_MESSAGE);
    return r;
  });
}
function buyPartWithCoins(key, id) {
  if (ownsPart(key, id)) return { ok: false, reason: 'owned' };
  const price = priceOfPart(key, id);
  if (save.coins < price.coins) {
    toast(`코인 코인이 부족해요 — ${partName(key, id)} (${fmtNum(price.coins)}코인 필요)`, 1.8); audio.click(200);
    return { ok: false, reason: 'coins', need: price.coins, have: save.coins };
  }
  spendCoins(save, price.coins); ownPart(save, key, id); persist(); refreshWalletUI();
  equipPart(key, id);
  toast(`구매 완료 · 장착! ${partName(key, id)}`, 1.5); audio.chime();
  buildShopBody(); syncGarageLocks();
  return { ok: true, key, id, coins: save.coins };
}
function buyPartWithDiamonds(key, id) {
  if (ownsPart(key, id)) return Promise.resolve({ ok: false, reason: 'owned' });
  const price = priceOfPart(key, id);
  const need = price.diamonds || 0;
  if (need > 0 && save.diamonds >= need) {
    spendDiamonds(save, need); ownPart(save, key, id); persist(); refreshWalletUI();
    equipPart(key, id);
    toast(`젬 다이아로 구매 완료! ${partName(key, id)}`, 1.5); audio.chime();
    buildShopBody(); syncGarageLocks();
    return Promise.resolve({ ok: true, key, id, diamonds: save.diamonds });
  }
  return billing.purchase(`snowdrift3d.part.${key}.${id}.gem`, { title: partName(key, id), diamonds: need }).then((r) => {
    showPremiumModal((r && r.message) || BILLING_PENDING_MESSAGE);
    return r;
  });
}

// ---------------------------------------------------------------- V4.1.5 group tuning ownership / fitting
function tuningPartById(partId) { return getAllTuningParts().find((p) => p.id === partId) || null; }
function ownsTuningPart(partId) { return !!(save.tuningOwned && save.tuningOwned[partId] === true); }
function equippedTuning(carId) { return (save.carTuning && Array.isArray(save.carTuning[carId])) ? save.carTuning[carId].slice() : []; }
function refreshTuningViews() {
  resetTuningCaches();
  if (elGaragePanel && elGaragePanel.classList.contains('open')) syncGarageUI();
  if (elShopPanel && elShopPanel.classList.contains('open') && shopTab === 'parts') buildShopBody();
  refreshWalletUI();
}
function equipTuningPart(partId, carId = state.carId) {
  const prof = getTuningProfile(carId);
  const part = prof.parts.find((p) => p.id === partId);
  if (!part) return { ok: false, reason: 'not_in_group' };
  if (!ownsTuningPart(partId)) return { ok: false, reason: 'locked' };
  if (!save.carTuning) save.carTuning = {};
  let list = equippedTuning(carId);
  const had = list.includes(partId);
  if (had) list = list.filter((id) => id !== partId);
  else {
    // one part per slot: drop any other part fitted in the same slot first
    list = list.filter((id) => { const q = prof.parts.find((x) => x.id === id); return !q || q.slot !== part.slot; });
    list.push(partId);
  }
  list = validateLoadout(carId, list).applied.map((p) => p.id);
  save.carTuning[carId] = list;
  persist();
  refreshTuningViews();
  const st = tuningStatsFor(carId).stats;
  return { ok: true, carId, partId, equipped: list.slice(), removed: had ? partId : null, effective: { ...st.effective } };
}
function buyTuningPart(partId, opts = {}) {
  const part = tuningPartById(partId);
  if (!part) return { ok: false, reason: 'unknown' };
  if (ownsTuningPart(partId)) return { ok: false, reason: 'owned' };
  const price = tuningPriceOfPart(part);
  const carId = opts.carId || state.carId;
  if (save.coins < price.coins) {
    toast(`코인이 부족해요 — ${part.name} (${fmtNum(price.coins)}코인 필요)`, 1.8); audio.click(200);
    return { ok: false, reason: 'coins', need: price.coins, have: save.coins };
  }
  spendCoins(save, price.coins);
  if (!save.tuningOwned) save.tuningOwned = {};
  save.tuningOwned[partId] = true;
  persist(); refreshWalletUI();
  const inGroup = getTuningProfile(carId).parts.some((p) => p.id === partId);
  let eq = null;
  if (inGroup && opts.equip !== false) eq = equipTuningPart(partId, carId);
  else resetTuningCaches();
  if (elShopPanel.classList.contains('open') && shopTab === 'parts') buildShopBody();
  if (elGaragePanel.classList.contains('open')) syncGarageUI();
  refreshWalletUI();
  audio.chime();
  toast(`구매 완료 · ${part.name}${eq && eq.ok ? ' 장착' : ''}`, 1.5);
  return { ok: true, partId, group: part.group, coins: save.coins, equipped: equippedTuning(carId) };
}
function buyTuningPartWithDiamonds(partId, carId = state.carId) {
  const part = tuningPartById(partId);
  if (!part) return Promise.resolve({ ok: false, reason: 'unknown' });
  if (ownsTuningPart(partId)) return Promise.resolve({ ok: false, reason: 'owned' });
  const price = tuningPriceOfPart(part);
  const need = price.diamonds || 0;
  if (need > 0 && save.diamonds >= need) {
    spendDiamonds(save, need);
    if (!save.tuningOwned) save.tuningOwned = {};
    save.tuningOwned[partId] = true;
    persist(); refreshWalletUI();
    const inGroup = getTuningProfile(carId).parts.some((p) => p.id === partId);
    let eq = null;
    if (inGroup) eq = equipTuningPart(partId, carId);
    else resetTuningCaches();
    if (elShopPanel.classList.contains('open') && shopTab === 'parts') buildShopBody();
    if (elGaragePanel.classList.contains('open')) syncGarageUI();
    refreshWalletUI();
    audio.chime();
    toast(`젬 다이아로 구매 완료! ${part.name}${eq && eq.ok ? ' 장착' : ''}`, 1.5);
    return Promise.resolve({ ok: true, partId, group: part.group, diamonds: save.diamonds, equipped: equippedTuning(carId) });
  }
  return billing.purchase(`snowdrift3d.tuning.${partId}.gem`, { title: part.name, diamonds: need }).then((r) => {
    showPremiumModal((r && r.message) || BILLING_PENDING_MESSAGE);
    return r;
  });
}

// ---------------------------------------------------------------- biome stamps
function refreshStampsUI() {
  if (!elStampsBody) return;
  elStampsBody.innerHTML = '';
  BIOMES.forEach((b) => {
    const got = !!save.stamps[b.id];
    const card = document.createElement('div'); card.className = 'st-card' + (got ? ' got' : ''); card.dataset.biome = b.id;
    const ic = document.createElement('div'); ic.className = 'st-ic'; ic.textContent = got ? ['I', 'II', 'III', 'IV', 'V'][BIOMES.indexOf(b)] : '—';
    const txt = document.createElement('div');
    const nm = document.createElement('b'); nm.textContent = b.name;
    const st = document.createElement('span'); st.textContent = got ? '스탬프 적립 완료 ' : `첫 방문 시 +${STAMP_REWARD.coins}코인 +${STAMP_REWARD.diamonds} 젬`;
    txt.appendChild(nm); txt.appendChild(st);
    card.appendChild(ic); card.appendChild(txt);
    elStampsBody.appendChild(card);
  });
  if (elStampTxt) elStampTxt.textContent = `${STAMP_IDS.filter((id) => save.stamps[id]).length}/5`;
}
function openStamps() { setMenuOpen(false); elStampsPanel.classList.add('open'); refreshStampsUI(); audio.click(520); }
function closeStamps() { elStampsPanel.classList.remove('open'); }
elStampsClose.addEventListener('click', (e) => { e.stopPropagation(); closeStamps(); });
elStampsPanel.addEventListener('pointerdown', (e) => e.stopPropagation());
function checkStamps() {
  if (state.mode !== 'playing') return false;
  const b = BIOMES[state.biome]; if (!b) return false;
  if (save.stamps[b.id]) return false;
  save.stamps[b.id] = true;
  gainCoins(STAMP_REWARD.coins, 'stamp'); gainDiamonds(STAMP_REWARD.diamonds);
  persist(); refreshStampsUI();
  toast(`바이옴 스탬프 · ${b.short} +${STAMP_REWARD.coins}코인 +${STAMP_REWARD.diamonds} 젬`, 2.2);
  audio.chime();
  return true;
}

// ---------------------------------------------------------------- jobs (12) + mission HUD + 3D beacon
const jobCtx = { active: null };
const jobBeacon = (() => {
  const g = new THREE.Group(); g.name = 'jobBeacon'; g.visible = false;
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffc21a, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 34, 16, 1, true), beamMat); beam.position.y = 17; g.add(beam);
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 34, 8, 1, true), coreMat); core.position.y = 17; g.add(core);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffc21a, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 3.4, 28), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.28; g.add(ring);
  const gemMat = new THREE.MeshBasicMaterial({ color: 0xffc21a, fog: false });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), gemMat); gem.position.y = 5.2; g.add(gem);
  worldContent.add(g);
  return { group: g, beam, beamMat, core, coreMat, ring, ringMat, gem, gemMat };
})();
let jobFilter = 'all';
function openJobs() {
  setMenuOpen(false);
  elJobsPanel.classList.add('open'); elShopPanel.classList.remove('open'); elGaragePanel.classList.remove('open'); elStampsPanel.classList.remove('open');
  buildJobsUI(); audio.click(500);
}
function closeJobs() { elJobsPanel.classList.remove('open'); }
elJobsBtn.addEventListener('click', (e) => { e.stopPropagation(); if (elJobsPanel.classList.contains('open')) closeJobs(); else openJobs(); });
elJobsClose.addEventListener('click', (e) => { e.stopPropagation(); closeJobs(); });
elJobsPanel.addEventListener('pointerdown', (e) => e.stopPropagation());
function buildJobsUI() {
  elJobsBody.innerHTML = '';
  const note = document.createElement('div'); note.className = 'j-note';
  note.textContent = `플레이 가능 직업 ${JOBS.length}종 — 전용 차량이 없어도 미션 동안 무료 대여! 완료하면 코인과 첫 완료 젬 보상.`;
  elJobsBody.appendChild(note);
  // V4.1 category filter (전체 / 운전·물류 / 공공·긴급 / 라이프·특수) — clean text chips, no emoji
  const frow = document.createElement('div'); frow.className = 'j-filter'; frow.id = 'jobFilter';
  for (const c of JOB_CATS) {
    const b = document.createElement('button'); b.className = 'j-fchip' + (jobFilter === c.id ? ' on' : ''); b.dataset.cat = c.id;
    const n = c.id === 'all' ? JOBS.length : JOBS.filter((j) => j.cat === c.id).length;
    b.textContent = `${c.name} ${n}`;
    b.addEventListener('click', (e) => { e.stopPropagation(); jobFilter = c.id; buildJobsUI(); });
    frow.appendChild(b);
  }
  elJobsBody.appendChild(frow);
  for (const j of JOBS) {
    if (jobFilter !== 'all' && j.cat !== jobFilter) continue;
    const active = jobCtx.active && jobCtx.active.id === j.id;
    const done = save.jobsDone[j.id] || 0;
    const card = document.createElement('div'); card.className = 'j-card' + (active ? ' active' : ''); card.dataset.job = j.id;
    const top = document.createElement('div'); top.className = 'j-top';
    const nm = document.createElement('b'); nm.textContent = j.name;
    const rw = document.createElement('span'); rw.className = 'j-rw'; rw.textContent = `코인 ${j.reward}${done ? '' : ' · 젬 1'}`;
    top.appendChild(nm); top.appendChild(rw);
    const ds = document.createElement('div'); ds.className = 'j-desc'; ds.textContent = j.desc;
    const meta = document.createElement('div'); meta.className = 'j-meta';
    const car = findCar(j.car);
    meta.textContent = `차량 ${car ? getBrandInfo(car.id).fullName : j.car}${ownsCar(j.car) ? ' (보유)' : ' (대여)'} · 제한 ${j.time}초 · ${j.legs.length}개 지점${done ? ` · 완료 ${done}회` : ''}`;
    const btn = document.createElement('button'); btn.className = 's-btn j-start' + (active ? ' abort' : '');
    btn.textContent = active ? '미션 포기' : '미션 시작';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (jobCtx.active && jobCtx.active.id === j.id) endJob(false); else startJob(j.id);
      buildJobsUI();
    });
    card.appendChild(top); card.appendChild(ds);
    if (JOB_MECHANICS[j.id]) { const mc = document.createElement('div'); mc.className = 'j-mech'; mc.textContent = `고유 행동 — ${JOB_MECHANICS[j.id].label}`; card.appendChild(mc); }
    card.appendChild(meta); card.appendChild(btn);
    elJobsBody.appendChild(card);
  }
}
function clearJob() {
  const a = jobCtx.active; if (!a) return null;
  jobCtx.active = null;
  if (jobMech) jobMech.stop();
  state.jobSiren = false;
  jobBeacon.group.visible = false;
  elMissionHud.classList.remove('open');
  if (a.swapped && a.prevCar && a.prevCar !== state.carId && ownsCar(a.prevCar)) selectCar(a.prevCar, { silent: true });
  if (elJobsPanel.classList.contains('open')) buildJobsUI();
  return a;
}
function endJob(completed = false, failed = false) {
  const a = clearJob(); if (!a) return false;
  if (!completed && !failed) toast(`미션 포기 — ${a.def.name}`, 1.4);
  return true;
}
function startJob(id) {
  const def = JOBS.find((j) => j.id === id); if (!def) return { ok: false, reason: 'unknown' };
  if (state.mode !== 'playing') return { ok: false, reason: 'not_playing' };
  if (state.photo.on) togglePhoto(false);
  if (jobCtx.active) clearJob();
  const trialBack = carTrial ? carTrial.prevCarId : null;
  if (carTrial) clearCarTrialState();   // V4.1.4: no trial timer may fire while a job holds the car slot
  if (state.appMode === 'walk') { state.appMode = 'drive'; refreshModeUI(); snapCamera(); }
  if (state.auto) setAuto(false);
  let s = state.s; const targets = [];
  for (const leg of def.legs) { s = (((s + leg.dist) % L) + L) % L; targets.push({ s, lat: leg.lat != null ? leg.lat : 5.2, label: leg.label, dist: leg.dist }); }
  const prevCar = trialBack || state.carId;
  const rented = !ownsCar(def.car);
  const swapped = def.car !== state.carId;
  jobCtx.active = { id, def, leg: 0, targets, timeLeft: def.time, totalTime: def.time, prevCar, rented, swapped, startedAt: state.time };
  state.jobSiren = false;
  // V4.1.2: attach the job's own mechanic (3D props, gauge, minigame, action) — replaces the old plain arrival loop
  if (jobMech) jobMech.start(def, targets);
  state.gear = 'D'; elGearBadge.textContent = state.gear;
  elGearBar.querySelectorAll('.gear-btn').forEach((b) => b.classList.toggle('on', b.dataset.g === state.gear));
  if (swapped) selectCar(def.car, { silent: true });
  toast(`${def.name} 시작${rented ? ' · 미션 차량 대여' : ''} — ${targets[0].label}`, 1.9);
  audio.click(560);
  elMissionHud.classList.add('open');
  if (elJobsPanel.classList.contains('open')) buildJobsUI();
  return { ok: true, job: id, legs: targets.length, car: def.car, rented, swapped };
}
function completeJob(a) {
  const def = a.def;
  const first = !save.jobsDone[def.id];
  // V4.1.2: settle the mechanic's performance bonus / penalty into the job reward
  const mres = jobMech ? jobMech.result() : null;
  const bonus = mres ? Math.max(0, Math.round(mres.bonus || 0)) : 0;
  const penalty = mres ? Math.max(0, Math.round(mres.penalty || 0)) : 0;
  const total = Math.max(1, def.reward + bonus - penalty);
  gainCoins(total, 'job');
  // V4.3 season leaderboard: cumulative real job income (save.stats.jobCoins) enters the job-income board
  try { if (save.stats && save.stats.jobCoins > 0) v43LbSubmit('job_income', save.stats.jobCoins, { name: '내 기록' }); } catch (e) { /* */ }
  save.jobsDone[def.id] = (save.jobsDone[def.id] || 0) + 1; save.stats.jobsDone++;
  let gem = 0;
  if (first) { gem = def.gem || 1; gainDiamonds(gem); }
  persist();
  const extra = `${bonus ? ` · 보너스 +${fmtNum(bonus)}` : ''}${penalty ? ` · 감점 -${fmtNum(penalty)}` : ''}`;
  toast(`${def.name} 완료! +${fmtNum(total)} 코인${extra}${gem ? ` +${gem} 젬` : ''}`, 2.6);
  audio.chime();
  jobLastResult = { job: def.id, base: def.reward, bonus, penalty, total, grade: mres ? mres.grade : '', notes: mres ? mres.notes : '' };
  clearJob();
  return { ok: true, job: def.id, reward: total, base: def.reward, bonus, penalty, grade: jobLastResult.grade, notes: jobLastResult.notes, gem, coins: save.coins, diamonds: save.diamonds };
}
let jobLastResult = null;
function stepJob(dt) {
  const a = jobCtx.active; if (!a) return;
  if (state.mode !== 'playing' || state.appMode !== 'drive' || state.photo.on) return;
  a.timeLeft -= dt;
  if (a.timeLeft <= 0) { toast(`시간 초과! ${a.def.name} 미션 실패`, 2.0); endJob(false, true); return; }
  const t = a.targets[a.leg]; if (!t) return;
  if (jobMech) {
    // V4.1.2: the job's own mechanic decides when the current leg's task is complete (3D props, minigame, action)
    jobMech.update(dt);
    if (jobMech.consumeLeg()) {
      const prevT = a.targets[a.leg];
      a.leg++;
      if (a.leg >= a.targets.length) { completeJob(a); return; }
      toast(`${prevT.label} 완료! 다음 — ${a.targets[a.leg].label}`, 1.6);
      audio.click(620);
      jobMech.onLeg(a.leg);
    }
  } else {
    const ds = Math.abs(wrapDelta(state.s, t.s));
    if (ds < 15 && Math.abs(state.lat - t.lat) < 8.5) {
      a.leg++;
      if (a.leg >= a.targets.length) { completeJob(a); return; }
      toast(`${t.label} 완료! 다음 — ${a.targets[a.leg].label}`, 1.6);
      audio.click(620);
    }
  }
  const tNow = a.targets[a.leg]; if (!tNow) return;
  const f = track.sample(tNow.s, frameT);
  jobBeacon.group.position.set(f.px + f.rx * tNow.lat, 0.02, f.pz + f.rz * tNow.lat);
  jobBeacon.group.visible = true;
  // V4.1.2: the tall light beam guides you in from afar, then drops away once you are standing in the target ring
  // (a beam around the camera washed out the mechanic props and the job panel)
  const nearT = Math.hypot(wrapDelta(state.s, tNow.s), state.lat - tNow.lat) < 9.5;
  jobBeacon.beam.visible = !nearT; jobBeacon.core.visible = !nearT; jobBeacon.gem.visible = !nearT;
  const pulse = 0.5 + 0.5 * Math.sin(state.time * 4.2);
  jobBeacon.beamMat.opacity = 0.18 + pulse * 0.16;
  jobBeacon.beamMat.color.setHex(a.def.color); jobBeacon.ringMat.color.setHex(a.def.color); jobBeacon.gemMat.color.setHex(a.def.color);
  jobBeacon.gem.rotation.y = state.time * 1.8; jobBeacon.gem.position.y = 5.0 + Math.sin(state.time * 2.4) * 0.35;
  jobBeacon.ring.scale.setScalar(1 + pulse * 0.25);
  elMTitle.textContent = a.def.name;
  elMObj.textContent = `${tNow.label} · ${a.leg + 1}/${a.targets.length}`;
  elMDist.textContent = fmtDist(Math.abs(wrapDelta(state.s, tNow.s)));
  const tl = Math.max(0, a.timeLeft);
  elMTime.textContent = `${Math.floor(tl / 60)}:${String(Math.floor(tl % 60)).padStart(2, '0')}`;
  elMTimeFill.style.width = `${Math.max(0, Math.min(1, tl / a.totalTime)) * 100}%`;
  elMTimeFill.classList.toggle('low', tl < 12);
}
elMAbort.addEventListener('click', (e) => { e.stopPropagation(); endJob(false); });

// ---------------------------------------------------------------- coin earning (drive / drift / near-miss) + building prompts
const earn = { coinAcc: 0, fuelCd: -99, bonusNotify: 0 };
function earnDrive(dt) {
  if (state.mode !== 'playing' || state.appMode !== 'drive') return;
  const sp = Math.abs(state.speed);
  if (sp > 0.5) earn.coinAcc += sp * dt * 0.01;               // 100 m = 1 코인
  const drifting = state.slip > 0.85 && sp > 14;
  if (drifting) earn.coinAcc += dt * 2.2;                     // drift bonus
  for (const t of trafficPool) {
    if (!t.active) { t.nearMissed = false; continue; }
    const ds = wrapDelta(t.s, state.s);
    if (!t.nearMissed && ds < -2.5 && ds > -6.5 && Math.abs(t.lat - state.lat) < 2.9 && sp > 18) {
      t.nearMissed = true; save.stats.nearMiss++; gainCoins(15, 'drift');
      toast('아슬아슬 회피! +15 코인', 1.0); audio.click(680);
    } else if (ds > 20) t.nearMissed = false;
  }
  if (earn.coinAcc >= 1) {
    const n = Math.floor(earn.coinAcc); earn.coinAcc -= n;
    gainCoins(n, drifting ? 'drift' : 'dist');
  }
}
let nearBuilding = null;
function civicAt(s, margin = 0) {
  for (const c of world.civicSlots) if (Math.abs(wrapDelta(s, c.s)) < c.len / 2 + margin) return c;
  for (const c of (world.fuelSlots || [])) if (Math.abs(wrapDelta(s, c.s)) < c.len / 2 + margin) return c;   // V4.2.1: 5 standalone fuel stations
  return null;
}
function checkBuildingProximity() {
  nearBuilding = null;
  if (state.mode !== 'playing' || state.appMode !== 'drive' || state.photo.on) { elNearbyBtn.classList.remove('open'); return; }
  const stopped = Math.abs(state.speed) < 1.2 && !state.auto;
  // V3.6: wanted level → pay-fine prompt while stopped
  if (state.wanted > 0 && stopped) {
    const label = ` 수배 ${''.repeat(state.wanted)} — 벌금 ${fmtNum(state.wanted * FINE_PER_STAR)}코인 지불 (J)`;
    if (elNearbyBtn.textContent !== label) elNearbyBtn.textContent = label;
    elNearbyBtn.classList.add('open');
    return;
  }
  const c = civicAt(state.s, 14);
  if (!c) { elNearbyBtn.classList.remove('open'); return; }
  nearBuilding = c;
  // V3.6: gas station now actually refuels the car (coins spent per litre missing)
  if ((c.id === 'gas' || c.fuel) && stopped && state.fuel < 99.5 && state.time - earn.fuelCd > 12) {
    earn.fuelCd = state.time;
    v420RefuelCar();     // V4.2.0: refuels with the car's selected octane (fuel_tires.js quote)
  }
  const jd = c.job ? JOBS.find((j) => j.id === c.job) : null;
  const label = c.id === 'tuning' ? (state.health < 99.5 ? `정비소 — 수리 ${fmtNum(repairCost())}코인 · 튜닝 상점 (J)` : '정비소 — 튜닝 상점 열기 (J)')
    : c.id === 'dealer' ? '전시장 — 차종 상점 열기 (J)'
    : (c.id === 'gas' || c.fuel) ? (stopped ? `주유소 — 주유 완료 (연료 ${Math.round(state.fuel)}%)` : `주유소 — 정차하면 주유 (연료 ${Math.round(state.fuel)}%)`)
    : c.id === 'cafe' ? '카페 · 편의점 — 직업·휴식 (J)'
    : c.id === 'realty' ? '부동산 사무소 — 매물 보기 (J)'
    : jd ? `${c.name} — ${jd.name} 미션 (J)` : `${c.name} — 실내 입장 (J)`;
  if (elNearbyBtn.textContent !== label) elNearbyBtn.textContent = label;
  elNearbyBtn.classList.add('open');
}
function interactBuilding() {
  const c = nearBuilding || civicAt(state.s, 16);
  if (state.wanted > 0 && Math.abs(state.speed) < 1.2) return payFine();
  if (!c) return false;
  if (c.id === 'tuning') { if (state.health < 99.5) repairCar(); openShop('parts'); return true; }
  if (c.id === 'dealer') { openShop('cars'); return true; }
  if (c.id === 'gas' || c.fuel) {
    if (Math.abs(state.speed) < 1.2) return !!refuelCar().ok;
    toast('정차 후 주유할 수 있어요', 1.3);
    return true;
  }
  if (c.id === 'realty') { openProperties('near'); return true; }
  if (c.id === 'cafe') { openJobs(); return true; }
  if (c.job) return !!(startJob(c.job) || {}).ok;
  return false;
}
elNearbyBtn.addEventListener('click', (e) => { e.stopPropagation(); interactBuilding(); });

// ---------------------------------------------------------------- NPC crew + walk-mode interaction
const npcCrew = buildNpcCrew(worldContent, track, world);
let nearNpc = null;
function npcCtx() {
  return { time: state.time, appMode: state.appMode, playing: state.mode === 'playing', carS: state.s, carLat: state.lat, focusS: state.appMode === 'walk' ? state.walk.s : state.s };
}
function interactNpc(n) {
  if (!n) return false;
  const bonusOk = () => { if (state.time - (n.lastBonus == null ? -99 : n.lastBonus) < 20) { toast('잠시 후에 다시 이용해 주세요', 1.2); return false; } n.lastBonus = state.time; return true; };
  if (n.role === 'mechanic') { openShop('parts'); return true; }
  if (n.role === 'dealer') { openShop('cars'); return true; }
  if (n.role === 'gas') { return !!refuelCar().ok; }
  if (n.role === 'barista') { coffeeBoost(n); return true; }
  if (n.role === 'realtor') { openProperties('near'); return true; }
  if (n.role === 'police') return !!startJob('police').ok;
  if (n.role === 'doctor') return !!startJob('paramedic').ok;
  if (n.role === 'firefighter') return !!startJob('fire').ok;
  if (n.role === 'racer') return !!startJob('racer').ok;
  // V4.1: every new job building's role NPC offers its mission
  if (n.building) { const slot = world.civicSlots.find((c) => c.id === n.building && c.job); if (slot) { const r = startJob(slot.job); if (r && r.ok) return true; } }
  toast(n.role === 'commuter' ? '여행객: 좋은 여행 되세요!' : '시민: 안녕하세요!', 1.4);
  return true;
}
function updateNpcPrompt() {
  if (state.mode !== 'playing' || state.appMode !== 'walk' || state.photo.on) {
    if (nearNpc) { nearNpc = null; elNpcBox.classList.remove('open'); }
    if (state.appMode !== 'drive') { nearBuilding = null; elNearbyBtn.classList.remove('open'); }
    return;
  }
  const hit = npcCrew.nearestWalker(state.walk.s, state.walk.lat, 4.2);
  const n = hit ? hit.npc : null;
  if (!n) { if (nearNpc) { nearNpc = null; elNpcBox.classList.remove('open'); npcChoiceSig = ''; elNpcChoices.innerHTML = ''; } return; }
  if (nearNpc !== n) {
    nearNpc = n;
    elNpcName.textContent = n.name;
    elNpcLine.textContent = `“${n.line}”`;
    elNpcAction.textContent = n.action;
  }
  refreshNpcChoices(n);
  elNpcBox.classList.add('open');
}
elNpcAction.addEventListener('click', (e) => { e.stopPropagation(); interactNpc(nearNpc); });

// ---------------------------------------------------------------- photo mode (HUD-less free camera + filters + PNG)
const PHOTO = state.photo;
let photoDragId = null;
function applyPhotoFilter() {
  const f = PHOTO_FILTERS.find((x) => x.id === PHOTO.filter) || PHOTO_FILTERS[0];
  canvas.style.filter = PHOTO.on && f.css !== 'none' ? f.css : '';
  elPhotoFilters.querySelectorAll('.p-filter').forEach((b) => b.classList.toggle('on', b.dataset.f === PHOTO.filter));
}
function setPhotoFilter(id) {
  if (!PHOTO_FILTERS.some((f) => f.id === id)) return false;
  PHOTO.filter = id; applyPhotoFilter(); return true;
}
function togglePhoto(on) {
  if (state.mode !== 'playing') return false;
  const next = on === undefined ? !PHOTO.on : !!on;
  if (next === PHOTO.on) return PHOTO.on;
  PHOTO.on = next;
  document.body.classList.toggle('photo-mode', next);
  elPhotoBar.classList.toggle('open', next);
  if (next) {
    PHOTO.yaw = 0.72; PHOTO.pitch = 0.26; PHOTO.dist = 7.2;
    setMenuOpen(false);
    if (state.auto) setAuto(false);
    elShopPanel.classList.remove('open'); elGaragePanel.classList.remove('open'); elJobsPanel.classList.remove('open'); elStampsPanel.classList.remove('open');
    elEnvPanel.classList.remove('open'); elFxPanel.classList.remove('open'); elPremiumModal.classList.remove('open');
    updatePhotoCamera();
    audio.click(520);
  } else {
    photoDragId = null;
    canvas.style.filter = '';
    snapCamera();
    audio.click(380);
  }
  applyPhotoFilter();
  return PHOTO.on;
}
function updatePhotoCamera() {
  const f = track.sample(state.s, frame);
  const tx = f.px + f.rx * state.lat, tz = f.pz + f.rz * state.lat;
  const ty = 0.85;
  const cp = Math.cos(PHOTO.pitch), sp = Math.sin(PHOTO.pitch);
  camera.near = 0.1; camera.fov = 48; camera.updateProjectionMatrix();
  camera.position.set(tx + Math.sin(PHOTO.yaw) * cp * PHOTO.dist, Math.max(0.4, ty + sp * PHOTO.dist + 0.35), tz + Math.cos(PHOTO.yaw) * cp * PHOTO.dist);
  camLookAt(tx, ty, tz);
  camera.updateMatrixWorld();
}
function savePhoto() {
  try {
    renderFrame();   // fresh frame into the WebGL drawing buffer (read in the same task)
    const c2 = document.createElement('canvas'); c2.width = canvas.width; c2.height = canvas.height;
    const ctx2 = c2.getContext('2d');
    const f = PHOTO_FILTERS.find((x) => x.id === PHOTO.filter) || PHOTO_FILTERS[0];
    if (f.css !== 'none') ctx2.filter = f.css;
    ctx2.drawImage(canvas, 0, 0);
    const dataUrl = c2.toDataURL('image/png');
    const bytes = Math.round((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75);
    try {
      const a = document.createElement('a'); a.href = dataUrl; a.download = `snowdrift3d_photo_${Date.now()}.png`;
      document.body.appendChild(a); a.click(); a.remove();
    } catch (e) { /* download blocked — the PNG data URL is still returned */ }
    toast('사진 저장 완료 — PNG', 1.6);
    return { ok: dataUrl.startsWith('data:image/png'), width: c2.width, height: c2.height, bytes, filter: f.id, dataUrl };
  } catch (e) {
    console.warn('photo save failed', e);
    return { ok: false, error: String(e) };
  }
}
// V4.1.2: the photographer job's viewfinder shutter grabs the real WebGL frame (same path as savePhoto, no download)
function captureCanvasDataUrl(light = false) {
  try {
    if (!light) renderFrame();   // fresh WebGL frame (skipped only by the automated test driver's repeated shots)
    // V4.1.2: a viewfinder snapshot is kept at 720 px wide — a full-res readback + PNG encode under SwiftShader
    // was heavy enough to push the software GL context over its watchdog during rapid job runs
    const W = Math.min(canvas.width, 720), H = Math.max(1, Math.round(W * canvas.height / canvas.width));
    const c2 = document.createElement('canvas'); c2.width = W; c2.height = H;
    const ctx2 = c2.getContext('2d'); ctx2.drawImage(canvas, 0, 0, W, H);
    return c2.toDataURL('image/png');
  } catch (e) { return ''; }
}
PHOTO_FILTERS.forEach((f) => {
  const b = document.createElement('button'); b.className = 'p-filter' + (f.id === PHOTO.filter ? ' on' : ''); b.dataset.f = f.id; b.textContent = f.name;
  b.addEventListener('click', (e) => { e.stopPropagation(); setPhotoFilter(f.id); });
  elPhotoFilters.appendChild(b);
});
elPhotoBtn.addEventListener('click', (e) => { e.stopPropagation(); togglePhoto(); });
elPhotoExit.addEventListener('click', (e) => { e.stopPropagation(); togglePhoto(false); });
elPhotoSave.addEventListener('click', (e) => { e.stopPropagation(); savePhoto(); });
elPhotoZoom.value = String(PHOTO.dist);
elPhotoZoom.addEventListener('input', () => { PHOTO.dist = clamp(parseFloat(elPhotoZoom.value) || 7.2, 3, 16); });
elPhotoBar.addEventListener('pointerdown', (e) => e.stopPropagation());
canvas.addEventListener('wheel', (e) => {
  if (!PHOTO.on) return;
  e.preventDefault();
  PHOTO.dist = clamp(PHOTO.dist + Math.sign(e.deltaY) * 0.7, 3.2, 16);
  elPhotoZoom.value = PHOTO.dist.toFixed(1);
  updatePhotoCamera();
}, { passive: false });

// ---------------------------------------------------------------- cockpit wipers + hazard lights (V3.5 / V3.6 layout fix)
// V3.6: the old blades stood vertically through the steering wheel & dashboard. Now each pivot sits on the cowl at the
// bottom corners of the windshield (view space z = -0.85, y ≈ +0.08 — just above the dash line), the blade lies flat
// along the glass at rest (rotation.z = -1.48 rad ≈ horizontal) and fans up over the windshield (0.66 rad sweep).
worldRoot.add(camera);   // camera-attached wiper blades render in view space (first-person windshield)
const WIPER_REST = -1.50, WIPER_SWEEP = 0.30, WIPER_Z = -0.85;
const wiper = (() => {
  const g = new THREE.Group(); g.name = 'wiperRig'; g.visible = false;
  const matW = new THREE.MeshBasicMaterial({ color: 0x0a0c10, transparent: true, opacity: 0.86, depthTest: true, depthWrite: false, fog: false });
  const armGeo = new THREE.BoxGeometry(0.015, 0.22, 0.014); armGeo.translate(0, 0.11, 0);
  const bladeGeo = new THREE.BoxGeometry(0.026, 0.34, 0.012); bladeGeo.translate(0, 0.24, 0);
  const hubGeo = new THREE.CylinderGeometry(0.024, 0.028, 0.04, 10); hubGeo.rotateX(Math.PI / 2);
  const mk = (px, py) => {
    const pivot = new THREE.Group(); pivot.position.set(px, py, WIPER_Z);
    const hub = new THREE.Mesh(hubGeo, matW); hub.renderOrder = 59; pivot.add(hub);
    const arm = new THREE.Mesh(armGeo, matW); arm.renderOrder = 60; pivot.add(arm);
    const blade = new THREE.Mesh(bladeGeo, matW); blade.position.set(0.011, 0, 0.005); blade.rotation.z = 0.14; blade.renderOrder = 61; pivot.add(blade);
    pivot.rotation.z = WIPER_REST; g.add(pivot); return pivot;
  };
  const pivots = [mk(-0.62, 0.155), mk(-0.04, 0.150)];
  camera.add(g);
  return { group: g, pivots, mat: matW, t: 0, angle: WIPER_REST, sweep: 0, active: false, rest: WIPER_REST, sweepRange: WIPER_SWEEP, z: WIPER_Z };
})();
function updateWiper(dt) {
  const raining = state.rainAmt > 0.05 || state.snowAmt > 0.4;
  const active = state.mode === 'playing' && state.appMode === 'drive' && state.cameraMode === 'cockpit' && raining && !state.photo.on;
  wiper.active = active;
  if (wiper.group.visible !== active) wiper.group.visible = active;
  if (!active) { wiper.t = 0; wiper.sweep = 0; wiper.angle = WIPER_REST; for (const p of wiper.pivots) p.rotation.z = WIPER_REST; return; }
  wiper.t += dt * 2.6;
  const s = 0.5 - 0.5 * Math.cos(wiper.t);
  wiper.sweep = s; wiper.angle = WIPER_REST + s * WIPER_SWEEP;
  for (const p of wiper.pivots) p.rotation.z = wiper.angle;
}
function toggleHazard(on) {
  state.hazard = on === undefined ? !state.hazard : !!on;
  elHazardBtn.classList.toggle('on', state.hazard);
  audio.click(state.hazard ? 640 : 320);
  toast(`비상등 ${state.hazard ? 'ON' : 'OFF'}`, 0.9);
  return state.hazard;
}
elHazardBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleHazard(); });

// ==================================================================================================
// V3.6 — wanted level · police chase · vehicle health/fuel · properties · smartphone · radar ·
//         traffic-light violations · toll gates · speed cameras · skid marks · interior · save backup
// ==================================================================================================
const WANTED_MAX = 3, WANTED_ESCAPE_SEC = 22, FINE_PER_STAR = 300;
const policeGlowTex = makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.2)');
const policePool = [];
let sirenState = false;
function setSiren(on) {
  if (sirenState === on) return;
  sirenState = on;
  state.sirenOn = on;
  audio.setSiren(on, 0.09);
}
function ensurePolice(idx) {
  if (policePool[idx]) return policePool[idx];
  const g = createTraffic('sedan', idx + 1);
  g.visible = false;
  const bb = new THREE.Box3().setFromObject(g);
  const topY = bb.max.y;
  const barG = new THREE.Group(); barG.position.set(0, topY + 0.05, (bb.min.z + bb.max.z) / 2 + 0.12); barG.rotation.y = Math.PI; g.add(barG);
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.07, 0.3), new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.6 }));
  const redM = new THREE.MeshBasicMaterial({ color: 0x3a0806, toneMapped: false });
  const blueM = new THREE.MeshBasicMaterial({ color: 0x06123a, toneMapped: false });
  const redL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.13, 0.26), redM); redL.position.x = -0.3;
  const blueL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.13, 0.26), blueM); blueL.position.x = 0.3;
  barG.add(base, redL, blueL);
  const mkS = (hex) => { const m = new THREE.SpriteMaterial({ map: policeGlowTex, color: hex, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); const sp = new THREE.Sprite(m); sp.scale.set(1.6, 1.6, 1); return sp; };
  const redS = mkS(0xff2a1a); redS.position.set(-0.3, 0.08, 0); barG.add(redS);
  const blueS = mkS(0x2a5cff); blueS.position.set(0.3, 0.08, 0); blueS.material.opacity = 0.08; barG.add(blueS);
  const light = new THREE.PointLight(0xff2a1a, 0, 20, 1.8); light.position.set(0, topY + 0.4, 0); g.add(light);
  worldContent.add(g);
  policePool[idx] = { group: g, active: false, s: 0, lat: 0, v: 0, redM, blueM, redS, blueS, light };
  return policePool[idx];
}
function spawnPolice() {
  let n = policePool.filter((p) => p && p.active).length;
  for (let i = 0; i < 2 && n < Math.min(2, state.wanted); i++) {
    const p = ensurePolice(i); if (p.active) continue;
    p.active = true; p.group.visible = true;
    p.s = (((state.s - 52 - i * 26) % L) + L) % L;
    p.lat = i === 0 ? -1.8 : 1.8; p.v = 20; n++;
  }
}
function clearPolice() {
  for (const p of policePool) if (p) { p.active = false; p.group.visible = false; p.light.intensity = 0; }
  state.policeActive = 0;
  setSiren(false);
}
function updateWantedUI() {
  if (!elWanted) return;
  const w = state.wanted;
  elWanted.classList.toggle('on', w > 0);
  setWantedStars(w);
  elWantedInfo.textContent = w > 0 ? `벌금 ${fmtNum(w * FINE_PER_STAR)} 코인 · ${Math.max(0, Math.ceil(WANTED_ESCAPE_SEC - state.wantedEscape))}s` : '';
}
function addWanted(n = 1, reason = '') {
  if (state.mode !== 'playing' || state.appMode === 'interior') return state.wanted;
  const before = state.wanted;
  state.wanted = Math.min(WANTED_MAX, state.wanted + n);
  state.wantedEscape = 0; state.fine = state.wanted * FINE_PER_STAR;
  state.lastCrime = { reason, stars: state.wanted, t: +state.time.toFixed(2), s: Math.round(state.s) };
  spawnPolice();
  toast(` 수배 레벨 ${state.wanted}${reason ? ' — ' + reason : ''}`, 1.7);
  audio.click(240);
  updateWantedUI();
  return { before, wanted: state.wanted, fine: state.fine };
}
function payFine() {
  if (state.wanted <= 0) return { ok: false, reason: 'clean' };
  const fine = state.wanted * FINE_PER_STAR;
  if (save.coins < fine) { toast(`코인 코인이 부족해요 — 벌금 ${fmtNum(fine)}코인 필요`, 1.6); return { ok: false, reason: 'coins', need: fine, have: save.coins }; }
  spendCoins(save, fine); persist(); refreshWalletUI();
  state.wanted = 0; state.fine = 0; state.wantedEscape = 0; clearPolice();
  toast(`벌금 ${fmtNum(fine)}코인 납부 완료 — 수배 해제!`, 1.8); audio.chime(); updateWantedUI();
  return { ok: true, paid: fine, coins: save.coins };
}
function arrest() {
  const fine = state.wanted * FINE_PER_STAR;
  const paid = Math.min(save.coins, fine);
  if (paid > 0) spendCoins(save, paid);
  persist(); refreshWalletUI();
  state.wanted = 0; state.fine = 0; state.wantedEscape = 0; clearPolice();
  state.speed *= 0.25;
  toast(`검거! 벌금 ${fmtNum(paid)}코인 납부 — 수배 해제`, 2.0); audio.click(200); updateWantedUI();
  return { ok: true, paid };
}
function updateWanted(dt) {
  if (state.wanted > 0) state.fine = state.wanted * FINE_PER_STAR;
  let nearD = 1e9;
  for (const p of policePool) {
    if (!p || !p.active) continue;
    const ds = wrapDelta(state.s, p.s);              // + = player ahead of the police car
    const targetV = clamp(Math.abs(state.speed) + 9, 22, 46);
    p.v += (targetV - p.v) * Math.min(1, dt * 0.9);
    if (ds <= 0 || ds < 260) p.s += p.v * dt;
    if (p.s >= L) p.s -= L; if (p.s < 0) p.s += L;
    p.lat += (state.lat - p.lat) * Math.min(1, dt * 1.8);
    p.lat = clamp(p.lat, -5.4, 5.4);
    const f = track.sample(p.s, frameT);
    p.group.position.set(f.px + f.rx * p.lat, 0.015, f.pz + f.rz * p.lat);
    p.group.rotation.y = f.yaw;
    const ph = (state.time * 6.5) % 2, onRed = ph < 1, lvl = 0.55 + 0.45 * Math.sin(state.time * 22);
    p.redM.color.setHex(onRed ? 0xff2a1a : 0x3a0806); p.blueM.color.setHex(onRed ? 0x06123a : 0x2a5cff);
    p.redS.material.opacity = onRed ? lvl : 0.08; p.blueS.material.opacity = onRed ? 0.08 : lvl;
    p.light.color.setHex(onRed ? 0xff2a1a : 0x2a5cff); p.light.intensity = 7 * lvl;
    const d = Math.hypot(wrapDelta(p.s, state.s), p.lat - state.lat);
    nearD = Math.min(nearD, d);
    if (state.mode === 'playing' && state.appMode !== 'interior' && Math.abs(wrapDelta(p.s, state.s)) < 6.5 && Math.abs(p.lat - state.lat) < 2.6 && Math.abs(state.speed) < 6) { arrest(); return; }
    if (wrapDelta(p.s, state.s) < -160) { p.active = false; p.group.visible = false; p.light.intensity = 0; }
  }
  state.policeActive = policePool.filter((p) => p && p.active).length;
  if (state.wanted > 0) {
    state.wantedEscape += (nearD > 40) ? dt : 0;
    if (state.wantedEscape >= WANTED_ESCAPE_SEC) {
      state.wantedEscape = 0; state.wanted = Math.max(0, state.wanted - 1); state.fine = state.wanted * FINE_PER_STAR;
      if (state.wanted === 0) { clearPolice(); toast('수배 해제 — 경찰이 추격을 포기했어요', 1.8); audio.click(520); }
      else { toast(` 수배 레벨 ${state.wanted}(으)로 하락`, 1.3); if (state.policeActive > state.wanted) { const p = policePool.find((x) => x && x.active); if (p) { p.active = false; p.group.visible = false; } } }
    }
  }
  setSiren((state.wanted > 0 && state.policeActive > 0 && state.appMode !== 'interior') || !!state.jobSiren);
  updateWantedUI();
}

// ---- vehicle health & fuel
function damageCar(amount, kind = 'crash') {
  if (state.mode !== 'playing' || state.appMode === 'interior') return;
  state.health = clamp(state.health - amount, 0, 100);
  if (amount >= 4) toast(`차량 손상 -${Math.round(amount)}% · 체력 ${Math.round(state.health)}%`, 1.1);
  if (state.health <= 50 && kind === 'crash' && !state.smoke) state.smoke = true;
}
const repairCost = () => Math.max(20, Math.ceil((100 - state.health) * 1.0));
const refuelCost = () => v420RefuelCost();   // V4.2.0: octane quote (fuel_tires.js fuelQuote)
function repairCar() {
  if (state.health >= 99.5) { toast('차량 상태 양호 — 수리 불필요', 1.3); return { ok: false, reason: 'full' }; }
  const cost = repairCost();
  if (save.coins < cost) { toast(`코인 코인이 부족해요 — 수리 ${fmtNum(cost)}코인 필요`, 1.6); return { ok: false, reason: 'coins', need: cost }; }
  spendCoins(save, cost); persist(); refreshWalletUI();
  state.health = 100; state.limping = false;
  toast(`정비 완료! 차량 체력 100% (-${fmtNum(cost)} 코인)`, 1.7); audio.chime();
  v46AutoClearBreakdown();
  return { ok: true, cost, health: state.health };
}
function refuelCar(fuelId) {
  return v420RefuelCar(fuelId);
}
function updateVehicle(dt) {
  if (state.mode === 'playing' && state.appMode === 'drive' && !state.photo.on) {
    const sp = Math.abs(state.speed);
    // V4.2.0: real tank (fuel_tires.js) — litres burn from speed/throttle/RPM/octane, ×V420_FUEL_BURN_SCALE for game pace
    const tank = v420EnsureFuelTank();
    FUEL.updateFuelTank(tank, dt * V420_FUEL_BURN_SCALE, { speedKmh: sp * 3.6, throttle: state.throttle, rpmFrac: state.rpm, accelMul: v420TuningAccel() });
    state.fuel = tank.pct;
    state.lowFuel = tank.low;
    if (tank.empty && state.gear === 'D') state.speed = Math.min(state.speed, 12);   // empty tank → ~43 km/h crawl
    state.limping = state.health <= 0.01;
    if (state.limping && state.gear === 'D') state.speed = Math.min(state.speed, 10);   // wrecked → ~36 km/h limp to the garage
    state.smoke = state.health < 50;
  }
  if (state.smoke && FX.particles && state.mode === 'playing' && state.appMode === 'drive') {
    emitAcc.smoke = (emitAcc.smoke || 0) + dt * 24 * QUALITY[qualityName].particles;
    const f = track.sample(state.s, frameT);
    const cx = f.px + f.rx * state.lat + f.tx * 1.6, cz = f.pz + f.rz * state.lat + f.tz * 1.6;
    while (emitAcc.smoke >= 1) {
      emitAcc.smoke -= 1;
      tmpV3.set(f.tx * (2 + Math.random() * 2) + (Math.random() - 0.5) * 1.2, 1.6 + Math.random() * 1.4, f.tz * (2 + Math.random() * 2) + (Math.random() - 0.5) * 1.2);
      const g = 0.34 + Math.random() * 0.12;
      emitPS(spray, { x: cx + (Math.random() - 0.5) * 0.3, y: 0.95, z: cz + (Math.random() - 0.5) * 0.3 }, tmpV3, 0.9 + Math.random() * 0.7, 0.26 + Math.random() * 0.16, g, g, g * 1.04, 2.4, 1.5, 0.55, Math.random() * 6.28, 0);
    }
  }
}

// ---- skid marks ring buffer + tyre smoke
const SKID_MAX = 420;
const skidGeo = new THREE.BufferGeometry();
const skidPos = new Float32Array(SKID_MAX * 4 * 3);
const skidCol = new Float32Array(SKID_MAX * 4 * 4);
{
  const idx = []; for (let i = 0; i < SKID_MAX; i++) { const a = i * 4; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  skidGeo.setIndex(idx);
}
skidGeo.setAttribute('position', new THREE.BufferAttribute(skidPos, 3));
skidGeo.setAttribute('color', new THREE.BufferAttribute(skidCol, 4));
skidGeo.setDrawRange(0, 0);
const skidMat = new THREE.MeshBasicMaterial({ color: 0x0d0e11, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 });
const skidMesh = new THREE.Mesh(skidGeo, skidMat); skidMesh.frustumCulled = false; skidMesh.layers.set(1); skidMesh.renderOrder = 1; worldRoot.add(skidMesh);
const skidTrail = { L: null, R: null };
function clearSkids() { state.skid.cursor = 0; state.skid.count = 0; skidGeo.setDrawRange(0, 0); skidTrail.L = null; skidTrail.R = null; }
function updateSkids(dt, f) {
  const sp = Math.abs(state.speed);
  const on = state.mode === 'playing' && state.appMode === 'drive' && !state.photo.on && sp > 6 && ((state.braking && sp > 8) || state.slip > 0.9 || Math.abs(state.latVel) > 4.5);
  if (!on) { skidTrail.L = null; skidTrail.R = null; return; }
  const cx = f.px + f.rx * state.lat, cz = f.pz + f.rz * state.lat;
  for (const side of [-1, 1]) {
    const key = side < 0 ? 'L' : 'R';
    const wx = cx - f.tx * 1.2 + f.rx * side * 0.86, wz = cz - f.tz * 1.2 + f.rz * side * 0.86;
    const last = skidTrail[key];
    if (!last) { skidTrail[key] = { x: wx, z: wz }; continue; }
    const dx = wx - last.x, dz = wz - last.z; const d = Math.hypot(dx, dz);
    if (d < 0.5) continue;
    if (d > 12) { skidTrail[key] = { x: wx, z: wz }; continue; }
    const nx = -dz / d * 0.11, nz = dx / d * 0.11;
    const i = state.skid.cursor, base = i * 12; const sy = 0.027 + (altWorld() ? (f.y || 0) : 0);
    skidPos[base] = last.x - nx; skidPos[base + 1] = sy; skidPos[base + 2] = last.z - nz;
    skidPos[base + 3] = last.x + nx; skidPos[base + 4] = sy; skidPos[base + 5] = last.z + nz;
    skidPos[base + 6] = wx - nx; skidPos[base + 7] = sy; skidPos[base + 8] = wz - nz;
    skidPos[base + 9] = wx + nx; skidPos[base + 10] = sy; skidPos[base + 11] = wz + nz;
    const cb = i * 16;
    for (let k = 0; k < 4; k++) { skidCol[cb + k * 4] = 1; skidCol[cb + k * 4 + 1] = 1; skidCol[cb + k * 4 + 2] = 1; skidCol[cb + k * 4 + 3] = 0.72; }
    state.skid.cursor = (i + 1) % SKID_MAX;
    state.skid.count = Math.min(SKID_MAX, state.skid.count + 1);
    state.skid.emitted++;
    skidGeo.setDrawRange(0, state.skid.count * 6);
    skidGeo.attributes.position.needsUpdate = true; skidGeo.attributes.color.needsUpdate = true;
    skidTrail[key] = { x: wx, z: wz };
  }
  if (FX.particles) {
    emitAcc.smoke = (emitAcc.smoke || 0) + dt * (state.slip > 0.9 ? 70 : 36) * QUALITY[qualityName].particles;
    while (emitAcc.smoke >= 1) {
      emitAcc.smoke -= 1;
      const side = Math.random() < 0.5 ? -1 : 1;
      const px = cx - f.tx * 1.2 + f.rx * side * 0.86, pz = cz - f.tz * 1.2 + f.rz * side * 0.86;
      tmpV3.set(f.tx * (1 + Math.random() * 2) + f.rx * side * (0.6 + Math.random()), 0.5 + Math.random() * 1.0, f.tz * (1 + Math.random() * 2) + f.rz * side * (0.6 + Math.random()));
      const g = 0.58 + Math.random() * 0.12;
      emitPS(spray, { x: px, y: 0.12, z: pz }, tmpV3, 0.5 + Math.random() * 0.5, 0.16 + Math.random() * 0.14, g, g, g * 1.03, 2.8, 1.5, 0.5, Math.random() * 6.28, 0);
      state.skid.smoke++;
    }
  }
}

// ---- toll gates / speed cameras / traffic-light violation detection (forward crossings)
function triggerFlash() {
  if (!elFlash) return;
  elFlash.classList.remove('on'); void elFlash.offsetWidth; elFlash.classList.add('on');
}
function passToll(g) {
  const fee = g.fee;
  let paid = 0;
  if (save.coins >= fee) { spendCoins(save, fee); paid = fee; persist(); refreshWalletUI(); audio.hiPass(); toast(`하이패스 자동 결제 -${fmtNum(fee)}코인 (${g.name})`, 1.7); }
  else { toast(`통행료 미납 — 이번엔 무료 통과 (코인 부족 · ${fmtNum(fee)} 코인)`, 1.8); }
  g.lastPaid = state.time; g.open = 1;
  state.tollLast = { s: Math.round(g.s), fee, paid, t: +state.time.toFixed(2), name: g.name };
  return { paid, fee };
}
function checkSpeedCamera(cam) {
  const kmh = Math.abs(state.speed) * 3.6;
  const key = Math.round(cam.s);
  cam.flashT = state.time;
  if (kmh > cam.limit) {
    const fine = 200;
    const paid = Math.min(save.coins, fine);
    if (paid > 0) { spendCoins(save, paid); persist(); refreshWalletUI(); }
    triggerFlash(); audio.shutter();
    state.camLast = { s: key, kmh: Math.round(kmh), limit: cam.limit, fine: paid, violation: true, t: +state.time.toFixed(2) };
    addWanted(1, `과속 ${Math.round(kmh)} km/h (제한 ${cam.limit})`);
    toast(`과속 단속! ${Math.round(kmh)} km/h (제한 ${cam.limit}) — 벌금 ${fmtNum(paid)}코인 · `, 2.0);
    return state.camLast;
  }
  const prevBest = state.camBest[key] || 0;
  if (kmh > state.topSpeedKmh) state.topSpeedKmh = kmh;
  if (kmh > prevBest && kmh > 8) {
    state.camBest[key] = kmh;
    state.camLast = { s: key, kmh: Math.round(kmh), limit: cam.limit, fine: 0, violation: false, record: true, t: +state.time.toFixed(2) };
    triggerFlash(); audio.shutter();
    toast(`구간 최고속 ${Math.round(kmh)} km/h — 기록 갱신! (제한 ${cam.limit})`, 1.7);
    return state.camLast;
  }
  state.camLast = { s: key, kmh: Math.round(kmh), limit: cam.limit, fine: 0, violation: false, t: +state.time.toFixed(2) };
  return state.camLast;
}
function updateCrossings(d) {
  if (state.mode !== 'playing' || state.appMode !== 'drive' || state.photo.on) return;
  if (!(d > 0 && d < 25)) return;
  const prev = state.prevS;
  const crossed = (target) => { const dd = wrapDelta(target, prev); return dd >= 0 && dd <= d; };
  const seenCross = new Set();
  for (const tl of world.trafficLights) {
    if (seenCross.has(tl.crossS)) continue;   // both kerb-side heads of one intersection share the same stop line — count the crossing once
    seenCross.add(tl.crossS);
    if (!crossed(tl.s)) continue;
    if (tl.state === 'red' && state.speed > 3) {
      state.signalLast = { s: Math.round(tl.s), state: tl.state, t: +state.time.toFixed(2), kmh: Math.round(state.speed * 3.6) };
      toast('신호 위반!  수배', 1.6);
      addWanted(1, '신호 위반');
    }
  }
  for (const g of world.tollGates) if (crossed(g.s)) passToll(g);
  for (const cam of world.speedCameras) if (crossed(cam.s)) checkSpeedCamera(cam);
}
function updateTolls(dt) {
  for (const g of world.tollGates) {
    const ds = wrapDelta(g.s, state.s);
    const near = state.appMode === 'drive' && ds > -3 && ds < 14;
    g.open += ((near ? 1 : 0) - g.open) * Math.min(1, dt * 6);
    g.arm.rotation.z = -g.armSide * g.open * 1.25;
  }
  for (const cam of world.speedCameras) {
    const lit = state.time - cam.flashT < 0.4;
    cam.flashMat.color.setHex(lit ? 0xffffff : 0x221a12);
  }
}

// ---- radio outside filter (muffled + distance falloff)
let radioEnvLast = { out: -1, dist: -1 };
function updateRadioEnv(carDist) {
  let out = 0, dist = 1;
  if (state.appMode === 'walk') { out = clamp(carDist / 6, 0, 1); dist = clamp(1 - (carDist - 2) / 48, 0.06, 1); }
  else if (state.appMode === 'interior') { out = 1; dist = 0.05; }
  if (Math.abs(out - radioEnvLast.out) > 0.03 || Math.abs(dist - radioEnvLast.dist) > 0.03) { radioEnvLast = { out, dist }; audio.setRadioOutside(out, dist); }
}

// ---- properties: buy · panel · fast travel
const wrapPropDs = (p) => Math.abs(wrapDelta(p.s, state.s));
let propFilter = 'all';
function openProperties(filter) {
  if (filter) propFilter = filter;
  setMenuOpen(false);
  elPropPanel.classList.add('open');
  elShopPanel.classList.remove('open'); elGaragePanel.classList.remove('open'); elJobsPanel.classList.remove('open'); elStampsPanel.classList.remove('open'); closePhone();
  buildPropertiesBody(); audio.click(520);
}
function closeProperties() { if (elPropPanel) elPropPanel.classList.remove('open'); }
function buildPropertiesBody() {
  if (!elPropBody) return;
  elPropBody.innerHTML = '';
  if (elPropWallet) elPropWallet.textContent = `코인 ${fmtNum(save.coins)} · ${save.ownedProperties.length}/${props.list.length}`;
  elPropTabs.querySelectorAll('.p-tab').forEach((b) => b.classList.toggle('on', b.dataset.f === propFilter));
  let list = props.list.slice();
  if (propFilter === 'sale') list = list.filter((p) => !save.ownedProperties.includes(p.id));
  else if (propFilter === 'owned') list = list.filter((p) => save.ownedProperties.includes(p.id));
  if (propFilter === 'near') list.sort((a, b) => wrapPropDs(a) - wrapPropDs(b));
  if (!list.length) { elPropBody.innerHTML = '<div class="j-note">표시할 매물이 없어요.</div>'; return; }
  for (const p of list) {
    const owned = save.ownedProperties.includes(p.id);
    const card = document.createElement('div'); card.className = 'pr-card' + (owned ? ' owned' : ''); card.dataset.prop = p.id;
    const main = document.createElement('div'); main.className = 'pr-main';
    const b = document.createElement('b'); b.textContent = `${owned ? '' : ''}${p.name}`;
    const s1 = document.createElement('span'); s1.textContent = p.address;
    const s2 = document.createElement('span'); s2.textContent = `${p.templateName} · ${p.floors}층 · 차고 ${p.garage}대 · ${p.biomeName} · ${fmtDist(wrapPropDs(p))}`;
    main.append(b, s1, s2);
    const side = document.createElement('div'); side.className = 'pr-side';
    if (owned) {
      const tag = document.createElement('span'); tag.className = 's-tag owned'; tag.textContent = save.home === p.id ? '내 집 ' : '보유';
      const bt = document.createElement('button'); bt.className = 's-btn'; bt.textContent = '이동';
      bt.addEventListener('click', (e) => { e.stopPropagation(); fastTravel('home', p.id); });
      side.append(tag, bt);
    } else {
      const pr = document.createElement('span'); pr.className = 'pr-price'; pr.textContent = `코인 ${fmtNum(p.price)}`;
      const bb = document.createElement('button'); bb.className = 's-btn coin'; bb.textContent = '구매';
      bb.addEventListener('click', (e) => { e.stopPropagation(); buyProperty(p.id); });
      side.append(pr, bb);
    }
    card.append(main, side); elPropBody.appendChild(card);
  }
}
function buyProperty(id) {
  const p = props.byId[id]; if (!p) return { ok: false, reason: 'unknown' };
  if (save.ownedProperties.includes(id)) return { ok: false, reason: 'owned' };
  if (save.coins < p.price) { toast(`코인 코인이 부족해요 — ${p.name} (${fmtNum(p.price)}코인 필요)`, 1.8); audio.click(200); return { ok: false, reason: 'coins', need: p.price, have: save.coins }; }
  spendCoins(save, p.price); save.ownedProperties.push(id); if (!save.home) save.home = id;
  persist(); refreshWalletUI(); buildPropertiesBody();
  toast(`구매 완료! ${p.name} — 내 집 등록 · 미니맵 하이라이트`, 2.0); audio.chime();
  return { ok: true, id, price: p.price, coins: save.coins, owned: save.ownedProperties.length };
}

// ---- interior (walk inside a home or a job building) — V4.1
// homes: multi-room layouts with 6 interactions (bed · sofa/TV · coffee machine · shower · light switch · curtains)
// job buildings: 17 landmarks enterable with 6 shared interior templates and an in-building NPC desk action
let nearDoor = null, nearBldg = null;
function interiorInfo() { return state.interior.kind === 'building' ? state.buildingInterior : props.info(); }
function disposeBuildingInterior() {
  const bi = state.buildingInterior; if (!bi) return;
  bi.group.traverse((o) => {
    if (o.isMesh && o.geometry && o.geometry.userData && o.geometry.userData.temp) o.geometry.dispose();
    if (o.isMesh && o.material && o.material.userData && o.material.userData.temp) {
      if (o.material.map && !o.material.map.userData.shared) o.material.map.dispose();
      o.material.dispose();
    }
    if (o.isPointLight && o.dispose) o.dispose();
  });
  if (bi.group.parent) bi.group.parent.remove(bi.group);
  // V4.1.1: showroom display cars are clones of boot-loaded shared GLBs (materials/geometry shared) — just detach.
  if (bi.cars) bi.cars.forEach((c) => { if (c && c.obj && c.obj.parent) c.obj.parent.remove(c.obj); });
  state.buildingInterior = null;
}
// V4.1.1: showroom display cars — real GLB models already loaded at boot (no lazy fetch): the player's 911
// (player_car.glb, white raw paint) + the realistic sport sedan traffic GLB. Clones share geometry/materials.
function makeShowroomDisplayCars() {
  const out = [];
  try {
    const p = assets.playerCar;
    if (p && p.scene) {
      const root = p.scene.clone(true);
      root.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(root); const sz = bb.getSize(new THREE.Vector3());
      const S = 4.42 / Math.max(0.0001, sz.z);
      const holder = new THREE.Group();
      root.scale.setScalar(S); root.position.y = -bb.min.y * S;
      holder.add(root);
      out.push({ obj: holder, len: 4.42, source: 'player_car.glb' });
    }
  } catch (e) { /* keep going with traffic car only */ }
  try {
    const sp = createTraffic('sport', 0);
    out.push({ obj: sp, len: 4.81, source: 'traffic/car_sport.glb' });
  } catch (e) { /* */ }
  return out;
}
function applyLightPreset() {
  const info = interiorInfo(); if (!info) return;
  const p = state.interior.lightPreset;          // 0 전체 ON · 1 무드등 · 2 OFF
  const k = [1, 0.34, 0.05][p];
  const isB = state.interior.kind === 'building';
  if (info.lights) {
    const ls = info.lightScale || 1;   // V4.1.1: the showroom runs dimmer so the dark slate shell + LED accents read
    if (info.lights.key) info.lights.key.intensity = (isB ? 6.0 : 2.3) * k * ls + (p === 2 ? 0.25 : 0);
    if (info.lights.fill) info.lights.fill.intensity = (isB ? 2.6 : 0.85) * k * ls;
    if (info.lights.cove) info.lights.cove.intensity = 1.25 * k;
  }
  if (info.ledMats) {
    const lm = info.ledMats, f = [1, 0.42, 0.10][p];
    lm.led.emissiveIntensity = lm.ledI * f; lm.ledCool.emissiveIntensity = lm.ledCoolI * f; lm.lamp.emissiveIntensity = lm.lampI * f;
  }
}
function applyTvState() {
  const info = interiorInfo(); if (!info || !info.tv) return;
  const tv = info.tv, it = state.interior;
  tv.mat.emissiveMap = tv.chans[((it.tvCh % tv.chans.length) + tv.chans.length) % tv.chans.length];
  tv.mat.emissiveIntensity = it.tvOn ? tv.base : 0.04;
  tv.mat.needsUpdate = true;
}
function applyCurtain() {
  const info = interiorInfo(); if (!info || !info.curtains) return;
  const c = info.curtains, target = state.interior.curtainOpen ? c.open : c.closed;
  c.meshes.forEach((m, i) => { if (target[i] != null) m.position.x = target[i]; });
}
function resetInteriorShared() {
  // shared tv / led materials are reused across interiors — restore their defaults when leaving
  const tv = TV_SHARED;
  if (tv.mat) { tv.mat.emissiveMap = tv.chans[0]; tv.mat.emissiveIntensity = tv.base; tv.mat.needsUpdate = true; }
  if (tv.ledMats) { const lm = tv.ledMats; lm.led.emissiveIntensity = lm.ledI; lm.ledCool.emissiveIntensity = lm.ledCoolI; lm.lamp.emissiveIntensity = lm.lampI; }
}
const TV_SHARED = { mat: null, chans: null, base: 0.75, ledMats: null };
function closeInterior() {
  if (state.appMode !== 'interior') return false;
  try { v47OnCloseInterior(); } catch (e) { /* */ }
  disposeBuildingInterior();
  props.exit();
  resetInteriorShared();
  state.interior.active = false; state.interior.kind = null; state.interior.sitting = false; state.interior.showerT = 0;
  state.interior.propId = null; state.interior.bldgId = null; state.interiorAct = null;
  document.body.classList.remove('interior-mode');
  elInteriorUI.classList.remove('open');
  if (elInteriorAct) elInteriorAct.classList.remove('open');
  state.appMode = 'walk';
  if (bldgNpc) bldgNpc.group.visible = false;
  return true;
}
function enterProperty(prop) {
  if (!prop || state.appMode === 'interior' || state.mode !== 'playing') return false;
  if (state.photo.on) togglePhoto(false);
  if (state.auto) setAuto(false);
  if (state.appMode === 'drive' && Math.abs(state.speed) > 1.2) { toast('정차 후 집에 들어갈 수 있어요', 1.3); return false; }
  closePhone(); closeProperties(); closeShop(); closeJobs();
  disposeBuildingInterior();
  const info = props.enter(prop.id);
  if (!info) return false;
  const owned = save.ownedProperties.includes(prop.id);
  Object.assign(state.interior, { kind: 'home', propId: prop.id, bldgId: null, active: true, owned,
    x: info.door.x, z: info.door.z - 0.3, yaw: 0, pitch: -0.04, bob: 0, lightPreset: 0, tvOn: true, tvCh: 0, sitting: false, showerT: 0, coffeeCd: -99, curtainOpen: false, nearAct: null });
  if (info.tv) { TV_SHARED.mat = info.tv.mat; TV_SHARED.chans = info.tv.chans; TV_SHARED.base = info.tv.base; TV_SHARED.ledMats = info.ledMats; }
  state.appMode = 'interior';
  state.speed = 0; state.latVel = 0;
  document.body.classList.add('interior-mode');
  elInteriorUI.classList.add('open');
  elInteriorName.textContent = `${owned ? '내 집 · ' : ''}${prop.name}${info.multiroom ? ` · 멀티룸 ${info.rooms ? Object.keys(info.rooms).length : ''}룸` : ''}`;
  elInteriorRest.style.display = owned ? '' : 'none';
  elHomeBtn.classList.remove('open'); elBldgBtn.classList.remove('open'); elNearbyBtn.classList.remove('open');
  applyLightPreset(); applyTvState(); applyCurtain();
  if (playerChar) { playerChar.group.visible = state.walkCam !== 'first'; playerChar.setMode('idle'); }
  refreshModeUI();
  updateInteriorCamera();
  audio.click(360);
  toast(`${prop.name} — 실내 진입${owned ? ' (내 집)' : ''}${info.multiroom ? ' · 방과 방을 걸어 다닐 수 있어요' : ''}`, 1.7);
  return true;
}
function exitInterior() {
  if (state.appMode !== 'interior') return false;
  const kind = state.interior.kind;
  const p = kind === 'building' ? null : props.byId[state.interior.propId];
  const b = kind === 'building' ? (world.civicSlots.find((c) => c.id === state.interior.bldgId) || v48BuildingById(state.interior.bldgId)) : null;
  closeInterior();
  if (p) {
    const pos = props.doorStandPos(p);
    state.walk.s = ((pos.s % L) + L) % L; state.walk.lat = pos.lat;
    const lim = world.walkLimits(state.walk.s); state.walk.lat = clamp(state.walk.lat, lim.min, lim.max);
    state.walk.yaw = Math.PI; state.walk.pitch = -0.05; state.walk.bob = 0;
  }
  if (b) {
    state.walk.s = ((b.s - b.len * 0.28) % L + L) % L; state.walk.lat = b.side * 11.3;
    const lim = world.walkLimits(state.walk.s); state.walk.lat = clamp(state.walk.lat, lim.min, lim.max);
    state.walk.yaw = b.side > 0 ? Math.PI : 0; state.walk.pitch = -0.05; state.walk.bob = 0;
  }
  state.walk.moveSpeed = 0; state.walk.moveYaw = null;
  if (playerChar) playerChar.group.visible = state.walkCam !== 'first';
  refreshModeUI();
  updateWalkCamera(0.016);
  toast(kind === 'building' ? '건물 밖으로 나왔어요' : '집 밖으로 나왔어요', 1.2);
  audio.click(420);
  return true;
}
// ---- job building entry (17 landmarks)
function buildingActionFor(slot) {
  if (!slot) return null;
  const job = slot.job ? JOBS.find((j) => j.id === slot.job) : null;
  if (slot.id === 'tuning') return { label: '튜닝 상점 열기', run: () => { exitInterior(); openShop('parts'); } };
  if (slot.id === 'dealer') return { label: '차종 상점 열기', run: () => { exitInterior(); openShop('cars'); } };
  if (slot.id === 'gas') return { label: '주유하기', run: () => { exitInterior(); state.fuel = 100; v420SetFuelTankPct(100); toast('주유 완료 — 연료 100%', 1.4); audio.chime(); } };
  if (slot.id === 'cafe') return { label: '직업 게시판 열기', run: () => { exitInterior(); openJobs(); } };
  if (slot.id === 'realty') return { label: '부동산 매물 보기', run: () => { exitInterior(); openProperties('near'); } };
  // V4.6 lifestyle venues — the interior ring at the podium / fitting room opens the salon / fashion panel
  if (slot.action === 'venue-salon') return { label: '헤어 살롱 — 시술 · 360° 미리보기', run: () => { v46OpenSalonPanel(); } };
  if (slot.action === 'venue-street' || slot.action === 'venue-boutique') return { label: '피팅룸 — 3D 착용 미리보기 · 구매', run: () => { v46OpenFashionPanel(slot.venue === 'boutique' ? 'boutique' : 'street'); } };
  // V4.8 commercial buildings — the reception desk opens the acquisition / revenue panel
  if (slot.bizId) { const bd = commercialDef(slot.bizId); const own = v48 && v48.save && v48.save.commercial ? v48.save.commercial.owned.includes(slot.bizId) : false; return { label: own ? `${slot.name} — 매출 수령 · 경영` : `${slot.name} — 인수 ${bd ? fmtNum(bd.price) : ''}코인 · 경영`, run: () => { v48OpenPanel('asset'); } }; }
  if (job) return { label: `업무 수락 — ${job.name}`, run: () => { exitInterior(); startJob(job.id); } };
  return { label: '안내 데스크', run: () => toast('안녕하세요!', 1.0) };
}
function buildingDoorPos(slot) { return { s: ((slot.s - slot.len * 0.28) % L + L) % L, lat: slot.side * 11.3 }; }
function enterBuilding(slot) {
  if (!slot || state.appMode === 'interior' || state.mode !== 'playing') return false;
  if (state.photo.on) togglePhoto(false);
  if (state.auto) setAuto(false);
  if (state.appMode === 'drive' && Math.abs(state.speed) > 1.2) { toast('정차 후 건물에 들어갈 수 있어요', 1.3); return false; }
  closePhone(); closeProperties(); closeShop(); closeJobs();
  props.exit(); disposeBuildingInterior();
  const bi = buildBuildingInterior(slot, { displayCars: slot.tpl === 'showroom' ? makeShowroomDisplayCars() : null });
  worldContent.add(bi.group);
  state.buildingInterior = bi;
  v420AttachNoncarInterior(bi, slot);   // V4.2.0: real Poly Haven CC0 lounge furniture in showroom / cafe
  Object.assign(state.interior, { kind: 'building', propId: null, bldgId: slot.id, active: true, owned: false,
    x: bi.door.x, z: bi.door.z - 0.4, yaw: 0, pitch: -0.04, bob: 0, lightPreset: 0, tvOn: true, tvCh: 0, sitting: false, showerT: 0, coffeeCd: -99, curtainOpen: false, nearAct: null });
  state.appMode = 'interior';
  state.speed = 0; state.latVel = 0;
  document.body.classList.add('interior-mode');
  elInteriorUI.classList.add('open');
  elInteriorName.textContent = `${slot.name} · ${bi.templateName}`;
  elInteriorRest.style.display = 'none';
  elHomeBtn.classList.remove('open'); elBldgBtn.classList.remove('open'); elNearbyBtn.classList.remove('open');
  applyLightPreset();
  if (playerChar) { playerChar.group.visible = state.walkCam !== 'first'; playerChar.setMode('idle'); }
  if (bldgNpc) placeBldgNpc(); else ensureBldgNpc();
  refreshModeUI();
  updateInteriorCamera();
  audio.click(360);
  toast(`${slot.name} — 실내 진입 (${bi.templateName})`, 1.6);
  return true;
}
function homeInteractable(id) { const info = interiorInfo(); return info && info.interactables ? info.interactables.find((a) => a.id === id) : null; }
function homeAction(a) {
  const it = state.interior; const id = a.id; const info = interiorInfo();
  if (id === 'bed') return restAtHome();
  if (id === 'sofa') {
    it.sitting = !it.sitting;
    if (it.sitting) {
      // sit on the sofa, facing the TV (TV sits on the partition at the opposite side of the rug)
      it.sitX = a.x - 0.55; it.sitZ = a.z; const tv = homeInteractable('tv');
      it.sitYaw = tv ? Math.atan2(-(tv.x - it.sitX), -(tv.z - it.sitZ)) : it.yaw;
      if (playerChar) playerChar.group.visible = false;
      toast('소파에 앉았습니다 — TV를 켜 보세요 · 이동하면 일어섭니다', 1.5);
    } else { if (playerChar) playerChar.group.visible = state.walkCam !== 'first'; toast('소파에서 일어섰습니다', 1.0); }
    audio.click(400);
    return { ok: true, sitting: it.sitting };
  }
  if (id === 'tv') {
    if (!it.tvOn) it.tvOn = true; else it.tvCh = (it.tvCh + 1) % 3;
    applyTvState();
    const names = ['드라이브 채널', '뉴스 채널', '시티 나이트 채널'];
    toast(`TV ON — ${names[it.tvCh % 3]}`, 1.2); audio.click(480);
    return { ok: true, on: it.tvOn, ch: it.tvCh };
  }
  if (id === 'coffee') {
    if (state.time - it.coffeeCd < 45) { toast(`커피머신 예열 중… ${Math.ceil(45 - (state.time - it.coffeeCd))}초`, 1.2); return { ok: false, cooldown: true, left: +(45 - (state.time - it.coffeeCd)).toFixed(1) }; }
    it.coffeeCd = state.time; audio.espresso();
    gainCoins(30, 'bonus');
    if (save.v47 && save.v47.party && save.v47.party.open) { try { v47Party.brewCoffee(); v47State.party.appliedSig = ''; if (v47State.panels.party) v47RenderPartyPanel(); } catch (e) { /* */ } }
    persist(); refreshWalletUI();
    toast('에스프레소 추출 — 리프레시! +30 코인', 1.6);
    return { ok: true, coins: save.coins, gained: 30 };
  }
  if (id === 'shower') {
    it.showerT = 6.0; audio.water(1.6);
    state.wantedEscape = Math.min(22, state.wantedEscape + 10);
    state.health = Math.min(100, state.health + 10);
    if (info && info.steam) info.steam.mat.opacity = 0.42;
    toast('샤워 — 물소리와 함께 컨디션 회복 · 수배 쿨다운 단축', 1.8);
    return { ok: true, showerT: it.showerT, health: state.health };
  }
  if (id === 'light') {
    it.lightPreset = (it.lightPreset + 1) % 3; applyLightPreset();
    toast(`조명 — ${['전체 ON', '무드등', 'OFF'][it.lightPreset]}`, 1.2); audio.click(540);
    return { ok: true, preset: it.lightPreset };
  }
  if (id === 'curtain') {
    it.curtainOpen = !it.curtainOpen; applyCurtain();
    toast(it.curtainOpen ? '커튼 열기 — 테라스 파노라마 뷰' : '커튼 닫기', 1.2); audio.click(420);
    return { ok: true, open: it.curtainOpen };
  }
  return { ok: false };
}
function updateInteriorAction() {
  const it = state.interior, info = interiorInfo();
  if (!info || !elInteriorAct) { state.interiorAct = null; return null; }
  let best = null, bestD = 1e9;
  if (it.kind === 'building') {
    const b = world.civicSlots.find((c) => c.id === it.bldgId) || v48BuildingById(it.bldgId);
    const act = buildingActionFor(b);
    if (act && info.interact && !it.sitting) {
      const d = Math.hypot(info.interact.x - it.x, info.interact.z - it.z);
      if (d < 2.0) best = { id: 'bldg', label: act.label, x: info.interact.x, z: info.interact.z, r: 2.0 };
    }
  } else if (info.interactables && !it.sitting) {
    for (const a of info.interactables) { const d = Math.hypot(a.x - it.x, a.z - it.z); if (d < a.r && d < bestD) { bestD = d; best = a; } }
  }
  state.interiorAct = best ? { id: best.id, label: best.label, x: best.x, z: best.z, r: best.r } : null;
  if (best) { const txt = `${best.label}  ·  E`; if (elInteriorAct.textContent !== txt) elInteriorAct.textContent = txt; elInteriorAct.classList.add('open'); }
  else elInteriorAct.classList.remove('open');
  return state.interiorAct;
}
function runInteriorAction() {
  const it = state.interior;
  if (it.kind === 'building') {
    const b = world.civicSlots.find((c) => c.id === it.bldgId) || v48BuildingById(it.bldgId); const act = buildingActionFor(b);
    return act ? act.run() : null;
  }
  const a = it.sitting ? { id: 'sofa' } : (updateInteriorAction());
  if (!a) return null;
  return homeAction(a);
}
function updateInteriorCamera() {
  const it = state.interior; const info = interiorInfo(); if (!info) return;
  const O = props.INTERIOR_ORIGIN;
  camera.near = 0.05; camera.fov = 66; camera.updateProjectionMatrix();
  const bob = Math.sin(it.bob) * 0.02;
  if (it.sitting) {
    const sx = it.sitX != null ? it.sitX : it.x, sz = it.sitZ != null ? it.sitZ : it.z;
    const yaw = it.sitYaw != null ? it.sitYaw : it.yaw;
    camera.position.set(O.x + sx, O.y + 1.14, O.z + sz);
    const cp = Math.cos(it.pitch);
    camLookAt(camera.position.x - Math.sin(yaw) * cp * 10, camera.position.y + Math.sin(it.pitch) * 10, camera.position.z - Math.cos(yaw) * cp * 10);
    camera.updateMatrixWorld();
    return;
  }
  const cp = Math.cos(it.pitch);
  const dx = -Math.sin(it.yaw) * cp, dz = -Math.cos(it.yaw) * cp;
  if (state.walkCam === 'first') {
    camera.position.set(O.x + it.x, O.y + 1.62 + bob, O.z + it.z);
    camLookAt(camera.position.x + dx * 10, camera.position.y + Math.sin(it.pitch) * 10, camera.position.z + dz * 10);
    camera.updateMatrixWorld();
    return;
  }
  // third-person inside: orbit behind the character, auto-pulled in when a wall / partition / furniture blocks
  const R = info.bounds, margin = 0.24, maxD = it.kind === 'building' ? 3.2 : 3.4;
  let dist = maxD;
  for (let d = 0.55; d <= maxD; d += 0.2) {
    const cx = it.x - dx * d, cz = it.z - dz * d;
    if (Math.abs(cx) > R.w / 2 - margin || Math.abs(cz) > R.d / 2 - margin) break;
    let blocked = false;
    if (info.blockers) for (const b of info.blockers) if (cx > b.x0 - 0.1 && cx < b.x1 + 0.1 && cz > b.z0 - 0.1 && cz < b.z1 + 0.1) { blocked = true; break; }
    if (blocked) break;
    dist = d;
  }
  const camY = clamp(O.y + 2.15 - Math.sin(it.pitch) * 1.3 + bob, O.y + 0.7, O.y + R.h - 0.14);
  camera.position.set(O.x + it.x - dx * dist, camY, O.z + it.z - dz * dist);
  camLookAt(O.x + it.x, O.y + 1.18, O.z + it.z);
  camera.updateMatrixWorld();
}
function stepInterior(dt) {
  const it = state.interior; const info = interiorInfo();
  if (!info) { exitInterior(); return; }
  if (v46InteriorTick(dt)) return;   // V4.6: 360° salon / fitting-room preview camera inside the venue
  v47InteriorStep(dt);               // V4.7: home party 3D lighting kit / TV / BGM / HUD inside an owned 5-room home
  const R = info.bounds;
  let mx = 0, mz = 0;
  if (joy.active) { mx = joy.x; mz = joy.y; }
  if (keys.left) mx -= 1; if (keys.right) mx += 1; if (keys.up) mz += 1; if (keys.down) mz -= 1;
  const mag = Math.min(1, Math.hypot(mx, mz));
  if (mag > 0.08 && it.sitting) { it.sitting = false; if (playerChar) playerChar.group.visible = state.walkCam !== 'first'; }
  let moved = 0;
  if (mag > 0.08 && !it.sitting) {
    const n = Math.hypot(mx, mz) || 1; const jx = mx / n, jz = mz / n;
    const fx = -Math.sin(it.yaw), fz = -Math.cos(it.yaw);
    const rx = Math.cos(it.yaw), rz = -Math.sin(it.yaw);
    const wx = fx * jz + rx * jx, wz = fz * jz + rz * jx;
    const sp = (keys.sprint ? 4.2 : 2.7) * mag;
    const nx = it.x + wx * sp * dt, nz = it.z + wz * sp * dt;
    const hitAt = (x, z) => { if (!info.blockers) return false; for (const b of info.blockers) if (x > b.x0 - 0.26 && x < b.x1 + 0.26 && z > b.z0 - 0.26 && z < b.z1 + 0.26) return true; return false; };
    if (!hitAt(nx, it.z)) it.x = nx;
    if (!hitAt(it.x, nz)) it.z = nz;
    it.bob += dt * sp * 3.4;
    moved = sp;
  }
  it.x = clamp(it.x, -R.w / 2 + 0.4, R.w / 2 - 0.4);
  it.z = clamp(it.z, -R.d / 2 + 0.4, R.d / 2 - 0.4);
  updateInteriorCamera();
  // character inside the room (third-person body; hidden in first-person / while seated)
  if (playerChar) {
    const O = props.INTERIOR_ORIGIN;
    if (it.sitting) {
      playerChar.group.visible = false; playerChar.setMode('idle'); playerChar.update(dt);
    } else {
      playerChar.group.visible = state.walkCam !== 'first';
      // the avatar group is a direct child of `scene`, while the interior lives under worldRoot (−floating origin) → subtract the origin
      playerChar.group.position.set(O.x + it.x - w30Origin.ox, O.y, O.z + it.z - w30Origin.oz);
      playerChar.group.rotation.y = it.yaw + Math.PI;
      playerChar.setMode(moved > 3.6 ? 'run' : moved > 0.05 ? 'walk' : 'idle');
      if (playerChar.actions.walk) playerChar.actions.walk.timeScale = moved > 0.05 ? clamp(moved / 1.30, 0.85, 1.5) : 1;
      if (playerChar.actions.run) playerChar.actions.run.timeScale = clamp(Math.max(moved, 0.1) / 2.91, 0.85, 1.5);
      playerChar.update(dt);
    }
  }
  // shower steam + timer
  if (info.steam) {
    if (it.showerT > 0) {
      it.showerT = Math.max(0, it.showerT - dt);
      const k = Math.min(1, it.showerT / 2.2);
      info.steam.mat.opacity = 0.42 * k;
      info.steam.meshes.forEach((m, i) => { m.visible = true; m.position.y = 1.35 + i * 0.14 + Math.sin(state.time * 1.7 + i) * 0.08 + (1 - k) * 0.25; m.scale.setScalar((0.36 + i * 0.08) * (1.15 - 0.18 * k)); });
    } else if (info.steam.mat.opacity > 0) {
      info.steam.mat.opacity = 0; info.steam.meshes.forEach((m) => { m.visible = false; });
    }
  }
  if (it.kind === 'building' && bldgNpc) bldgNpc.update(dt);
  updateInteriorAction();
  // interior lighting V4.0/V4.1: warm hotel-suite light for homes, brighter showroom light for job buildings
  const isB = it.kind === 'building';
  const ambS = (isB && state.buildingInterior && state.buildingInterior.ambientScale) || 1;   // V4.1.1 showroom: dimmer ambience so the slate shell reads
  sun.color.setHex(0xffe8cc); sun.intensity = (isB ? 0.55 : 0.14) * ambS;
  hemi.color.setHex(0xfff1de); hemi.groundColor.setHex(0x8f7f6a); hemi.intensity = (isB ? 1.15 : 0.36) * ambS;
  fog.color.setHex(0x1a1712); fog.density = 0.0002;
  if (FX.hdri) scene.environmentIntensity = (isB ? 1.15 : 0.55) * ambS;
  if (FX.particles) { snowfall.pts.visible = false; rainfall.pts.visible = false; }   // no indoor weather flurries
  audio.update({ rpm: 0.12, speedNorm: 0, throttle: 0, nitro: 0, slip: 0, braking: 0, gear: 1, exhaust: garage.exhaust, tunnel: 0, walking: true, walkMoving: moved > 0.05, walkSpeed: 2.7 });
  if (carVoice) carVoice.update({ walking: true }, dt);
  updateRadioEnv(40);
  updateTolls(dt); updateWanted(dt);
  world.updateTrafficLights(state.time);
}
function restAtHome() {
  const id = state.interior.propId;
  if (!id || !save.ownedProperties.includes(id)) { toast('내 집에서만 휴식할 수 있어요 — 부동산에서 구매하세요', 1.5); return { ok: false, reason: 'not_owned' }; }
  const healed = 100 - state.health, fuelAdd = 100 - state.fuel;
  state.health = 100; state.fuel = 100; v420SetFuelTankPct(100); state.wanted = 0; state.fine = 0; state.wantedEscape = 0; clearPolice();
  state.autoTimePhase = (state.autoTimePhase + 0.25) % 1;
  persist(); refreshWalletUI();
  toast('휴식 완료 — 차량 수리 · 연료 충전 · 수배 해제 · 저장 · 6시간 경과', 2.2); audio.chime();
  return { ok: true, healed, fuelAdd, wanted: 0, saved: true, phase: +state.autoTimePhase.toFixed(3) };
}
function updateHomePrompt() {
  nearDoor = null; nearBldg = null;
  elBldgBtn.classList.remove('open');
  if (state.mode !== 'playing' || state.appMode !== 'walk' || state.photo.on) { elHomeBtn.classList.remove('open'); return; }
  // job buildings (17 landmarks) + V4.6 lifestyle venues (hair salon · street shop · boutique) — ENTER in front of the door
  let bHit = null, bD = 1e9;
  for (const c of (world.civicSlots || []).concat(world.v46VenueSlots || []).concat(world.v48Slots || [])) {
    const dp = buildingDoorPos(c);
    const ds = wrapDelta(dp.s, state.walk.s), dl = state.walk.lat - dp.lat;
    const d = Math.hypot(ds, dl);
    if (d < 4.4 && d < bD) { bD = d; bHit = c; }
  }
  const hit = props.nearestDoor(state.walk.s, state.walk.lat, 4.6);
  if (hit && (!bHit || hit.dist <= bD)) {
    nearDoor = hit.prop;
    const owned = save.ownedProperties.includes(nearDoor.id);
    const label = `${nearDoor.name} 들어가기${owned ? ' · 내 집' : ` · ${fmtNum(nearDoor.price)} 코인`}`;
    if (elHomeBtn.textContent !== label) elHomeBtn.textContent = label;
    elHomeBtn.classList.add('open');
    return;
  }
  elHomeBtn.classList.remove('open');
  if (bHit) {
    nearBldg = bHit;
    const label = `ENTER · ${bHit.name}`;
    if (elBldgBtn.textContent !== label) elBldgBtn.textContent = label;
    elBldgBtn.classList.add('open');
  }
}
elHomeBtn.addEventListener('click', (e) => { e.stopPropagation(); if (nearDoor) enterProperty(nearDoor); });
elBldgBtn.addEventListener('click', (e) => { e.stopPropagation(); if (nearBldg) enterBuilding(nearBldg); });
elInteriorExit.addEventListener('click', (e) => { e.stopPropagation(); exitInterior(); });
elInteriorRest.addEventListener('click', (e) => { e.stopPropagation(); restAtHome(); });
elInteriorAct.addEventListener('click', (e) => { e.stopPropagation(); runInteriorAction(); });
elPropClose.addEventListener('click', (e) => { e.stopPropagation(); closeProperties(); });
elPropPanel.addEventListener('pointerdown', (e) => e.stopPropagation());
elPropTabs.addEventListener('click', (e) => { const b = e.target.closest ? e.target.closest('.p-tab') : null; if (!b) return; e.stopPropagation(); propFilter = b.dataset.f; buildPropertiesBody(); });

// ---- smartphone
function b64enc(str) { const bytes = new TextEncoder().encode(str); let bin = ''; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]); return btoa(bin); }
function b64dec(b64) { const bin = atob(b64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); return new TextDecoder().decode(bytes); }
function exportSaveCode() { state.phone.backup = b64enc(JSON.stringify({ v: 1, save, garage })); return state.phone.backup; }
function importSaveCode(code) {
  try {
    const txt = b64dec(String(code || '').trim()); const obj = JSON.parse(txt);
    if (!obj || typeof obj !== 'object' || !obj.save) return { ok: false, reason: 'format' };
    const merged = migrateSave(obj.save);
    for (const k of Object.keys(save)) delete save[k];
    Object.assign(save, merged);
    persist();
    if (obj.garage && typeof obj.garage === 'object') { for (const k of Object.keys(GARAGE_DEFAULT)) if (obj.garage[k] !== undefined) garage[k] = obj.garage[k]; }
    if (!ownsCar(garage.car)) garage.car = save.ownedCars[0] || STARTER_CAR_IDS[0];
    for (const k of Object.keys(FREE_DEFAULT)) { if (k === 'car') continue; if (k === 'plate') { if (!ownsPart('plate', 'custom')) garage.plate = FREE_DEFAULT.plate; continue; } if (!ownsPart(k, garage[k])) garage[k] = FREE_DEFAULT[k]; }
    saveGarage();
    if (state.carId !== garage.car) selectCar(garage.car, { silent: true }); else car.applyGarage(garage);
    syncGarageLocks(); refreshWalletUI(); refreshStampsUI(); buildShopBody(); buildJobsUI(); buildPropertiesBody();
    return { ok: true, coins: save.coins, ownedCars: save.ownedCars.length, ownedProperties: save.ownedProperties.length };
  } catch (e) { return { ok: false, reason: 'parse' }; }
}
function summonCar() {
  if (state.mode !== 'playing') return { ok: false, reason: 'not_playing' };
  if (state.appMode === 'interior') exitInterior();
  if (state.appMode === 'walk') { state.s = ((state.walk.s % L) + L) % L; state.appMode = 'drive'; }
  if (playerChar) playerChar.group.visible = false;
  state.lat = 0; state.latVel = 0; state.speed = 0; state.gear = 'P'; state.prevS = state.s; state.auto = false;
  state.steerVis = 0; state.tunnel = 0;
  world.update(state.s, true); props.update(state.s); snapCamera(); refreshModeUI();
  elGearBadge.textContent = 'P';
  toast('내 차 소환(견인) 완료 — 바로 옆 차선에 정차했어요', 1.8); audio.click(420);
  return { ok: true, s: Math.round(state.s), lat: state.lat, appMode: state.appMode };
}
function fastTravel(kind, id) {
  if (state.mode !== 'playing') return { ok: false, reason: 'not_playing' };
  if (state.photo.on) togglePhoto(false);
  let s = null, name = '';
  if (kind === 'home') { const p = props.byId[id]; if (!p || !save.ownedProperties.includes(id)) return { ok: false, reason: 'not_owned' }; s = ((p.s - 8) % L + L) % L; name = p.name; save.home = id; persist(); }
  else if (kind === 'job') { const c = world.civicSlots.find((x) => x.id === id); if (!c) return { ok: false, reason: 'unknown' }; s = c.s; name = c.name; }
  else if (typeof kind === 'number') { s = ((kind % L) + L) % L; name = '목적지'; }
  if (s === null) return { ok: false, reason: 'unknown' };
  if (state.appMode === 'interior') closeInterior();
  state.appMode = 'drive'; if (state.auto) setAuto(false);
  state.s = s; state.prevS = s; state.lat = 0; state.latVel = 0; state.speed = 0; state.gear = 'P'; state.steerVis = 0; state.tunnel = 0;
  world.update(state.s, true); props.update(state.s); resetTraffic(); clearSkids(); clearTrails();
  snapCamera(); refreshModeUI(); closePhone(); closeProperties();
  elGearBadge.textContent = 'P';
  toast(`빠른 이동 — ${name}`, 1.6); audio.click(600);
  return { ok: true, s: Math.round(state.s), name };
}
function openPhone() { setMenuOpen(false); state.phone.open = true; elPhonePanel.classList.add('open'); renderPhone('home'); audio.click(520); }
function closePhone() { state.phone.open = false; if (elPhonePanel) elPhonePanel.classList.remove('open'); }
function renderPhone(view) {
  if (view) state.phone.view = view;
  if (!elPhoneBody) return;
  elPhoneClock.textContent = `${autoTimeLabel(state.autoTimePhase)} · 코인 ${fmtNum(save.coins)}`;
  elPhoneBody.innerHTML = '';
  const v = state.phone.view;
  if (v === 'home') {
    const note = document.createElement('div'); note.className = 'phone-note';
    note.textContent = `코인 ${fmtNum(save.coins)} · 젬 ${save.diamonds} · ${Math.round(state.health)}% · ${Math.round(state.fuel)}% · ${save.ownedProperties.length}채 ·  ${state.wanted}`;
    elPhoneBody.appendChild(note);
  } else if (v === 'travel') {
    const note = document.createElement('div'); note.className = 'phone-note'; note.textContent = '빠른 이동 — 내 집 · 직업 건물 7동';
    elPhoneBody.appendChild(note);
    for (const id of save.ownedProperties) {
      const p = props.byId[id]; if (!p) continue;
      const row = document.createElement('div'); row.className = 'phone-row';
      const nm = document.createElement('span'); nm.textContent = `${p.name}`;
      const b = document.createElement('button'); b.className = 's-btn'; b.textContent = '이동'; b.addEventListener('click', (e) => { e.stopPropagation(); fastTravel('home', id); });
      row.append(nm, b); elPhoneBody.appendChild(row);
    }
    for (const c of world.civicSlots) {
      const row = document.createElement('div'); row.className = 'phone-row';
      const nm = document.createElement('span'); nm.textContent = c.name;
      const b = document.createElement('button'); b.className = 's-btn'; b.textContent = '이동'; b.addEventListener('click', (e) => { e.stopPropagation(); fastTravel('job', c.id); });
      row.append(nm, b); elPhoneBody.appendChild(row);
    }
  } else if (v === 'backup') {
    const note = document.createElement('div'); note.className = 'phone-note'; note.textContent = '세이브 백업 — 지갑·보유 차량/파츠·스탬프·부동산·차고 설정을 JSON→Base64 코드로 내보내고 불러옵니다.';
    const ta = document.createElement('textarea'); ta.id = 'backupCode'; ta.placeholder = '여기에 백업 코드를 붙여넣고 [불러오기]'; ta.value = state.phone.backup || ''; ta.spellcheck = false;
    ta.addEventListener('pointerdown', (e) => e.stopPropagation());
    const btns = document.createElement('div'); btns.className = 'phone-btns';
    const bExp = document.createElement('button'); bExp.className = 's-btn coin'; bExp.id = 'backupExport'; bExp.textContent = '내보내기';
    bExp.addEventListener('click', (e) => { e.stopPropagation(); ta.value = exportSaveCode(); toast('백업 코드 생성 완료', 1.2); });
    const bImp = document.createElement('button'); bImp.className = 's-btn gem'; bImp.id = 'backupImport'; bImp.textContent = '불러오기';
    bImp.addEventListener('click', (e) => { e.stopPropagation(); const r = importSaveCode(ta.value); toast(r.ok ? `세이브 복원 완료 — 코인 ${fmtNum(r.coins)} · ${r.ownedProperties}채` : '백업 코드를 읽을 수 없어요', 1.6); if (r.ok) renderPhone('backup'); });
    btns.append(bExp, bImp);
    elPhoneBody.append(note, ta, btns);
  } else if (v === 'summon') {
    const note = document.createElement('div'); note.className = 'phone-note'; note.textContent = '차량이 차선에 없거나 멀리 떨어졌을 때 바로 옆으로 소환(견인)합니다.';
    const btns = document.createElement('div'); btns.className = 'phone-btns';
    const b = document.createElement('button'); b.className = 's-btn coin'; b.id = 'summonBtn'; b.textContent = '내 차 소환 (견인)';
    b.addEventListener('click', (e) => { e.stopPropagation(); const r = summonCar(); closePhone(); return r; });
    btns.append(b); elPhoneBody.append(note, btns);
  }
}
elPhoneApps.addEventListener('click', (e) => {
  const b = e.target.closest ? e.target.closest('.p-app') : null; if (!b) return; e.stopPropagation();
  const app = b.dataset.app;
  if (app === 'summon') { renderPhone('summon'); return; }
  if (app === 'property') { openProperties('all'); return; }
  if (app === 'jobs') { closePhone(); openJobs(); return; }
  if (app === 'shop') { closePhone(); openShop('cars'); return; }
  if (app === 'travel') { renderPhone('travel'); return; }
  if (app === 'backup') { renderPhone('backup'); return; }
});
elPhoneClose.addEventListener('click', (e) => { e.stopPropagation(); closePhone(); });
elPhonePanel.addEventListener('pointerdown', (e) => e.stopPropagation());
if (elPhoneBtn) elPhoneBtn.addEventListener('click', (e) => { e.stopPropagation(); if (state.phone.open) closePhone(); else openPhone(); });

// ---- circular GPS radar
const radarCtx = elRadar.getContext('2d');
const RADAR_BIOME_COLORS = ['#c3ccd6', '#bfc9c3', '#b6bcc4', '#cbb9a4', '#aeb6c8'];
const radarStats = { rangeM: 200, markers: {}, drawn: 0 };
function drawRadar() {
  const W = elRadar.width, H = elRadar.height, c = radarCtx;
  const cx0 = W / 2, cy0 = H / 2, R = W / 2 - 4;
  c.clearRect(0, 0, W, H);
  const f = track.sample(state.s, frame);
  const px = f.px + f.rx * state.lat, pz = f.pz + f.rz * state.lat;
  const expanded = state.radar.expanded;
  const rangeM = expanded ? 420 : 200;
  const sc = (R - 10) / rangeM;
  const proj = (wx, wz) => { const dx = wx - px, dz = wz - pz; const lat = dx * f.rx + dz * f.rz; const fwd = dx * f.tx + dz * f.tz; return [cx0 + lat * sc, cy0 - fwd * sc]; };
  c.save(); c.beginPath(); c.arc(cx0, cy0, R, 0, 6.283); c.clip();
  const gr = c.createRadialGradient(cx0, cy0, 10, cx0, cy0, R); gr.addColorStop(0, 'rgba(17,19,25,0.72)'); gr.addColorStop(1, 'rgba(8,10,14,0.80)');
  c.fillStyle = gr; c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(255,255,255,0.10)'; c.lineWidth = 2;
  for (const rr of [0.33, 0.66]) { c.beginPath(); c.arc(cx0, cy0, R * rr, 0, 6.283); c.stroke(); }
  // hairline crosshair ticks
  c.strokeStyle = 'rgba(255,255,255,0.16)'; c.lineWidth = 2;
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { c.beginPath(); c.moveTo(cx0 + Math.cos(a) * (R - 4), cy0 + Math.sin(a) * (R - 4)); c.lineTo(cx0 + Math.cos(a) * (R - 20), cy0 + Math.sin(a) * (R - 20)); c.stroke(); }
  const span = rangeM * 1.3, stepM = 10;
  let prev = null;
  // route casing (dark) then restrained light ribbon — single tone, like a GTA minimap road
  const segs = [];
  for (let d = -span; d <= span; d += stepM) {
    const s = ((state.s + d) % L + L) % L;
    const ff = track.sample(s, frameT); const q = proj(ff.px, ff.pz);
    if (prev) segs.push([prev, q, world.biomeAt(s)]);
    prev = q;
  }
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.globalAlpha = 0.9; c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = expanded ? 17 : 15;
  for (const [a, b2] of segs) { c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b2[0], b2[1]); c.stroke(); }
  c.lineWidth = expanded ? 9 : 8;
  for (const [a, b2, bi] of segs) { c.strokeStyle = RADAR_BIOME_COLORS[bi] || '#c3ccd6'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b2[0], b2[1]); c.stroke(); }
  c.globalAlpha = 1;
  const inRange = (q) => Math.hypot(q[0] - cx0, q[1] - cy0) < R - 8;
  const dot = (q, color, r, stroke = '#08101a') => { if (!inRange(q)) return false; c.beginPath(); c.arc(q[0], q[1], r, 0, 6.283); c.fillStyle = color; c.fill(); if (stroke !== 'rgba(0,0,0,0)') { c.lineWidth = 2; c.strokeStyle = stroke; c.stroke(); } return true; };
  const counts = { properties: 0, owned: 0, jobs: 0, mission: 0, traffic: 0, police: 0, tolls: 0, cameras: 0, signals: 0 };
  const flt = state.radar.filter, showAll = flt === 'all';
  if (showAll || flt === 'property' || flt === 'home') {
    for (const p of props.list) {
      const owned = save.ownedProperties.includes(p.id);
      if (flt === 'home' && !owned) continue;
      if (Math.abs(wrapDelta(p.s, state.s)) > span) continue;
      const ff = track.sample(p.s, frameT); const lat = p.tunnelWall ? p.side * 7.6 : p.latFront;
      const q = proj(ff.px + ff.rx * lat, ff.pz + ff.rz * lat);
      if (inRange(q)) { counts.properties++; if (owned) counts.owned++; }
      if (owned) { dot(q, '#C8A96A', expanded ? 7 : 5.5, '#0B0C0F'); if (inRange(q)) { c.beginPath(); c.arc(q[0], q[1], expanded ? 12 : 9.5, 0, 6.283); c.strokeStyle = 'rgba(200,169,106,0.6)'; c.lineWidth = 2; c.stroke(); } }
      else dot(q, 'rgba(241,239,234,0.55)', expanded ? 4 : 3, 'rgba(0,0,0,0.6)');
    }
  }
  if (showAll || flt === 'job') {
    for (const cv of world.civicSlots) {
      if (Math.abs(wrapDelta(cv.s, state.s)) > span) continue;
      const ff = track.sample(cv.s, frameT); const q = proj(ff.px + ff.rx * cv.side * 12, ff.pz + ff.rz * cv.side * 12);
      if (dot(q, '#7FC6C0', expanded ? 6.5 : 5, '#0B0C0F')) counts.jobs++;
    }
  }
  const ja = jobCtx.active;
  if ((showAll || flt === 'mission') && ja) {
    const t = ja.targets[ja.leg];
    if (t) {
      const ff = track.sample(t.s, frameT); const q = proj(ff.px + ff.rx * t.lat, ff.pz + ff.rz * t.lat);
      let qq = q; const dq = Math.hypot(q[0] - cx0, q[1] - cy0);
      if (dq > R - 14) { const k = (R - 14) / dq; qq = [cx0 + (q[0] - cx0) * k, cy0 + (q[1] - cy0) * k]; }
      c.fillStyle = '#E3C98E'; c.strokeStyle = '#0B0C0F'; c.lineWidth = 3; c.beginPath(); c.arc(qq[0], qq[1], expanded ? 9 : 7.5, 0, 6.283); c.fill(); c.stroke(); counts.mission++;
    }
  }
  if (showAll) {
    for (const t of trafficPool) if (t.active) { const ff = track.sample(t.s, frameT); const q = proj(ff.px + ff.rx * t.lat, ff.pz + ff.rz * t.lat); if (dot(q, 'rgba(241,239,234,0.5)', 2.4, 'rgba(0,0,0,0)')) counts.traffic++; }
    for (const p of policePool) if (p && p.active) { const ff = track.sample(p.s, frameT); const q = proj(ff.px + ff.rx * p.lat, ff.pz + ff.rz * p.lat); if (dot(q, (Math.floor(state.time * 5) % 2) ? '#D9503F' : '#E8ECF2', expanded ? 7 : 5.5, '#0B0C0F')) counts.police++; }
    for (const g of world.tollGates) { const ff = track.sample(g.s, frameT); const q = proj(ff.px, ff.pz); if (dot(q, 'rgba(241,239,234,0.85)', 3.2, 'rgba(0,0,0,0.6)')) counts.tolls++; }
    for (const cam of world.speedCameras) { const ff = track.sample(cam.s, frameT); const q = proj(ff.px, ff.pz); if (dot(q, '#D9503F', 3.2, 'rgba(0,0,0,0.6)')) counts.cameras++; }
    for (const tl of world.trafficLights) { const ff = track.sample(tl.crossS, frameT); const q = proj(ff.px, ff.pz); if (dot(q, tl.state === 'red' ? '#D9503F' : tl.state === 'yellow' ? '#E0A23A' : '#7FC6A0', 2.2, 'rgba(0,0,0,0)')) counts.signals++; }
  }
  c.restore();
  c.save(); c.translate(cx0, cy0);
  c.fillStyle = '#F6F4EF'; c.strokeStyle = '#0A0C10'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(0, -12); c.lineTo(8, 9.5); c.lineTo(0, 5); c.lineTo(-8, 9.5); c.closePath(); c.fill(); c.stroke();
  c.restore();
  c.beginPath(); c.arc(cx0, cy0, R, 0, 6.283); c.strokeStyle = 'rgba(255,255,255,0.16)'; c.lineWidth = 3; c.stroke();
  radarStats.rangeM = rangeM; radarStats.markers = counts; radarStats.drawn++;
  if (elRadarRange) elRadarRange.textContent = expanded ? `${rangeM} m · 탭하여 축소` : `${rangeM} m · 탭하여 확대`;
}
elRadarWrap.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.r-chip')) return; e.stopPropagation(); state.radar.expanded = !state.radar.expanded; elRadarWrap.classList.toggle('expanded', state.radar.expanded); drawRadar(); audio.click(state.radar.expanded ? 560 : 380); });
elRadarFilters.addEventListener('click', (e) => { const b = e.target.closest ? e.target.closest('.r-chip') : null; if (!b) return; e.stopPropagation(); state.radar.filter = b.dataset.f; elRadarFilters.querySelectorAll('.r-chip').forEach((x) => x.classList.toggle('on', x.dataset.f === state.radar.filter)); drawRadar(); audio.click(480); });
function radarState() { return { expanded: state.radar.expanded, expandedClass: elRadarWrap.classList.contains('expanded'), filter: state.radar.filter, rangeM: radarStats.rangeM, markers: { ...radarStats.markers }, drawn: radarStats.drawn, canvas: [elRadar.width, elRadar.height], css: [elRadarWrap.clientWidth, elRadarWrap.clientHeight] }; }

// ---- NPC choice menus (V3.6): police fine · mechanic repair · realtor nearby listings · barista coffee boost
function npcChoiceList(n) {
  if (!n) return [];
  const list = [];
  if (n.role === 'mechanic') {
    if (state.health < 99.5) list.push({ id: 'repair', label: `차량 수리 — ${fmtNum(repairCost())} 코인`, run: () => repairCar() });
    list.push({ id: 'tune', label: '튜닝 상점 열기', run: () => { openShop('parts'); return true; } });
  } else if (n.role === 'gas') {
    if (state.fuel < 99.5) list.push({ id: 'refuel', label: `주유 — ${fmtNum(refuelCost())} 코인`, run: () => refuelCar() });
  } else if (n.role === 'police') {
    if (state.wanted > 0) list.push({ id: 'fine', label: `벌금 ${fmtNum(state.wanted * FINE_PER_STAR)}코인 지불 — 수배 해제`, run: () => payFine() });
    list.push({ id: 'patrol', label: '순찰 미션 시작', run: () => ({ ok: !!startJob('police').ok }) });
  } else if (n.role === 'realtor') {
    list.push({ id: 'near', label: '인근 매물 보기', run: () => { openProperties('near'); return true; } });
    list.push({ id: 'all', label: ' 전체 매물 보기', run: () => { openProperties('all'); return true; } });
  } else if (n.role === 'barista') {
    list.push({ id: 'coffee', label: '커피 — 연료·체력 보충 +30 코인', run: () => coffeeBoost(n) });
  } else if (n.role === 'dealer') {
    list.push({ id: 'cars', label: '차종 상점 열기', run: () => { openShop('cars'); return true; } });
  }
  return list;
}
function coffeeBoost(n) {
  if (state.time - (n.lastBonus == null ? -99 : n.lastBonus) < 20) { toast('잠시 후에 다시 이용해 주세요', 1.2); return { ok: false, reason: 'cooldown' }; }
  n.lastBonus = state.time; gainCoins(30, 'bonus');
  state.fuel = Math.min(100, state.fuel + 15); v420SetFuelTankPct(state.fuel); state.health = Math.min(100, state.health + 10);
  toast('커피 한 잔 — +30코인 · 연료 +15 · 체력 +10', 1.7); audio.chime();
  return { ok: true, coins: 30, fuel: state.fuel, health: state.health };
}
let npcChoiceSig = '';
function refreshNpcChoices(n) {
  const list = npcChoiceList(n);
  const sig = (n ? n.id : -1) + '|' + list.map((x) => x.label).join(',');
  if (sig === npcChoiceSig) return;
  npcChoiceSig = sig;
  elNpcChoices.innerHTML = '';
  for (const item of list) {
    const b = document.createElement('button'); b.className = 'pill'; b.dataset.choice = item.id; b.textContent = item.label;
    b.addEventListener('click', (e) => { e.stopPropagation(); item.run(); npcChoiceSig = ''; refreshNpcChoices(nearNpc); });
    elNpcChoices.appendChild(b);
  }
}

// =================================================================================== V4.2.0 — octane fuel · tyres · livery · car wash · dyno · non-car CC0 props · Inje circuit
const V420_GRIP_REF = 0.7076;        // snow compound on snow surface (module traction) = legacy 1.00 handling baseline
const V420_FUEL_BURN_SCALE = 45;     // module burns real L/s; ×45 brings the 911 to the legacy game pace (~0.15 %/s at 60 km/h)
let v420LastPhysics = { surface: 'snow', surfName: 'snow', grip: 0.708, latMax: 11, powerMul: 1, accelMul: 1, fuelId: 'ron98', knock: false, tireId: 'snow', compoundGrip: 0.708, surfGrip: 1, mode: 'main' };
let washSession = null;
let washAuto = false;
let washLastResult = null;
let washSaveTick = 0;
let ui420 = null;
let mpUI = null;   // V4.2.1 multiplayer UI + live session (src/mp_ui.js)
let v420LiveryTex = null;
let v420LiveryState = { hash: null, applied: false, spec: null };
let v420DynoLast = null;
const noncarPlaced = { street: [], interior: [], circuit: [], errors: [] };
let v420StreetStarted = false;
const inje = { active: false, building: false, circuit: null, adapter: null, hidden: [], propsGroup: null, saved: null, countdown: null, lap: null, drift: null, msg: '', msgT: 0, map: null };
const elInjeHud = $('injeHud'), ihLap = $('ihLap'), ihBest = $('ihBest'), ihLaps = $('ihLaps'), ihZone = $('ihZone'), ihZoneRow = $('ihZoneRow'),
  ihCombo = $('ihCombo'), ihBar = $('ihBar'), ihScore = $('ihScore'), ihClip = $('ihClip'), ihMsg = $('ihMsg'), elInjeCount = $('injeCount');
const elFuelMenuVal = $('fuelMenuVal'), elLiveryMenuVal = $('liveryMenuVal'), elBayMenuVal = $('bayMenuVal'), elInjeMenuVal = $('injeMenuVal');
const elFuelBtn = $('fuelBtn'), elLiveryBtn = $('liveryBtn'), elBayBtn = $('bayBtn'), elInjeBtn = $('injeBtn');
const elMpBtn = $('mpBtn'), elMpMenuVal = $('mpMenuVal');
// V4.2.2 driving physics (2D bicycle model) UI
const elPhysicsBtn = $('physicsBtn'), elPhysicsMenuVal = $('physicsMenuVal');
const elPhysPanel = $('physPanel'), elPhysClose = $('physClose'), elPhysRealBtn = $('physRealBtn'), elPhysArcadeBtn = $('physArcadeBtn'), elPhysNote = $('physNote'), elPhysPanelMode = $('physPanelMode'), elPhysLive = $('physLive');
const elPhysHud = $('physHud'), phAlphaF = $('phAlphaF'), phAlphaR = $('phAlphaR'), phYaw = $('phYaw'), phSteer = $('phSteer'), phLoad = $('phLoad'), phG = $('phG'), phBeta = $('phBeta'), phDrift = $('phDrift'), phRoll = $('phRoll'), phPitch = $('phPitch'), phMode = $('phMode');
const elPhysHudBtn = $('physHudBtn');

// ------------------------------------------------------------------ fuel tank / tyres / wash state helpers
function v420FuelIdFor(carId) {
  if (FUEL.isElectricCar(carId)) return FUEL.EV_FUEL.id;
  const saved = save.fuelType && save.fuelType[carId];
  return (saved && FUEL.FUEL_IDS.includes(saved)) ? saved : 'ron98';   // default premium: 911 needs 97.9 RON → ×1.004
}
function v420EnsureFuelTank() {
  const id = state.carId;
  let t = state.fuelTank;
  if (!t || t.carId !== id) { t = FUEL.createFuelTank(id, v420FuelIdFor(id), state.fuel); state.fuelTank = t; }
  return t;
}
function v420SetFuelTankPct(pct) {
  const t = v420EnsureFuelTank();
  const p = Math.max(0, Math.min(100, Number(pct) || 0));
  t.litres = t.tankLitres * p / 100; t.pct = Math.round(p * 1000) / 1000; t.low = t.pct <= 12; t.empty = t.litres <= 0.05;
  return t;
}
function v420EnsureTireSet(carId) {
  if (!save.tireSets) save.tireSets = {};
  let ts = save.tireSets[carId];
  if (!ts) {
    const legacy = (carId === state.carId) ? garage.tires : 'snow';
    ts = FUEL.createTireSet(legacy, carId);
    save.tireSets[carId] = ts;
  }
  return ts;
}
function v420EnsureWash(carId) {
  if (!save.wash) save.wash = {};
  let w = save.wash[carId || state.carId];
  if (!w) { w = CW.createWashState({}); save.wash[carId || state.carId] = w; }
  return w;
}
function v420TuningAccel() { const e = currentTuningStats().effective; return e && Number.isFinite(e.accel) ? e.accel : 1; }
function v420Combustion() {
  const tank = v420EnsureFuelTank();
  return FUEL.computeCombustion(tank.fuelId, state.carId, { accelMul: v420TuningAccel() });   // tuning accel only — the car-class accel is not engine boost
}
function v420SurfaceNow() {
  if (inje.active) return 'asphalt';
  if (v45 && v45.winding.active) return v45RoadSurface();   // V4.5: the winding course surface follows the chosen road state
  return FUEL.detectSurface({ biome: state.biome, snowAmt: state.snowAmt, rainAmt: state.rainAmt, wetVal: state.wetVal, tunnel: state.tunnel > 0.5, offRoad: false });
}
function v420GripNow() {
  const tset = v420EnsureTireSet(state.carId);
  const surface = v420SurfaceNow();
  const gi = FUEL.computeGrip({ tireId: tset.tireId, tread: tset.tread, surface, punctures: tset.punctures });
  let surfGrip = 1, surfName = surface;
  if (inje.active) {
    const f = track.sample(state.s, frameT);
    const x = f.px + f.rx * state.lat, z = f.pz + f.rz * state.lat;
    const inf = INJE.getSurfaceInfo(x, z);
    surfGrip = inf.grip; surfName = inf.surface;
  } else if (v45 && v45.winding.active) {
    surfName = v45RoadSurface(); surfGrip = 1;
  }
  // The V4.1.6 handling was calibrated around traction 1.0. The module's snow-tyre-on-snow traction is 0.7076, so the
  // absolute traction is re-based on that reference: snow-on-snow = 1.00 (legacy feel), slick on dry asphalt = 1.65,
  // slick on snow = 0.25, off-road on gravel = 1.44 … the compound × surface ratios stay exactly the module's.
  return { surface, grip: gi.grip / V420_GRIP_REF * surfGrip, gi, surfGrip, surfName, tset };
}
function v420DriveWear(dkm, gr) {
  const tset = gr.tset;
  const wearSurface = altWorld() ? (gr.surfName === 'gravel' ? 'gravel' : (gr.surface === 'wet' ? 'wet' : 'asphalt')) : gr.surface;
  const ev = FUEL.updateTires(tset, { km: dkm, speedKmh: Math.abs(state.speed) * 3.6, slip: Math.min(1.2, state.slip || 0), throttle: state.throttle || 0, braking: state.braking ? 1 : 0, surface: wearSurface });
  for (const e of ev.events) {
    if (e.type === 'worn') toast(`타이어 마모 ${Math.round(e.tread)}% (${e.corner}) — 젖은 노면·눈 그립 저하`, 1.4);
    else if (e.type === 'critical') toast(`타이어 위험 ${Math.round(e.tread)}% (${e.corner}) — 펑크 위험, 교체 권장`, 1.5);
    else if (e.type === 'puncture') toast(`펑크! (${e.corner}) — 그립 45% 손실`, 1.8);
  }
  const w = v420EnsureWash();
  const weather = state.weather === 'auto' ? (state.rainAmt > 0.05 ? 'rain' : state.snowAmt > 1.0 ? 'snowstorm' : 'clear') : state.weather;
  CW.accumulateDirt(w, { km: dkm, surface: wearSurface, speedKmh: Math.abs(state.speed) * 3.6, weather });
  washSaveTick += dkm;
  if (washSaveTick >= 0.25) { washSaveTick = 0; persist(); }
}

// ------------------------------------------------------------------ livery on the real 3D car paint
function v420LiverySpecFor(carId) {
  const raw = save.livery && save.livery[carId];
  if (!raw) return null;
  const r = LIV.deserializeLivery(raw);
  return r && r.ok ? r.spec : null;
}
// V4.2.0: the car GLBs' paint meshes carry NO uv attribute (the paint material is a flat colour), so a plain map
// would only sample texel (0,0). This box-projects the 512 livery sheet onto every paint-mesh vertex: top-facing
// surfaces → hood/roof quadrants (front = up), side-facing → left/right quadrants (front = left), end caps → hood
// quadrant. The original uv attribute (if any) is stashed so the stock paint can be restored on removal.
const V420_ZONE_RECTS = (() => { const r = {}; for (const z of LIV.LIVERY_ZONE_IDS) r[z] = LIV.zoneUVRect(z); return r; })();
function v420PaintMeshes(mat) {
  const out = []; if (!car || !car.group) return out;
  car.group.traverse((o) => { if (o.isMesh && o.material === mat && o.geometry && o.geometry.attributes && o.geometry.attributes.position) out.push(o); });
  return out;
}
function v420ProjectLiveryUVs(mat, on) {
  const meshes = v420PaintMeshes(mat);
  if (!meshes.length) return 0;
  if (!on) {
    for (const o of meshes) {
      const g = o.geometry;
      if (g.userData && g.userData.v420PrevUV !== undefined) {
        if (g.userData.v420PrevUV) g.setAttribute('uv', g.userData.v420PrevUV); else g.deleteAttribute('uv');
        delete g.userData.v420PrevUV; g.attributes.position.needsUpdate = true;
      }
    }
    return meshes.length;
  }
  car.group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(car.group.matrixWorld).invert();
  const M = new THREE.Matrix4(); const v = new THREE.Vector4(); const nx = new THREE.Vector3();
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9;
  for (const o of meshes) {
    const pos = o.geometry.attributes.position; M.multiplyMatrices(inv, o.matrixWorld);
    const stepN = Math.max(1, Math.floor(pos.count / 600));
    for (let i = 0; i < pos.count; i += stepN) {
      v.set(pos.getX(i), pos.getY(i), pos.getZ(i), 1).applyMatrix4(M);
      if (v.x < minX) minX = v.x; if (v.x > maxX) maxX = v.x; if (v.y < minY) minY = v.y; if (v.y > maxY) maxY = v.y; if (v.z < minZ) minZ = v.z; if (v.z > maxZ) maxZ = v.z;
    }
  }
  const W = Math.max(0.01, maxX - minX), H = Math.max(0.01, maxY - minY), D = Math.max(0.01, maxZ - minZ);
  const zSplit = minZ + D * 0.40;          // bonnet → roof boundary
  const nm = new THREE.Matrix3();
  for (const o of meshes) {
    const g = o.geometry; if (!g.userData) g.userData = {};
    if (g.userData.v420PrevUV === undefined) g.userData.v420PrevUV = g.attributes.uv ? g.attributes.uv : null;
    const pos = g.attributes.position, nor = g.attributes.normal;
    let uv = g.attributes.uv;
    if (!uv || uv.count !== pos.count || uv.isInterleavedBufferAttribute) { uv = new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2); g.setAttribute('uv', uv); }
    M.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(M);
    for (let i = 0; i < pos.count; i++) {
      v.set(pos.getX(i), pos.getY(i), pos.getZ(i), 1).applyMatrix4(M);
      let ax = 0, ay = 1, az = 0;
      if (nor) { nx.set(nor.getX(i), nor.getY(i), nor.getZ(i)).applyMatrix3(nm); if (nx.lengthSq() > 1e-8) { nx.normalize(); ax = Math.abs(nx.x); ay = Math.abs(nx.y); az = Math.abs(nx.z); } }
      const fx = clamp((v.x - minX) / W, 0, 1), fy = clamp((v.y - minY) / H, 0, 1), fz = clamp((v.z - minZ) / D, 0, 1);
      let zone, au, av;
      if (ay >= ax && ay >= az) {                    // top / bottom facing → hood or roof quadrant (front = canvas top)
        if (v.z < zSplit) { zone = 'hood'; au = fx; av = 1 - clamp((v.z - minZ) / (D * 0.40), 0, 1); }
        else { zone = 'roof'; au = fx; av = 1 - clamp((v.z - zSplit) / (D * 0.60), 0, 1); }
      } else if (ax >= az) {                          // side facing → left / right quadrant (front = canvas left)
        zone = v.x >= (minX + maxX) / 2 ? 'right' : 'left';
        au = fz; av = fy;
      } else {                                        // nose / tail → hood quadrant
        zone = 'hood'; au = fx; av = fy;
      }
      const r = V420_ZONE_RECTS[zone];
      uv.setXY(i, r.u0 + au * (r.u1 - r.u0), r.v0 + av * (r.v1 - r.v0));
    }
    uv.needsUpdate = true;
  }
  return meshes.length;
}
function v420ApplyLivery(spec) {
  const mat = car && car.M ? car.M.paint : null;
  if (!mat) return null;
  if (v420LiveryTex) {
    LIV.restoreLiveryMaterial(mat);
    v420ProjectLiveryUVs(mat, false);
    try { v420LiveryTex.dispose(); } catch (e) { /* noop */ }
    v420LiveryTex = null;
  }
  if (!spec) { v420LiveryState = { hash: null, applied: false, spec: null }; v420UpdateMenuVals(); return null; }
  const s = LIV.normalizeLivery(spec);
  const tex = LIV.createLiveryTexture(THREE, s, { size: 512, anisotropy: 8 });
  LIV.applyLiveryToMaterial(mat, tex, s);
  const nMeshes = v420ProjectLiveryUVs(mat, true);
  v420LiveryTex = tex;
  v420LiveryState = { hash: LIV.liveryHash(s), applied: true, spec: s, appliedTo: state.carId, texUuid: tex.uuid, paintMeshes: nMeshes };
  v420UpdateMenuVals();
  return v420LiveryState;
}
function v420LiveryForCar() {
  const spec = v420LiverySpecFor(state.carId);
  return spec ? v420ApplyLivery(spec) : v420ApplyLivery(null);
}
function v420SetLivery(patch) {
  const base = (v420LiveryState.applied && v420LiveryState.spec) ? v420LiveryState.spec : (v420LiverySpecFor(state.carId) || LIV.LIVERY_DEFAULTS);
  const next = LIV.normalizeLivery({ ...base, ...(patch || {}) });
  if (!save.livery) save.livery = {};
  save.livery[state.carId] = next;
  persist();
  v420ApplyLivery(next);
  return v420LiveryState;
}
function v420RemoveLivery() { if (save.livery) delete save.livery[state.carId]; persist(); v420ApplyLivery(null); }

// ------------------------------------------------------------------ car change hook (fuel tank · tyres · livery · wash)
function v420OnCarChange() {
  state.fuelTank = FUEL.createFuelTank(state.carId, v420FuelIdFor(state.carId), state.fuel);
  v420EnsureTireSet(state.carId);
  v420EnsureWash(state.carId);
  washSession = null; washAuto = false;
  v420LiveryForCar();
  v420UpdateMenuVals();
}

// ------------------------------------------------------------------ fuel refuel (replaces the legacy flat 0.8 coin/%)
function v420RefuelCost() {
  const tank = v420EnsureFuelTank();
  return FUEL.fuelQuote({ carId: state.carId, fuelId: tank.fuelId, pct: tank.pct }).cost;
}
function v420RefuelCar(fuelId) {
  const tank = v420EnsureFuelTank();
  const target = FUEL.isElectricCar(state.carId) ? FUEL.EV_FUEL.id : (fuelId || tank.fuelId);
  const r = FUEL.refuelTank(tank, target, save.coins);
  if (!r.ok) {
    if (r.reason === 'full') toast('연료 가득 — 주유 불필요', 1.3);
    else toast(`코인이 부족해요 — 주유 ${fmtNum(r.need || r.cost)}코인 필요`, 1.6);
    return { ok: false, reason: r.reason, cost: r.cost || 0, need: r.need || 0 };
  }
  spendCoins(save, r.cost);
  if (!FUEL.isElectricCar(state.carId)) save.fuelType[state.carId] = target;
  state.fuel = 100; tank.pct = 100; tank.low = false; tank.empty = false;
  persist(); refreshWalletUI();
  v46AutoClearBreakdown();
  toast(`${FUEL.getFuelType(target).code} 주유 완료! 연료 100% (-${fmtNum(r.cost)} 코인)`, 1.7); audio.chime();
  if (ui420) ui420.refreshFuel();
  v420UpdateMenuVals();
  return { ok: true, cost: r.cost, fuel: state.fuel, fuelId: target, litresAdded: r.litresAdded };
}
function v420SetFuel(fuelId) {
  if (FUEL.isElectricCar(state.carId)) return FUEL.EV_FUEL.id;
  if (!FUEL.FUEL_IDS.includes(fuelId)) return v420FuelIdFor(state.carId);
  const tank = v420EnsureFuelTank();
  tank.fuelId = fuelId;
  save.fuelType[state.carId] = fuelId;
  persist(); v420UpdateMenuVals();
  const c = v420Combustion();
  toast(`${FUEL.getFuelType(fuelId).code} 선택 — 출력 ×${c.powerMul.toFixed(3)}${c.knock ? ' · 노킹!' : ''}`, 1.5);
  return fuelId;
}
function v420SetTireCompound(tireId) {
  if (!FUEL.TIRE_IDS.includes(tireId)) return { ok: false, reason: 'unknown' };
  const ts = v420EnsureTireSet(state.carId);
  const q = FUEL.tireQuote(tireId, FUEL.TIRE_CORNERS);
  const r = FUEL.replaceTires(ts, FUEL.TIRE_CORNERS, save.coins, { newTireId: tireId });
  if (!r.ok) { toast(r.reason === 'coins' ? `코인이 부족해요 — 타이어 4본 ${fmtNum(r.need || q.total)}코인 필요` : '타이어 교체 불가', 1.6); return r; }
  spendCoins(save, r.cost); ts.tireId = r.tireId; ts.punctures = [];
  persist(); refreshWalletUI();
  toast(`${FUEL.getTireType(tireId).name} 4본 교체 완료 (-${fmtNum(r.cost)} 코인)`, 1.6); audio.chime();
  if (ui420) ui420.refreshFuel();
  v420UpdateMenuVals();
  return { ok: true, cost: r.cost, tireId: r.tireId };
}

// ------------------------------------------------------------------ car wash session
function v420WashDerived() {
  if (washSession) return { dust: washSession.dust, mud: washSession.mud, scratch: washSession.scratch, spots: washSession.spots, dirt: CW.totalDirt(washSession), gloss: CW.computeGloss(washSession) };
  const w = v420EnsureWash();
  return { dust: w.dust, mud: w.mud, scratch: w.scratch, spots: w.spots, dirt: CW.totalDirt(w), gloss: CW.computeGloss(w) };
}
function v420WashNewSession() {
  const t = save.washTank || { waterL: CW.WASH_TANKS.waterL, foamL: CW.WASH_TANKS.foamL };
  washSession = CW.createWashSession(v420EnsureWash(), { coins: save.coins, waterL: t.waterL, foamL: t.foamL });
  washAuto = false;
  return washSession;
}
function v420WashResetIfNeeded() {
  if (!washSession || washSession.finished) v420WashNewSession();
  return washSession;
}
function v420WashStartStage() {
  if (!washSession || washSession.finished) v420WashNewSession();
  if (washSession.running) return { ok: false, reason: 'running' };
  const r = CW.startWashStage(washSession, save.coins);
  if (!r.ok) {
    if (r.reason === 'coins') toast(`코인이 부족해요 — ${CW.WASH_STAGES[washSession.stageIndex].name} ${r.need}코인 필요`, 1.6);
    else if (r.reason === 'water' || r.reason === 'foam') toast(`${r.reason === 'water' ? '물' : '거품'} 탱크 부족 — 재충전이 필요해요 (42코인)`, 1.6);
    return r;
  }
  spendCoins(save, r.coin); washSession.wallet = save.coins;
  refreshWalletUI(); persist();
  return r;
}
function v420WashToggleAuto() {
  if (!washSession || washSession.finished) v420WashNewSession();
  if (washAuto) { washAuto = false; return false; }
  washAuto = true;
  const r = v420WashStartStage();
  if (!r.ok) { washAuto = false; return false; }
  return true;
}
function v420WashRefill() {
  if (!washSession) v420WashNewSession();
  const r = CW.refillWashTanks(washSession, { coins: save.coins, water: true, foam: true });
  if (!r.ok) { toast(`코인이 부족해요 — 재충전 ${r.cost}코인 필요`, 1.5); return r; }
  spendCoins(save, r.cost); washSession.wallet = save.coins;
  if (!save.washTank) save.washTank = { waterL: CW.WASH_TANKS.waterL, foamL: CW.WASH_TANKS.foamL };
  save.washTank.waterL = washSession.waterLeft; save.washTank.foamL = washSession.foamLeft;
  persist(); refreshWalletUI();
  toast(`물 ${CW.WASH_TANKS.waterL} L · 거품 ${CW.WASH_TANKS.foamL} L 재충전 (-${r.cost} 코인)`, 1.5); audio.chime();
  return r;
}
function v420WashTick(dt) {
  if (!washSession) return;
  if (!washSession.running) {
    if (!(washAuto && !washSession.finished)) return;
    if (!v420WashStartStage().ok) { washAuto = false; return; }
  }
  const step = CW.advanceWash(washSession, dt, { coverage: 1 });
  for (const e of step.events) {
    if (e.type === 'stage_complete') audio.chime();
    else if (e.type === 'scratch') toast('거품이 부족해 잔기스가 생겼어요', 1.4);
  }
  if (!save.washTank) save.washTank = { waterL: CW.WASH_TANKS.waterL, foamL: CW.WASH_TANKS.foamL };
  save.washTank.waterL = Math.round(washSession.waterLeft * 100) / 100; save.washTank.foamL = Math.round(washSession.foamLeft * 100) / 100;
  if (washSession.finished) {
    washAuto = false;
    const res = CW.finishWash(washSession);
    CW.applySessionToWashState(v420EnsureWash(), washSession);
    washLastResult = res;
    persist(); refreshWalletUI();
    toast(`세차 완료 · 등급 ${res.grade} · 광택 ${res.glossBefore.toFixed(0)}% → ${res.glossAfter.toFixed(0)}% (-${res.coins} 코인)`, 2.0);
    audio.chime();
  }
  if (ui420) ui420.tickWash();
  v420UpdateMenuVals();
}

// ------------------------------------------------------------------ dyno
function v420DynoMeasure(carId) {
  const id = carId || state.carId;
  const eff = currentTuningStats().effective;
  const fuelId = v420FuelIdFor(id);
  const comb = FUEL.computeCombustion(fuelId, id, { accelMul: eff.accel });
  const tuned = CW.measureDyno(id, { tuning: eff, octanePowerMul: comb.powerMul });
  const stock = CW.measureDyno(id);
  const spec = findCar(id);
  const eq = equippedTuning(id);
  return {
    carId: id, carName: spec ? spec.name : id, fuelId, fuelCode: (fuelId === 'ev_kwh' ? 'EV' : FUEL.getFuelType(fuelId).code),
    octanePowerMul: comb.powerMul, knock: comb.knock, effective: { ...eff }, equipped: eq,
    tuned, stock,
  };
}
function v420DynoRecord(carId) {
  const res = v420DynoMeasure(carId);
  const id = res.carId; const t = res.tuned;
  if (!save.dynoBest) save.dynoBest = {};
  const prev = save.dynoBest[id];
  const rec = {
    wheelHp: +t.wheelHp.toFixed(1), peakHp: +t.peakHp.toFixed(1), peakTorque: +t.peakTorque.toFixed(1), peakTorqueRpm: t.peakTorqueRpm,
    zeroTo100: t.zeroTo100 == null ? null : t.zeroTo100, etSec: t.quarterMile ? t.quarterMile.etSec : null, trapKmh: t.quarterMile ? t.quarterMile.trapKmh : null,
    topSpeedKmh: t.topSpeedKmh, powerToWeight: t.powerToWeight, fuelId: res.fuelId, carName: res.carName, at: Math.round(state.time * 10),
    prevWheelHp: prev ? prev.wheelHp : null,
  };
  if (!prev || rec.wheelHp >= prev.wheelHp - 1e-9) save.dynoBest[id] = rec;
  persist();
  v420DynoLast = { res, record: save.dynoBest[id], improved: !prev || rec.wheelHp > prev.wheelHp + 1e-9 };
  return v420DynoLast;
}

// ------------------------------------------------------------------ non-car Poly Haven CC0 props (street / interior / circuit)
async function v420PlaceStreetProps() {
  const S0 = world.parkS0, DY = 0.13;
  const defs = [
    ['park_bench', S0 + 134.0, 25.8, Math.PI, DY],
    ['trash_can', S0 + 137.8, 25.45, 0.0, DY],
    ['planter_box', S0 + 131.3, 26.3, 0.0, DY],
    ['street_lamp', S0 + 140.6, 26.2, -0.3, DY],
    ['fire_hydrant', S0 + 135.7, 26.55, 0.6, DY],
  ];
  for (const [key, s, lat, yawOff, y] of defs) {
    try {
      await loadNoncarGltf(key);
      const obj = cloneNoncar(key); if (!obj) continue;
      const f = mainTrack.sample(s, {});
      obj.position.set(f.px + f.rx * lat, y, f.pz + f.rz * lat);
      obj.rotation.y = f.yaw + yawOff;
      obj.name = 'noncar_street_' + key;
      obj.userData.noncar = { group: 'street', key, s: +s.toFixed(1), lat };
      worldContent.add(obj);
      obj.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(obj);
      noncarPlaced.street.push({ key, s: +s.toFixed(1), lat, minY: +bb.min.y.toFixed(3), groundY: y, h: +(bb.max.y - bb.min.y).toFixed(2), grounded: Math.abs(bb.min.y - y) < 0.03 });
    } catch (e) { noncarPlaced.errors.push('street:' + key + ':' + (e && e.message)); }
  }
}
const V420_INTERIOR_PROPS = {
  // [key, x, y, z, yaw] relative to the interior group origin (floor y=0); hideNames = template placeholder boxes replaced
  showroom: {
    hide: ['sofa', 'sofaBack', 'table', 'tableLeg'],
    props: [
      ['sofa', -4.25, 0.0, -3.15, 0.0],
      ['coffee_table', -4.25, 0.0, -1.55, 0.0],
      ['lounge_chair', -2.15, 0.0, -2.35, -2.3],
      ['potted_plant_large', -5.55, 0.0, 3.75, 0.6],
      ['potted_plant_large', 5.5, 0.0, -4.0, -0.7],
      ['pendant_lamp', -4.25, 2.75, -1.55, 0.0],
      ['industrial_pendant', -4.05, 2.35, 2.55, 0.0],
    ],
  },
  cafe: {
    hide: ['booth', 'boothBack', 'boothTrim'],
    props: [
      ['sofa', 3.0, 0.0, -3.05, 0.0],
      ['coffee_table', 3.0, 0.0, -1.55, 0.0],
      ['lounge_chair', 1.35, 0.0, -1.65, -1.0],
      ['potted_plant_large', 5.1, 0.0, 3.7, 0.4],
      ['pendant_lamp', 3.0, 2.55, -1.55, 0.0],
    ],
  },
};
async function v420AttachNoncarInterior(bi, slot) {
  if (!bi || !bi.group) return;
  const tpl = bi.template;
  const def = V420_INTERIOR_PROPS[tpl];
  if (!def) return;
  const g = bi.group;
  for (const nm of def.hide) { const m = g.getObjectByName(nm); if (m) m.visible = false; }
  for (const [key, x, y, z, yaw] of def.props) {
    try {
      await loadNoncarGltf(key);
      if (!g.parent || state.buildingInterior !== bi) return;      // player already left
      const obj = cloneNoncar(key); if (!obj) continue;
      obj.position.set(x, y, z); obj.rotation.y = yaw;
      obj.name = 'noncar_int_' + key;
      obj.userData.noncar = { group: 'interior', key, tpl, slot: slot ? slot.id : null };
      g.add(obj);
      g.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(obj);
      const o = g.position;
      noncarPlaced.interior.push({ key, tpl, slot: slot ? slot.id : null, minY: +(bb.min.y - o.y).toFixed(3), h: +(bb.max.y - bb.min.y).toFixed(2), grounded: Math.abs(bb.min.y - o.y) < 0.03 });
    } catch (e) { noncarPlaced.errors.push('interior:' + key + ':' + (e && e.message)); }
  }
}

// ------------------------------------------------------------------ Inje mountain circuit
function v420EnterInje() {
  if (inje.active || inje.building) return false;
  if (v45 && v45.winding.active) v45ExitWinding();
  inje.building = true;
  try {
    inje.saved = { s: state.s, lat: state.lat, biome: state.biome, destIdx: state.destIdx, weather: state.weather, speed: state.speed, latVel: state.latVel };
    if (state.auto) setAuto(false);
    if (state.photo.on) togglePhoto(false);
    if (state.appMode === 'interior') exitInterior();
    if (state.appMode === 'walk') { state.appMode = 'drive'; state.walk.moveSpeed = 0; state.walk.moveYaw = null; if (playerChar) { playerChar.group.visible = false; playerChar.setMode('idle'); } refreshModeUI(); }
    if (jobCtx.active) endJob(false);
    closePhone(); closeProperties(); closeShop(); closeJobs(); closeStamps();
    if (!inje.adapter) inje.adapter = createInjeTrackAdapter();
    if (!inje.circuit) inje.circuit = INJE.buildInjeCircuit({ scene: worldRoot, shadows: qualityName !== 'LOW' });
    // V4.2.1: hide every main-world object under worldRoot (worldContent = chunks/props/npc/traffic/FX, plus the
    // main-world-only planes & particles that sit directly under worldRoot — road reflection sheet, skid/skid-echo
    // groups, contact shadow…) but keep car, camera, sky, sun, hemi, sunHaze, precipitation and skidMesh.
    inje.hidden = [];
    {
      const keep = new Set([car.group, skyDome, sun, hemi, sunHaze, camera, snowfall.pts, rainfall.pts, skidMesh]);
      if (inje.circuit && inje.circuit.group) keep.add(inje.circuit.group);
      for (const o of worldRoot.children) {
        if (keep.has(o)) continue;
        if (o === inje.propsGroup) continue;
        if (o.isLight) continue;
        if (o.visible) { inje.hidden.push(o); o.visible = false; }
      }
    }
    if (v43InjeMeet) v43InjeMeet.visible = true;   // V4.3: Inje paddock car-meet spot lives on the circuit
    try { if (v49State.groups.inje) v49State.groups.inje.visible = true; } catch (e) { /* V4.9: Inje paddock tuning-shop branch */ }
    // floating origin: save the world offset, park the render origin at (0,0) while on the circuit
    inje.saved.origin = { ox: w30Origin.ox, oz: w30Origin.oz, recenters: w30Origin.recenters, maxRenderDist: w30Origin.maxRenderDist };
    w30Origin.ox = 0; w30Origin.oz = 0;
    w30Origin.applyRoot(worldRoot);
    state.w30 = { ox: 0, oz: 0, recenters: w30Origin.recenters };
    track = inje.adapter; L = inje.adapter.L;
    mmBase = null; mmMap = null;
    state.s = ((L - 3) % L + L) % L; state.lat = 2.7; state.latVel = 0; state.speed = 0; state.prevS = state.s;
    state.biome = 0; state.tunnel = 0; state.gear = 'D'; state.gearIdx = 1; state.rpm = 0.12;
    state.dist = 0; state.slip = 0;
    clearSkids(); clearTrails(); resetTraffic(); clearPolice();
    if (fsd && fsd.ribbon) fsd.ribbon.visible = false;
    inje.active = true;
    inje.countdown = null;
    inje.lap = { running: false, startTime: 0, time: 0, laps: 0, lastLap: null, best: save.injeBest && save.injeBest.lapSec ? save.injeBest.lapSec : null };
    inje.drift = { score: 0, combo: 0, mult: 1, bestCombo: 0, zoneId: null, zoneScore: 0, comboT: 0, prog: 0, clipHit: false };
    inje.msg = ''; inje.msgT = 0;
    document.body.classList.add('inje-mode');
    if (elInjeMenuVal) elInjeMenuVal.textContent = '퇴장';
    if (inje.circuit) inje.circuit.setStartLights('red');
    v420PlaceCircuitProps();
    snapCamera();
    v420UpdateInjeHud();
    v420UpdateMenuVals();
    inje.building = false;
    toast('인제 마운틴 서킷 입장 — 3.90 km · 드리프트 존 6곳 · [출발]으로 스타트', 2.2);
    return true;
  } catch (e) {
    inje.building = false;
    console.warn('inje enter failed', e);
    return false;
  }
}
function v420ExitInje() {
  if (!inje.active) return false;
  inje.active = false;
  if (inje.circuit) { try { inje.circuit.dispose(); } catch (e) { /* noop */ } inje.circuit = null; }
  if (inje.propsGroup) { while (inje.propsGroup.children.length) inje.propsGroup.remove(inje.propsGroup.children[0]); worldRoot.remove(inje.propsGroup); inje.propsGroup = null; }
  for (const o of inje.hidden) o.visible = true; inje.hidden = [];
  if (v43InjeMeet) v43InjeMeet.visible = false;   // V4.3: the Inje paddock spot is circuit-only
  try { if (v49State.groups.inje) v49State.groups.inje.visible = false; } catch (e) { /* V4.9 */ }
  if (state.meet.active && (V43_SPOTS.find((s) => s.id === state.meet.spotId) || {}).inje) v43ExitMeet('서킷 퇴장');
  track = mainTrack; L = mainTrack.L;
  mmBase = null; mmMap = null;
  if (inje.saved) { state.s = inje.saved.s; state.lat = inje.saved.lat; state.speed = 0; state.latVel = 0; state.prevS = state.s; state.biome = inje.saved.biome; setDestIdx(inje.saved.destIdx); }
  // V4.2.1: restore the floating-origin offset exactly as it was before entering the circuit
  if (inje.saved && inje.saved.origin) { w30Origin.ox = inje.saved.origin.ox; w30Origin.oz = inje.saved.origin.oz; w30Origin.recenters = inje.saved.origin.recenters; w30Origin.maxRenderDist = inje.saved.origin.maxRenderDist; }
  else { w30Origin.ox = 0; w30Origin.oz = 0; }
  w30Origin.applyRoot(worldRoot);
  state.w30 = { ox: w30Origin.ox, oz: w30Origin.oz, recenters: w30Origin.recenters };
  state.gear = 'P'; state.speed = 0; state.latVel = 0;
  inje.countdown = null; inje.lap = null; inje.drift = null;
  document.body.classList.remove('inje-mode');
  if (elInjeHud) elInjeHud.classList.remove('open');
  if (elInjeCount) elInjeCount.classList.remove('on');
  if (elInjeMenuVal) elInjeMenuVal.textContent = '입장';
  world.update(state.s, true); props.update(state.s); resetTraffic();
  snapCamera(); v420UpdateMenuVals();
  toast('메인 월드로 복귀', 1.6);
  return true;
}
function v420PlaceCircuitProps() {
  if (!inje.propsGroup) { inje.propsGroup = new THREE.Group(); inje.propsGroup.name = 'noncarCircuitProps'; worldRoot.add(inje.propsGroup); }
  const pg = inje.propsGroup;
  // [key, s, lat, yawOff, scale]
  const defs = [
    ['tyre_stack', 668, -9.2, 0.3, 1.0], ['tyre_stack', 700, -9.4, 1.4, 1.0], ['tyre_stack', 1010, -9.2, 0.2, 1.0], ['tyre_stack', 1024, 9.3, 0.9, 1.0],
    ['tyre_stack', 1130, 9.4, 0.5, 1.0], ['tyre_stack', 1920, -9.3, 2.1, 1.0], ['tyre_stack', 2290, 9.3, 1.1, 1.0], ['tyre_stack', 3640, -9.3, 0.4, 1.0],
    ['fir_sapling', 120, 15.0, 0.7, 1.0], ['fir_sapling', 135, 18.5, 2.4, 1.15], ['fir_sapling', 800, 16.0, 1.2, 1.0],
    ['fir_sapling', 1500, -16.0, 0.2, 1.1], ['fir_sapling', 2500, 15.5, 1.9, 1.0], ['fir_sapling', 3100, -17.0, 0.5, 1.2],
    ['boulder', 500, 15.0, 0.4, 1.0], ['boulder', 1250, -14.0, 1.7, 1.15], ['boulder', 2100, 16.0, 2.6, 1.0], ['boulder', 3350, -14.5, 0.9, 1.1],
    ['rock_face', 300, 24.0, 1.2, 1.0], ['rock_face', 1700, -26.0, -0.8, 1.1], ['rock_face', 2800, 22.0, 2.2, 1.0],
    ['cliff', 90, 30.0, 0.4, 1.0], ['cliff', 1950, -34.0, 2.8, 1.1], ['cliff', 3700, 26.0, 0.9, 1.0],
  ];
  (async () => {
    for (const [key, s, lat, yawOff, sc] of defs) {
      try {
        await loadNoncarGltf(key);
        if (!inje.active || inje.propsGroup !== pg) return;
        const obj = cloneNoncar(key); if (!obj) continue;
        const p = INJE.sampleTrack(s, {});
        const x = p.x + p.rx * lat, z = p.z + p.rz * lat;
        const far = Math.abs(lat) > 12;
        const y = far ? Math.max(INJE.getTerrainHeightAt(x, z), p.y - 2) : p.y;
        obj.position.set(x, y - (far ? 0.15 : 0), z);
        obj.rotation.y = p.yaw + yawOff; obj.scale.setScalar(sc);
        obj.name = 'noncar_circuit_' + key; obj.userData.noncar = { group: 'circuit', key, s, lat };
        pg.add(obj); obj.updateMatrixWorld(true);
        const bb = new THREE.Box3().setFromObject(obj);
        noncarPlaced.circuit.push({ key, s, lat, minY: +bb.min.y.toFixed(2), y: +y.toFixed(2), h: +(bb.max.y - bb.min.y).toFixed(2) });
      } catch (e) { noncarPlaced.errors.push('circuit:' + key + ':' + (e && e.message)); }
    }
  })();
  return defs.length;
}
function v420InjeMsg(t) { inje.msg = t; inje.msgT = 2.4; }
function v420InjeStartRace() {
  if (!inje.active || !inje.circuit) return null;
  if (inje.countdown || (inje.lap && inje.lap.running)) return v420InjeState();
  inje.countdown = { t: 0, last: 4 };
  inje.lap = { running: false, startTime: 0, time: 0, laps: 0, lastLap: null, best: save.injeBest && save.injeBest.lapSec ? save.injeBest.lapSec : null };
  inje.drift = { score: 0, combo: 0, mult: 1, bestCombo: 0, zoneId: null, zoneScore: 0, comboT: 0, prog: 0, clipHit: false };
  inje.circuit.setStartLights('countdown', { redCount: 3 });
  return v420InjeState();
}
function v420InjeZoneClose() {
  const d = inje.drift; if (!d || !d.zoneId) return;
  if (!save.injeBest) save.injeBest = { lapSec: null, driftScore: 0, bestCombo: 0, zones: {}, runs: 0 };
  if (!save.injeBest.zones) save.injeBest.zones = {};
  if (d.zoneScore > (save.injeBest.zones[d.zoneId] || 0)) save.injeBest.zones[d.zoneId] = Math.round(d.zoneScore);
  if (inje.drift.score > (save.injeBest.driftScore || 0)) save.injeBest.driftScore = Math.round(inje.drift.score);
  if ((d.bestCombo || 0) > (save.injeBest.bestCombo || 0)) save.injeBest.bestCombo = d.bestCombo;
  persist();
  // V4.3 season leaderboard: a real drift-zone run score enters the Inje drift board
  try { if (inje.drift && inje.drift.score > 0) v43LbSubmit('inje_drift', Math.round(inje.drift.score), { name: '내 기록' }); } catch (e) { /* */ }
  d.zoneId = null; d.zoneScore = 0; d.combo = 0; d.comboT = 0; d.prog = 0; d.clipHit = false;
}
function v420OnLapCross() {
  if (!inje.active || !inje.lap || !inje.lap.running) return;
  const t = state.time - inje.lap.startTime;
  if (t < 5) { inje.lap.startTime = state.time; inje.lap.time = 0; inje.lap.laps = 0; v420InjeMsg('START · LAP 1'); return; }
  inje.lap.laps += 1; inje.lap.lastLap = Math.round(t * 1000) / 1000;
  if (!save.injeBest) save.injeBest = { lapSec: null, driftScore: 0, bestCombo: 0, zones: {}, runs: 0 };
  if (!inje.lap.best || t < inje.lap.best) { inje.lap.best = inje.lap.lastLap; save.injeBest.lapSec = inje.lap.lastLap; }
  save.injeBest.runs = (save.injeBest.runs || 0) + 1;
  save.injeBest.driftScore = Math.max(save.injeBest.driftScore || 0, Math.round(inje.drift.score));
  save.injeBest.bestCombo = Math.max(save.injeBest.bestCombo || 0, inje.drift.bestCombo || 0);
  persist();
  // V4.3 season leaderboard: a real completed Inje lap enters the lap-time board (lowest time wins)
  try { if (inje.lap.lastLap && isFinite(inje.lap.lastLap) && inje.lap.lastLap > 5) v43LbSubmit('inje_lap', Math.round(inje.lap.lastLap * 100) / 100, { name: '내 기록' }); } catch (e) { /* */ }
  inje.lap.startTime = state.time; inje.lap.time = 0;
  v420InjeMsg(`LAP ${inje.lap.laps} · ${ui420 ? ui420.fmtT(inje.lap.lastLap) : inje.lap.lastLap.toFixed(2)} s`);
  audio.chime();
}
function v420StepInje(dt) {
  if (!inje.active) return;
  const c = inje.countdown;
  if (c) {
    c.t += dt;
    const left = 3 - c.t;
    if (left > 0) {
      const n = Math.min(3, Math.ceil(left));
      if (n !== c.last) { c.last = n; if (inje.circuit) inje.circuit.setStartLights('countdown', { redCount: n }); }
    } else if (c.t < 4.0) {
      if (c.last !== 0) {
        c.last = 0; if (inje.circuit) inje.circuit.setStartLights('green');
        if (inje.lap && !inje.lap.running) { inje.lap.running = true; inje.lap.startTime = state.time; inje.lap.time = 0; inje.lap.laps = 0; v420InjeMsg('GO · RACE START'); }
      }
    } else {
      inje.countdown = null; if (inje.circuit) inje.circuit.setStartLights('off');
    }
  }
  if (inje.lap && inje.lap.running) inje.lap.time = state.time - inje.lap.startTime;
  // ---- drift-zone scoring (zone weight × combo)
  const d = inje.drift;
  if (d) {
    const zn = INJE.getDriftZoneAt(state.s);
    const sp = Math.abs(state.speed);
    const drifting = sp > 9 && (Math.abs(state.latVel) > 2.4 || state.slip > 0.9);
    if (zn) {
      if (d.zoneId !== zn.zoneId) { if (d.zoneId) v420InjeZoneClose(); d.zoneId = zn.zoneId; d.zoneScore = 0; d.combo = 0; d.comboT = 0; d.clipHit = false; }
      if (drifting) {
        d.comboT += dt;
        if (d.comboT >= 0.9) { d.comboT = 0; d.combo = Math.min(20, d.combo + 1); d.mult = 1 + Math.min(4, d.combo) * 0.25; d.bestCombo = Math.max(d.bestCombo || 0, d.combo); }
        const gain = dt * (sp * 3.6) * 0.9 * zn.comboWeight * d.mult;
        d.zoneScore += gain; d.score += gain;
      } else { d.comboT = 0; d.combo = 0; d.mult = 1; }
      if (!d.clipHit && Math.abs(state.s - zn.sClip) <= 2.0 && Math.abs(state.lat - zn.apexLat) <= 2.6) {
        d.clipHit = true; const bonus = 500 * zn.comboWeight; d.zoneScore += bonus; d.score += bonus;
        v420InjeMsg(`CLIP PERFECT +${Math.round(bonus)}`); audio.chime();
      }
      d.prog = INJE.getDriftZoneProgress(zn, state.s) || 0;
    } else if (d.zoneId) v420InjeZoneClose();
  }
  if (inje.msgT > 0) { inje.msgT -= dt; if (inje.msgT <= 0) inje.msg = ''; }
  v420UpdateInjeHud();
}
function v420InjeState() {
  return {
    active: inje.active, building: inje.building,
    circuit: inje.circuit ? { stats: inje.circuit.getStats(), info: inje.circuit.info, lights: inje.circuit.getStartLights(), disposed: inje.circuit.isDisposed() } : null,
    L: inje.active ? Math.round(L * 100) / 100 : null,
    countdown: inje.countdown ? { t: +inje.countdown.t.toFixed(2), last: inje.countdown.last } : null,
    lap: inje.lap ? { ...inje.lap } : null,
    drift: inje.drift ? { ...inje.drift, score: Math.round(inje.drift.score), zoneScore: Math.round(inje.drift.zoneScore) } : null,
    zone: inje.active ? (INJE.getDriftZoneAt(state.s) || null) : null,
    hidden: inje.hidden.length, props: noncarPlaced.circuit.length,
    best: save.injeBest || null,
    s: inje.active ? +state.s.toFixed(1) : null, lat: +state.lat.toFixed(2), speedKmh: Math.round(Math.abs(state.speed) * 3.6),
    msg: inje.msg,
  };
}
function v420UpdateInjeHud() {
  if (!ui420) return;
  if (!inje.active) { ui420.setInje({ on: false }); return; }
  const d = inje.drift || { mult: 1, score: 0, prog: 0, clipHit: false };
  const zn = INJE.getDriftZoneAt(state.s);
  const c = inje.countdown;
  let countTxt = null, countGo = false;
  if (c) { const left = 3 - c.t; if (left > 0) countTxt = String(Math.min(3, Math.ceil(left))); else if (c.t < 4.0) { countTxt = 'GO'; countGo = true; } }
  ui420.setInje({
    on: true, lap: inje.lap ? inje.lap.time : 0, best: inje.lap ? inje.lap.best : null, laps: inje.lap ? inje.lap.laps : 0,
    zone: zn ? { name: zn.name } : null, zoneProg: d.prog || 0, mult: d.mult || 1, score: d.score || 0, clip: d.clipHit, msg: inje.msg,
    zoneCount: inje.circuit ? inje.circuit.driftZones.length : 6, countTxt, countGo,
  });
}
function v420UpdateMenuVals() {
  if (elFuelMenuVal) {
    const fid = v420FuelIdFor(state.carId);
    elFuelMenuVal.textContent = fid === 'ev_kwh' ? 'EV 전력' : FUEL.getFuelType(fid).code;
  }
  if (elLiveryMenuVal) elLiveryMenuVal.textContent = v420LiveryState.applied ? '적용 중' : '기본';
  if (elBayMenuVal) { const g = v420WashDerived().gloss; elBayMenuVal.textContent = `광택 ${g.toFixed(0)}%`; }
  v422UpdateMenuVal();
}

// ------------------------------------------------------------------ V4.2.0 UI wiring
const v420 = {
  fuel: {
    state() {
      const carId = state.carId; const tank = v420EnsureFuelTank(); const ts = v420EnsureTireSet(carId);
      const comb = v420Combustion(); const req = FUEL.requiredOctane(carId, { accelMul: v420TuningAccel() });
      const quote = FUEL.fuelQuote({ carId, fuelId: tank.fuelId, pct: tank.pct });
      const gr = v420GripNow(); const sum = FUEL.tireSummary(ts);
      return {
        carId, fuelId: tank.fuelId, electric: !!tank.electric, pct: tank.pct, litres: tank.litres, tankLitres: tank.tankLitres,
        comb, requiredRon: req.ron, quote, powerMul: comb.powerMul, knock: comb.knock,
        tire: { tireId: ts.tireId, tread: { ...ts.tread }, avgTread: sum.avgTread, status: sum.status, km: ts.km, punctures: ts.punctures.slice(), grip: gr.gi.grip, gripNow: gr.grip, surface: gr.surface, aquaplaningKmh: gr.gi.aquaplaningKmh },
        physics: { ...v420LastPhysics },
        saved: (save.fuelType && save.fuelType[carId]) || null, savedTire: save.tireSets && save.tireSets[carId] ? save.tireSets[carId].tireId : null,
      };
    },
    set: v420SetFuel, refuel: v420RefuelCar, cost: v420RefuelCost,
  },
  tires: {
    state() { const ts = v420EnsureTireSet(state.carId); const gr = v420GripNow(); return { tireId: ts.tireId, tread: { ...ts.tread }, km: ts.km, punctures: ts.punctures.slice(), grip: gr.grip, surface: gr.surface, summary: FUEL.tireSummary(ts), latMax: v420LastPhysics.latMax }; },
    setCompound: v420SetTireCompound,
    quote: (tireId) => FUEL.tireQuote(tireId || v420EnsureTireSet(state.carId).tireId, FUEL.TIRE_CORNERS),
    // test hook: wear the tyres by km at the given surface without touching the save directly
    wear(km, surface) { const ts = v420EnsureTireSet(state.carId); const r = FUEL.updateTires(ts, { km, speedKmh: 80, slip: 0.2, throttle: 0.5, braking: 0, surface: surface || 'asphalt', rng: 0.99 }); persist(); return r; },
  },
  livery: {
    current: () => v420LiveryState.applied ? v420LiveryState.spec : (v420LiverySpecFor(state.carId) || null),
    info: () => ({ applied: v420LiveryState.applied, hash: v420LiveryState.hash, appliedTo: v420LiveryState.appliedTo || null }),
    set: v420SetLivery, remove: v420RemoveLivery,
    texture() { const m = car && car.M ? car.M.paint : null; const t = m && m.map; return t && t.userData && t.userData.livery ? { isCanvasTexture: !!t.isCanvasTexture, hash: t.userData.hash, uuid: t.uuid, hasMap: true, colorHex: '#' + m.color.getHexString(), finish: t.userData.livery.finish } : { hasMap: !!(t), livery: false }; },
    savedSpec: () => v420LiverySpecFor(state.carId),
  },
  wash: {
    state() { return { session: washSession ? { stageIndex: washSession.stageIndex, stageId: washSession.stageId, t: washSession.t, running: washSession.running, finished: washSession.finished, waterLeft: washSession.waterLeft, foamLeft: washSession.foamLeft, coins: washSession.coins, dust: washSession.dust, mud: washSession.mud, gloss: CW.computeGloss(washSession), dirt: CW.totalDirt(washSession), scratch: washSession.scratch, spots: washSession.spots } : null, derived: v420WashDerived(), auto: washAuto, last: washLastResult, tank: { ...save.washTank }, saved: save.wash && save.wash[state.carId] ? { ...save.wash[state.carId] } : null }; },
    openNew: () => { v420WashNewSession(); return v420WashDerived(); },
    toggleAuto: v420WashToggleAuto, startStage: v420WashStartStage, refill: v420WashRefill,
    // test hooks
    dirty(dust, mud) { const w = v420EnsureWash(); w.dust = Math.min(100, (w.dust || 0) + (dust || 0)); w.mud = Math.min(100, (w.mud || 0) + (mud || 0)); if (washSession) { washSession.dust = w.dust; washSession.mud = w.mud; } return { ...w }; },
    runAll() { // run the whole 5-stage machine synchronously (1/60 s ticks) for tests
      v420WashNewSession(); washAuto = true;
      let guard = 0;
      while (washSession && !washSession.finished && guard < 5000) { v420WashTick(1 / 60); guard++; }
      return { steps: guard, last: washLastResult };
    },
  },
  dyno: {
    measure: v420DynoMeasure, record: v420DynoRecord, last: () => v420DynoLast, best: () => ({ ...(save.dynoBest || {}) }),
  },
  noncar: {
    stats: () => noncarStats(), placed: () => ({ street: noncarPlaced.street.map((p) => ({ ...p })), interior: noncarPlaced.interior.map((p) => ({ ...p })), circuit: noncarPlaced.circuit.map((p) => ({ ...p })), errors: noncarPlaced.errors.slice() }),
    sceneCount() { let n = 0; scene.traverse((o) => { if (o.name && o.name.indexOf('noncar_') === 0) n++; }); return n; },
    load: (key) => loadNoncarGltf(key).then((g) => ({ name: g.name, children: g.children.length })),
  },
  inje: {
    enter: () => Promise.resolve(v420EnterInje()), exit: v420ExitInje, startRace: v420InjeStartRace,
    state: v420InjeState, zones: () => INJE.getDriftZones(), info: () => INJE.getTrackInfo(),
    surfaceAt: (x, z) => INJE.getSurfaceInfo(x, z),
    setLights: (mode, o) => (inje.circuit ? inje.circuit.setStartLights(mode, o) : null),
    lights: () => (inje.circuit ? inje.circuit.getStartLights() : null),
  },
  physics: () => ({ ...v420LastPhysics }),
  ui: () => (ui420 ? ui420.state() : null),
  openFuel: () => ui420 && ui420.openFuel(), openLivery: () => ui420 && ui420.openLivery(), openBay: (t) => ui420 && ui420.openBay(t), closeUi: () => ui420 && ui420.closeAll(),
  menuVals: () => ({ fuel: elFuelMenuVal ? elFuelMenuVal.textContent : '', livery: elLiveryMenuVal ? elLiveryMenuVal.textContent : '', bay: elBayMenuVal ? elBayMenuVal.textContent : '', inje: elInjeMenuVal ? elInjeMenuVal.textContent : '' }),
  refreshUi() { if (ui420) { ui420.refreshFuel(); ui420.refreshWash(); } v420UpdateMenuVals(); },
};

ui420 = createV420UI({
  getCarId: () => state.carId, getCarName: () => (state.carSpec ? state.carSpec.name : state.carId),
  getSave: () => save, getGarage: () => garage, getCoins: () => save.coins, getState: () => state,
  getAccelMul: () => carPhysics().accel, getSurface: () => v420SurfaceNow(), getPaintHex: () => v420LiveryState.spec ? v420LiveryState.spec.base : '#' + (car && car.M && car.M.paint ? car.M.paint.color.getHexString() : 'b00d14'),
  audio, persist, refreshWalletUI, closeMenus: () => setMenuOpen(false), updateMenuVals: v420UpdateMenuVals,
  fuel: { set: v420SetFuel, refuel: v420RefuelCar },
  tires: { setCompound: v420SetTireCompound },
  livery: { current: () => v420.livery.current(), info: () => v420.livery.info(), set: (patch) => { const r = v420SetLivery(patch); if (ui420) ui420.refreshFuel(); return r; }, remove: v420RemoveLivery },
  wash: { session: () => washSession, derived: v420WashDerived, resetSessionIfNeeded: v420WashResetIfNeeded, toggleAuto: v420WashToggleAuto, refill: v420WashRefill, startStage: v420WashStartStage },
  dyno: { measure: () => { const r = v420DynoRecord(); return r.res; }, record: (id) => v420DynoRecord(id) },
});

elFuelBtn.addEventListener('click', (e) => { e.stopPropagation(); ui420.openFuel(); });
elLiveryBtn.addEventListener('click', (e) => { e.stopPropagation(); ui420.openLivery(); });
elBayBtn.addEventListener('click', (e) => { e.stopPropagation(); ui420.openBay('wash'); });
elInjeBtn.addEventListener('click', (e) => {
  e.stopPropagation(); setMenuOpen(false); audio.click(520);
  if (inje.active) { v420ExitInje(); } else { v420EnterInje(); }
});
// boot: fuel tank, tyre set, wash state, saved livery for the mounted car
v420OnCarChange();

// ------------------------------------------------------------------ V4.2.1 multiplayer (Cloudflare Workers + Durable Objects protocol)
function mpLocalState() {
  if (inje.active || (v45 && (v45.winding.active || v45.showroom.active)) || state.appMode === 'interior' || state.photo.on) return null;
  const f = track.sample(state.s, frameW);
  const x = f.px + f.rx * state.lat, z = f.pz + f.rz * state.lat;
  const yaw = Math.atan2(-f.tx, -f.tz);
  const speed = clamp(state.speed, -35, 95);
  const drift = clamp(Math.atan2(state.latVel, Math.max(4, Math.abs(state.speed))) * 180 / Math.PI, -90, 90);
  const gear = state.gear === 'P' ? 0 : state.gear === 'R' ? -1 : (state.gearIdx | 0);
  return {
    pos: [+x.toFixed(3), 0.4, +z.toFixed(3)], yaw: +yaw.toFixed(4), speed: +speed.toFixed(2), driftAngle: +drift.toFixed(2),
    gear, brake: state.braking ? 1 : 0, boost: state.nitroActive ? 1 : 0, carId: state.carId,
    character: playerChar ? { gender: playerChar.spec.gender, skin: playerChar.spec.skin, hair: playerChar.spec.hairStyle, hairColor: playerChar.spec.hairColor, shirt: playerChar.spec.topColor, pants: playerChar.spec.bottomColor, ...v46MpWireExtra() } : undefined,
  };
}
function mpMakeRemoteCar(carId, idx) {
  const id = String(carId || '');
  const kind = /truck|bus|van/i.test(id) ? 'truck' : /suv|range|rr_/i.test(id) ? 'suv' : /hatch|mini|fit/i.test(id) ? 'hatch' : /sport|911|gt|m3|rs|supra|rx|civic|supra|shelby|mustang|f40|mclaren/i.test(id) ? 'sport' : 'sedan';
  const g = createTraffic(kind, idx || 0);
  g.userData.mpRemote = true;
  return g;
}
mpUI = createMpUI({
  THREE, container: worldContent, audio, toast, closeMenus: () => setMenuOpen(false),
  getCarId: () => state.carId,
  getCharSpec: () => (playerChar ? { ...playerChar.spec, ...v46MpWireExtra() } : null),
  getLocalState: mpLocalState,
  makeRemoteCar: mpMakeRemoteCar,
  onRender: () => { if (elMpMenuVal) elMpMenuVal.textContent = mpUI && mpUI.state().status === 'online' ? '온라인' : (mpUI && mpUI.state().joined ? '오프라인' : '오프라인'); },
  // V4.3: car meet state · passenger routing · leaderboard snapshot callbacks from the multiplayer client
  onCarMeet: (id, state) => v43OnCarMeet(id, state),
  onPassenger: (msg) => v43OnPassenger(msg),
  onLeaderboard: (msg) => v43OnLeaderboard(msg),
  // V4.4: pursuit + used-car market callbacks
  onPursuitRole: (msg) => v44OnPursuitRole(msg),
  onPursuitState: (msg) => v44OnPursuitState(msg),
  onPursuitCheckpoint: (msg) => v44OnPursuitCheckpoint(msg),
  onPursuitBust: (msg) => v44OnPursuitBust(msg),
  onMarketList: (msg) => v44OnMarketList(msg),
  onMarketSold: (msg) => v44OnMarketSold(msg),
  onMarketBid: (msg) => v44OnMarketBid(msg),
  onMarketExpired: (msg) => v44OnMarketExpired(msg),
  // V4.6: real-player tow call protocol (tow_call / tow_accept)
  onTowCall: (msg) => v46OnTowCall(msg),
  onTowAccept: (msg) => v46OnTowAccept(msg),
  // V4.7: rare plate auction (plate_*) + home party (party_*) broadcasts → game systems
  onPlateList: (msg) => v47OnPlateList(msg), onPlateBid: (msg) => v47OnPlateBid(msg), onPlateSold: (msg) => v47OnPlateSold(msg), onPlateExpired: (msg) => v47OnPlateExpired(msg),
  onPartyList: (msg) => v47OnPartyList(msg), onPartyOpen: (msg) => v47OnPartyOpen(msg), onPartyState: (msg) => v47OnPartyState(msg), onPartyClosed: (msg) => v47OnPartyClosed(msg),
  // V4.8: billionaire asset board (asset_board) — real players only
  onAssetBoard: (msg) => v48OnAssetBoard(msg),
});
if (elMpBtn) elMpBtn.addEventListener('click', (e) => { e.stopPropagation(); setMenuOpen(false); mpUI.open(); });

// ------------------------------------------------------------------ V4.2.2 handling physics (2D bicycle model vs arcade rail)
function v422UpdateMenuVal() {
  const real = v422Real();
  if (elPhysicsMenuVal) elPhysicsMenuVal.textContent = real ? '리얼 2D' : '아케이드';
  if (elPhysPanelMode) elPhysPanelMode.textContent = real ? '리얼 2D' : '아케이드';
  if (elPhysRealBtn) elPhysRealBtn.classList.toggle('on', real);
  if (elPhysArcadeBtn) elPhysArcadeBtn.classList.toggle('on', !real);
  if (elPhysNote) elPhysNote.textContent = `현재: ${real ? '리얼 (2D 바이시클)' : '아케이드 (기존 레일)'} · 선택은 자동 저장됩니다.`;
  if (elPhysHudBtn) { elPhysHudBtn.textContent = `핸들링 텔레메트리 HUD — ${state.v422Hud ? 'ON' : 'OFF'}`; elPhysHudBtn.classList.toggle('on', !!state.v422Hud); }
}
function v422SetMode(m, opts = {}) {
  const next = m === 'arcade' ? 'arcade' : 'real';
  const prev = v422Real() ? 'real' : 'arcade';
  save.drivePhysics = next;
  // seed / clear the bicycle state so the switch is continuous (no jump in the car's heading)
  v422ResetState(vd);
  if (next === 'real' && Math.abs(state.speed) > 2) {
    vd.theta = clamp(Math.atan2(state.latVel, Math.max(Math.abs(state.speed), 5)) * 0.6, -0.5, 0.5);
    vd.v = 0; vd.r = clamp(state.latVel * 0.05, -0.4, 0.4); vd.u = state.speed;
  }
  if (!opts.silent) { persist(); if (prev !== next) toast(next === 'real' ? '주행 물리: 리얼 (2D 바이시클)' : '주행 물리: 아케이드 (기존 레일)', 1.4); }
  v422UpdateMenuVal();
  return next;
}
function v422OpenPanel() { if (!elPhysPanel) return; setMenuOpen(false); elPhysPanel.classList.add('open'); v422UpdateMenuVal(); audio.click(520); }
function v422ClosePanel() { if (elPhysPanel) elPhysPanel.classList.remove('open'); }
function v422SetTelemetry(on) { state.v422Hud = on !== false; v422UpdateMenuVal(); return state.v422Hud; }
function v422SetAssist(a) { state.v422Assist = clamp(Number(a) || 0, 0, 1); return state.v422Assist; }
function v422Telemetry() {
  const P = v422LastParams;
  return {
    mode: v422Real() ? 'real' : 'arcade', assist: state.v422Assist, hud: !!state.v422Hud,
    thetaDeg: +(vd.theta * 180 / Math.PI).toFixed(3), yawRateDeg: +vd.yawRateDeg.toFixed(3), yawRateRad: +(vd.r).toFixed(4),
    vBody: +(vd.v).toFixed(3), steerDeg: +vd.steerDeg.toFixed(3), steerLimitDeg: +vd.steerLimitDeg.toFixed(3), steerRatio: +vd.steerRatio.toFixed(3), steerMax: +vd.steerMax.toFixed(4),
    alphaFDeg: +(vd.alphaF * 180 / Math.PI).toFixed(3), alphaRDeg: +(vd.alphaR * 180 / Math.PI).toFixed(3), slipDeg: +vd.slipDeg.toFixed(3), driftDeg: +vd.driftDeg.toFixed(3), understeerDeg: +vd.understeerDeg.toFixed(3),
    Fyf: Math.round(vd.Fyf), Fyr: Math.round(vd.Fyr), Fzf: Math.round(vd.Fzf), Fzr: Math.round(vd.Fzr), dFzLat: Math.round(vd.dFzLat), loadRatio: +vd.loadRatio.toFixed(4), dFzLatG: +vd.dFzLatG.toFixed(4),
    capF: Math.round(vd.capF), capR: Math.round(vd.capR), Df: Math.round(vd.Df), Dr: Math.round(vd.Dr),
    ayG: +vd.ayG.toFixed(4), axG: +vd.axG.toFixed(4), rollDeg: +(vd.roll * 180 / Math.PI).toFixed(3), pitchDeg: +(vd.pitch * 180 / Math.PI).toFixed(3),
    rollTargetDeg: +(vd.rollTarget * 180 / Math.PI).toFixed(3), pitchTargetDeg: +(vd.pitchTarget * 180 / Math.PI).toFixed(3),
    satTorque: +vd.satTorque.toFixed(2), substeps: vd.substeps, impulses: vd.impulses, handbrake: !!vd.handbrake,
    grip: +vd.grip.toFixed(4), muRear: +vd.muRear.toFixed(4), mass: Math.round(vd.mass), classId: vd.classId, latVel: +state.latVel.toFixed(3),
    params: P ? { mu: +P.mu.toFixed(4), muRear: +P.muRear.toFixed(4), mass: Math.round(P.mass), wheelbase: +P.wheelbase.toFixed(3), trackWidth: +P.trackWidth.toFixed(3), a: +P.a.toFixed(3), b: +P.b.toFixed(3), cgH: P.cgH, Iz: Math.round(P.Iz), Fzf0: Math.round(P.Fzf0), Fzr0: Math.round(P.Fzr0), steerLock: +P.steerLock.toFixed(3), rollK: +P.rollK.toFixed(4), pitchK: P.pitchK, assist: P.assist, cls: P.cls } : null,
  };
}
function updatePhysHud() {
  if (!elPhysHud) return;
  const show = v422Real() && state.v422Hud && state.appMode === 'drive' && state.mode === 'playing' && !state.auto && !state.photo.on;
  elPhysHud.classList.toggle('show', show);
  // V4.4: the ≡ → 주행 물리 panel's live readout is a panel feature — it updates whenever the panel is open, even while the
  // telemetry HUD itself stays OFF (the HUD is opt-in now)
  if (elPhysLive && elPhysPanel && elPhysPanel.classList.contains('open')) {
    const totL = Math.max(1, vd.Fzf + vd.Fzr);
    elPhysLive.textContent = `αf ${(vd.alphaF * 180 / Math.PI).toFixed(1)}° · αr ${(vd.alphaR * 180 / Math.PI).toFixed(1)}° · r ${vd.yawRateDeg.toFixed(0)}°/s · δ ${vd.steerDeg.toFixed(2)}° · FzF/FzR ${Math.round(100 * vd.Fzf / totL)}/${Math.round(100 * vd.Fzr / totL)} · LAT ${vd.ayG.toFixed(2)}g · β ${vd.slipDeg.toFixed(1)}° · μ ${vd.grip.toFixed(2)}`;
  }
  if (!show) return;
  phAlphaF.textContent = (vd.alphaF * 180 / Math.PI).toFixed(1) + '°';
  phAlphaR.textContent = (vd.alphaR * 180 / Math.PI).toFixed(1) + '°';
  phYaw.textContent = vd.yawRateDeg.toFixed(0) + '°/s';
  phSteer.textContent = vd.steerDeg.toFixed(2) + '°';
  const tot = Math.max(1, vd.Fzf + vd.Fzr);
  phLoad.textContent = Math.round(100 * vd.Fzf / tot) + ' : ' + Math.round(100 * vd.Fzr / tot);
  phG.textContent = vd.ayG.toFixed(2) + ' g';
  phBeta.textContent = vd.slipDeg.toFixed(1) + '°';
  phDrift.textContent = vd.driftDeg.toFixed(1) + '°';
  phRoll.textContent = (vd.roll * 180 / Math.PI).toFixed(1) + '°';
  phPitch.textContent = (vd.pitch * 180 / Math.PI).toFixed(1) + '°';
  if (phMode) phMode.textContent = 'REAL 2D';
  if (elPhysLive && elPhysPanel && elPhysPanel.classList.contains('open')) {
    elPhysLive.textContent = `αf ${(vd.alphaF * 180 / Math.PI).toFixed(1)}° · αr ${(vd.alphaR * 180 / Math.PI).toFixed(1)}° · r ${vd.yawRateDeg.toFixed(0)}°/s · δ ${vd.steerDeg.toFixed(2)}° · FzF/FzR ${Math.round(100 * vd.Fzf / tot)}/${Math.round(100 * vd.Fzr / tot)} · LAT ${vd.ayG.toFixed(2)}g · β ${vd.slipDeg.toFixed(1)}° · μ ${vd.grip.toFixed(2)}`;
  }
}
if (elPhysicsBtn) elPhysicsBtn.addEventListener('click', (e) => { e.stopPropagation(); v422OpenPanel(); });
if (elPhysClose) elPhysClose.addEventListener('click', (e) => { e.stopPropagation(); v422ClosePanel(); });
if (elPhysRealBtn) elPhysRealBtn.addEventListener('click', (e) => { e.stopPropagation(); v422SetMode('real'); });
if (elPhysArcadeBtn) elPhysArcadeBtn.addEventListener('click', (e) => { e.stopPropagation(); v422SetMode('arcade'); });
// V4.4: telemetry HUD is OFF by default — the user enables it from ≡ → 주행 물리
if (elPhysHudBtn) elPhysHudBtn.addEventListener('click', (e) => { e.stopPropagation(); v422SetTelemetry(!state.v422Hud); audio.click(520); });
v422UpdateMenuVal();

// ==================================================================================================
// V4.3 — car meet (3 spots) · body panels (hood / trunk / doors) · passenger (solo FSD + multiplayer)
//        · turbo blow-off valve & anti-lag (Web Audio) · spectator drone · season leaderboard TOP 10
// ==================================================================================================
const v43El = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const v43Clear = (n) => { while (n && n.firstChild) n.removeChild(n.firstChild); };

// ---- 1) season leaderboard (local records + online snapshot)
const v43LB = createLeaderboard({ storageKey: LB_STORAGE_KEY, max: 10 });
const v43BoardUI = { open: false, board: LB_BOARD_IDS[0], resetArmed: false, resetUntil: 0 };
function v43CarLabel() {
  const b = getBrandInfo(state.carId);
  return { carId: state.carId, carName: b.fullName || state.carId, brand: b.brand || '' };
}
function v43LbSubmit(boardId, value, extra = {}) {
  const r = v43LB.submit(boardId, value, { ...v43CarLabel(), ...extra });
  if (r.accepted) {
    const def = boardDef(boardId);
    toast(`${def ? def.name : boardId} 기록 등록 — ${fmtLbValue(boardId, value)}${def ? ' ' + def.unit : ''} (${r.rank}위)`, 1.8);
    if (v43BoardUI.open) v43RenderBoard();
    v43BoardMenu();
  }
  v43MpSendLeaderboard(boardId, value);
  return r;
}
function v43BoardMenu() {
  if (!elBoardMenuVal) return;
  const st = v43LB.state();
  elBoardMenuVal.textContent = st.onlineActive ? '온라인 공유' : `로컬 ${st.localCounts.inje_lap || 0}건`;
  if (elBoardNote) { elBoardNote.textContent = st.onlineActive ? '온라인 공유 중' : '로컬 기록'; elBoardNote.dataset.state = st.onlineActive ? 'online' : 'local'; }
  if (elBoardFoot) {
    v43Clear(elBoardFoot);
    elBoardFoot.appendChild(document.createTextNode(st.onlineActive ? '로컬 + 온라인(서버 중계) 합산 순위 · 가짜 기록 없음 ' : '로컬 기록 (온라인 서버 연동 시 실시간 공유) · 가짜 기록 없음 '));
    const b = v43El('button', 'foot-btn', '기록 초기화'); b.id = 'boardReset';
    b.addEventListener('click', (e) => { e.stopPropagation(); v43BoardResetClick(); });
    elBoardFoot.appendChild(b);
  }
}
function v43BoardResetClick() {
  const now = performance.now();
  if (!v43BoardUI.resetArmed || now > v43BoardUI.resetUntil) {
    v43BoardUI.resetArmed = true; v43BoardUI.resetUntil = now + 4000;
    toast('한 번 더 누르면 이 보드의 로컬 기록을 초기화합니다', 1.6);
    const b = document.getElementById('boardReset'); if (b) b.textContent = '초기화 확인';
    return;
  }
  v43BoardUI.resetArmed = false;
  v43LB.reset(v43BoardUI.board);
  toast('로컬 기록 초기화 완료', 1.4);
  v43RenderBoard(); v43BoardMenu(); audio.click(420);
}
function v43RenderBoard() {
  if (!elBoardBody || !elBoardTabs) return;
  v43Clear(elBoardTabs);
  for (const b of LB_BOARDS) {
    const t = v43El('button', 'lb-tab' + (b.id === v43BoardUI.board ? ' on' : ''), b.name);
    t.dataset.board = b.id;
    t.addEventListener('click', (e) => { e.stopPropagation(); v43BoardUI.board = b.id; v43BoardUI.resetArmed = false; v43RenderBoard(); audio.click(520); });
    elBoardTabs.appendChild(t);
  }
  v43Clear(elBoardBody);
  const def = boardDef(v43BoardUI.board);
  const rows = v43LB.list(v43BoardUI.board);
  const sec = v43El('div', 'v4-sec');
  const h = v43El('div', 'v4-h'); h.appendChild(v43El('b', null, def.en)); h.appendChild(v43El('span', null, def.hint)); sec.appendChild(h);
  if (!rows.length) {
    sec.appendChild(v43El('div', 'lb-empty', '아직 기록이 없습니다. 실제 주행으로 기록을 세우면 여기 TOP 10에 자동 등록됩니다. — 인제 서킷 완주 / 드리프트 존 / 30 km 최고속도 / 직업 완료 수익'));
  } else {
    const head = v43El('div', 'lb-head');
    for (const t of ['#', '이름', '기록', '차종 · 출처']) head.appendChild(v43El('span', null, t));
    sec.appendChild(head);
    for (const r of rows) {
      const row = v43El('div', 'lb-row' + (r.source === 'local' ? ' me' : ''));
      row.dataset.rank = String(r.rank); row.dataset.source = r.source;
      row.appendChild(v43El('span', 'r', String(r.rank)));
      const nameCell = v43El('span', 'n');
      nameCell.appendChild(document.createTextNode(r.source === 'local' ? '내 기록' : (r.name || '플레이어')));
      const src = v43El('span', 'src ' + r.source, r.source === 'local' ? '로컬' : '온라인');
      nameCell.appendChild(src);
      row.appendChild(nameCell);
      row.appendChild(v43El('span', 'v', fmtLbValue(v43BoardUI.board, r.value) + (def.unit === 's' ? '' : ' ' + def.unit)));
      const carCell = v43El('span', 'c');
      carCell.appendChild(document.createTextNode((r.brand ? r.brand + ' · ' : '') + (r.carName || r.carId || '—')));
      const dt = v43El('div', 'lb-carname', (r.date || '') + (r.source === 'local' ? ' · 내 주행' : ''));
      const wrap = v43El('span', 'c'); wrap.appendChild(carCell); wrap.appendChild(dt);
      row.appendChild(wrap);
      sec.appendChild(row);
    }
  }
  elBoardBody.appendChild(sec);
  const sec2 = v43El('div', 'v4-sec');
  const sub = v43El('div', 'v4-sub', v43LB.state().onlineActive ? '온라인 방에 연결되어 있어 같은 방 플레이어의 기록도 서버 중계로 함께 표시됩니다 (출처 배지: 온라인).' : '현재 온라인 방에 연결되어 있지 않아 로컬 기록만 표시됩니다. 멀티플레이 서버에 연결하면 서버 중계 기록이 합산됩니다.');
  sec2.appendChild(sub);
  elBoardBody.appendChild(sec2);
  v43BoardMenu();
}
function v43OpenBoard() { if (!elBoardPanel) return; setMenuOpen(false); v43ClosePanelsExcept('board'); elBoardPanel.classList.add('open'); v43BoardUI.open = true; v43RenderBoard(); audio.click(520); }
function v43CloseBoard() { if (elBoardPanel) elBoardPanel.classList.remove('open'); v43BoardUI.open = false; }

// ---- 2) BOV / anti-lag system (Web Audio)
const v43Bov = createBovSystem({
  audio,
  onPop: (intensity) => { try { playPopSound(intensity); } catch (e) { /* */ } },
  onFlame: () => { try { emitFlames(0.10); } catch (e) { /* */ } },
});

// ---- 3) spectator drone camera
const v43Drone = createDrone({});
const v43DroneKeys = { up: false, down: false };
const v43DroneDrag = { dyaw: 0, dpitch: 0 };
const v43DroneHud = { alt: 0, spd: 0, dist: null, mode: 'free', target: 'self' };

// ---- 4) car meet spots (3) — city plaza · coast parking · Inje paddock
const V43_SPOTS = [
  { id: 'city-plaza', name: '도심 광장', en: 'CITY PLAZA', s: 25520, lat: 4.35, radius: 14, inje: false },
  { id: 'coast-parking', name: '해안 주차장', en: 'COAST PARKING', s: 19080, lat: -4.35, radius: 14, inje: false },
  { id: 'inje-paddock', name: '인제 패독', en: 'INJE PADDOCK', s: 120, lat: -10.4, radius: 16, inje: true },
];
const v43MeetGroup = new THREE.Group(); v43MeetGroup.name = 'carmeet_main';
worldContent.add(v43MeetGroup);
let v43InjeMeet = new THREE.Group(); v43InjeMeet.name = 'carmeet_inje'; v43InjeMeet.visible = false; worldRoot.add(v43InjeMeet);
const v43Spot3D = {};         // spotId → { x, y, z, yaw, group, ring, light, beam, sign }
const v43MeetCars = [];       // parked bystander cars placed around the active spot
const v43MeetUi = { open: false };

function v43SpotGround(spot) {
  if (spot.inje) { const p = INJE.sampleTrack(spot.s, {}); return { x: p.x + p.rx * spot.lat, z: p.z + p.rz * spot.lat, y: p.y, yaw: p.yaw, tx: p.tx, tz: p.tz, rx: p.rx, rz: p.rz }; }
  const f = mainTrack.sample(spot.s, {});
  const gy = world.groundY ? world.groundY(spot.s, spot.lat) : 0.02;
  return { x: f.px + f.rx * spot.lat, z: f.pz + f.rz * spot.lat, y: Math.max(0.02, gy), yaw: f.yaw, tx: f.tx, tz: f.tz, rx: f.rx, rz: f.rz };
}
function v43BuildSpots() {
  for (const spot of V43_SPOTS) {
    const c = v43SpotGround(spot);
    const g = new THREE.Group(); g.name = 'carmeet_' + spot.id; g.position.set(c.x, c.y, c.z); g.rotation.y = c.yaw;
    const R = spot.radius;
    const gold = new THREE.MeshBasicMaterial({ color: 0xC8A96A, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
    const goldDim = new THREE.MeshBasicMaterial({ color: 0xE0C080, transparent: true, opacity: 0.30, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(R * 0.55, R * 0.60, 56), gold); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; g.add(ring);
    const ring2 = new THREE.Mesh(new THREE.RingGeometry(R * 0.20, R * 0.225, 40), goldDim); ring2.rotation.x = -Math.PI / 2; ring2.position.y = 0.06; g.add(ring2);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.5, metalness: 0.5 });
    const accMat = new THREE.MeshStandardMaterial({ color: 0xC8A96A, roughness: 0.35, metalness: 0.5, emissive: 0xC8A96A, emissiveIntensity: 0.35 });
    for (const sx of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.6, 0.28), postMat); post.position.set(sx * R * 0.66, 2.3, 0); g.add(post); const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.6, 0.32), accMat); strip.position.set(sx * (R * 0.66 - 0.16 * sx), 2.4, 0); g.add(strip); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(R * 1.32 + 0.5, 0.30, 0.34), postMat); beam.position.set(0, 4.7, 0); g.add(beam);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(Math.min(7.5, R * 0.5), 0.62, 0.10), accMat); sign.position.set(0, 5.15, 0); g.add(sign);
    const light = new THREE.PointLight(0xffd9a0, 0, 34, 1.6); light.position.set(0, 4.4, 0); g.add(light);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe2b4, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(R * 0.55, 6.4, 28, 1, true), beamMat); cone.position.set(0, 3.4, 0); g.add(cone);
    (spot.inje ? v43InjeMeet : v43MeetGroup).add(g);
    v43Spot3D[spot.id] = { x: c.x, y: c.y, z: c.z, yaw: c.yaw, group: g, ring, ring2, light, beamMat, sign, post: postMat, acc: accMat, cone, R };
  }
}
v43BuildSpots();

function v43NearestSpot(allowInje) {
  const f = track.sample(state.s, frame);
  const cx = f.px + f.rx * state.lat, cz = f.pz + f.rz * state.lat;
  let near = null, nearD = 1e9;
  for (const spot of V43_SPOTS) {
    if (!!spot.inje !== !!inje.active || (v45 && v45.winding.active)) continue;
    const c = v43Spot3D[spot.id];
    const d = Math.hypot(c.x - cx, c.z - cz);
    if (d < nearD) { nearD = d; near = { spot, d }; }
  }
  return near ? { spot: near.spot, dist: near.d } : null;
}
function v43SpawnMeetCars(spot) {
  v43ClearMeetCars();
  const c = v43Spot3D[spot.id];
  const kinds = ['sport', 'suv', 'k_taxi', 'rgs_muscle'];
  const offs = [[-R_OFF(spot) * 0.62, 0, 0.35], [R_OFF(spot) * 0.60, 0, -0.3], [0, 0, R_OFF(spot) * 0.74], [0, 0, -R_OFF(spot) * 0.72]];
  const parent = spot.inje ? v43InjeMeet : worldContent;
  for (let i = 0; i < 3; i++) {
    try {
      const obj = mpMakeRemoteCar(kinds[i], 90 + i);
      const o = offs[i];
      // local (x = lateral, z = along the road) → absolute; face the spot centre
      const px = c.x + Math.cos(c.yaw) * o[0] + Math.sin(c.yaw) * o[2];
      const pz = c.z - Math.sin(c.yaw) * o[0] + Math.cos(c.yaw) * o[2];
      obj.position.set(px, c.y + 0.02, pz);
      obj.rotation.y = Math.atan2(c.x - px, c.z - pz) + Math.PI;   // front (-Z) faces the centre
      obj.visible = true;
      parent.add(obj);
      const light = new THREE.PointLight(i === 0 ? 0x6fd0ff : i === 1 ? 0xff7a5a : 0xC8A96A, 14, 9, 2.0); light.position.set(px, c.y + 0.45, pz); parent.add(light);
      v43MeetCars.push({ obj, light, parent });
    } catch (e) { /* */ }
  }
}
function R_OFF(spot) { return spot.radius * 0.66; }
function v43ClearMeetCars() {
  for (const mc of v43MeetCars) {
    try { if (mc.obj.parent) mc.obj.parent.remove(mc.obj); if (mc.light && mc.light.parent) mc.light.parent.remove(mc.light); } catch (e) { /* */ }
  }
  v43MeetCars.length = 0;
}
function v43EnterMeet(spotId) {
  const spot = V43_SPOTS.find((s) => s.id === (spotId || (state.meet.near || '')));
  if (!spot) { toast('카밋 스팟 근처에서 입장할 수 있습니다'); return false; }
  if (!!spot.inje !== !!inje.active) { if (spot.inje) { if (!v420EnterInje()) return false; } else if (inje.active) v420ExitInje(); }
  if (state.appMode !== 'drive') return false;
  if (state.photo.on) togglePhoto(false);
  if (state.cameraMode === 'drone') droneExit(false);
  state.meet.active = true; state.meet.spotId = spot.id; state.meet.entered++; state.meet.msg = `${spot.name} 카밋 시작`;
  state.meet.rev = false; state.meet.revPhase = 0; state.meet.prevRevRpm = 0;
  v43SpawnMeetCars(spot);
  if (elMeetHud) elMeetHud.classList.add('open');
  if (elMeetHudName) elMeetHudName.textContent = 'CAR MEET · ' + spot.name;
  if (elMeetMenuVal) elMeetMenuVal.textContent = '진행 중';
  v43MeetLightSync();
  audio.chime();
  toast(`${spot.name} 카밋 입장 — 레브 / 안티랙 / 본넷·트렁크·도어 / 조수석`, 2.2);
  v43RenderMeetPanel();
  return true;
}
function v43MeetLightSync() {
  for (const spot of V43_SPOTS) {
    const c = v43Spot3D[spot.id]; if (!c) continue;
    const on = state.meet.active && state.meet.spotId === spot.id;
    c.light.intensity = on ? 55 : 0;
    c.beamMat.opacity = on ? 0.10 : 0.0;
    c.ring.material.opacity = on ? 0.85 : 0.5;
    c.acc.emissiveIntensity = on ? 1.3 : 0.35;
  }
}
function v43ExitMeet(reason = '') {
  if (!state.meet.active) return false;
  const name = (V43_SPOTS.find((s) => s.id === state.meet.spotId) || {}).name || '카밋';
  state.meet.active = false; state.meet.spotId = null; state.meet.rev = false; state.meet.msg = reason || null;
  v43ClearMeetCars();
  if (elMeetHud) elMeetHud.classList.remove('open');
  if (elMeetMenuVal) elMeetMenuVal.textContent = '대기';
  v43MeetLightSync();
  if (reason) toast(`${name} 종료 — ${reason}`, 1.5);
  v43RenderMeetPanel();
  return true;
}
function v43SetMeetRev(on) {
  if (!state.meet.active) { toast('카밋에 입장해야 레브 쇼케이스가 켜집니다'); return false; }
  state.meet.rev = !!on; if (on) { state.meet.revPhase = 0; state.meet.prevRevRpm = 0; }
  audio.click(on ? 560 : 360);
  v43RenderMeetPanel();
  return state.meet.rev;
}
function v43MeetAntilag() {
  const r = v43Bov.antilagBurst(6);
  state.meet.antilagT = 0.9;
  audio.click(300);
  toast('안티랙 — 팝콘 뱅 6연발', 1.0);
  return r;
}
function v43TogglePanel(k) {
  if (!(k in state.panels)) return null;
  if (state.appMode !== 'drive') { toast('차량에 탑승한 상태에서 개폐할 수 있습니다'); return null; }
  state.panels[k] = state.panels[k] ? 0 : 1;
  audio.click(state.panels[k] ? 420 : 320);
  v43RenderMeetPanel(); v43MeetHudSync();
  v43MpSendMeet(true);
  return state.panels[k];
}

// ---- 5) body panels (hood / trunk / doors): real GLB node pivot when the model has one, else a kinematic overlay lid
let v43Panels = { hood: null, trunk: null, doorL: null, doorR: null };
const v43PanelAnim = { hood: 0, trunk: 0, doorL: 0, doorR: 0 };
const V43_PANEL_RE = {
  hood: /^(hood|bonnet)([^a-z]|$)/i,
  trunk: /^(trunk|boot|luggage|cargo_?lid)([^a-z]|$)/i,
  doorL: /^(door[^a-z]?l(eft)?|left[^a-z]?door|door_l)([^a-z]|$)/i,
  doorR: /^(door[^a-z]?r(ight)?|right[^a-z]?door|door_r)([^a-z]|$)/i,
};
function v43BuildPanels(rig) {
  v43Panels = { hood: null, trunk: null, doorL: null, doorR: null };
  if (!rig || !rig.body) return;
  const spec = rig.spec || {}; const len = spec.len || 4.5, width = spec.width || 1.85, H = spec.height || 1.3;
  const halfLen = len / 2, halfW = width / 2;
  const body = rig.body;
  rig.group.updateMatrixWorld(true);
  const bodyInv = new THREE.Matrix4().copy(body.matrixWorld).invert();
  const nodes = []; rig.group.traverse((o) => { if (o !== rig.group && o.name && o !== body) nodes.push(o); });
  const pick = (re) => {
    let best = null;
    for (const o of nodes) {
      if (!re.test(o.name)) continue;
      let p = o.parent, anc = false; while (p && p !== rig.group) { if (p.name && re.test(p.name)) { anc = true; break; } p = p.parent; }
      if (anc) continue;
      let hasMesh = false; o.traverse((c) => { if (c.isMesh) hasMesh = true; });
      if (!hasMesh) continue;
      const bb = new THREE.Box3().setFromObject(o); const sz = bb.getSize(new THREE.Vector3());
      if (Math.max(sz.x, sz.y, sz.z) < 0.16) continue;
      if (!best || o.name.length < best.name.length) best = o;
    }
    return best;
  };
  const paintCol = rig.M && rig.M.paint && rig.M.paint.color ? rig.M.paint.color.clone() : new THREE.Color(0xb00d14);
  const yH = Math.max(0.55, Math.min(1.25, H * 0.52));
  for (const k of ['hood', 'trunk', 'doorL', 'doorR']) {
    const node = pick(V43_PANEL_RE[k]);
    try {
      if (node) {
        // real GLB part → hinge pivot at the part's bbox edge (all in body space)
        const wb = new THREE.Box3().setFromObject(node);
        const lb = new THREE.Box3(); const v = new THREE.Vector3();
        for (let i = 0; i < 8; i++) { v.set(i & 1 ? wb.max.x : wb.min.x, i & 2 ? wb.max.y : wb.min.y, i & 4 ? wb.max.z : wb.min.z).applyMatrix4(bodyInv); lb.expandByPoint(v); }
        const ctr = lb.getCenter(new THREE.Vector3());
        const hinge = new THREE.Vector3(ctr.x, ctr.y, k === 'hood' || k === 'doorL' || k === 'doorR' ? lb.max.z : lb.min.z);
        if (k === 'doorL') hinge.x = lb.min.x; else if (k === 'doorR') hinge.x = lb.max.x;
        const pivot = new THREE.Group(); pivot.name = 'v43_pivot_' + k; body.add(pivot); pivot.position.copy(hinge); pivot.updateMatrixWorld(true);
        pivot.attach(node);
        v43Panels[k] = { kind: 'node', pivot, nodeName: node.name, maxAngle: k === 'hood' ? 1.0 : k === 'trunk' ? 0.95 : 1.0, angle: 0 };
      } else {
        // no separate GLB part → kinematic overlay lid (visible only while opening)
        const mat = new THREE.MeshStandardMaterial({ color: paintCol, roughness: 0.34, metalness: 0.35, envMapIntensity: 0.7 });
        const pivot = new THREE.Group(); pivot.name = 'v43_pivot_' + k; body.add(pivot);
        let mesh;
        if (k === 'hood') { pivot.position.set(0, yH, -halfLen + len * 0.30); mesh = new THREE.Mesh(new THREE.BoxGeometry(width * 0.68, 0.035, len * 0.30), mat); mesh.position.set(0, 0, -len * 0.15); }
        else if (k === 'trunk') { pivot.position.set(0, yH + 0.02, halfLen - len * 0.24); mesh = new THREE.Mesh(new THREE.BoxGeometry(width * 0.66, 0.035, len * 0.24), mat); mesh.position.set(0, 0, len * 0.12); }
        else { const sx = k === 'doorL' ? -1 : 1; const dh = Math.max(0.45, Math.min(0.75, H * 0.36)); const dl = len * 0.32; pivot.position.set(sx * (halfW + 0.02), Math.max(0.42, H * 0.32), -len * 0.14); mesh = new THREE.Mesh(new THREE.BoxGeometry(0.03, dh, dl), mat); mesh.position.set(0, dh * 0.4, dl * 0.5); }
        mesh.visible = false; pivot.add(mesh);
        v43Panels[k] = { kind: 'overlay', pivot, mesh, mat, maxAngle: k === 'hood' ? 1.05 : k === 'trunk' ? 0.95 : 1.0, angle: 0 };
      }
    } catch (e) { v43Panels[k] = null; }
  }
  for (const k of ['hood', 'trunk', 'doorL', 'doorR']) v43ApplyPanel(k, v43PanelAnim[k]);
}
function v43ApplyPanel(k, a) {
  const P = v43Panels && v43Panels[k]; if (!P) return;
  if (P.kind === 'node') {
    if (k === 'hood') P.pivot.rotation.x = a * P.maxAngle;
    else if (k === 'trunk') P.pivot.rotation.x = -a * P.maxAngle;
    else if (k === 'doorL') P.pivot.rotation.y = -a * P.maxAngle;
    else P.pivot.rotation.y = a * P.maxAngle;
  } else {
    if (P.mesh) P.mesh.visible = a > 0.02;
    if (k === 'hood') P.pivot.rotation.x = a * P.maxAngle;
    else if (k === 'trunk') P.pivot.rotation.x = -a * P.maxAngle;
    else if (k === 'doorL') P.pivot.rotation.y = -a * P.maxAngle;
    else P.pivot.rotation.y = a * P.maxAngle;
    if (P.mat && car && car.M && car.M.paint) P.mat.color.copy(car.M.paint.color);
  }
  P.angle = (k === 'hood' || k === 'trunk') ? P.pivot.rotation.x : P.pivot.rotation.y;
}
function v43PanelInfo() {
  const out = {};
  for (const k of ['hood', 'trunk', 'doorL', 'doorR']) {
    const P = v43Panels && v43Panels[k];
    out[k] = P ? { kind: P.kind, open: state.panels[k] ? 1 : 0, anim: +v43PanelAnim[k].toFixed(3), angleDeg: +(P.angle * 180 / Math.PI).toFixed(1), node: P.nodeName || null, visible: P.kind === 'node' ? true : !!(P.mesh && P.mesh.visible) } : null;
  }
  return out;
}

// ---- 6) passenger (조수석): solo FSD showcase + multiplayer request/accept/board
function v43PassengerSolo() {
  if (state.appMode !== 'drive' || state.mode !== 'playing') { toast('운전 중에만 조수석 체험을 켤 수 있습니다'); return false; }
  if (state.passenger.mode === 'solo') { v43PassengerExit(); return false; }
  if (state.passenger.mode) v43PassengerExit(false);
  if (state.cameraMode === 'drone') droneExit(false);
  if (state.photo.on) togglePhoto(false);
  if (!state.auto) setAuto(true);              // FSD auto drives while you ride shotgun
  state.passenger.mode = 'solo'; state.passenger.targetId = null; state.passenger.targetName = null;
  state.passenger.lookYaw = 0; state.passenger.lookPitch = 0; state.passenger.since = state.time; state.passenger.boardings++;
  state.cameraMode = 'passenger'; elCamTxt.textContent = CAM_NAMES.passenger;
  document.body.classList.add('pax-mode');
  if (elPaxHud) { elPaxHud.classList.add('open'); elPaxTag.textContent = '조수석 · FSD 오토'; elPaxHint.textContent = '드래그로 둘러보기 · 오토 드라이브가 운전 중'; }
  car.setCockpitGlass(false);
  audio.click(480);
  toast('조수석 탑승 — FSD 오토 드라이브 · 드래그로 둘러보기', 2.0);
  v43RenderMeetPanel();
  return true;
}
function v43PassengerRequest(peerId) {
  const st = mpUI ? mpUI.state() : null;
  const peer = st && st.peers ? st.peers.find((p) => p.id === peerId) : null;
  if (!st || st.status !== 'online' || !peer) { toast('멀티 온라인 상태에서 다른 플레이어 차량에 동승 요청을 보낼 수 있습니다'); return { ok: false, reason: 'offline' }; }
  state.passenger.requests++;
  const sent = v43MpSendPassenger('request', peerId);
  toast(`${peer.name || '플레이어'}에게 동승 요청을 보냈습니다`, 1.6);
  return { ok: !!sent, sent, peer: peerId };
}
function v43PassengerAccept(fromId) {
  state.passenger.incoming = state.passenger.incoming.filter((r) => r.from !== fromId);
  const ok = v43MpSendPassenger('accept', fromId);
  if (ok && !state.passenger.onboard.includes(fromId)) state.passenger.onboard.push(fromId);
  toast('동승 요청 수락 — 같은 방 플레이어가 조수석에 탑승합니다', 1.6);
  v43RenderMeetPanel();
  return ok;
}
function v43PassengerDecline(fromId) {
  state.passenger.incoming = state.passenger.incoming.filter((r) => r.from !== fromId);
  v43MpSendPassenger('decline', fromId);
  v43RenderMeetPanel();
  return true;
}
function v43PassengerBoard(fromId, name) {
  if (state.passenger.mode) v43PassengerExit(false);
  if (state.cameraMode === 'drone') droneExit(false);
  if (state.photo.on) togglePhoto(false);
  state.passenger.mode = 'remote'; state.passenger.targetId = fromId; state.passenger.targetName = name || fromId;
  state.passenger.lookYaw = 0; state.passenger.lookPitch = 0; state.passenger.since = state.time; state.passenger.boardings++;
  state.cameraMode = 'passenger'; elCamTxt.textContent = CAM_NAMES.passenger;
  document.body.classList.add('pax-mode');
  if (elPaxHud) { elPaxHud.classList.add('open'); elPaxTag.textContent = `조수석 · ${name || ''}`; elPaxHint.textContent = '다른 플레이어 차량 동승 중 · 드래그로 둘러보기'; }
  car.setCockpitGlass(false);
  audio.click(480);
  toast(`${name || '플레이어'} 차량 조수석에 탑승했습니다`, 1.8);
  v43RenderMeetPanel();
  return true;
}
function v43PassengerExit(restore = true) {
  if (!state.passenger.mode) return false;
  const wasRemote = state.passenger.mode === 'remote';
  const tid = state.passenger.targetId;
  state.passenger.mode = null; state.passenger.targetId = null; state.passenger.targetName = null; state.passenger.lookYaw = 0; state.passenger.lookPitch = 0;
  document.body.classList.remove('pax-mode');
  if (elPaxHud) elPaxHud.classList.remove('open');
  if (wasRemote && tid) v43MpSendPassenger('leave', tid);
  if (restore && state.cameraMode === 'passenger') { state.cameraMode = 'chase'; elCamTxt.textContent = CAM_NAMES.chase; snapCamera(); }
  v43RenderMeetPanel();
  return true;
}
function updatePassengerCamera(dt, f) {
  const rig = car.cameraRig;
  let px, py, pz, yaw, pitch;
  if (state.passenger.mode === 'remote' && state.passenger.targetId) {
    const st = mpUI ? mpUI.state() : null;
    const peer = st && st.peers ? st.peers.find((p) => p.id === state.passenger.targetId) : null;
    if (!peer || !peer.pos || !peer.visible) {
      // the host car went offline / disappeared → leave the seat cleanly (no stuck passenger camera)
      if (peer && peer.hasObj) toast('상대 차량 연결이 끊겨 하차했습니다', 1.6);
      v43PassengerExit(false);
      if (state.cameraMode === 'passenger') { state.cameraMode = 'chase'; elCamTxt.textContent = CAM_NAMES.chase; snapCamera(); }
      return;
    }
    const ey = peer.yaw || 0; const lx = 0.36, lz = 0.18;
    px = peer.pos[0] + lx * Math.cos(ey) + lz * Math.sin(ey);
    pz = peer.pos[2] - lx * Math.sin(ey) + lz * Math.cos(ey);
    py = 1.06;
    yaw = ey + state.passenger.lookYaw; pitch = -0.04 + state.passenger.lookPitch;
  } else {
    const local = rig.cockpit.clone();
    local.x = -local.x + (Math.abs(local.x) < 0.05 ? 0.36 : 0);
    local.y += car.body.position.y;
    tmpV.copy(local); car.group.localToWorld(tmpV);
    tmpV.x += w30Origin.ox; tmpV.z += w30Origin.oz;
    px = tmpV.x; py = tmpV.y; pz = tmpV.z;
    yaw = f.yaw + state.passenger.lookYaw; pitch = rig.cockpitPitch * 0.45 + state.passenger.lookPitch;
  }
  // camera.position is in the ABSOLUTE frame (camera is a child of worldRoot, shifted by −origin) — same as the cockpit branch
  camera.position.set(px, py, pz);
  camera.near = 0.08; camera.fov += (70 - camera.fov) * Math.min(1, dt * 6); camera.updateProjectionMatrix();
  const cp = Math.cos(pitch);
  const dx = -Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = -Math.cos(yaw) * cp;
  camLookAt(px + dx * 10, py + dy * 10, pz + dz * 10);
  camera.rotation.z += car.body.rotation.z * 0.2;
  camera.updateMatrixWorld();
  camPos.set(px, py, pz); camLook.set(px + dx * 10, py + dy * 10, pz + dz * 10);
}
// ---- 7) spectator drone hooks
function v43DroneTargetPose() {
  if (v43Drone._st.targetKey !== 'self') {
    const st = mpUI ? mpUI.state() : null;
    const peer = st && st.peers ? st.peers.find((p) => p.id === v43Drone._st.targetKey) : null;
    if (peer && peer.pos) return { x: peer.pos[0], y: 0.3, z: peer.pos[2], yaw: peer.yaw || 0 };
  }
  const f = track.sample(state.s, frame);
  const x = f.px + f.rx * state.lat, z = f.pz + f.rz * state.lat;
  const y = altWorld() ? (f.y || 0) : 0.02;
  return { x, y, z, yaw: f.yaw };
}
function droneEnter() {
  if (state.cameraMode === 'drone') return true;
  if (state.photo.on) togglePhoto(false);
  if (state.passenger.mode) v43PassengerExit(false);
  const t = v43DroneTargetPose();
  const by = t.yaw;
  v43Drone.enter({ x: t.x + Math.sin(by) * 13 - Math.cos(by) * 5, y: t.y + 7.5, z: t.z + Math.cos(by) * 13 + Math.sin(by) * 5, yaw: by, pitch: -0.36 });
  state.cameraMode = 'drone'; state.droneOn = true;
  elCamTxt.textContent = CAM_NAMES.drone;
  document.body.classList.add('drone-mode');
  if (elDroneHud) elDroneHud.classList.add('open');
  if (elDroneMenuVal) elDroneMenuVal.textContent = 'ON';
  if (elDhHint) elDhHint.textContent = 'WASD 이동 · Q/E 고도 · 드래그 회전';
  car.setCockpitGlass(false);
  audio.click(600);
  toast('관전 드론 — WASD 이동 · Q/E 고도 · 드래그 회전 · 모드(자유/추적/궤도)', 2.2);
  v43DroneHudSync();
  return true;
}
function droneExit(restore = true) {
  if (!state.droneOn && state.cameraMode !== 'drone') return false;
  state.droneOn = false; v43Drone.exit();
  v43DroneKeys.up = false; v43DroneKeys.down = false; v43DroneDrag.dyaw = 0; v43DroneDrag.dpitch = 0;
  document.body.classList.remove('drone-mode');
  if (elDroneHud) elDroneHud.classList.remove('open');
  if (elDroneMenuVal) elDroneMenuVal.textContent = 'OFF';
  if (restore && state.cameraMode === 'drone') { state.cameraMode = 'chase'; elCamTxt.textContent = CAM_NAMES.chase; snapCamera(); }
  audio.click(420);
  return true;
}
function v43DroneCycleTarget() {
  const targets = [{ id: 'self', label: '내 차량' }];
  const st = mpUI ? mpUI.state() : null;
  if (st && st.peers) for (const p of st.peers) if (p.visible) targets.push({ id: p.id, label: p.name || p.id.slice(0, 6) });
  const i = targets.findIndex((t) => t.id === v43Drone._st.targetKey);
  const n = targets[(i + 1) % targets.length];
  v43Drone.setTarget(n.id, n.label);
  return n.id;
}
function v43DroneHudSync() {
  const inf = v43Drone.info();
  v43DroneHud.alt = inf.alt; v43DroneHud.spd = inf.speed; v43DroneHud.dist = inf.dist; v43DroneHud.mode = inf.mode; v43DroneHud.target = inf.target;
  if (!elDroneHud) return;
  if (elDhAlt) elDhAlt.textContent = inf.alt.toFixed(1) + ' m';
  if (elDhSpd) elDhSpd.textContent = inf.speed.toFixed(1) + ' m/s';
  if (elDhDist) elDhDist.textContent = inf.dist == null ? '—' : inf.dist.toFixed(1) + ' m';
  if (elDhMode) elDhMode.textContent = inf.mode === 'free' ? 'FREE' : inf.mode === 'follow' ? 'FOLLOW' : 'ORBIT';
  if (elDhTarget) elDhTarget.textContent = inf.targetLabel;
  if (elDhModeBtn) elDhModeBtn.textContent = '모드 ' + (inf.mode === 'free' ? 'FREE' : inf.mode === 'follow' ? 'FOLLOW' : 'ORBIT');
}

// ---- 8) multiplayer hooks for car meet state · passenger · leaderboard
function v43MpClient() { try { return (mpUI && mpUI.state().status === 'online') ? mpUI.client : null; } catch (e) { return null; } }
function v43MpSendMeet(force = false) {
  const c = v43MpClient(); if (!c || !c.joined) return false;
  if (!force && state.time - state.meet.lastSend < 0.25) return false;
  state.meet.lastSend = state.time;
  const payload = { spot: state.meet.spotId || null, open: { hood: state.panels.hood ? 1 : 0, trunk: state.panels.trunk ? 1 : 0, doorL: state.panels.doorL ? 1 : 0, doorR: state.panels.doorR ? 1 : 0 }, rev: state.meet.rev ? 1 : 0, antilag: state.meet.antilagT > 0 ? 1 : 0 };
  try { return !!c.sendCarMeet(payload); } catch (e) { return false; }
}
function v43MpSendPassenger(action, target) {
  const c = v43MpClient(); if (!c || !c.joined || !target) return false;
  try { return !!c.sendPassenger(action, target); } catch (e) { return false; }
}
function v43MpSendLeaderboard(boardId, value) {
  const c = v43MpClient(); if (!c || !c.joined) return false;
  try { return !!c.sendLeaderboard(boardId, value, v43CarLabel()); } catch (e) { return false; }
}
function v43OnCarMeet(id, st) {
  if (!id || id === (mpUI && mpUI.state().selfId)) return;
  state.meet.remote[id] = { ...st, at: state.time };
  if (v43MeetUi.open) v43RenderMeetPanel();
}
function v43OnPassenger(msg) {
  if (!msg || !msg.from) return;
  const act = msg.action;
  if (act === 'request') {
    if (!state.passenger.incoming.some((r) => r.from === msg.from)) state.passenger.incoming.push({ from: msg.from, name: msg.name || msg.from.slice(0, 6) });
    toast(`${msg.name || '플레이어'}가 조수석 동승을 요청했습니다 — ≡ → 카밋에서 수락/거절`, 2.4);
    audio.chime();
    v43RenderMeetPanel();
  } else if (act === 'accept') {
    v43PassengerBoard(msg.from, msg.name || msg.from.slice(0, 6));
  } else if (act === 'decline') {
    toast('동승 요청이 거절되었습니다', 1.5);
  } else if (act === 'leave') {
    state.passenger.onboard = state.passenger.onboard.filter((x) => x !== msg.from);
    if (state.passenger.mode === 'remote' && state.passenger.targetId === msg.from) { toast('상대가 하차했습니다', 1.4); v43PassengerExit(); }
    v43RenderMeetPanel();
  }
}
function v43OnLeaderboard(snap) {
  if (snap && typeof snap === 'object' && !Array.isArray(snap)) v43LB.setOnlineSnapshot(snap.boards || snap);
  if (v43BoardUI.open) v43RenderBoard(); v43BoardMenu();
}

// ---- 9) meet / board panel UI (createElement + textContent only — no innerHTML)
function v43ClosePanelsExcept(which) {
  if (which !== 'meet' && elMeetPanel) { elMeetPanel.classList.remove('open'); v43MeetUi.open = false; }
  if (which !== 'board' && elBoardPanel) { elBoardPanel.classList.remove('open'); v43BoardUI.open = false; }
  for (const id of ['physPanel', 'mpPanel', 'fuelPanel', 'liveryPanel', 'bayPanel', 'propPanel', 'charPanel', 'garagePanel', 'shopPanel', 'jobsPanel', 'stampsPanel', 'pursuitPanel', 'marketPanel', 'audioPanel', 'restPanel', 'seasonPanel', 'showroomPanel', 'windingPanel', 'crewPanel', 'campPanel', 'v47PlatePanel', 'v47EventPanel', 'v47PartyPanel', 'v48AssetPanel', 'v48BoardPanel', 'v49OwnPanel']) { const p = $(id); if (p) p.classList.remove('open'); }
  if (typeof v48State !== 'undefined' && v48State.panels) { const cur48 = String(which || '').startsWith('v48-') ? String(which).slice(4) : ''; for (const k of ['asset', 'board']) if (k !== cur48) v48State.panels[k] = false; }
  if (typeof v49State !== 'undefined' && v49State.panels) { const cur49 = String(which || '').startsWith('v49-') ? String(which).slice(4) : ''; if (cur49 !== 'own') v49State.panels.own = false; }
  if (typeof v47State !== 'undefined' && v47State.panels) { const cur47 = String(which || '').startsWith('v47-') ? String(which).slice(4) : ''; for (const k of ['plate', 'event', 'party']) if (k !== cur47) v47State.panels[k] = false; }
  if (v44 && v44.panels) { if (which !== 'pursuit') v44.panels.pursuit = false; if (which !== 'market') v44.panels.market = false; if (which !== 'audio') v44.panels.audio = false; if (which !== 'rest') v44.panels.rest = false; }
  if (v45) { const cur = String(which || '').startsWith('v45-') ? String(which).slice(4) : ''; for (const k of Object.keys(v45.panels)) if (k !== cur) v45.panels[k] = false; }
}
function v43OpenMeet() { if (!elMeetPanel) return; setMenuOpen(false); v43ClosePanelsExcept('meet'); elMeetPanel.classList.add('open'); v43MeetUi.open = true; v43RenderMeetPanel(); audio.click(520); }
function v43CloseMeet() { if (elMeetPanel) elMeetPanel.classList.remove('open'); v43MeetUi.open = false; }
function v43MeetHudSync() {
  const set = (id, on) => { const b = $(id); if (b) b.classList.toggle('on', !!on); };
  set('mhHood', state.panels.hood); set('mhTrunk', state.panels.trunk); set('mhDoorL', state.panels.doorL); set('mhDoorR', state.panels.doorR);
  set('mhRev', state.meet.rev); set('mhPax', state.passenger.mode === 'solo');
  if (elMeetHudInfo) elMeetHudInfo.textContent = state.meet.active ? `부스트 ${v43Bov.stats().boost.toFixed(2)} · BOV ${v43Bov.stats().bov} · 팝콘 ${v43Bov.stats().pops}` : '—';
}
function v43Kv(box, k, v, cls) { box.appendChild(v43El('span', null, k)); box.appendChild(v43El('b', cls || null, v)); }
function v43RenderMeetPanel() {
  if (!elMeetBody) return;
  v43Clear(elMeetBody);
  const near = v43NearestSpot();
  if (elMeetStatus) {
    elMeetStatus.dataset.state = state.meet.active ? 'on' : 'off';
    elMeetStatus.textContent = state.meet.active ? ('진행 중 · ' + ((V43_SPOTS.find((s) => s.id === state.meet.spotId) || {}).name || '')) : (state.meet.near ? '스팟 근접' : '대기');
  }
  // --- spots
  { const sec = v43El('div', 'v4-sec'); const h = v43El('div', 'v4-h'); h.appendChild(v43El('b', null, 'CAR MEET SPOTS')); h.appendChild(v43El('span', null, '도심 광장 · 해안 주차장 · 인제 패독')); sec.appendChild(h);
    for (const sp of V43_SPOTS) {
      const c = v43Spot3D[sp.id]; const f = track.sample(state.s, frame);
      const d = Math.hypot(c.x - (f.px + f.rx * state.lat), c.z - (f.pz + f.rz * state.lat));
      const row = v43El('div', 'mp-row' + (state.meet.spotId === sp.id ? ' me' : ''));
      row.appendChild(v43El('b', null, `${sp.name} · ${sp.en}`));
      const right = v43El('span', null, `${sp.inje ? '인제 서킷' : '본 월드'} · ${Math.round(d)} m`); row.appendChild(right);
      sec.appendChild(row);
      const btns = v43El('div', 'v4-row');
      const go = v43El('button', 'v4-chip', sp.inje ? '인제 패독으로 이동' : '이동');
      go.addEventListener('click', (e) => { e.stopPropagation(); if (sp.inje) { if (!inje.active) v420EnterInje(); state.s = sp.s; state.lat = sp.lat; state.latVel = 0; state.speed = 0; state.prevS = state.s; snapCamera(); } else { v45ExitAnyCourse(); teleportS(sp.s); state.lat = sp.lat; snapCamera(); } toast(`${sp.name}으로 이동 — 카밋 입장 버튼을 누르세요`, 1.6); v43RenderMeetPanel(); });
      const enter = v43El('button', 'v4-btn', state.meet.active && state.meet.spotId === sp.id ? '카밋 종료' : '카밋 입장');
      enter.addEventListener('click', (e) => { e.stopPropagation(); if (state.meet.active && state.meet.spotId === sp.id) v43ExitMeet('종료'); else v43EnterMeet(sp.id); v43RenderMeetPanel(); });
      btns.appendChild(go); btns.appendChild(enter); sec.appendChild(btns);
    }
    sec.appendChild(v43El('div', 'v4-sub', near ? `가장 가까운 스팟: ${near.spot.name} (${Math.round(near.dist)} m)` : '스팟 없음'));
    elMeetBody.appendChild(sec); }
  // --- body panels
  { const sec = v43El('div', 'v4-sec'); const h = v43El('div', 'v4-h'); h.appendChild(v43El('b', null, 'BODY PANELS')); h.appendChild(v43El('span', null, '본넷 · 트렁크 · 도어 개폐')); sec.appendChild(h);
    const row = v43El('div', 'v4-row');
    for (const [k, label] of [['hood', '본넷'], ['trunk', '트렁크'], ['doorL', '도어 좌'], ['doorR', '도어 우']]) {
      const P = v43Panels[k];
      const b = v43El('button', 'v4-chip' + (state.panels[k] ? ' on' : ''), `${label} ${state.panels[k] ? 'ON' : 'OFF'}`);
      b.dataset.panel = k;
      b.addEventListener('click', (e) => { e.stopPropagation(); v43TogglePanel(k); });
      row.appendChild(b);
      sec.appendChild(v43El('div', 'v4-sub', `${label}: ${P ? (P.kind === 'node' ? '모델 실제 파트 피벗 (' + (P.nodeName || '') + ')' : '키네마틱 오버레이 리드 (GLB 분리 파트 없음)') : '없음'}`));
    }
    sec.appendChild(row);
    elMeetBody.appendChild(sec); }
  // --- exhaust showcase + BOV
  { const sec = v43El('div', 'v4-sec'); const h = v43El('div', 'v4-h'); h.appendChild(v43El('b', null, 'EXHAUST SHOWCASE')); h.appendChild(v43El('span', null, '레브 매칭 · 안티랙 · BOV')); sec.appendChild(h);
    const row = v43El('div', 'v4-row');
    const revB = v43El('button', 'v4-chip' + (state.meet.rev ? ' on' : ''), state.meet.rev ? '레브 ON' : '레브 ON (쇼케이스)');
    revB.addEventListener('click', (e) => { e.stopPropagation(); v43SetMeetRev(!state.meet.rev); });
    const alB = v43El('button', 'v4-btn', '안티랙 팝콘 뱅');
    alB.addEventListener('click', (e) => { e.stopPropagation(); v43MeetAntilag(); });
    row.appendChild(revB); row.appendChild(alB); sec.appendChild(row);
    const bs = v43Bov.stats(); const prof = getAudioProfile(state.carId);
    const kv = v43El('div', 'v4-kv');
    v43Kv(kv, '오디오 프로파일', `${prof.name} (${bovClassFor(prof.profileId)})`);
    v43Kv(kv, '부스트 압력', `${bs.boost.toFixed(2)} / 1.00 (피크 ${bs.peakBoost.toFixed(2)})`);
    v43Kv(kv, 'BOV / 팝콘', `${bs.bov}회 / ${bs.pops}회 · 화염 ${bs.flames}`);
    v43Kv(kv, '트리거 기준', `${BOV_LIFT_RPM} rpm+ 가속 후 스로틀 오프·변속`);
    v43Kv(kv, '액티브 노드', `${bs.active} (누수 ${bs.leaks})`);
    sec.appendChild(kv);
    sec.appendChild(v43El('div', 'v4-sub', prof.profileId === 'ev_whine' ? '전기차 — BOV·팝콘 무음(모터 사운드만).' : '튜닝(배기 sport/track 또는 엔진 스테이지)이면 스로틀 오프 시 안티랙 팝콘＋백파이어 화염이 추가로 터집니다.'));
    elMeetBody.appendChild(sec); }
  // --- passenger
  { const sec = v43El('div', 'v4-sec'); const h = v43El('div', 'v4-h'); h.appendChild(v43El('b', null, 'PASSENGER — 조수석 동승')); h.appendChild(v43El('span', null, 'FSD 오토 · 멀티 요청/수락')); sec.appendChild(h);
    const row = v43El('div', 'v4-row');
    const sB = v43El('button', 'v4-chip' + (state.passenger.mode === 'solo' ? ' on' : ''), state.passenger.mode === 'solo' ? '조수석 체험 종료' : '조수석 체험 (FSD 오토)');
    sB.addEventListener('click', (e) => { e.stopPropagation(); v43PassengerSolo(); });
    row.appendChild(sB); sec.appendChild(row);
    const kv = v43El('div', 'v4-kv');
    v43Kv(kv, '현재', state.passenger.mode === 'solo' ? '조수석 (FSD 오토 드라이브)' : state.passenger.mode === 'remote' ? `다른 플레이어 차량 조수석 (${state.passenger.targetName || state.passenger.targetId || ''})` : '운전석 (직접 운전)');
    v43Kv(kv, '체험 횟수', `${state.passenger.boardings}회 · 요청 송신 ${state.passenger.requests}회`);
    sec.appendChild(kv);
    const st = mpUI ? mpUI.state() : null;
    if (st && st.status === 'online' && st.peers && st.peers.length) {
      sec.appendChild(v43El('div', 'v4-sub', '온라인 플레이어 차량 — 동승 요청'));
      for (const p of st.peers) {
        const row2 = v43El('div', 'mp-row'); row2.appendChild(v43El('b', null, `${p.name || p.id.slice(0, 6)} · ${p.carId || ''}`));
        const rb = v43El('button', 'v4-chip', '동승 요청'); rb.addEventListener('click', (e) => { e.stopPropagation(); v43PassengerRequest(p.id); });
        row2.appendChild(rb); sec.appendChild(row2);
      }
    } else sec.appendChild(v43El('div', 'v4-sub', '온라인 방에 연결된 플레이어가 없습니다 — 솔로에서는 위 “조수석 체험 (FSD 오토)”로 조수석 시점을 체험할 수 있습니다.'));
    if (state.passenger.incoming.length) {
      sec.appendChild(v43El('div', 'v4-sub', '받은 동승 요청'));
      for (const r of state.passenger.incoming) {
        const row3 = v43El('div', 'mp-row'); row3.appendChild(v43El('b', null, r.name || r.from.slice(0, 6)));
        const ok = v43El('button', 'v4-chip', '수락'); ok.addEventListener('click', (e) => { e.stopPropagation(); v43PassengerAccept(r.from); });
        const no = v43El('button', 'v4-chip', '거절'); no.addEventListener('click', (e) => { e.stopPropagation(); v43PassengerDecline(r.from); });
        row3.appendChild(ok); row3.appendChild(no); sec.appendChild(row3);
      }
    }
    elMeetBody.appendChild(sec); }
  // --- multiplayer meet state
  { const sec = v43El('div', 'v4-sec'); const h = v43El('div', 'v4-h'); h.appendChild(v43El('b', null, 'MULTIPLAYER · car_meet_state')); h.appendChild(v43El('span', null, '개폐 · 배기 트리거 · 동승 요청 동기화')); sec.appendChild(h);
    const st = mpUI ? mpUI.state() : null;
    const online = !!(st && st.status === 'online');
    sec.appendChild(v43El('div', 'v4-sub', online ? '온라인 — 카밋 상태(개폐/레브/안티랙/동승)가 같은 방 플레이어에게 car_meet_state 로 전송됩니다.' : '오프라인 — 서버 미연결 시 로컬로만 동작합니다. 멀티플레이에 연결하면 car_meet_state · passenger · leaderboard 프로토콜로 동기화됩니다.'));
    const rem = Object.entries(state.meet.remote || {});
    if (!rem.length) sec.appendChild(v43El('div', 'v4-sub', '수신된 원격 카밋 상태 없음'));
    for (const [id, r] of rem) {
      const o = r.open || {};
      sec.appendChild(v43El('div', 'mp-row', `${id.slice(0, 8)} · 개폐 ${o.hood ? '본넷 ' : ''}${o.trunk ? '트렁크 ' : ''}${o.doorL ? '도어L ' : ''}${o.doorR ? '도어R ' : ''}${r.rev ? '· 레브 ' : ''}${r.antilag ? '· 안티랙' : ''}`.trim()));
    }
    elMeetBody.appendChild(sec); }
  v43MeetHudSync();
}

// ---- 10) V4.3 per-frame hook (called from step())
const v43Rt = { topBest: 0, hudT: 0, panelSyncT: 0 };
function v43DroneTick(dt) {
  const inp = { fwd: keys.up, back: keys.down, left: keys.left, right: keys.right, up: v43DroneKeys.up, down: v43DroneKeys.down, dyaw: v43DroneDrag.dyaw, dpitch: v43DroneDrag.dpitch, orbitDir: keys.right ? 1 : keys.left ? -1 : 1 };
  v43DroneDrag.dyaw = 0; v43DroneDrag.dpitch = 0;
  v43Drone.update(dt, inp, v43DroneTargetPose());
  return v43Drone._st;
}
function v43Step(dt, f) {
  // (a) panels animation
  let panelsMoving = false;
  for (const k of ['hood', 'trunk', 'doorL', 'doorR']) {
    const tgt = state.panels[k] ? 1 : 0;
    if (v43PanelAnim[k] !== tgt) { v43PanelAnim[k] += (tgt - v43PanelAnim[k]) * Math.min(1, dt * 6.5); if (Math.abs(tgt - v43PanelAnim[k]) < 0.003) v43PanelAnim[k] = tgt; panelsMoving = true; }
    v43ApplyPanel(k, v43PanelAnim[k]);
  }
  // (b) meet proximity / prompt / lights
  if (state.appMode === 'drive' && state.mode === 'playing') {
    const near = inje.active || state.biome !== undefined ? v43NearestSpot() : null;
    state.meet.near = near && near.dist <= near.spot.radius + 6 ? near.spot.id : null;
    if (elMeetPrompt) { const show = !!state.meet.near && !state.meet.active; elMeetPrompt.classList.toggle('open', show); if (show) elMeetPrompt.textContent = `카밋 입장 — ${near.spot.name}`; }
    if (state.meet.active) {
      const c = v43Spot3D[state.meet.spotId];
      if (c) {
        const cx = f.px + f.rx * state.lat, cz = f.pz + f.rz * state.lat;
        const d = Math.hypot(c.x - cx, c.z - cz);
        if (d > 95) v43ExitMeet('스팟 이탈');
      }
      if (state.meet.antilagT > 0) state.meet.antilagT = Math.max(0, state.meet.antilagT - dt);
      const c3 = v43Spot3D[state.meet.spotId];
      if (c3) { const pulse = 0.5 + 0.5 * Math.sin(state.time * 3.2); c3.light.intensity = 40 + pulse * 28; c3.acc.emissiveIntensity = 1.0 + pulse * 0.7; c3.beamMat.opacity = 0.07 + pulse * 0.05; }
      v43MpSendMeet(false);
    }
    // (c) meet rev showcase → engine voice rpm/throttle override (real sound + pops on the drop)
    if (state.meet.active && state.meet.rev) {
      state.meet.revPhase += dt * 1.55;
      const ph = 0.5 - 0.5 * Math.cos(state.meet.revPhase);
      const revRpm = 0.30 + 0.68 * ph; const prev = state.meet.prevRevRpm;
      if (prev > 0.80 && revRpm <= 0.80) { try { playPopSound(0.95); } catch (e) { /* */ } if (FX.particles) emitFlames(0.10); }
      state.meet.revRpm = state.meet.revRpm + (revRpm - state.meet.revRpm) * Math.min(1, dt * 18); state.meet.prevRevRpm = revRpm;
      // throttle blips wide open down to 55 % of the rev sweep, then snaps shut → the BOV / anti-lag hear a real lift at ~5,500 rpm
      state.rpm = Math.max(state.rpm, state.meet.revRpm); state.throttle = Math.max(state.throttle, ph > 0.55 ? 1 : 0);
    }
    // (d) 30 km top speed leaderboard record (real driving)
    const kmh = Math.abs(state.speed) * 3.6;
    if (kmh > state.topSpeedKmh) state.topSpeedKmh = kmh;
    if (kmh >= 25 && kmh > v43Rt.topBest + 0.9) {
      v43Rt.topBest = kmh;
      const cur = v43LB.list('top_speed'); const best = cur.length ? Math.max(...cur.map((r) => r.value)) : 0;
      if (kmh > best) v43LB.submit('top_speed', Math.round(kmh * 10) / 10, { ...v43CarLabel(), name: '내 기록' });
    }
  }
  // (e) drone HUD (the flight itself runs in v43DroneTick right before updateCamera so the camera matches the drone)
  if (state.droneOn) {
    v43Rt.hudT += dt; if (v43Rt.hudT > 0.1) { v43Rt.hudT = 0; v43DroneHudSync(); }
  }
  // (f) meet HUD counters (throttled)
  if (state.meet.active) { v43Rt.panelSyncT += dt; if (v43Rt.panelSyncT > 0.2) { v43Rt.panelSyncT = 0; v43MeetHudSync(); } }
  // (f2) online leaderboard presence (throttled 0.5 s): online rows only exist while the room is connected
  v43Rt.onlT = (v43Rt.onlT || 0) + dt;
  if (v43Rt.onlT > 0.5) { v43Rt.onlT = 0; const on = !!(mpUI && mpUI.state().status === 'online'); if (on !== v43LB.state().onlineActive) { v43LB.setOnlineActive(on); v43BoardMenu(); if (v43BoardUI.open) v43RenderBoard(); } }
  // (g) remote passengers on my car
  if (state.passenger.onboard.length) { /* host keeps list; remote seat riders are shown in the panel */ }
  return panelsMoving;
}

// ---- 11) V4.3 UI wiring
if (elMeetBtn) elMeetBtn.addEventListener('click', (e) => { e.stopPropagation(); v43OpenMeet(); });
if (elMeetClose) elMeetClose.addEventListener('click', (e) => { e.stopPropagation(); v43CloseMeet(); });
if (elBoardBtn) elBoardBtn.addEventListener('click', (e) => { e.stopPropagation(); v43OpenBoard(); });
if (elBoardClose) elBoardClose.addEventListener('click', (e) => { e.stopPropagation(); v43CloseBoard(); });
if (elDroneBtn) elDroneBtn.addEventListener('click', (e) => { e.stopPropagation(); setMenuOpen(false); if (state.cameraMode === 'drone') droneExit(); else droneEnter(); });
if (elMeetPrompt) elMeetPrompt.addEventListener('click', (e) => { e.stopPropagation(); if (state.meet.near) v43EnterMeet(state.meet.near); });
for (const [id, k] of [['mhHood', 'hood'], ['mhTrunk', 'trunk'], ['mhDoorL', 'doorL'], ['mhDoorR', 'doorR']]) { const b = $(id); if (b) b.addEventListener('click', (e) => { e.stopPropagation(); v43TogglePanel(k); }); }
{ const b = $('mhRev'); if (b) b.addEventListener('click', (e) => { e.stopPropagation(); v43SetMeetRev(!state.meet.rev); }); }
{ const b = $('mhAntilag'); if (b) b.addEventListener('click', (e) => { e.stopPropagation(); v43MeetAntilag(); }); }
{ const b = $('mhPax'); if (b) b.addEventListener('click', (e) => { e.stopPropagation(); v43PassengerSolo(); }); }
{ const b = $('mhExit'); if (b) b.addEventListener('click', (e) => { e.stopPropagation(); v43ExitMeet('종료'); }); }
if (elPaxExit) elPaxExit.addEventListener('click', (e) => { e.stopPropagation(); v43PassengerExit(); });
if (elDhModeBtn) elDhModeBtn.addEventListener('click', (e) => { e.stopPropagation(); v43Drone.cycleMode(); v43DroneHudSync(); });
if (elDhTargetBtn) elDhTargetBtn.addEventListener('click', (e) => { e.stopPropagation(); v43DroneCycleTarget(); v43DroneHudSync(); });
if (elDhExit) elDhExit.addEventListener('click', (e) => { e.stopPropagation(); droneExit(); });
if (elDhUp) { const on = (e) => { e.preventDefault(); e.stopPropagation(); v43DroneKeys.up = true; }; const off = () => { v43DroneKeys.up = false; };
  elDhUp.addEventListener('pointerdown', on); elDhUp.addEventListener('pointerup', off); elDhUp.addEventListener('pointercancel', off); elDhUp.addEventListener('pointerleave', off); }
if (elDhDown) { const on = (e) => { e.preventDefault(); e.stopPropagation(); v43DroneKeys.down = true; }; const off = () => { v43DroneKeys.down = false; };
  elDhDown.addEventListener('pointerdown', on); elDhDown.addEventListener('pointerup', off); elDhDown.addEventListener('pointercancel', off); elDhDown.addEventListener('pointerleave', off); }
v43BoardMenu();
v43MeetLightSync();

// ==================================================================================================
// V4.4 — 멀티 경찰 vs 도주 추격전 · 유저 간 중고차 거래소 · 차 안 오디오 리듬 싱크 · 새벽 휴게소 먹거리·포토스팟
// ==================================================================================================
const v44El = v43El;
const v44Clear = v43Clear;
const v44Panels = { pursuit: false, market: false, audio: false, rest: false };
const v44Rt = { hudT: 0, restT: 0, marketT: 0, netT: 0, panelT: 0, audioLiveT: 0, evenT: 0 };
const V44_SHORT = { lofi_night: '로파이', synthwave: '신스웨이브', ambient_drive: '앰비언트' };
let v44PhotoLast = null;

// ---- 1) pursuit system · siren · 3D checkpoints · solo AI patrol / AI runner ----------------------------
const v44Pursuit = createPursuitSystem({});
const v44Siren = createPursuitSiren({ audio, level: V44_PURSUIT.SIREN_LEVEL });
const v44P = {
  role: 'civilian', patrol: { active: false, s: 0, lat: 0, v: 0, frozen: false, group: null, redM: null, blueM: null, redS: null, blueS: null, light: null },
  runner: { active: false, s: 0, lat: 0, v: 0, frozen: false, group: null, light: null, heat: 2 },
  checkpoints: [], prevS: 0, nearCp: null, lastDist: null, barrierCd: 0,
  lastCheckpoint: null, lastBust: null, lastEscape: null, lastRoleSwitch: 0,
  online: { roles: {}, states: {}, lastStateSend: -9, busts: 0, checkpoints: 0 },
};

function v44NowStr(ts = Date.now()) {
  try { const d = new Date(ts); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; } catch (e) { return ''; }
}
function v44MakeLabelSprite(text, color = '#ffd08a') {
  try {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
    x.fillStyle = 'rgba(8,10,14,0.78)'; x.fillRect(0, 8, 256, 48);
    x.strokeStyle = color; x.lineWidth = 2; x.strokeRect(1, 9, 254, 46);
    x.fillStyle = '#F1EFEA'; x.font = '700 26px "Noto Sans KR", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(String(text || '').slice(0, 14), 128, 33);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    sp.scale.set(2.6, 0.65, 1); sp.position.set(0, 2.25, 0);
    return sp;
  } catch (e) { return null; }
}
function v44MakeSignTexture(title, sub, accent = '#E3C98E', lines = null) {
  try {
    const c = document.createElement('canvas'); c.width = 512; c.height = 160; const x = c.getContext('2d');
    x.fillStyle = '#0d1016'; x.fillRect(0, 0, 512, 160);
    x.strokeStyle = accent; x.lineWidth = 4; x.strokeRect(6, 6, 500, 148);
    x.fillStyle = accent; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (lines) {
      x.font = '800 34px "Noto Sans KR", system-ui, sans-serif'; x.fillText(title, 256, 36);
      x.fillStyle = '#F1EFEA'; x.font = '600 24px "Noto Sans KR", system-ui, sans-serif';
      for (let i = 0; i < lines.length; i += 1) x.fillText(lines[i], 256, 76 + i * 30);
    } else {
      x.font = '800 46px "Inter", system-ui, sans-serif'; x.fillText(title, 256, 62);
      x.fillStyle = '#F1EFEA'; x.font = '600 24px "Noto Sans KR", system-ui, sans-serif'; x.fillText(sub || '', 256, 114);
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  } catch (e) { return null; }
}

function v44TeleportS(s) {
  state.s = ((s % L) + L) % L; state.lat = 0; state.latVel = 0; v422ResetState(vd); state.prevS = state.s; v44P.prevS = state.s;
  if (!altWorld()) { world.update(state.s, true); props.update(state.s); const tf = track.sample(state.s, {}); w30Recenter(tf.px, tf.pz); }
  clearSkids(); snapCamera();
}
function v44BuildCheckpoints() {
  const coneGeo = new THREE.ConeGeometry(0.22, 0.52, 12);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xff6b1a, roughness: 0.55, emissive: 0x3a1400, emissiveIntensity: 0.5 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.5, emissive: 0x333333, emissiveIntensity: 0.2 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.55, metalness: 0.5 });
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0xf1ede2, roughness: 0.4, metalness: 0.2, emissive: 0x302a1e, emissiveIntensity: 0.2 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xd9503f, roughness: 0.45 });
  const spikeMat = new THREE.MeshStandardMaterial({ color: 0x8a8f98, roughness: 0.3, metalness: 0.85 });
  for (const def of V44_CHECKPOINT_DEFS) {
    const f = mainTrack.sample(def.s, {});
    const g = new THREE.Group(); g.name = 'v44_checkpoint_' + def.id;
    g.position.set(f.px, 0.02, f.pz); g.rotation.y = f.yaw;
    // cones funnel the open lane (lat −0.15 … 3.15) — a slalom the driver can thread slowly
    const conePos = [[-0.15, -0.5], [-0.15, 0.6], [1.0, -0.5], [1.0, 0.6], [2.1, -0.5], [2.1, 0.6], [3.15, -0.5], [3.15, 0.6], [-5.35, 0], [5.7, 0]];
    for (const [x, z] of conePos) { const c = new THREE.Mesh(coneGeo, coneMat); c.position.set(x, 0.27, z); g.add(c); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.09, 10), bandMat); b.position.set(x, 0.30, z); g.add(b); }
    // barrier arm across the left lane (lat −5.25 … −0.5), hinged on the outer post
    const armPivot = new THREE.Group(); armPivot.position.set(-5.25, 1.02, 0); g.add(armPivot);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(4.75, 0.16, 0.09), barrierMat); arm.position.set(2.38, 0, 0); armPivot.add(arm);
    for (let i = 0; i < 3; i += 1) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.168, 0.105), stripeMat); st.position.set(0.9 + i * 1.4, 0, 0); armPivot.add(st); }
    for (const px of [-5.25, -0.5]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.25, 0.18), darkMat); post.position.set(px, 0.62, 0); g.add(post); }
    // spike strip / slow zone across lat 3.2 … 5.6
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.05, 0.34), spikeMat); strip.position.set(4.4, 0.035, 0); g.add(strip);
    for (let i = 0; i < 8; i += 1) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.13, 6), spikeMat); sp.position.set(3.4 + i * 0.28, 0.12, 0); g.add(sp); }
    // siren pole — red/blue strobe lamps + glow + point light
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 4.2, 10), darkMat); pole.position.set(5.95, 2.1, 0.8); g.add(pole);
    const redM = new THREE.MeshBasicMaterial({ color: 0x3a0806, toneMapped: false });
    const blueM = new THREE.MeshBasicMaterial({ color: 0x06123a, toneMapped: false });
    const redL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.34), redM); redL.position.set(5.62, 4.25, 0.8); g.add(redL);
    const blueL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.34), blueM); blueL.position.set(6.28, 4.25, 0.8); g.add(blueL);
    const mkS = (hex) => { const m = new THREE.SpriteMaterial({ map: policeGlowTex, color: hex, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); const sp = new THREE.Sprite(m); sp.scale.set(2.4, 2.4, 1); return sp; };
    const redS = mkS(0xff2a1a); redS.position.set(5.62, 4.35, 0.8); g.add(redS);
    const blueS = mkS(0x2a5cff); blueS.position.set(6.28, 4.35, 0.8); g.add(blueS);
    const light = new THREE.PointLight(0xff2a1a, 0, 26, 1.7); light.position.set(5.95, 4.6, 0.8); g.add(light);
    // sign board + two posts + warm flood light
    const signTex = v44MakeSignTexture('CHECKPOINT', `${def.name} · 45 km/h`);
    if (signTex) { const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.06), new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false, side: THREE.DoubleSide })); sign.position.set(-2.85, 2.7, 0.02); g.add(sign); }
    for (const sx of [-4.35, -1.35]) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.4, 0.12), darkMat); sp.position.set(sx, 1.2, 0.06); g.add(sp); }
    const flood = new THREE.PointLight(0xffd9a0, 16, 22, 1.8); flood.position.set(-2.8, 3.4, 0.6); g.add(flood);
    worldContent.add(g);
    v44P.checkpoints.push({ def, group: g, armPivot, redM, blueM, redS, blueS, light, x: f.px, z: f.pz, hitCd: 0, spikeCd: 0, armHitT: 0 });
  }
}

function v44EnsurePatrolMesh() {
  if (v44P.patrol.group) return;
  const g = mpMakeRemoteCar('sedan', 70); g.name = 'v44_ai_patrol';
  const bb = new THREE.Box3().setFromObject(g); const topY = bb.max.y;
  const barG = new THREE.Group(); barG.position.set(0, topY + 0.05, 0); g.add(barG);
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.07, 0.28), new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.6 })); barG.add(base);
  const redM = new THREE.MeshBasicMaterial({ color: 0x3a0806, toneMapped: false });
  const blueM = new THREE.MeshBasicMaterial({ color: 0x06123a, toneMapped: false });
  const redL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.13, 0.24), redM); redL.position.x = -0.29; barG.add(redL);
  const blueL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.13, 0.24), blueM); blueL.position.x = 0.29; barG.add(blueL);
  const mkS = (hex) => { const m = new THREE.SpriteMaterial({ map: policeGlowTex, color: hex, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); const sp = new THREE.Sprite(m); sp.scale.set(1.5, 1.5, 1); return sp; };
  const redS = mkS(0xff2a1a); redS.position.set(-0.29, 0.08, 0); barG.add(redS);
  const blueS = mkS(0x2a5cff); blueS.position.set(0.29, 0.08, 0); blueS.material.opacity = 0.08; barG.add(blueS);
  const light = new THREE.PointLight(0xff2a1a, 0, 22, 1.8); light.position.set(0, topY + 0.4, 0); g.add(light);
  const label = v44MakeLabelSprite('AI 순찰차', '#ffd08a'); if (label) g.add(label);
  g.visible = false; worldContent.add(g);
  Object.assign(v44P.patrol, { group: g, redM, blueM, redS, blueS, light });
}
function v44EnsureRunnerMesh() {
  if (v44P.runner.group) return;
  const g = mpMakeRemoteCar('sport', 71); g.name = 'v44_ai_runner';
  const beacon = new THREE.PointLight(0xff3b30, 0, 16, 1.9); beacon.position.set(0, 1.5, 0); g.add(beacon);
  const label = v44MakeLabelSprite('AI 도주차', '#ff7a5a'); if (label) g.add(label);
  g.visible = false; worldContent.add(g);
  Object.assign(v44P.runner, { group: g, light: beacon });
}
function v44SpawnPatrol(opts = {}) {
  v44EnsurePatrolMesh(); const p = v44P.patrol;
  p.active = true; p.frozen = !!opts.frozen;
  p.s = opts.s != null ? ((opts.s % L) + L) % L : ((state.s - (opts.gap ?? 55) + L) % L);
  p.lat = opts.lat != null ? opts.lat : clamp(state.lat, -4.5, 4.5);
  p.v = opts.v != null ? opts.v : Math.max(18, Math.abs(state.speed) + 6);
  p.group.visible = true;
  return p;
}
function v44StopPatrol() { const p = v44P.patrol; p.active = false; p.frozen = false; if (p.group) p.group.visible = false; v44Siren.setOn(false); }
function v44SpawnAiRunner(opts = {}) {
  if (v44P.role !== 'patrol') return { ok: false, reason: 'not_patrol' };
  v44EnsureRunnerMesh(); const r = v44P.runner;
  r.active = true; r.frozen = !!opts.frozen;
  r.s = opts.s != null ? ((opts.s % L) + L) % L : ((state.s + (opts.gap ?? 130)) % L);
  r.lat = opts.lat != null ? opts.lat : 1.2;
  r.v = opts.v != null ? opts.v : 24;
  r.heat = opts.heat ?? 2;
  v44Pursuit.setHeat(r.heat);
  r.group.visible = true;
  toast('AI 도주차 출동 — 16 m 이내로 접근해 4초 유지하면 체포', 1.8);
  v44HudSync(true);
  return { ok: true, s: r.s, v: r.v, heat: r.heat };
}
function v44StopRunner() { const r = v44P.runner; r.active = false; r.frozen = false; if (r.group) r.group.visible = false; }

const v44FrameA = {}, v44FrameB = {};
function v44TrackDist(sA, latA, sB, latB) {
  const a = mainTrack.sample(sA, v44FrameA); const ax = a.px + a.rx * latA, az = a.pz + a.rz * latA;
  const b = mainTrack.sample(sB, v44FrameB); const bx = b.px + b.rx * latB, bz = b.pz + b.rz * latB;
  return Math.hypot(ax - bx, az - bz);
}
function v44UpdatePatrolMesh(dt) {
  const p = v44P.patrol; if (!p.group) return null;
  if (!p.frozen) {
    const targetV = clamp(Math.abs(state.speed) + 12, 24, 60);
    p.v += (targetV - p.v) * Math.min(1, dt * 0.8);
    p.s = (p.s + p.v * dt) % L; if (p.s < 0) p.s += L;
    p.lat += (clamp(state.lat, -5.2, 5.2) - p.lat) * Math.min(1, dt * 1.8);
  }
  const pf = mainTrack.sample(p.s, frameT);
  p.group.position.set(pf.px + pf.rx * p.lat, 0.02, pf.pz + pf.rz * p.lat);
  p.group.rotation.y = pf.yaw;
  const ph = (state.time * 6.5) % 2, onRed = ph < 1, lvl = 0.55 + 0.45 * Math.sin(state.time * 22);
  p.redM.color.setHex(onRed ? 0xff2a1a : 0x3a0806); p.blueM.color.setHex(onRed ? 0x06123a : 0x2a5cff);
  p.redS.material.opacity = onRed ? lvl : 0.08; p.blueS.material.opacity = onRed ? 0.08 : lvl;
  p.light.color.setHex(onRed ? 0xff2a1a : 0x2a5cff); p.light.intensity = 8 * lvl;
  return v44TrackDist(p.s, p.lat, state.s, state.lat);
}
function v44UpdateRunnerMesh(dt) {
  const r = v44P.runner; if (!r.group) return null;
  let dist = v44TrackDist(r.s, r.lat, state.s, state.lat);
  if (!r.frozen) {
    // boxed in (patrol within 18 m): the runner panics and slows down; otherwise flees at 24 m/s
    const want = dist < 18 ? 5 : 24;
    r.v += (want - r.v) * Math.min(1, dt * (dist < 18 ? 1.2 : 0.7));
    r.s = (r.s + r.v * dt) % L; if (r.s < 0) r.s += L;
    r.lat = clamp(1.2 + Math.sin(state.time * 0.7) * 0.8, -4.5, 4.5);
  }
  const rf = mainTrack.sample(r.s, frameT);
  r.group.position.set(rf.px + rf.rx * r.lat, 0.02, rf.pz + rf.rz * r.lat);
  r.group.rotation.y = rf.yaw;
  r.light.intensity = 4 + 4 * Math.abs(Math.sin(state.time * 5.5));
  dist = v44TrackDist(r.s, r.lat, state.s, state.lat);
  return dist;
}
function v44PatrolInfo() { const p = v44P.patrol; return { active: p.active, s: Math.round(p.s), lat: +p.lat.toFixed(2), v: +p.v.toFixed(1), frozen: p.frozen, visible: !!(p.group && p.group.visible) }; }
function v44RunnerInfo() { const r = v44P.runner; return { active: r.active, s: Math.round(r.s), lat: +r.lat.toFixed(2), v: +r.v.toFixed(1), frozen: r.frozen, visible: !!(r.group && r.group.visible), heat: r.heat }; }

function v44HandlePursuitEvent(ev) {
  if (!ev) return;
  v44Pursuit._st.events.length;   // drained by caller
  v44Rt.evenT = 1;
  if (ev.type === 'heat') {
    toast(`수배도 ${ev.heat}성 — ${ev.reason || '경찰 주의'}`, 1.8); audio.click(240);
    if (v44P.role === 'civilian' && !v44P.patrol.active && !altWorld()) v44SpawnPatrol();
    if (ev.heat >= 1) v44MpSendPursuitState();
  } else if (ev.type === 'busted') {
    if (ev.role === 'civilian') {
      const paid = Math.min(save.coins || 0, ev.fine || 0);
      if (paid > 0) spendCoins(save, paid);
      persist(); refreshWalletUI();
      v44P.lastBust = { role: 'civilian', heatBefore: ev.heatBefore, fine: ev.fine, paid, at: state.time };
      toast(`검거! 벌금 ${fmtNum(paid)}코인 납부 — 수배 해제`, 2.2); audio.click(200);
    } else {
      gainCoins(ev.reward || 0, 'bonus');
      v44P.lastBust = { role: 'patrol', heatBefore: ev.heatBefore, reward: ev.reward, at: state.time };
      toast(`체포 완료! 도주차 검거 — 보상 ${fmtNum(ev.reward)}코인`, 2.2); audio.chime();
    }
    v44StopPatrol(); v44StopRunner();
    v44Pursuit.clearHeat('');
    v44HudSync(true); if (v44Panels.pursuit) v44RenderPursuitPanel();
  } else if (ev.type === 'escaped') {
    if (ev.role === 'civilian') {
      gainCoins(ev.reward || 0, 'bonus');
      v44P.lastEscape = { role: 'civilian', heatBefore: ev.heatBefore, reward: ev.reward, at: state.time };
      toast(`탈출 성공 — 수배 해제 · 보상 ${fmtNum(ev.reward)}코인`, 2.2); audio.chime();
    } else {
      toast('도주차가 시야를 벗어났습니다 (탈출)', 1.8); audio.click(280);
    }
    v44StopPatrol(); v44StopRunner();
    v44HudSync(true); if (v44Panels.pursuit) v44RenderPursuitPanel();
  } else if (ev.type === 'heat_down') {
    toast(`${ev.reason || '수배 진정'} — 수배도 −${ev.before - ev.heat}`, 1.5);
    if (ev.heat === 0) v44StopPatrol();
    v44HudSync(true); if (v44Panels.pursuit) v44RenderPursuitPanel();
  }
}
function v44SetRole(role, opts = {}) {
  const next = role === 'patrol' ? 'patrol' : 'civilian';
  if (next === v44P.role && opts.force !== true) return next;
  v44StopPatrol(); v44StopRunner();
  v44P.role = next; v44Pursuit.setRole(next);
  v44Pursuit.clearHeat('역할 전환');
  v44P.lastRoleSwitch = state.time;
  if (!opts.silent) { toast(next === 'patrol' ? '역할: 순찰(경찰) — AI 도주차를 추격해 체포하세요' : '역할: 시민(도주) — 검문소를 45 km/h 이하로 통과하세요', 2.0); audio.click(next === 'patrol' ? 620 : 420); }
  v44MpSendPursuitRole(next);
  v44HudSync(true); if (v44Panels.pursuit) v44RenderPursuitPanel();
  return next;
}

// ---- 2) used-car market ----------------------------------------------------------------------------------
const v44Market = createUsedMarket({
  storageKey: MARKET_STORAGE_KEY,
  carLabel: (id) => { const b = getBrandInfo(id) || {}; const spec = findCar(id); return { name: b.fullName || id, brand: b.brand || '', cat: spec ? spec.cat : '' }; },
});
const v44Mk = { mode: 'buy', carId: null, price: '1200', bidStep: '100', durationSec: '180', bidInputs: {} };
function v44MarketMenu() {
  const c = v44Market.counts();
  if (elMarketMenuVal) elMarketMenuVal.textContent = c.online ? `로컬 ${c.local} · 온라인 ${c.online}` : `로컬 ${c.local}건`;
  if (elMarketNote) { elMarketNote.textContent = v44Market.state().onlineActive ? '온라인 방 연결' : '로컬 매물'; elMarketNote.dataset.state = v44Market.state().onlineActive ? 'online' : 'local'; }
}
v44Market.onChange((ev) => {
  if (!ev && v44Panels.market) v44RenderMarketPanel();
  v44MarketMenu();
});
function v44MarketCreate(payload) {
  const r = v44Market.create(save, payload);
  if (!r.ok) {
    const msg = { not_owned: '보유하지 않은 차량입니다', already_listed: '이미 매물로 등록된 차량입니다', bad_price: `가격은 ${MARKET_LIMITS.MIN_PRICE}~${fmtNum(MARKET_LIMITS.MAX_PRICE)} 코인`, state: '' }[r.reason] || '등록 실패';
    toast(msg, 1.6); return r;
  }
  persist(); refreshWalletUI(); syncGarageLocks(); if (elGaragePanel && elGaragePanel.classList.contains('open')) syncGarageUI(); buildShopBody();
  toast(`매물 등록 — ${r.listing.carName} · ${fmtNum(r.listing.price)}코인 (${r.listing.mode === 'auction' ? '경매' : '즉시구매'}) · 차고에서 잠금`, 2.0); audio.chime();
  v44Mk.carId = null;
  v44MpSendMarketCreate(r.listing);
  v44MarketMenu(); if (v44Panels.market) v44RenderMarketPanel();
  return r;
}
function v44MarketCancel(id) {
  const r = v44Market.cancel(save, id);
  if (!r.ok) { toast(r.reason === 'has_bids' ? '입찰이 들어온 경매는 취소할 수 없습니다' : '취소할 수 없습니다', 1.6); return r; }
  persist(); refreshWalletUI(); syncGarageLocks(); if (v44Panels.market) v44RenderMarketPanel();
  toast('등록 취소 — 차량이 차고로 복귀했습니다', 1.6); audio.click(420);
  v44MpSendMarketCancel(id);
  return r;
}
function v44MarketBuy(id) {
  const l = v44Market.byId(id); if (!l) return { ok: false, reason: 'not_found' };
  const r = v44Market.buy(save, id, { id: 'local', name: '나' });
  if (!r.ok) {
    const msg = { coins: `코인이 부족합니다 — ${fmtNum(r.need || 0)}코인 필요`, already_owned: '이미 보유한 차종입니다', own_listing: '본인 매물은 구매할 수 없습니다', auction_only: '경매 매물은 입찰로만 구매할 수 있습니다', not_active: '이미 종료된 매물입니다' }[r.reason] || '구매할 수 없습니다';
    toast(msg, 1.8); return r;
  }
  persist(); refreshWalletUI(); syncGarageLocks(); buildShopBody();
  toast(`구매 완료 — ${l.carName} · ${fmtNum(r.paid)}코인 · 튜닝 ${r.inherited.tuning.length}종·리버리 ${r.inherited.livery ? '승계' : '없음'}·${fmtNum(Math.round(r.inherited.odometerKm))} km`, 2.4); audio.chime();
  v44MpSendMarketBuy(id);
  if (v44Panels.market) v44RenderMarketPanel();
  return r;
}
function v44MarketBid(id, amount) {
  const r = v44Market.bid(save, id, amount, { id: 'local', name: '나' });
  if (!r.ok) {
    const msg = { too_low: `최소 입찰가 ${fmtNum(r.min || 0)}코인`, coins: `코인이 부족합니다 — ${fmtNum(r.need || 0)}코인 필요`, own_listing: '본인 경매입니다', ended: '경매가 종료되었습니다', not_auction: '경매 매물이 아닙니다' }[r.reason] || '입찰할 수 없습니다';
    toast(msg, 1.6); return r;
  }
  toast(`입찰 완료 — ${fmtNum(r.amount)}코인 (다음 최소 ${fmtNum(r.nextMin)}코인)`, 1.8); audio.click(520);
  v44MpSendMarketBid(id, r.amount);
  if (v44Panels.market) v44RenderMarketPanel();
  return r;
}
function v44MarketTestSeed() {
  if (!testMode) return { ok: false, reason: 'test_mode_only' };
  const counts = v44Market.counts();
  const owned = new Set(save.ownedCars || []); for (const id of v44Market.lockedCarIds()) owned.add(id);
  const pick = CARS.find((c) => !owned.has(c.id)) || CARS[(counts.test + 3) % CARS.length];
  // overlay sandbox only (never written to the real save): keep the seeded car out of the overlay garage so the purchase test can transfer it
  if (testMode && save.ownedCars.includes(pick.id)) save.ownedCars = save.ownedCars.filter((x) => x !== pick.id);
  const lv = { schema: 'snowdrift3d.livery/1', v: 1, base: '#c8a96a', stripe: 'double', stripeColor: '#f1efe9', accent: '#00e5ff', number: 47, numberColor: '#ffffff', brand: 'sd', name: '', finish: 'gloss' };
  const r = v44Market.createTestListing({ carId: pick.id, carName: getBrandInfo(pick.id).fullName || pick.id, brand: getBrandInfo(pick.id).brand || '', mode: v44Mk.mode === 'auction' ? 'auction' : 'buy', price: 1200, bidStep: 100, durationSec: 120, tuning: ['sc_ti_exhaust', 'mu_street'], livery: lv, odometerKm: 18420, fuelType: 'ron98', wash: { dust: 34, mud: 12, scratch: 6, spots: 8 } });
  toast(`테스트 매물 1건 생성 — ${r.listing.carName} (${r.listing.mode === 'auction' ? '경매' : '즉시구매'} ${fmtNum(r.listing.price)}코인) · 저장되지 않음`, 2.2);
  v44MarketMenu(); if (v44Panels.market) v44RenderMarketPanel();
  return r;
}
function v44MarketTestSell(id) {
  const l = v44Market.byId(id); if (!l || l.source !== 'local') return { ok: false };
  if (l.mode === 'auction') v44Market.testBidOwn(save, id);
  const r = v44Market.settleToTestBuyer(save, id);
  if (r.ok) { persist(); refreshWalletUI(); syncGarageLocks(); toast(`테스트 판매 체결 — ${l.carName} · ${fmtNum(r.paid)}코인 판매자 적립`, 2.0); audio.chime(); }
  if (v44Panels.market) v44RenderMarketPanel();
  v44MarketMenu();
  return r;
}

// ---- 3) drive audio rhythm + cockpit ambient strips / woofer --------------------------------------------
const v44Rhythm = createAudioRhythm({ audio });
function v44BuildCabin() {
  // V4.4 cabin ambient rig: thin LED fibre lines hugging the dash / door seams + a small concentric woofer low on the door side.
  // Additive blending + a wider, very faint halo mesh gives a soft interior glow instead of flat coloured bars.
  const group = new THREE.Group(); group.name = 'v44CabinAmbient'; group.visible = false;
  const mkMat = (op) => new THREE.MeshBasicMaterial({ color: 0xa855f7, toneMapped: false, transparent: true, opacity: op, depthTest: false, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
  const stripMat = mkMat(0.62);
  const stripMat2 = mkMat(0.40);
  const haloMat = mkMat(0.10);
  const haloMat2 = mkMat(0.07);
  // dashboard fibre line right on the dash-top seam (thin: 5 mm) — V4.5: SPLIT into a left + short right segment
  // so the instrument cluster dial (camera-local x −0.215 … +0.215) is never crossed again (계기판 가림 0).
  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.005, 0.008), stripMat); dash.position.set(-0.435, -0.088, -1.02); dash.renderOrder = 71; dash.name = 'v44_dash_line_L'; group.add(dash);
  const dashHalo = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.022, 0.008), haloMat); dashHalo.position.set(-0.435, -0.088, -1.021); dashHalo.renderOrder = 70; group.add(dashHalo);
  const dashR = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.005, 0.008), stripMat); dashR.position.set(0.35, -0.088, -1.02); dashR.renderOrder = 71; dashR.name = 'v44_dash_line_R'; group.add(dashR);
  const dashRHalo = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.022, 0.008), haloMat); dashRHalo.position.set(0.35, -0.088, -1.021); dashRHalo.renderOrder = 70; group.add(dashRHalo);
  // door seam fibre lines (thin: 4 mm) along the A-pillar / door trim inner edge
  const doorL = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.24, 0.008), stripMat2); doorL.position.set(-0.63, -0.02, -0.66); doorL.rotation.y = 0.55; doorL.renderOrder = 71; group.add(doorL);
  const doorR = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.24, 0.008), stripMat2); doorR.position.set(0.63, -0.02, -0.66); doorR.rotation.y = -0.55; doorR.renderOrder = 71; group.add(doorR);
  const doorLh = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.265, 0.008), haloMat2); doorLh.position.set(-0.631, -0.02, -0.662); doorLh.rotation.y = 0.55; doorLh.renderOrder = 70; group.add(doorLh);
  const doorRh = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.265, 0.008), haloMat2); doorRh.position.set(0.631, -0.02, -0.662); doorRh.rotation.y = -0.55; doorRh.renderOrder = 70; group.add(doorRh);
  // small concentric woofer low on the door side (kept clear of the nav screen / gauges)
  const woofer = new THREE.Group(); woofer.name = 'v44Woofer'; woofer.position.set(0.49, -0.35, -0.95);
  const ringMat = mkMat(0.85);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.6, metalness: 0.3, emissive: 0xa855f7, emissiveIntensity: 0.2, depthTest: false, transparent: true, opacity: 0.55 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.0035, 8, 28), ringMat); ring.renderOrder = 72; woofer.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.060, 0.0018, 8, 28), ringMat); ring2.renderOrder = 72; woofer.add(ring2);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.010, 0.018, 22, 1, true), coneMat); cone.rotation.x = Math.PI / 2; cone.renderOrder = 72; woofer.add(cone);
  group.add(woofer); camera.add(group);
  return { group, stripMat, stripMat2, haloMat, haloMat2, ringMat, coneMat, dash, dashR, doorL, doorR, woofer, ring, cone, base: new THREE.Color(0xa855f7), runtime: { level: 0, pulses: 0, mood: 'violet', visible: false, brightness: 0.3 } };
}
const v44Cabin = v44BuildCabin();
function v44CabinSync(dt, en) {
  const show = state.cameraMode === 'cockpit' && state.appMode === 'drive' && state.mode === 'playing' && !state.photo.on;
  if (v44Cabin.group.visible !== show) v44Cabin.group.visible = show;
  v44Cabin.runtime.visible = show;
  const rs = v44Rhythm.state();
  const mood = moodHex(rs.mood);
  const level = Math.max(0, Math.min(1, en.bass * 1.05 + en.beatGate * 0.2));
  const bright = 0.30 + level * 1.55 + (en.beat ? 0.4 : 0);
  v44Cabin.runtime.level = +level.toFixed(4); v44Cabin.runtime.pulses = rs.beatCount; v44Cabin.runtime.mood = rs.mood; v44Cabin.runtime.brightness = +bright.toFixed(3);
  v44Cabin.runtime.colorHex = mood.color;
  if (!show) return;
  v44Cabin.base.setHex(mood.hex);
  v44Cabin.stripMat.color.copy(v44Cabin.base).multiplyScalar(bright);
  v44Cabin.stripMat2.color.copy(v44Cabin.base).multiplyScalar(0.2 + level * 0.9);
  v44Cabin.ringMat.color.copy(v44Cabin.base).multiplyScalar(bright + 0.1);
  v44Cabin.coneMat.emissive.copy(v44Cabin.base); v44Cabin.coneMat.emissiveIntensity = 0.15 + level * 1.4;
  const sc = 1 + level * 0.45 + (en.beat ? 0.22 : 0);
  v44Cabin.cone.scale.set(sc, 1 + level * 1.4, sc);
  v44Cabin.woofer.scale.setScalar(0.92 + level * 0.22);
}
function v44RhythmMenu() {
  const rs = v44Rhythm.state();
  if (elRhythmMenuVal) elRhythmMenuVal.textContent = rs.on ? ('ON · ' + (V44_SHORT[rs.trackId] || rs.trackId)) : 'OFF';
  if (elAudioNote) { elAudioNote.textContent = rs.on ? 'ON' : 'OFF'; elAudioNote.dataset.state = rs.on ? 'on' : 'off'; }
}
function v44RhythmHudSync(en) {
  const rs = v44Rhythm.state();
  if (elRhythmHud) elRhythmHud.classList.toggle('open', rs.on);
  v44RhythmMenu();
  if (!rs.on) return;
  if (elRhTrack) elRhTrack.textContent = rs.trackName;
  if (elRhBass) elRhBass.textContent = 'BASS ' + en.bass.toFixed(2) + (en.beat ? ' ●' : '');
  const bars = elRhBars ? elRhBars.children : [];
  for (let i = 0; i < bars.length; i += 1) {
    const v = en.bars[i] || 0;
    bars[i].style.height = (2 + Math.min(1, v) * 22).toFixed(1) + 'px';
    bars[i].style.background = rs.moodColor;
    bars[i].style.opacity = (0.45 + v * 0.55).toFixed(2);
  }
  const dots = elRhMoodDots ? elRhMoodDots.children : [];
  for (let i = 0; i < dots.length; i += 1) dots[i].classList.toggle('on', !!(RHYTHM_MOODS[i] && RHYTHM_MOODS[i].id === rs.mood));
}
function v44RhythmPlay(trackId) { const ok = v44Rhythm.play(trackId); v44RhythmHudSync(v44Rhythm.energy()); if (v44Panels.audio) v44RenderAudioPanel(); return ok; }
function v44RhythmStop() { v44Rhythm.stop(); v44RhythmHudSync(v44Rhythm.energy()); if (v44Panels.audio) v44RenderAudioPanel(); }

// ---- 4) dawn rest stops · food buffs · photo spot stamps -------------------------------------------------
const v44Rest = createRestStop({
  save, persist, now: () => Date.now(), applyBuff: (food) => v44ApplyFoodBuff(food),
});
const v44Stop3D = {}; const v44Photo3D = {};
function v44BuildRestStops() {
  const padMat = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.85, metalness: 0.1 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.7 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.55, metalness: 0.5 });
  const warmMat = new THREE.MeshBasicMaterial({ color: 0xffc987, toneMapped: false });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xC8A96A, roughness: 0.35, metalness: 0.55, emissive: 0xC8A96A, emissiveIntensity: 0.35 });
  for (const def of V44_REST_STOPS) {
    let s = def.s, lat = def.lat;
    if (def.anchor === 'landmark:reststop') { const lm = (world.landmarks || []).find((l) => l.kind === 'reststop'); if (lm) { s = lm.s; lat = (lm.side || 1) * 4.35; } }
    const f = mainTrack.sample(s, {}); const gy = Math.max(0.02, world.groundY ? world.groundY(s, lat) : 0.02);
    const g = new THREE.Group(); g.name = 'v44_rest_' + def.id; g.position.set(f.px + f.rx * lat, gy, f.pz + f.rz * lat); g.rotation.y = f.yaw;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 11.8, 0.08, 28), padMat); pad.position.y = -0.02; g.add(pad);
    // warm tungsten lamp posts — real point lights
    const lampPos = [[-6.8, -3.6], [6.8, -3.6], [-6.8, 4.2], [6.8, 4.2], [9.0, 0.4]];
    for (const [lx, lz] of lampPos) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.6, 8), darkMat); pole.position.set(lx, 1.8, lz); g.add(pole);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), warmMat); bulb.position.set(lx, 3.68, lz); g.add(bulb);
      const pl = new THREE.PointLight(0xffc07a, 26, 20, 1.7); pl.position.set(lx, 3.55, lz); g.add(pl);
    }
    // kiosk counter + menu board (canvas texture) + warm interior sign
    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.7, 2.2), woodMat); kiosk.position.set(0, 1.35, -8.0); g.add(kiosk);
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.12, 0.7), darkMat); counterTop.position.set(0, 1.1, -6.75); g.add(counterTop);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.18, 2.8), darkMat); roof.position.set(0, 2.85, -7.9); g.add(roof);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 0.06), warmMat); glow.position.set(0, 2.55, -6.78); g.add(glow);
    const stepPad = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.1, 0.6), darkMat); stepPad.position.set(0, 0.05, -6.45); g.add(stepPad);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.3, 12), darkMat); pot.position.set(1.4, 1.3, -6.75); g.add(pot);
    const steam = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), warmMat); steam.position.set(1.4, 1.56, -6.75); g.add(steam);
    const menuTex = v44MakeSignTexture('새벽 휴게소', '', '#FFD08A', ['소떡소떡 120 · 우동 180', '라면 150 · 아메리카노 90']);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.94), new THREE.MeshBasicMaterial({ map: menuTex, toneMapped: false })); board.position.set(0, 2.15, -6.88); g.add(board);
    // picnic tables
    for (const [tx, tz] of [[-3.8, 1.2], [3.8, 1.2]]) {
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.8), woodMat); top.position.set(tx, 0.78, tz); g.add(top);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.76, 0.7), darkMat); leg.position.set(tx, 0.38, tz); g.add(leg);
    }
    // photo frame arch (gold) — photo spot at the stop
    const archL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.7, 0.14), goldMat); archL.position.set(-1.5, 1.35, -4.4); g.add(archL);
    const archR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.7, 0.14), goldMat); archR.position.set(1.5, 1.35, -4.4); g.add(archR);
    const archT = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 0.14), goldMat); archT.position.set(0, 2.72, -4.4); g.add(archT);
    const photoTex = v44MakeSignTexture('PHOTO SPOT', 'P · 인증샷', '#E3C98E');
    if (photoTex) { const ps = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.75), new THREE.MeshBasicMaterial({ map: photoTex, toneMapped: false, side: THREE.DoubleSide })); ps.position.set(0, 3.15, -4.4); g.add(ps); }
    worldContent.add(g);
    v44Stop3D[def.id] = { s, lat, x: f.px + f.rx * lat, z: f.pz + f.rz * lat, y: gy, group: g };
  }
  // Inje viewpoint photo frame (visible only while the circuit is active)
  const injeSpot = V44_PHOTO_SPOTS.find((p) => p.inje);
  if (injeSpot) {
    const p = INJE.sampleTrack(injeSpot.s, {});
    const x = (p.x != null ? p.x : p.px) + p.rx * injeSpot.lat, z = (p.z != null ? p.z : p.pz) + p.rz * injeSpot.lat;
    const g = new THREE.Group(); g.name = 'v44_photo_inje'; g.position.set(x, p.y || 0.02, z); g.rotation.y = p.yaw || 0; g.visible = false;
    const archL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.0, 0.16), goldMat); archL.position.set(-1.8, 1.5, 0); g.add(archL);
    const archR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.0, 0.16), goldMat); archR.position.set(1.8, 1.5, 0); g.add(archR);
    const archT = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 0.16), goldMat); archT.position.set(0, 3.02, 0); g.add(archT);
    const tex = v44MakeSignTexture('INJE VIEWPOINT', 'P · 인증샷 스탬프', '#E3C98E');
    if (tex) { const ps = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.88), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide })); ps.position.set(0, 3.55, 0); g.add(ps); }
    const pl = new THREE.PointLight(0xffd08a, 20, 16, 1.8); pl.position.set(0, 2.4, 0); g.add(pl);
    worldRoot.add(g);
    v44Photo3D[injeSpot.id] = { x, z, y: p.y || 0, group: g };
  }
}
function v44ApplyFoodBuff(food) {
  const out = {};
  if (food.id === 'sotteok') {
    const r = v44Pursuit.reduceHeat(1, '소떡소떡 수배 진정'); out.heat = r.heat; out.heatRemoved = r.removed;
    state.health = Math.min(100, state.health + 10); out.health = +state.health.toFixed(1);
    if (r.heat === 0) v44StopPatrol();
  } else if (food.id === 'udon') {
    state.health = Math.min(100, state.health + 35); out.health = +state.health.toFixed(1);
    const tank = v420EnsureFuelTank(); v420SetFuelTankPct(Math.min(100, tank.pct + 15)); out.fuel = +state.fuel.toFixed(1);
  } else if (food.id === 'ramen') {
    out.buff = 'drift_focus'; out.gripMul = 1.10; out.durationSec = food.buff.durationSec;
  } else if (food.id === 'americano') {
    out.buff = 'night_vision'; out.ambientMul = 1.35; out.durationSec = food.buff.durationSec;
    try { applyCarLighting(state.lightK ?? 0.2); } catch (e) { /* */ }
  }
  return out;
}
function v44GripMod(gr) {
  if (v44 && v44.rest && v44.rest.buffActive('ramen')) return { ...gr, grip: gr.grip * 1.10, buff: 'drift_focus' };
  return gr;
}
v44Rest.onChange((ev) => {
  if (ev && ev.type === 'buff') {
    const f = v44FoodById(ev.foodId);
    const d = ev.buff.timed ? `${ev.buff.durationSec}초` : (ev.buff.desc || '');
    toast(`${f ? f.name : ev.foodId} 완료 — ${ev.buff.label} (${d})`, 2.0); audio.chime();
    v44RestHudSync(); if (v44Panels.rest) v44RenderRestPanel();
  }
});
function v44BuyFood(foodId) {
  const r = v44Rest.buyFood(foodId);
  if (!r.ok) {
    const msg = { not_in_zone: '휴게소 정차 존(20 km/h 이하) 안에서만 구매할 수 있습니다', cooldown: `재구매 쿨다운 ${r.left}초 남음`, coins: `코인이 부족합니다 — ${fmtNum(r.need || 0)}코인 필요`, eating: '먹는 중…', bad_food: '알 수 없는 메뉴' }[r.reason] || '구매 실패';
    toast(msg, 1.6); return r;
  }
  toast(`${(v44FoodById(foodId) || {}).name || foodId} 주문 — ${fmtNum(r.eating.price)}코인 · 먹는 중…`, 1.6); audio.click(480);
  v44RestHudSync(); if (v44Panels.rest) v44RenderRestPanel();
  return r;
}
function v44PlayerWorld() {
  const f = track.sample(state.s, frameT);
  return { x: f.px + f.rx * state.lat, z: f.pz + f.rz * state.lat };
}
function v44NearPhotoId() {
  if (state.appMode !== 'drive' || state.mode !== 'playing') return null;
  const pw = v44PlayerWorld();
  let best = null, bd = 1e9;
  for (const sp of V44_PHOTO_SPOTS) {
    if (!!sp.inje !== !!inje.active || (v45 && v45.winding.active)) continue;
    let c = v44Photo3D[sp.id];
    if (!c) { if (sp.inje) continue; c = v44Stop3D[sp.stopId]; }
    if (!c) continue;
    const d = Math.hypot(c.x - pw.x, c.z - pw.z);
    if (d <= sp.radius && d < bd) { bd = d; best = sp.id; }
  }
  return best;
}
async function v44TakePhoto(spotId) {
  const id = spotId || v44NearPhotoId();
  const spot = v44SpotById(id);
  if (!spot) return { ok: false, reason: 'not_near', near: v44NearPhotoId() };
  const nearNow = v44NearPhotoId();
  if (nearNow !== spot.id) return { ok: false, reason: 'not_near', near: nearNow };
  const br = getBrandInfo(state.carId) || {};
  const carName = br.fullName || state.carId; const brand = br.brand || '';
  const dateStr = v44NowStr();
  const newStamp = !(save.v44 && save.v44.stamps && save.v44.stamps[spot.id]);
  // grab the live WebGL frame straight into a 2D canvas (720 px wide) — no canvas.toDataURL round-trip needed because the
  // PNG composer encodes it itself (frameCanvas input)
  let frameCanvas = null;
  try {
    renderFrame();
    const W = Math.min(canvas.width, 720), H = Math.max(1, Math.round(W * canvas.height / canvas.width));
    frameCanvas = document.createElement('canvas'); frameCanvas.width = W; frameCanvas.height = H;
    frameCanvas.getContext('2d').drawImage(canvas, 0, 0, W, H);
  } catch (e) { frameCanvas = null; }
  let composed = null;
  try { composed = await v44BuildPhotoDataUrl({ frameDataUrl: '', frameCanvas, spot, date: dateStr, carName, brand, stampNo: spot.no, totalStamps: V44_PHOTO_SPOTS.length, newStamp, width: 1280, height: 800 }); } catch (e) { composed = null; }
  if (!composed || !composed.dataUrl) return { ok: false, reason: 'compose_failed' };
  const r = v44Rest.takePhoto(spot, () => composed, { carName, carId: state.carId, brand, date: dateStr });
  if (!r.ok) return r;
  v44PhotoLast = { dataUrl: r.dataUrl, spotId: spot.id, place: spot.name, date: dateStr, carName, stampNo: spot.no, newStamp: r.newStamp };
  try {
    const a = document.createElement('a'); a.href = r.dataUrl; a.download = `snowdrift3d_${spot.id}_${Date.now()}.png`; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
  } catch (e) { /* download blocked — the PNG data URL is still returned & shown in the panel */ }
  toast(r.newStamp ? `포토스팟 촬영 — ${spot.name} · 스탬프 ${r.stampNo}/${V44_PHOTO_SPOTS.length} 획득 (+${r.reward} 코인)` : `포토스팟 촬영 — ${spot.name} · PNG 저장`, 2.2);
  audio.chime(); refreshWalletUI();
  v44RestHudSync(); v44RestMenu(); if (v44Panels.rest) v44RenderRestPanel();
  return r;
}
function v44PhotoKey() {
  if (state.appMode !== 'drive' || state.mode !== 'playing' || state.photo.on) return false;
  const near = v44NearPhotoId();
  if (near && Math.abs(state.speed) < 2) { v44TakePhoto(near); return true; }
  return false;
}
function v44RestMenu() {
  if (elRestMenuVal) elRestMenuVal.textContent = `스탬프 ${v44Rest.stampCount()}/${V44_PHOTO_SPOTS.length}`;
  if (elRestNote) { elRestNote.textContent = `스탬프 ${v44Rest.stampCount()}/${V44_PHOTO_SPOTS.length}`; elRestNote.dataset.state = v44Rest.stampCount() > 0 ? 'ok' : 'off'; }
}
function v44RestHudSync() {
  const rst = v44Rest.snapshot();
  const playing = state.mode === 'playing' && state.appMode === 'drive' && !state.photo.on;
  const showHud = playing && !altWorld() && (!!rst.inZoneStopId || !!rst.eating);
  if (elRestHud) elRestHud.classList.toggle('open', showHud);
  if (elRestPrompt) {
    const photoNear = v44NearPhotoId();
    let show = false, text = '';
    if (playing && photoNear) { const sp = v44SpotById(photoNear); show = true; text = `포토스팟 촬영 — ${sp ? sp.name : ''} (P)`; }
    else if (playing && !altWorld() && rst.nearStopId && !rst.inZoneStopId) { show = true; text = `휴게소 메뉴 — ${(v44StopById(rst.nearStopId) || {}).name || ''} (20 km/h 이하 정차)`; }
    elRestPrompt.classList.toggle('open', show); if (show) elRestPrompt.textContent = text;
  }
  if (showHud && elRestHud) {
    const stop = v44StopById(rst.inZoneStopId || (v44Rest._st.eating ? null : null)) || null;
    const stopName = rst.inZoneStopId ? ((v44StopById(rst.inZoneStopId) || {}).name || 'REST STOP') : '새벽 휴게소';
    if (elRestHudName) elRestHudName.textContent = 'REST STOP · ' + stopName;
    const buffs = Object.values(rst.buffs || {}).map((b) => `${b.label} ${b.left}s`);
    if (elRestHudInfo) elRestHudInfo.textContent = rst.eating ? `${rst.eating.name} 먹는 중…` : `스탬프 ${rst.stampCount}/${V44_PHOTO_SPOTS.length}${buffs.length ? ' · ' + buffs.join(' · ') : ''}`;
    if (elRestEatFill) elRestEatFill.style.width = rst.eating ? (rst.eating.progress * 100).toFixed(0) + '%' : '0%';
    const btns = elRestHudRow ? elRestHudRow.children : [];
    for (let i = 0; i < btns.length; i += 1) {
      const f = V44_FOOD_MENU[i]; if (!f) continue;
      const cd = rst.cooldowns[f.id] || 0;
      btns[i].textContent = cd > 0 ? `${f.name} · ${Math.ceil(cd)}s` : `${f.name} · ${f.price}`;
      btns[i].disabled = !!rst.eating || cd > 0 || !rst.inZoneStopId;
      btns[i].classList.toggle('on', v44Rest.buffActive(f.id));
    }
  }
}

// ---- 5) multiplayer wires (pursuit + market) -------------------------------------------------------------
function v44MpClient() { try { return (mpUI && mpUI.state().status === 'online') ? mpUI.client : null; } catch (e) { return null; } }
function v44MpSendPursuitRole(role) { const c = v44MpClient(); if (!c || !c.joined) return false; try { return !!c.sendPursuitRole(role); } catch (e) { return false; } }
function v44MpSendPursuitState(force = false) {
  const c = v44MpClient(); if (!c || !c.joined) return false;
  if (!force && state.time - v44P.online.lastStateSend < 0.5) return false;
  v44P.online.lastStateSend = state.time;
  const s = v44Pursuit.state();
  const kmh = Math.abs(state.speed) * 3.6;
  try { return !!c.sendPursuitState({ heat: s.heat, phase: s.phase === 'idle' ? 'idle' : s.phase === 'escape' ? 'escape' : 'chase', s: state.s, lat: state.lat, kmh }); } catch (e) { return false; }
}
function v44MpSendPursuitCheckpoint(cpId, kmh) { const c = v44MpClient(); if (!c || !c.joined) return false; try { v44P.online.checkpoints += 1; return !!c.sendPursuitCheckpoint(cpId, kmh); } catch (e) { return false; } }
function v44MpSendPursuitBust(target) { const c = v44MpClient(); if (!c || !c.joined || !target) return false; try { return !!c.sendPursuitBust(target); } catch (e) { return false; } }
// V4.6: breakdown & tow-call protocol senders (real players only — offline uses the local emergency crew)
function v44MpSendTowCall(p) { const c = v44MpClient(); if (!c || !c.joined || !p) return false; try { return !!c.sendTowCall(p.reason, p.carId, p.s, p.lat); } catch (e) { return false; } }
function v44MpSendTowAccept(callId) { const c = v44MpClient(); if (!c || !c.joined || !callId) return false; try { return !!c.sendTowAccept(callId); } catch (e) { return false; } }
function v44MpSendMarketCreate(listing) { const c = v44MpClient(); if (!c || !c.joined || !listing) return false; try { return !!c.sendMarketCreate({ carId: listing.carId, carName: listing.carName, brand: listing.brand, carCat: listing.carCat, mode: listing.mode, price: listing.price, bidStep: listing.bidStep, tuning: listing.tuning, livery: listing.livery, wash: listing.wash, tireSet: listing.tireSet, odometerKm: listing.odometerKm, fuelType: listing.fuelType, durationSec: Math.max(30, Math.round(((listing.expiresAt || 0) - (listing.createdAt || 0)) / 1000) || 300) }); } catch (e) { return false; } }
function v44MpSendMarketBuy(id) { const c = v44MpClient(); if (!c || !c.joined) return false; try { return !!c.sendMarketBuy(id); } catch (e) { return false; } }
function v44MpSendMarketBid(id, amount) { const c = v44MpClient(); if (!c || !c.joined) return false; try { return !!c.sendMarketBid(id, amount); } catch (e) { return false; } }
function v44MpSendMarketCancel(id) { const c = v44MpClient(); if (!c || !c.joined) return false; try { return !!c.sendMarketCancel(id); } catch (e) { return false; } }
function v44OnPursuitRole(msg) {
  if (!msg || !msg.id) return;
  const selfId = mpUI && mpUI.state().selfId;
  if (msg.id !== selfId) v44P.online.roles[msg.id] = { role: msg.role, name: msg.name || '' };
  if (v44Panels.pursuit) v44RenderPursuitPanel();
}
function v44OnPursuitState(msg) {
  if (!msg || !msg.id) return;
  const selfId = mpUI && mpUI.state().selfId;
  if (msg.id !== selfId && msg.state) v44P.online.states[msg.id] = { ...msg.state, name: (v44P.online.roles[msg.id] || {}).name || '' };
}
function v44OnPursuitCheckpoint(msg) {
  if (!msg || !msg.id) return;
  const selfId = mpUI && mpUI.state().selfId;
  if (msg.id === selfId) return;   // server echo of our own checkpoint — already handled locally
  const cp = V44_CHECKPOINT_DEFS.find((c) => c.id === msg.checkpoint);
  if (msg.reckless) toast(`${msg.name || '플레이어'} — ${cp ? cp.name : msg.checkpoint} 돌파 (${Math.round(msg.speedKmh || 0)} km/h) · 서버 수배도 ${msg.heat}`, 2.2);
  else toast(`${msg.name || '플레이어'} — ${cp ? cp.name : msg.checkpoint} 검문 통과`, 1.4);
  if (v44Panels.pursuit) v44RenderPursuitPanel();
}
function v44OnPursuitBust(msg) {
  if (!msg) return;
  const selfId = mpUI && mpUI.state().selfId;
  v44P.online.busts += 1;
  if (msg.target === selfId) {
    // a remote patroller busted me — the server cleared my authoritative heat
    const paid = Math.min(save.coins || 0, (msg.heatBefore || 0) * V44_PURSUIT.FINE_PER_STAR);
    if (paid > 0) spendCoins(save, paid);
    persist(); refreshWalletUI();
    v44Pursuit.clearHeat('체포'); v44StopPatrol();
    v44P.lastBust = { role: 'civilian', by: msg.byName || msg.by, fine: (msg.heatBefore || 0) * V44_PURSUIT.FINE_PER_STAR, paid, at: state.time, remote: true };
    toast(`${msg.byName || '경찰'}에게 체포됨 — 벌금 ${fmtNum(paid)}코인`, 2.2); audio.click(200);
  } else if (msg.by === selfId) {
    gainCoins(msg.reward || 0, 'bonus');
    v44P.lastBust = { role: 'patrol', target: msg.targetName || msg.target, reward: msg.reward || 0, at: state.time, remote: true };
    toast(`체포 완료 — ${msg.targetName || '도주자'} 검거 · 보상 ${fmtNum(msg.reward || 0)}코인`, 2.2); audio.chime();
  } else {
    toast(`${msg.byName || '경찰'} → ${msg.targetName || '도주자'} 체포`, 1.5);
  }
  v44HudSync(true); if (v44Panels.pursuit) v44RenderPursuitPanel();
}
function v44OnMarketList(msg) {
  if (!msg || !Array.isArray(msg.listings)) return;
  const selfId = mpUI && mpUI.state().selfId;
  const online = msg.listings.filter((l) => l && l.sellerId !== selfId);
  v44Market.setOnlineListings(online);
  v44MarketMenu(); if (v44Panels.market) v44RenderMarketPanel();
}
function v44OnMarketSold(msg) {
  if (!msg) return;
  const selfId = mpUI && mpUI.state().selfId;
  const l = v44Market.listings().find((x) => x.id === msg.listingId);
  if (msg.sellerId === selfId) {
    // my online listing sold: credit the seller and drop the sold car's per-car data (escrow payout)
    const paid = Math.max(0, Math.round(msg.price || 0));
    if (paid > 0) { save.coins += paid; save.stats = save.stats || {}; save.stats.earned = (save.stats.earned || 0) + paid; persist(); refreshWalletUI(); }
    if (l && l.source === 'local') { v44Market.cancel(save, l.id); }   // the server listing sold → void the local escrow (car already out of the garage)
    toast(`온라인 판매 체결 — ${fmtNum(paid)}코인 적립`, 2.0); audio.chime();
  } else if (msg.buyerId === selfId) {
    toast('온라인 구매 체결 — 서버가 거래를 확정했습니다', 1.8);
  } else {
    toast(`중고차 거래 체결 — ${msg.buyerName || '구매자'} · ${fmtNum(msg.price || 0)}코인`, 1.5);
  }
  v44MarketMenu(); if (v44Panels.market) v44RenderMarketPanel();
}
function v44OnMarketBid(msg) {
  if (!msg) return;
  toast(`${msg.bidderName || '플레이어'} 입찰 — ${fmtNum(msg.amount || 0)}코인 (다음 ${fmtNum(msg.nextMin || 0)})`, 1.6);
  if (v44Panels.market) v44RenderMarketPanel();
}
function v44OnMarketExpired(msg) {
  if (!msg) return;
  if (v44Panels.market) v44RenderMarketPanel();
  v44MarketMenu();
}
function v44OnSaveReset() { v44Market.abandonLocal(save); v44MarketMenu(); if (v44Panels.market) v44RenderMarketPanel(); }

// ---- 6) per-frame hook --------------------------------------------------------------------------------
function v44Step(dt, f) {
  const playing = state.mode === 'playing' && state.appMode === 'drive' && !state.photo.on;
  // (a) audio rhythm FFT → cabin ambient strips / woofer / HUD bars
  const en = v44Rhythm.sample(dt);
  v44CabinSync(dt, en);
  if (elRhythmHud && elRhythmHud.classList.contains('open')) v44RhythmHudSync(en);
  // (b) pursuit
  if (playing) {
    const kmh = Math.abs(state.speed) * 3.6;
    if (!altWorld() && dt > 0 && dt < 0.12) {
      const prevS = v44P.prevS;
      for (const cp of v44P.checkpoints) {
        const dsCp = Math.abs(wrapDelta(state.s, cp.def.s));
        if (dsCp > 340 && !(cp.armHitT > 0)) continue;   // far from this checkpoint: skip crossing / collision / strobe work
        const res = v44Pursuit.crossCheckpoint(cp.def, prevS, state.s, kmh, L);
        if (res.crossed) {
          v44P.lastCheckpoint = { ...res, name: cp.def.name, at: state.time };
          if (res.reckless) { toast(`${cp.def.name} 돌파! ${Math.round(kmh)} km/h (> ${V44_PURSUIT.CHECKPOINT_SPEED_KMH}) — 수배도 ${res.heat}★`, 2.0); audio.click(220); v44MpSendPursuitCheckpoint(cp.def.id, kmh); }
          else if (!res.patrol) toast(`${cp.def.name} 검문 통과 (${Math.round(kmh)} km/h)`, 1.3);
          v44HudSync(true); if (v44Panels.pursuit) v44RenderPursuitPanel();
        }
        // barrier arm collision (left lane lat −5.2 … −0.5) & spike strip (lat 3.2 … 5.6) — independent cooldowns
        if (dsCp <= V44_PURSUIT.BARRIER_TOLERANCE_S) {
          if (state.lat >= V44_PURSUIT.BARRIER_LAT_MIN && state.lat <= V44_PURSUIT.BARRIER_LAT_MAX && Math.abs(state.speed) > 3 && state.time >= cp.hitCd) {
            cp.hitCd = state.time + 2.2; cp.armHitT = 1.2;
            state.speed *= 0.25; state.latVel = 0; state.shake = Math.max(state.shake, 0.8); state.hitCd = 0.75;
            const cf = track.sample(state.s, frameT); spawnSparks(cf.px + cf.rx * state.lat - cf.tx * 1.8, 0.65, cf.pz + cf.rz * state.lat - cf.tz * 1.8, 18, 0.9);
            audio.crash(); damageCar(6, 'crash');
            const br = v44Pursuit.noteBarrier();
            toast(`바리케이드 충돌!${br.added ? ` 수배도 +1 (${br.heat}★)` : ''}`, 1.8);
            v44HudSync(true);
          } else if (state.lat >= V44_PURSUIT.SPIKE_LAT_MIN && state.lat <= V44_PURSUIT.SPIKE_LAT_MAX && kmh > V44_PURSUIT.SPIKE_KMH && state.time >= cp.spikeCd) {
            cp.spikeCd = state.time + 2.2;
            state.speed *= 0.42; state.latVel *= 0.4; state.shake = Math.max(state.shake, 0.6);
            const n = v44Pursuit.noteSpike();
            audio.click(170); emitSparks(state.s, state.lat);
            toast('스파이크 스트립! 타이어가 찢겨 감속', 1.6);
            v44HudSync(true);
          }
        }
        if (cp.armHitT > 0) { cp.armHitT = Math.max(0, cp.armHitT - dt); }
        cp.armPivot.rotation.z = Math.max(0, Math.sin((cp.armHitT / 1.2) * Math.PI)) * 1.15;
        // strobe: faster/brighter when wanted or nearby
        const near = dsCp < 90;
        const hot = v44Pursuit._st.heat > 0 && v44P.role === 'civilian';
        const ph = (state.time * (near || hot ? 6.5 : 2.2)) % 2, onRed = ph < 1, lvl = 0.35 + 0.65 * Math.abs(Math.sin(state.time * (near || hot ? 12 : 4)));
        cp.redM.color.setHex(onRed ? 0xff2a1a : 0x3a0806); cp.blueM.color.setHex(onRed ? 0x06123a : 0x2a5cff);
        cp.redS.material.opacity = onRed ? lvl : 0.06; cp.blueS.material.opacity = onRed ? 0.06 : lvl;
        cp.light.color.setHex(onRed ? 0xff2a1a : 0x2a5cff); cp.light.intensity = (near || hot ? 9 : 2.5) * lvl;
      }
    }
    v44P.prevS = state.s;
    // nearest checkpoint for HUD/panel
    let ncp = null, ncd = 1e9;
    if (!altWorld()) for (const cp of v44P.checkpoints) { const d = Math.abs(wrapDelta(state.s, cp.def.s)); if (d < ncd) { ncd = d; ncp = d < 260 ? { id: cp.def.id, name: cp.def.name, dist: Math.round(d) } : null; } }
    v44P.nearCp = ncp;
    // solo AI chase logic
    if (v44P.role === 'civilian') {
      if (v44Pursuit._st.heat > 0 && !altWorld()) {
        if (!v44P.patrol.active) v44SpawnPatrol();
        const dist = v44UpdatePatrolMesh(dt);
        v44P.lastDist = dist;
        const losBlocked = state.tunnel > 0.5;
        v44Pursuit.tick(dt, { dist: dist == null ? Infinity : dist, runnerKmh: kmh, patrolActive: v44P.patrol.active, losBlocked });
      } else {
        if (v44P.patrol.active) v44StopPatrol();
        v44P.lastDist = null;
        v44Pursuit.tick(dt, { dist: Infinity, runnerKmh: kmh, patrolActive: false, losBlocked: false });
      }
    } else {
      if (v44P.runner.active) {
        const dist = v44UpdateRunnerMesh(dt);
        v44P.lastDist = dist;
        v44Pursuit.tick(dt, { dist: dist == null ? Infinity : dist, runnerKmh: v44P.runner.v * 3.6, patrolActive: true, losBlocked: state.tunnel > 0.5 });
      } else { v44P.lastDist = null; v44Pursuit.tick(dt, { dist: Infinity, runnerKmh: 0, patrolActive: false, losBlocked: false }); }
    }
    for (const ev of v44Pursuit.drainEvents()) v44HandlePursuitEvent(ev);
    const shouldSiren = (v44P.role === 'civilian' && v44P.patrol.active && v44Pursuit._st.heat > 0 && state.tunnel <= 0.5) || (v44P.role === 'patrol' && v44P.runner.active && v44P.lastDist != null && v44P.lastDist < 90);
    v44Siren.setOn(shouldSiren);
    // (c) rest stops & photo spots (main world only)
    if (!altWorld()) {
      const pw = v44PlayerWorld();
      let nearStop = null, nsd = 1e9, zoneStop = null, zd = 1e9;
      for (const def of V44_REST_STOPS) {
        const c = v44Stop3D[def.id]; if (!c) continue;
        const d = Math.hypot(c.x - pw.x, c.z - pw.z);
        if (d <= def.radius + 6 && d < nsd) { nsd = d; nearStop = def.id; }
        if (d <= def.radius && kmh <= V44_REST_DEFAULTS.ZONE_SPEED_KMH && d < zd) { zd = d; zoneStop = def.id; }
      }
      v44Rest.setTime(state.time);
      v44Rest.update(dt, zoneStop, nearStop);
    } else {
      v44Rest.setTime(state.time);
      v44Rest.update(dt, null, null);
    }
    v44P.nearPhotoId = (v44Rest._st.nearStopId || v44Rest._st.inZoneStopId || inje.active) ? v44NearPhotoId() : null;
    // inje photo frame visibility
    const iph = v44Photo3D['photo-inje']; if (iph && iph.group) iph.group.visible = !!inje.active;
  }
  // (d) used-market auction settlement (state.time-driven checks, real Date.now for listing timers)
  v44Rt.marketT += dt;
  if (v44Rt.marketT > 0.9) {
    v44Rt.marketT = 0;
    const evs = v44Market.tick(save);
    if (evs.length) { persist(); refreshWalletUI(); v44MarketMenu(); if (v44Panels.market) v44RenderMarketPanel(); }
  }
  // (e) throttled HUD updates
  v44Rt.hudT += dt; if (v44Rt.hudT > 0.1) { v44Rt.hudT = 0; v44HudSync(false); v44RhythmMenu(); }
  v44Rt.restT += dt; if (v44Rt.restT > 0.15) { v44Rt.restT = 0; v44RestHudSync(); }
  v44Rt.netT += dt; if (v44Rt.netT > 0.5) { v44Rt.netT = 0; v44MpSendPursuitState(); }
  if (v44Panels.audio) { v44Rt.audioLiveT += dt; if (v44Rt.audioLiveT > 0.2) { v44Rt.audioLiveT = 0; v44AudioLiveSync(); } }
}
function emitSparks(s, lat) {
  try {
    const cf = track.sample(s, frameT);
    spawnSparks(cf.px + cf.rx * lat - cf.tx * 1.5, 0.4, cf.pz + cf.rz * lat - cf.tz * 1.5, 12, 0.8);
  } catch (e) { /* */ }
}
function v44ResetGame() {
  v44Pursuit.clearHeat('리셋'); v44StopPatrol(); v44StopRunner(); v44Siren.setOn(false);
  v44P.prevS = state.s; v44P.lastDist = null; v44P.nearCp = null; v44P.nearPhotoId = null;
  v44Rest.setTime(0); v44Rest.update(0, null, null);
  v44Cabin.group.visible = false;
  for (const cp of v44P.checkpoints) { cp.armHitT = 0; cp.hitCd = 0; cp.spikeCd = 0; cp.armPivot.rotation.z = 0; }
  if (v44Siren._nodes && v44Siren._nodes()) v44Siren.setOn(false);
  v44HudSync(true); v44RestHudSync();
}

// ---- 7) HUD sync + panel UI (createElement + textContent only — zero innerHTML) ------------------------------------
function v44HudSync(force) {
  const s = v44Pursuit.state();
  const playing = state.mode === 'playing' && state.appMode === 'drive';
  const show = playing && (s.role === 'patrol' || s.heat > 0);
  if (elPursuitHud) { elPursuitHud.classList.toggle('open', show); elPursuitHud.classList.toggle('patrol', s.role === 'patrol'); }
  if (elPursuitMenuVal) elPursuitMenuVal.textContent = s.role === 'patrol' ? '순찰' : (s.heat > 0 ? `수배 ${s.heat}성` : '시민');
  if (elPursuitStatus) {
    elPursuitStatus.dataset.state = s.role === 'patrol' ? 'patrol' : (s.heat > 0 ? 'chase' : 'off');
    elPursuitStatus.textContent = s.role === 'patrol' ? `순찰 · 체포 ${s.arrests}` : (s.heat > 0 ? `수배 ${s.heat}성 · 추격 중` : '시민');
  }
  if (!show) return;
  if (elPuRole) elPuRole.textContent = s.role === 'patrol' ? '순찰' : '도주';
  const stars = elPuStars ? elPuStars.children : [];
  for (let i = 0; i < stars.length; i += 1) stars[i].classList.toggle('lit', i < s.heat);
  if (elPuPhase) elPuPhase.textContent = s.phase === 'chase' ? (s.bust > 0.02 ? '체포 중' : '추격') : s.phase === 'escape' ? '탈출 시도' : '대기';
  if (elPuBustFill) elPuBustFill.style.width = Math.max(0, Math.min(100, s.bust * 100)).toFixed(0) + '%';
  if (elPuBustTxt) elPuBustTxt.textContent = `체포 ${Math.round(s.bust * 100)}%`;
  if (elPuDist) elPuDist.textContent = v44P.lastDist == null ? '거리 —' : `거리 ${Math.round(v44P.lastDist)} m`;
  if (elPuEscapeTxt) elPuEscapeTxt.textContent = s.escapeT > 0.05 ? `탈출 ${(V44_PURSUIT.ESCAPE_SECONDS - s.escapeT).toFixed(1)}s` : `벌금 ${fmtNum(s.fine)}`;
}
function v44OpenPanel(kind) {
  const map = { pursuit: elPursuitPanel, market: elMarketPanel, audio: elAudioPanel, rest: elRestPanel };
  const panel = map[kind]; if (!panel) return false;
  setMenuOpen(false); v43ClosePanelsExcept(kind);
  panel.classList.add('open'); v44Panels[kind] = true; audio.click(520);
  v44RenderPanel(kind);
  return true;
}
function v44ClosePanel(kind) {
  const map = { pursuit: elPursuitPanel, market: elMarketPanel, audio: elAudioPanel, rest: elRestPanel };
  const p = map[kind]; if (p) p.classList.remove('open'); v44Panels[kind] = false;
}
function v44CloseAllPanels() { for (const k of Object.keys(v44Panels)) v44ClosePanel(k); }
function v44AnyPanelOpen() { return !!(v44Panels.pursuit || v44Panels.market || v44Panels.audio || v44Panels.rest); }
function v44RenderPanel(kind) {
  if (kind === 'pursuit') v44RenderPursuitPanel(); else if (kind === 'market') v44RenderMarketPanel(); else if (kind === 'audio') v44RenderAudioPanel(); else if (kind === 'rest') v44RenderRestPanel();
}
function v44Kv(box, k, v, cls) { box.appendChild(v44El('span', null, k)); box.appendChild(v44El('b', cls || null, v)); }
function v44Sec(title, sub) {
  const sec = v44El('div', 'v4-sec'); const h = v44El('div', 'v4-h'); h.appendChild(v44El('b', null, title)); if (sub) h.appendChild(v44El('span', null, sub)); sec.appendChild(h);
  return sec;
}

function v44RenderPursuitPanel() {
  if (!elPursuitBody) return;
  v44Clear(elPursuitBody);
  const s = v44Pursuit.state();
  const kmh = Math.abs(state.speed) * 3.6;
  // --- role
  { const sec = v44Sec('ROLE — 역할', '시민(도주) · 경찰(순찰)');
    const row = v44El('div', 'v4-row');
    for (const [r, label] of [['civilian', '시민 (도주)'], ['patrol', '경찰 (순찰)']]) {
      const b = v44El('button', 'v4-chip' + (v44P.role === r ? ' on' : ''), label); b.dataset.role = r;
      b.addEventListener('click', (e) => { e.stopPropagation(); v44SetRole(r); });
      row.appendChild(b);
    }
    sec.appendChild(row);
    const kv = v44El('div', 'v4-kv');
    v44Kv(kv, '현재 역할', v44P.role === 'patrol' ? '경찰 (순찰) — AI 도주차 추격 · 체포 시 보상' : '시민 (도주) — 검문소 통과 · 추격 시 탈출');
    v44Kv(kv, '수배도', `${s.heat} / ${s.maxHeat}★ · 벌금 ${fmtNum(s.fine)} 코인`, s.heat > 0 ? 'warn' : '');
    v44Kv(kv, '체포 게이지', `${Math.round(s.bust * 100)}% (${V44_PURSUIT.BUST_SECONDS}초 근접 유지)`, s.bust > 0.6 ? 'warn' : '');
    v44Kv(kv, '탈출까지', s.escapeT > 0.05 ? `${(V44_PURSUIT.ESCAPE_SECONDS - s.escapeT).toFixed(1)}초 · 반경 ${V44_PURSUIT.ESCAPE_RADIUS} m 밖 · 터널/인제 시야 차단` : '—');
    v44Kv(kv, '기록', `체포 ${s.arrests} · 검거됨 ${s.caught} · 탈출 ${s.escapes} · 돌파 ${s.checkpointRuns} · 정상 통과 ${s.checkpointPasses}`);
    v44Kv(kv, '차단기/스파이크', `충돌 ${s.barrierHits}회 · 스파이크 ${s.spikeHits}회 · 누적 벌금 ${fmtNum(s.finesPaid)} · 보상 ${fmtNum(s.rewards)}`);
    sec.appendChild(kv);
    if (v44P.role === 'patrol' && !v44P.runner.active) {
      const rb = v44El('button', 'v4-btn', 'AI 도주차 출동 (솔로 추격 시작)'); rb.id = 'puSpawnRunner';
      rb.addEventListener('click', (e) => { e.stopPropagation(); v44SpawnAiRunner({ gap: 130, v: 24, heat: 2 }); v44RenderPursuitPanel(); });
      sec.appendChild(rb);
    }
    elPursuitBody.appendChild(sec); }
  // --- checkpoints
  { const sec = v44Sec('CHECKPOINTS — 검문소 3곳', '콘 · 차단기 · 사이렌 폴 · 스파이크/감속존');
    for (const cp of v44P.checkpoints) {
      const d = Math.abs(wrapDelta(state.s, cp.def.s));
      const card = v44El('div', 'v44-card' + (v44P.lastCheckpoint && v44P.lastCheckpoint.cpId === cp.def.id ? ' me' : ''));
      const top = v44El('div', 'c-top'); top.appendChild(v44El('b', null, `${cp.def.name} · ${cp.def.en}`)); top.appendChild(v44El('span', null, `s ${cp.def.s} m · ${Math.round(d)} m`)); card.appendChild(top);
      card.appendChild(v44El('div', 'c-desc', `개방 차선(lat −0.15~3.15) 45 km/h 이하 = 정검 통과 · 45 km/h 초과 = 돌파 수배 +1 · 왼쪽 차단기 차선(lat −5.2~−0.5) 충돌 = +1 · 스파이크(lat 3.2~5.6) = 타이어 감속`));
      const row = v44El('div', 'v4-row');
      const go = v44El('button', 'v4-chip', '검문소 앞으로 이동');
      go.addEventListener('click', (e) => { e.stopPropagation(); v45ExitAnyCourse(); v44TeleportS((cp.def.s - 40 + L) % L); state.lat = 0; state.latVel = 0; state.speed = 0; snapCamera(); toast(`${cp.def.name} 접근 — 속도를 45 km/h 이하로`, 1.8); v44RenderPursuitPanel(); });
      row.appendChild(go);
      card.appendChild(row); sec.appendChild(card);
    }
    elPursuitBody.appendChild(sec); }
  // --- chase status
  { const sec = v44Sec('CHASE — 추격 현황', `현재 ${Math.round(kmh)} km/h`);
    const kv = v44El('div', 'v4-kv');
    if (v44P.role === 'civilian') {
      v44Kv(kv, 'AI 순찰차', v44P.patrol.active ? `추격 중 · 거리 ${v44P.lastDist == null ? '—' : Math.round(v44P.lastDist) + ' m'} · ${Math.round(v44P.patrol.v * 3.6)} km/h` : '대기 (수배 발생 시 자동 출동)', v44P.patrol.active ? 'warn' : '');
      v44Kv(kv, '사이렌', v44Siren.stats().on ? `ON · 활성 노드 ${v44Siren.stats().active} · 누수 ${v44Siren.stats().leaks}` : 'OFF');
    } else {
      v44Kv(kv, 'AI 도주차', v44P.runner.active ? `도주 중 · 거리 ${v44P.lastDist == null ? '—' : Math.round(v44P.lastDist) + ' m'} · ${Math.round(v44P.runner.v * 3.6)} km/h · 수배 ${v44P.runner.heat}★` : '없음 — 위 “AI 도주차 출동” 버튼', v44P.runner.active ? 'warn' : '');
    }
    v44Kv(kv, '최근 이벤트', s.lastEvent ? `${s.lastEvent.type}${s.lastEvent.reason ? ' · ' + s.lastEvent.reason : ''}` : '—');
    if (v44P.lastBust) v44Kv(kv, '최근 체포', `${v44P.lastBust.role === 'patrol' ? '경찰 보상 ' + fmtNum(v44P.lastBust.reward) : '벌금 ' + fmtNum(v44P.lastBust.paid)} 코인`);
    sec.appendChild(kv);
    sec.appendChild(v44El('div', 'v4-sub', '수배도와 체포/탈출 판정은 서버(멀티) 또는 pursuit_system.js(솔로)가 계산합니다. 솔로 AI 차량은 “AI 순찰차”·“AI 도주차”로 표시되며 가짜 플레이어 이름은 없습니다.'));
    elPursuitBody.appendChild(sec); }
  // --- multiplayer
  { const sec = v44Sec('MULTIPLAYER — pursuit 프로토콜', 'pursuit_role · pursuit_state · pursuit_checkpoint · pursuit_bust');
    const st = mpUI ? mpUI.state() : null; const online = !!(st && st.status === 'online');
    sec.appendChild(v44El('div', 'v4-sub', online ? '온라인 — 역할·상태·검문소·체포가 서버 권위 판정으로 같은 방 플레이어에게 중계됩니다.' : '오프라인 — 공개 서버 미배포. 솔로 AI 순찰차/도주차로 동일 규칙을 플레이합니다. 멀티 연결 시 서버가 수배도 상승/체포를 권위 판정합니다.'));
    const rows = Object.entries(v44P.online.roles);
    if (!rows.length) sec.appendChild(v44El('div', 'v4-sub', '수신된 원격 추격 상태 없음'));
    for (const [id, r] of rows) {
      const stt = v44P.online.states[id];
      sec.appendChild(v44El('div', 'mp-row', `${r.name || id.slice(0, 8)} · ${r.role === 'patrol' ? '경찰' : '시민'}${stt ? ` · 수배 ${stt.heat}★ · ${Math.round(stt.kmh || 0)} km/h` : ''}`));
    }
    if (online) { const ids = Object.entries(v44P.online.states).filter(([id, stt]) => stt.heat > 0 && (v44P.online.roles[id] || {}).role !== 'patrol');
      for (const [id, stt] of ids) { const row = v44El('div', 'mp-row'); row.appendChild(v44El('b', null, `${(v44P.online.roles[id] || {}).name || id.slice(0, 6)} · 수배 ${stt.heat}★`)); const b = v44El('button', 'v4-chip', '체포 요청'); b.addEventListener('click', (e) => { e.stopPropagation(); v44MpSendPursuitBust(id); toast('체포 판정을 서버에 요청했습니다', 1.4); }); row.appendChild(b); sec.appendChild(row); }
    }
    elPursuitBody.appendChild(sec); }
  if (elPursuitStatus) { elPursuitStatus.dataset.state = v44P.role === 'patrol' ? 'patrol' : (s.heat > 0 ? 'chase' : 'off'); elPursuitStatus.textContent = v44P.role === 'patrol' ? `순찰 · 체포 ${s.arrests}` : (s.heat > 0 ? `수배 ${s.heat}성 · 추격 중` : '시민'); }
}

function v44ListingDesc(l) {
  const tune = l.tuning && l.tuning.length ? l.tuning.map((p) => { const t = tuningPartById(p); return t ? t.name : p; }).join(' · ') : '기본 (장착 튜닝 없음)';
  const livery = l.livery ? ('승계 · base ' + String(l.livery.base || l.livery.schema || 'spec').slice(0, 16) + (l.livery.number != null ? ' · #' + String(l.livery.number).padStart(2, '0') : '')) : '없음';
  const wash = l.wash ? `먼지 ${Math.round(l.wash.dust || 0)}% · 흙 ${Math.round(l.wash.mud || 0)}%` : '기본';
  return `튜닝 ${l.tuning ? l.tuning.length : 0}종: ${tune} | 리버리 ${livery} | 주행 ${fmtNum(Math.round(l.odometerKm || 0))} km | 세차 ${wash}${l.fuelType ? ' | 연료 ' + l.fuelType : ''}`;
}
function v44ListingCard(l, ctx) {
  const card = v44El('div', 'v44-card' + (ctx.own ? ' me' : '')); card.dataset.listing = l.id;
  const top = v44El('div', 'c-top');
  const title = v44El('b', null, `${l.carName}${l.brand ? ' · ' + l.brand : ''}`);
  const tagCls = l.source === 'test' ? 'test' : l.source === 'online' ? 'online' : 'local';
  title.appendChild(v44El('i', 'v44-tag ' + tagCls, l.source === 'test' ? '테스트 매물' : l.source === 'online' ? '온라인' : '로컬 매물'));
  if (l.mode === 'auction') title.appendChild(v44El('i', 'v44-tag gold', '경매'));
  top.appendChild(title);
  const price = l.mode === 'auction' ? (l.topBid != null ? `${fmtNum(l.topBid)} 코인 · 최고 입찰` : `${fmtNum(l.price)} 코인 · 시작가`) : `${fmtNum(l.price)} 코인`;
  top.appendChild(v44El('span', null, price));
  card.appendChild(top);
  card.appendChild(v44El('div', 'c-desc', v44ListingDesc(l)));
  let statusTxt = l.status === 'sold' ? `판매 완료 · ${fmtNum(l.soldPrice || 0)}코인` : l.status === 'cancelled' ? '등록 취소' : l.status === 'expired' ? '유찰 / 만료' : '';
  if (l.status === 'active' && l.mode === 'auction') {
    const left = Math.max(0, Math.ceil(((l.expiresAt || 0) - Date.now()) / 1000));
    statusTxt = `최고 입찰 ${l.topBid != null ? fmtNum(l.topBid) + '코인 (' + (l.topBidderName || '') + ')' : '없음'} · 입찰 ${l.bidCount}회 · 남은 시간 ${left}s · 최소 단위 +${fmtNum(l.bidStep)}`;
  }
  if (l.status === 'active' && l.mode === 'buy') statusTxt = ctx.own ? '차고에서 잠금 — 매물로 등록됨 (중복 판매 방지)' : '즉시 구매 가능';
  card.appendChild(v44El('div', 'c-desc', statusTxt));
  const row = v44El('div', 'v4-row');
  if (ctx.own && l.status === 'active') {
    const canc = v44El('button', 'v4-chip', '등록 취소'); canc.addEventListener('click', (e) => { e.stopPropagation(); v44MarketCancel(l.id); }); row.appendChild(canc);
    if (testMode) {
      const t = v44El('button', 'v4-btn dim', l.mode === 'auction' ? '테스트 낙찰 체결 (테스트 모드)' : '테스트 판매 체결 (테스트 모드)');
      t.addEventListener('click', (e) => { e.stopPropagation(); v44MarketTestSell(l.id); }); row.appendChild(t);
    }
  }
  if (!ctx.own && l.status === 'active') {
    if (l.mode === 'buy') {
      const buy = v44El('button', 'v4-btn', `즉시 구매 · ${fmtNum(l.price)}코인`); buy.dataset.buy = l.id;
      buy.addEventListener('click', (e) => { e.stopPropagation(); v44MarketBuy(l.id); }); row.appendChild(buy);
    } else {
      const min = l.topBid == null ? l.price : l.topBid + l.bidStep;
      const inp = v44El('input', 'v44-inp'); inp.type = 'number'; inp.min = String(min); inp.step = String(l.bidStep || 50); inp.value = String(min); inp.dataset.bidInput = l.id;
      const bidB = v44El('button', 'v4-btn', `입찰 · 최소 ${fmtNum(min)}코인`); bidB.dataset.bid = l.id;
      bidB.addEventListener('click', (e) => { e.stopPropagation(); const a = inp.value; v44MarketBid(l.id, a); });
      row.appendChild(inp); row.appendChild(bidB);
    }
  }
  if (row.children.length) card.appendChild(row);
  return card;
}
function v44RenderMarketPanel() {
  if (!elMarketBody) return;
  v44Clear(elMarketBody);
  const st = v44Market.state(); const c = st.counts;
  v44MarketMenu();
  // --- wallet & honest status
  { const sec = v44Sec('MARKET — 거래 현황', `${fmtNum(save.coins)} 코인`);
    const kv = v44El('div', 'v4-kv');
    v44Kv(kv, '내 매물', `${c.local}건 (로컬)`); v44Kv(kv, '테스트 매물', `${c.test}건 — 기본 0건, 테스트 모드의 [테스트 매물 1건 생성] 버튼으로만 생성 (저장 안 됨)`, c.test ? 'warn' : '');
    v44Kv(kv, '온라인 매물', `${c.online}건${st.onlineActive ? '' : ' — 오프라인 (공개 서버 미배포)'}`);
    v44Kv(kv, '누적 거래', `판매 ${c.sold} · 취소 ${c.cancelled} · 만료 ${c.expired} · 입찰 ${st.bids}`);
    sec.appendChild(kv);
    sec.appendChild(v44El('div', 'v4-sub', '오프라인에서는 본인이 올린 매물만 표시됩니다. 가짜 유저·허위 시세는 없습니다. 온라인 방에 연결하면 같은 방 플레이어의 매물이 서버 중계로 합산됩니다.'));
    if (testMode) {
      const tr = v44El('div', 'v4-row');
      const t = v44El('button', 'v4-btn dim', '[테스트 매물 1건 생성]'); t.id = 'mkTestSeed';
      t.addEventListener('click', (e) => { e.stopPropagation(); v44MarketTestSeed(); }); tr.appendChild(t);
      sec.appendChild(tr);
      sec.appendChild(v44El('div', 'v44-note', '테스트 모드 전용 — 현재 모드(' + (v44Mk.mode === 'auction' ? '경매' : '즉시구매') + ')에 맞춰 1건만 생성되며 localStorage에 저장되지 않습니다.'));
    }
    elMarketBody.appendChild(sec); }
  // --- register
  { const sec = v44Sec('SELL — 내 차고에서 매물 등록', '튜닝·리버리·주행거리·세차 상태 그대로 승계');
    const ownedFree = (save.ownedCars || []).filter((id) => !v44Market.isLocked(id));
    if (!v44Mk.carId || !ownedFree.includes(v44Mk.carId)) v44Mk.carId = ownedFree[0] || null;
    const carRow = v44El('div', 'v4-row mk-cars');
    for (const id of ownedFree) {
      const b = v44El('button', 'v4-chip' + (v44Mk.carId === id ? ' on' : ''), getBrandInfo(id).fullName || id); b.dataset.car = id;
      b.addEventListener('click', (e) => { e.stopPropagation(); v44Mk.carId = id; v44RenderMarketPanel(); }); carRow.appendChild(b);
    }
    if (!ownedFree.length) sec.appendChild(v44El('div', 'v4-sub', '등록 가능한 차량이 없습니다 (모든 차량이 매물로 잠겨 있음)'));
    sec.appendChild(carRow);
    const modeRow = v44El('div', 'v4-row');
    for (const [m, lab] of [['buy', '즉시구매'], ['auction', '경매 (시작가 · 입찰 단위 · 마감 타이머)']]) {
      const b = v44El('button', 'v4-chip' + (v44Mk.mode === m ? ' on' : ''), lab); b.dataset.mode = m;
      b.addEventListener('click', (e) => { e.stopPropagation(); v44Mk.mode = m; v44RenderMarketPanel(); }); modeRow.appendChild(b);
    }
    sec.appendChild(modeRow);
    const inpRow = v44El('div', 'v4-row');
    const mkInp = (id, label, val, ph) => { const l = v44El('span', 'v4-sub', label); const i = v44El('input', 'v44-inp'); i.type = 'number'; i.id = id; i.value = String(val); i.placeholder = ph || ''; return [l, i]; };
    inpRow.appendChild(mkInp('mkPrice', v44Mk.mode === 'auction' ? '시작가' : '즉시구매가', v44Mk.price, '1200')[0]); inpRow.appendChild(mkInp('mkPrice', '', v44Mk.price, '1200')[1]);
    if (v44Mk.mode === 'auction') { inpRow.appendChild(mkInp('mkBidStep', '입찰 단위', v44Mk.bidStep, '100')[0]); inpRow.appendChild(mkInp('mkBidStep', '', v44Mk.bidStep, '100')[1]); inpRow.appendChild(mkInp('mkDuration', '마감(초)', v44Mk.durationSec, '180')[0]); inpRow.appendChild(mkInp('mkDuration', '', v44Mk.durationSec, '180')[1]); }
    sec.appendChild(inpRow);
    const regRow = v44El('div', 'v4-row');
    const reg = v44El('button', 'v4-btn', '매물 등록 (차고에서 잠금)'); reg.id = 'mkCreate'; reg.disabled = !v44Mk.carId;
    reg.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!v44Mk.carId) { toast('등록할 차량을 선택하세요', 1.4); return; }
      if (state.carId === v44Mk.carId && garage.car === v44Mk.carId) { toast('현재 탑승 중인 차량은 먼저 다른 차로 바꿔야 등록할 수 있습니다', 1.8); return; }
      const priceV = document.getElementById('mkPrice') ? document.getElementById('mkPrice').value : v44Mk.price;
      const stepV = document.getElementById('mkBidStep') ? document.getElementById('mkBidStep').value : v44Mk.bidStep;
      const durV = document.getElementById('mkDuration') ? document.getElementById('mkDuration').value : v44Mk.durationSec;
      v44Mk.price = priceV; v44Mk.bidStep = stepV; v44Mk.durationSec = durV;
      v44MarketCreate({ carId: v44Mk.carId, mode: v44Mk.mode, price: v44Mk.mode === 'auction' ? undefined : Number(priceV), startPrice: v44Mk.mode === 'auction' ? Number(priceV) : undefined, bidStep: Number(stepV), durationSec: Number(durV) });
    });
    regRow.appendChild(reg); sec.appendChild(regRow);
    sec.appendChild(v44El('div', 'v44-note', `등록 시 차량이 차고에서 빠져 “매물 상태”로 잠깁니다(중복 판매 불가). 등록 취소 시 원래 튜닝·리버리·주행거리·세차 상태 그대로 차고로 돌아옵니다. 가격 ${fmtNum(MARKET_LIMITS.MIN_PRICE)}~${fmtNum(MARKET_LIMITS.MAX_PRICE)} 코인.`));
    elMarketBody.appendChild(sec); }
  // --- my listings
  { const mine = st.listings.filter((l) => l.source === 'local' && l.status === 'active');
    const sec = v44Sec('MY LISTINGS — 내가 올린 매물', `${mine.length}건 · 로컬 매물`);
    if (!mine.length) sec.appendChild(v44El('div', 'v4-sub', '등록한 매물이 없습니다. 오프라인에서는 본인 매물만 거래소에 표시됩니다.'));
    for (const l of mine) sec.appendChild(v44ListingCard(l, { own: true }));
    elMarketBody.appendChild(sec); }
  // --- buyable (test + online)
  { const others = st.listings.filter((l) => l.source !== 'local' && l.status === 'active');
    const sec = v44Sec('LISTINGS — 구매 가능 매물', `테스트 ${c.test}건 · 온라인 ${c.online}건`);
    if (!others.length) sec.appendChild(v44El('div', 'v4-sub', '구매 가능한 매물이 없습니다. (기본 0건 — 테스트 매물은 테스트 모드에서만 [테스트 매물 1건 생성] 버튼으로 만듭니다. 공개 서버 미배포)'));
    for (const l of others) sec.appendChild(v44ListingCard(l, { own: false }));
    elMarketBody.appendChild(sec); }
  // --- history
  { const hist = st.listings.filter((l) => l.status !== 'active').slice(-8).reverse();
    if (hist.length) { const sec = v44Sec('HISTORY — 최근 거래', `${hist.length}건`);
      for (const l of hist) sec.appendChild(v44El('div', 'v4-sub', `${l.carName} · ${l.mode === 'auction' ? '경매' : '즉시구매'} · ${l.status === 'sold' ? '판매 ' + fmtNum(l.soldPrice || 0) + '코인' : l.status === 'cancelled' ? '취소 → 차고 복귀' : '만료/유찰'}${l.source === 'test' ? ' · 테스트 매물' : ''}`));
      elMarketBody.appendChild(sec); }
  }
}

function v44AudioLiveSync() {
  const rs = v44Rhythm.state(); const el = document.getElementById('rhLive');
  if (el) el.textContent = `BASS(40–160Hz) ${rs.bass.toFixed(3)} · RMS ${rs.rms.toFixed(3)} · BEAT ${rs.beatCount} · 노트 ${rs.notes} · 활성 노드 ${rs.active} · 누수 ${rs.leaks} · ctx ${rs.ctxState} · ${rs.trackName} ${rs.bpm} BPM · 무드 ${rs.moodName} ${rs.moodColor}`;
  const kb = document.getElementById('rhBassBtn'); if (kb) kb.textContent = `BASS ${rs.bass.toFixed(2)} ${rs.beat ? '● BEAT' : ''}`;
}
function v44RenderAudioPanel() {
  if (!elAudioBody) return;
  v44Clear(elAudioBody);
  const rs = v44Rhythm.state();
  v44RhythmMenu();
  // --- player
  { const sec = v44Sec('PLAYER — 드라이브 트랙 3종', `${rs.trackName} · ${rs.bpm} BPM`);
    const row = v44El('div', 'v4-row');
    const pp = v44El('button', 'v4-btn', rs.on ? '■ 정지' : '▶ 재생'); pp.id = 'rhPlayBtn';
    pp.addEventListener('click', (e) => { e.stopPropagation(); if (v44Rhythm.state().on) v44RhythmStop(); else v44RhythmPlay(); }); row.appendChild(pp);
    const nx = v44El('button', 'v4-chip', '다음 곡 ▶'); nx.id = 'rhNextBtn';
    nx.addEventListener('click', (e) => { e.stopPropagation(); const t = v44Rhythm.next(); if (v44Rhythm.state().on) v44RhythmPlay(t); else v44RhythmHudSync(v44Rhythm.energy()); v44RenderAudioPanel(); }); row.appendChild(nx);
    sec.appendChild(row);
    for (const t of RHYTHM_TRACKS) {
      const card = v44El('div', 'v44-card' + (t.id === rs.trackId ? ' me' : ''));
      const top = v44El('div', 'c-top'); const b = v44El('b', null, `${t.name} · ${t.en}`); b.appendChild(v44El('i', 'v44-tag gold', `${t.bpm} BPM`)); top.appendChild(b); top.appendChild(v44El('span', null, t.id === rs.trackId ? (rs.on ? '재생 중' : '선택됨') : '재생')); card.appendChild(top);
      card.appendChild(v44El('div', 'c-desc', t.desc));
      const rr = v44El('div', 'v4-row'); const tb = v44El('button', 'v4-chip' + (t.id === rs.trackId ? ' on' : ''), t.id === rs.trackId ? '현재 트랙' : '이 트랙 재생'); tb.dataset.track = t.id;
      tb.addEventListener('click', (e) => { e.stopPropagation(); v44RhythmPlay(t.id); v44RenderAudioPanel(); }); rr.appendChild(tb); card.appendChild(rr);
      sec.appendChild(card);
    }
    const vr = v44El('div', 'v4-row'); const vl = v44El('span', 'v4-sub', '볼륨'); const vi = v44El('input'); vi.type = 'range'; vi.min = '0'; vi.max = '100'; vi.value = String(Math.round(rs.volume * 100)); vi.id = 'rhVol'; vi.style.flex = '1'; vi.style.accentColor = '#C8A96A';
    const vt = v44El('b', null, Math.round(rs.volume * 100) + '%') ; vt.id = 'rhVolTxt';
    vi.addEventListener('input', () => { const v = v44Rhythm.setVolume(Number(vi.value) / 100); vt.textContent = Math.round(v * 100) + '%'; });
    vr.appendChild(vl); vr.appendChild(vi); vr.appendChild(vt); sec.appendChild(vr);
    sec.appendChild(v44El('div', 'v44-note', '모든 트랙은 Web Audio 오실레이터·노이즈로 즉석 합성합니다 — 외부 음원 파일 0 (저작권 음원 없음).'));
    elAudioBody.appendChild(sec); }
  // --- mood
  { const sec = v44Sec('MOOD — 실내 앰비언트 색상', `현재 ${rs.moodName} ${rs.moodColor}`);
    const row = v44El('div', 'v4-row');
    for (const m of RHYTHM_MOODS) {
      const b = v44El('button', 'v4-chip' + (m.id === rs.mood ? ' on' : ''), `${m.name} ${m.color}`); b.dataset.mood = m.id; b.style.borderColor = m.color;
      b.addEventListener('click', (e) => { e.stopPropagation(); v44Rhythm.setMood(m.id); v44RhythmHudSync(v44Rhythm.energy()); v44RenderAudioPanel(); }); row.appendChild(b);
    }
    sec.appendChild(row);
    sec.appendChild(v44El('div', 'v4-sub', '대시보드·도어 앰비언트 라이트 스트립과 우퍼 링이 이 색으로 빛나며, AnalyserNode 저음역(40–160 Hz) 비트에 맞춰 밝기와 펄스가 실시간으로 변합니다 (1인칭 cockpit).'));
    elAudioBody.appendChild(sec); }
  // --- live signal
  { const sec = v44Sec('LIVE SIGNAL — AnalyserNode FFT', '40–160 Hz 저음역');
    const kv = v44El('div', 'v4-kv');
    v44Kv(kv, '저음 에너지', `${rs.bass.toFixed(3)} (평균 ${rs.bassAvg.toFixed(3)} · 피크 ${rs.bassPeak.toFixed(3)})`, rs.bass > 0.05 ? 'ok' : '');
    v44Kv(kv, 'RMS / 레벨', `${rs.rms.toFixed(3)} / ${rs.level.toFixed(3)}`);
    v44Kv(kv, '비트 감지', `${rs.beatCount}회 · ${rs.beat ? '● BEAT' : '—'} · 강도 ${rs.beatStrength}`);
    v44Kv(kv, '노트 / 노드', `노트 ${rs.notes} · 활성 ${rs.active} · 누수 ${rs.leaks}`);
    v44Kv(kv, 'AudioContext', `${rs.ctxState} · ${rs.reason || '—'}`);
    sec.appendChild(kv);
    const live = v44El('div', 'v44-note', ''); live.id = 'rhLive'; sec.appendChild(live);
    const b = v44El('div', 'v4-sub', ''); b.id = 'rhBassBtn'; sec.appendChild(b);
    sec.appendChild(v44El('div', 'v4-sub', '멀티 동기화(cabin_audio)는 선택 항목 — 현재 버전은 로컬 재생만 지원합니다. M 음소거 시 게인 0 + 에너지 0으로 정지합니다.'));
    elAudioBody.appendChild(sec); v44AudioLiveSync(); }
}

function v44RenderRestPanel() {
  if (!elRestBody) return;
  v44Clear(elRestBody);
  const rst = v44Rest.snapshot(); const kmh = Math.abs(state.speed) * 3.6;
  v44RestMenu();
  // --- stops
  { const sec = v44Sec('REST STOPS — 새벽 휴게소 2곳', `${v44Rest.stampCount()}/${V44_PHOTO_SPOTS.length} 스탬프`);
    for (const def of V44_REST_STOPS) {
      const c = v44Stop3D[def.id]; const pw = v44PlayerWorld(); const d = c ? Math.hypot(c.x - pw.x, c.z - pw.z) : 9999;
      const card = v44El('div', 'v44-card' + (rst.inZoneStopId === def.id ? ' me' : ''));
      const top = v44El('div', 'c-top'); top.appendChild(v44El('b', null, `${def.name} · ${def.en}`)); top.appendChild(v44El('span', null, `${Math.round(d)} m`)); card.appendChild(top);
      card.appendChild(v44El('div', 'c-desc', `정차 존 반경 ${def.radius} m · 20 km/h 이하로 진입하면 메뉴 주문 가능 · 따뜻한 텅스텐 조명 · 메뉴 보드 ${rst.inZoneStopId === def.id ? '· 현재 정차 중!' : ''}`));
      const row = v44El('div', 'v4-row');
      const go = v44El('button', 'v4-chip', '휴게소로 이동'); go.dataset.stop = def.id;
      go.addEventListener('click', (e) => { e.stopPropagation(); v45ExitAnyCourse(); if (c) { v44TeleportS(c.s); state.lat = c.lat; state.latVel = 0; state.speed = 0; snapCamera(); toast(`${def.name} 도착 — 20 km/h 이하 정차 존`, 1.6); v44RenderRestPanel(); } });
      row.appendChild(go); card.appendChild(row); sec.appendChild(card);
    }
    elRestBody.appendChild(sec); }
  // --- food menu
  { const sec = v44Sec('MENU — 새벽 먹거리 4종', rst.inZoneStopId ? '정차 존 · 주문 가능' : '정차 존에서만 주문 가능');
    for (const f of V44_FOOD_MENU) {
      const cd = rst.cooldowns[f.id] || 0; const active = v44Rest.buffActive(f.id);
      const card = v44El('div', 'v44-card' + (active ? ' me' : '')); card.dataset.food = f.id;
      const top = v44El('div', 'c-top'); const b = v44El('b', null, `${f.name} · ${f.en}`); if (active) b.appendChild(v44El('i', 'v44-tag owned', '버프 중')); top.appendChild(b); top.appendChild(v44El('span', null, `${fmtNum(f.price)} 코인`)); card.appendChild(top);
      card.appendChild(v44El('div', 'c-desc', `${f.buff.label} — ${f.buff.desc} · 섭취 ${f.eatSec}s · 재구매 쿨다운 ${f.cooldownSec}s${cd > 0 ? ` · 쿨다운 ${Math.ceil(cd)}s` : ''}${rst.eating && rst.eating.foodId === f.id ? ' · 먹는 중…' : ''}`));
      const row = v44El('div', 'v4-row'); const fb = v44El('button', 'v4-btn', cd > 0 ? `쿨다운 ${Math.ceil(cd)}s` : `구매 · ${fmtNum(f.price)}코인`); fb.dataset.foodBtn = f.id; fb.disabled = !!rst.eating || cd > 0 || !rst.inZoneStopId;
      fb.addEventListener('click', (e) => { e.stopPropagation(); v44BuyFood(f.id); }); row.appendChild(fb); card.appendChild(row);
      sec.appendChild(card);
    }
    const act = Object.values(rst.buffs || {});
    const kv = v44El('div', 'v4-kv');
    v44Kv(kv, '먹는 중', rst.eating ? `${rst.eating.name} ${Math.round(rst.eating.progress * 100)}%` : '—', rst.eating ? 'ok' : '');
    v44Kv(kv, '활성 버프', act.length ? act.map((x) => `${x.label} ${x.left}s`).join(' · ') : '없음', act.length ? 'ok' : '');
    v44Kv(kv, '누적 구매', `${rst.purchases}회 · ${fmtNum(rst.spent)}코인`);
    sec.appendChild(kv);
    elRestBody.appendChild(sec); }
  // --- photo spots
  { const sec = v44Sec('PHOTO SPOTS — 인증샷 포토스팟 3곳', `스탬프 ${rst.stampCount}/${V44_PHOTO_SPOTS.length}`);
    for (const p of rst.stamps) {
      const card = v44El('div', 'v44-card' + (p.stamped ? ' me' : '')); card.dataset.spot = p.id;
      const top = v44El('div', 'c-top'); const b = v44El('b', null, `NO.${p.no} ${p.name} · ${p.en}`); if (p.stamped) b.appendChild(v44El('i', 'v44-tag owned', '스탬프 획득')); top.appendChild(b); top.appendChild(v44El('span', null, p.stamped ? p.stamp.date : '미획득')); card.appendChild(top);
      const near = v44NearPhotoId() === p.id;
      card.appendChild(v44El('div', 'c-desc', `포토스팟 프레임 좌표 s ${p.s} m · lat ${p.lat}${p.inje ? ' · 인제 서킷 (서킷 입장 필요)' : ''}${near ? ' · 현재 이 스팟 앞!' : ''}${p.stamped ? ' · 재촬영 시 보상 없음(사진만 갱신)' : ' · 첫 촬영 +200 코인'}`));
      const row = v44El('div', 'v4-row');
      if (!p.inje) { const c = v44Stop3D[p.stopId]; const go = v44El('button', 'v4-chip', '이동'); go.dataset.gotoSpot = p.id;
        go.addEventListener('click', (e) => { e.stopPropagation(); v45ExitAnyCourse(); if (c) { v44TeleportS(c.s); state.lat = c.lat; state.latVel = 0; state.speed = 0; snapCamera(); toast(`${p.name} 포토스팟 도착 — P 키 또는 [촬영] 버튼`, 1.6); v44RenderRestPanel(); } }); row.appendChild(go); }
      const snap = v44El('button', 'v4-btn', near ? '촬영 (P) · PNG 저장' : '스팟 앞에서 촬영 가능'); snap.dataset.shoot = p.id; snap.disabled = !near;
      snap.addEventListener('click', async (e) => { e.stopPropagation(); await v44TakePhoto(p.id); }); row.appendChild(snap);
      card.appendChild(row); sec.appendChild(card);
    }
    if (v44PhotoLast) {
      const wrap = v44El('div', 'v44-card me');
      wrap.appendChild(v44El('div', 'c-desc', `마지막 스냅샷 · ${v44PhotoLast.place} · ${v44PhotoLast.date} · ${v44PhotoLast.carName} · NO.${v44PhotoLast.stampNo}${v44PhotoLast.newStamp ? ' · NEW STAMP +200코인' : ''} · ${v44PhotoLast.dataUrl ? Math.round(v44PhotoLast.dataUrl.length / 1024) + ' KB PNG' : ''}`));
      const img = v44El('img', 'v44-photo'); img.id = 'v44PhotoImg'; img.alt = 'photospot snapshot'; img.src = v44PhotoLast.dataUrl; wrap.appendChild(img);
      const row = v44El('div', 'v4-row'); const dl = v44El('button', 'v4-chip', 'PNG 다시 저장');
      dl.addEventListener('click', (e) => { e.stopPropagation(); try { const a = document.createElement('a'); a.href = v44PhotoLast.dataUrl; a.download = `snowdrift3d_${v44PhotoLast.spotId}_${Date.now()}.png`; document.body.appendChild(a); a.click(); a.remove(); toast('PNG 저장 — 인증샷', 1.4); } catch (err) { /* */ } }); row.appendChild(dl); wrap.appendChild(row);
      sec.appendChild(wrap);
    }
    elRestBody.appendChild(sec); }
}

// ---- 8) init: checkpoints · rest stop props · HUD lists · event wiring -----------------------------------
v44BuildCheckpoints();
v44BuildRestStops();
for (let i = 0; i < 16; i += 1) { const b = v44El('i'); if (elRhBars) elRhBars.appendChild(b); }
if (elRhMoodDots) for (const m of RHYTHM_MOODS) { const d = v44El('i'); d.style.background = m.color; d.dataset.mood = m.id; elRhMoodDots.appendChild(d); }
if (elRestHudRow) {
  for (const f of V44_FOOD_MENU) {
    const b = v44El('button', 'mh-btn', `${f.name} · ${f.price}`); b.dataset.foodHud = f.id;
    b.addEventListener('click', (e) => { e.stopPropagation(); v44BuyFood(f.id); });
    elRestHudRow.appendChild(b);
  }
}
if (elPursuitBtn) elPursuitBtn.addEventListener('click', (e) => { e.stopPropagation(); v44OpenPanel('pursuit'); });
if (elPursuitClose) elPursuitClose.addEventListener('click', (e) => { e.stopPropagation(); v44ClosePanel('pursuit'); });
if (elMarketBtn) elMarketBtn.addEventListener('click', (e) => { e.stopPropagation(); v44OpenPanel('market'); });
if (elMarketClose) elMarketClose.addEventListener('click', (e) => { e.stopPropagation(); v44ClosePanel('market'); });
if (elRhythmBtn) elRhythmBtn.addEventListener('click', (e) => { e.stopPropagation(); v44OpenPanel('audio'); });
if (elAudioClose) elAudioClose.addEventListener('click', (e) => { e.stopPropagation(); v44ClosePanel('audio'); });
if (elRestBtn) elRestBtn.addEventListener('click', (e) => { e.stopPropagation(); v44OpenPanel('rest'); });
if (elRestClose) elRestClose.addEventListener('click', (e) => { e.stopPropagation(); v44ClosePanel('rest'); });
if (elPuRoleBtn) elPuRoleBtn.addEventListener('click', (e) => { e.stopPropagation(); v44SetRole(v44P.role === 'patrol' ? 'civilian' : 'patrol'); });
if (elRestPrompt) elRestPrompt.addEventListener('click', (e) => { e.stopPropagation(); const ph = v44NearPhotoId(); if (ph) v44TakePhoto(ph); else v44OpenPanel('rest'); });

v44 = {
  pursuit: v44Pursuit, siren: v44Siren, P: v44P, market: v44Market, mk: v44Mk, rhythm: v44Rhythm, rest: v44Rest, cabin: v44Cabin,
  panels: v44Panels, photo3D: v44Photo3D, stop3D: v44Stop3D, lastPhoto: () => v44PhotoLast,
};
v44MarketMenu(); v44RhythmMenu(); v44RestMenu(); v44HudSync(true);

const v44DebugApi = {
  pursuit: {
    state: () => ({ ...v44Pursuit.state(), role: v44P.role, patrol: v44PatrolInfo(), runner: v44RunnerInfo(), siren: v44Siren.stats(), nearCp: v44P.nearCp, lastDist: v44P.lastDist == null ? null : +v44P.lastDist.toFixed(2), lastCheckpoint: v44P.lastCheckpoint, lastBust: v44P.lastBust, lastEscape: v44P.lastEscape, onlineRoles: { ...v44P.online.roles }, onlineStates: Object.keys(v44P.online.states).length }),
    setRole: (r) => v44SetRole(r), raiseHeat: (n, reason) => { const r = v44Pursuit.raiseHeat(n == null ? 1 : n, reason || '테스트'); if (v44P.role === 'civilian' && !v44P.patrol.active && !altWorld() && r.heat > 0) v44SpawnPatrol(); v44HudSync(true); return r; },
    clearHeat: () => { v44Pursuit.clearHeat('테스트'); v44StopPatrol(); v44StopRunner(); v44HudSync(true); return true; },
    checkpoints: () => v44P.checkpoints.map((c) => ({ id: c.def.id, name: c.def.name, s: c.def.s, x: +c.x.toFixed(1), z: +c.z.toFixed(1), meshes: c.group.children.length, arm: !!c.armPivot, lightIntensity: +c.light.intensity.toFixed(2), armAngle: +c.armPivot.rotation.z.toFixed(3) })),
    spawnPatrol: (o) => { v44SpawnPatrol(o || {}); return v44PatrolInfo(); }, stopPatrol: () => { v44StopPatrol(); return true; },
    setPatrol: (o = {}) => { const p = v44P.patrol; if (!p.active) v44SpawnPatrol(o); if (o.s != null) p.s = ((o.s % L) + L) % L; if (o.lat != null) p.lat = o.lat; if (o.frozen != null) p.frozen = !!o.frozen; if (o.v != null) p.v = o.v; return v44PatrolInfo(); },
    spawnRunner: (o) => v44SpawnAiRunner(o || {}), stopRunner: () => { v44StopRunner(); return true; },
    setRunner: (o = {}) => { const r = v44P.runner; if (!r.active) v44SpawnAiRunner(o); if (o.s != null) r.s = ((o.s % L) + L) % L; if (o.lat != null) r.lat = o.lat; if (o.v != null) r.v = o.v; if (o.frozen != null) r.frozen = !!o.frozen; return v44RunnerInfo(); },
    crossCheckpoint: (id, kmh) => { const cp = v44P.checkpoints.find((c) => c.def.id === id); if (!cp) return null; const res = v44Pursuit.crossCheckpoint(cp.def, cp.def.s - 1, cp.def.s + 0.5, kmh, L); if (res.crossed) v44P.lastCheckpoint = { ...res, name: cp.def.name }; v44HudSync(true); return res; },
    sirenStats: () => v44Siren.stats(),
    hud: () => ({ open: !!(elPursuitHud && elPursuitHud.classList.contains('open')), role: elPuRole ? elPuRole.textContent : '', stars: elPuStars ? elPuStars.querySelectorAll('i.lit').length : 0, phase: elPuPhase ? elPuPhase.textContent : '', dist: elPuDist ? elPuDist.textContent : '', bust: elPuBustTxt ? elPuBustTxt.textContent : '', escape: elPuEscapeTxt ? elPuEscapeTxt.textContent : '', menuVal: elPursuitMenuVal ? elPursuitMenuVal.textContent : '' }),
    panel: { open: () => v44OpenPanel('pursuit'), close: () => v44ClosePanel('pursuit'), text: () => (elPursuitBody ? elPursuitBody.textContent.slice(0, 1400) : ''), openState: () => ({ open: v44Panels.pursuit, panelOpen: !!(elPursuitPanel && elPursuitPanel.classList.contains('open')), status: elPursuitStatus ? elPursuitStatus.textContent : '' }) },
    onRole: (m) => v44OnPursuitRole(m), onState: (m) => v44OnPursuitState(m), onCheckpoint: (m) => v44OnPursuitCheckpoint(m), onBust: (m) => v44OnPursuitBust(m),
    constants: V44_PURSUIT, defs: V44_CHECKPOINT_DEFS, role: () => v44P.role,
  },
  market: {
    state: () => v44Market.state(), listings: () => v44Market.listings(), create: (p) => v44MarketCreate(p), cancel: (id) => v44MarketCancel(id), buy: (id) => v44MarketBuy(id), bid: (id, a) => v44MarketBid(id, a),
    testSeed: () => v44MarketTestSeed(), testSell: (id) => v44MarketTestSell(id), testBidOwn: (id) => { const r = v44Market.testBidOwn(save, id); if (v44Panels.market) v44RenderMarketPanel(); return r; },
    tick: (t) => { const evs = v44Market.tick(save, t); if (evs.length) { persist(); refreshWalletUI(); v44MarketMenu(); if (v44Panels.market) v44RenderMarketPanel(); } return evs; },
    isLocked: (id) => v44Market.isLocked(id), lockedCarIds: () => v44Market.lockedCarIds(), minNextBid: (id) => v44Market.minNextBid(v44Market.byId(id)),
    open: () => v44OpenPanel('market'), close: () => v44ClosePanel('market'),
    openState: () => ({ open: v44Panels.market, panelOpen: !!(elMarketPanel && elMarketPanel.classList.contains('open')), note: elMarketNote ? elMarketNote.textContent : '', state: elMarketNote ? elMarketNote.dataset.state : '', cards: elMarketBody ? elMarketBody.querySelectorAll('.v44-card').length : 0, text: elMarketBody ? elMarketBody.textContent.slice(0, 1800) : '', menuVal: elMarketMenuVal ? elMarketMenuVal.textContent : '', testSeedBtn: !!(document.getElementById('mkTestSeed')) }),
    onList: (m) => v44OnMarketList(m), onSold: (m) => v44OnMarketSold(m), onBid: (m) => v44OnMarketBid(m), onExpired: (m) => v44OnMarketExpired(m), setOnline: (on) => { const r = v44Market.setOnlineActive(on); v44MarketMenu(); if (v44Panels.market) v44RenderMarketPanel(); return r; },
    key: MARKET_STORAGE_KEY, limits: MARKET_LIMITS, onChange: (fn) => v44Market.onChange(fn), mode: (m) => { if (m) v44Mk.mode = m; return v44Mk.mode; }, selectCar: (id) => { v44Mk.carId = id; return v44Mk.carId; },
  },
  rhythm: {
    state: () => v44Rhythm.state(), energy: () => v44Rhythm.energy(), play: (id) => v44RhythmPlay(id), stop: () => v44RhythmStop(), toggle: () => { if (v44Rhythm.state().on) v44RhythmStop(); else v44RhythmPlay(); return v44Rhythm.state().on; },
    next: () => { const t = v44Rhythm.next(); if (v44Rhythm.state().on) v44RhythmPlay(t); return t; }, setTrack: (id) => v44RhythmPlay(id), setVolume: (v) => v44Rhythm.setVolume(v), setMood: (id) => { const m = v44Rhythm.setMood(id); v44RhythmHudSync(v44Rhythm.energy()); return m; }, cycleMood: () => v44Rhythm.cycleMood(),
    sample: (dt) => v44Rhythm.sample(dt), debug: () => v44Rhythm._debug(), testVoice: (p) => v44Rhythm._testVoice(p),
    cabin: () => ({ visible: v44Cabin.group.visible, parentIsCamera: v44Cabin.group.parent === camera, strips: 3, woofer: !!v44Cabin.woofer, runtime: { ...v44Cabin.runtime }, stripColor: v44Cabin.stripMat.color.getHexString(), stripBrightness: +Math.max(v44Cabin.stripMat.color.r, v44Cabin.stripMat.color.g, v44Cabin.stripMat.color.b).toFixed(3), wheeloScale: +v44Cabin.cone.scale.x.toFixed(3), stripPos: v44Cabin.dash.position.toArray().map((x) => +x.toFixed(2)) }),
    hud: () => ({ open: !!(elRhythmHud && elRhythmHud.classList.contains('open')), track: elRhTrack ? elRhTrack.textContent : '', bass: elRhBass ? elRhBass.textContent : '', bars: elRhBars ? elRhBars.children.length : 0, barHeights: elRhBars ? [...elRhBars.children].map((b) => parseFloat(b.style.height) || 0) : [], barColor: elRhBars && elRhBars.children[0] ? elRhBars.children[0].style.background : '', menuVal: elRhythmMenuVal ? elRhythmMenuVal.textContent : '' }),
    open: () => v44OpenPanel('audio'), close: () => v44ClosePanel('audio'),
    openState: () => ({ open: v44Panels.audio, panelOpen: !!(elAudioPanel && elAudioPanel.classList.contains('open')), note: elAudioNote ? elAudioNote.textContent : '', text: elAudioBody ? elAudioBody.textContent.slice(0, 1600) : '', tracks: elAudioBody ? elAudioBody.querySelectorAll('[data-track]').length : 0, moods: elAudioBody ? elAudioBody.querySelectorAll('[data-mood]').length : 0, live: document.getElementById('rhLive') ? document.getElementById('rhLive').textContent : '' }),
    tracks: RHYTHM_TRACKS, moods: RHYTHM_MOODS,
  },
  rest: {
    state: () => v44Rest.snapshot(), stops: () => V44_REST_STOPS.map((d) => { const c = v44Stop3D[d.id]; return { id: d.id, name: d.name, en: d.en, s: c ? Math.round(c.s) : d.s, lat: c ? c.lat : d.lat, x: c ? +c.x.toFixed(1) : null, z: c ? +c.z.toFixed(1) : null, meshes: c && c.group ? c.group.children.length : 0, lights: c && c.group ? c.group.children.filter((o) => o.isPointLight).length : 0 }; }),
    spots: () => V44_PHOTO_SPOTS.map((p) => { const c = v44Photo3D[p.id] || v44Stop3D[p.stopId || ''] || null; return { id: p.id, no: p.no, name: p.name, s: c && c.s != null ? Math.round(c.s) : p.s, lat: p.lat, inje: !!p.inje, x: c ? +c.x.toFixed(1) : null, z: c ? +c.z.toFixed(1) : null, radius: p.radius }; }),
    menu: () => V44_FOOD_MENU.map((f) => ({ ...f, buff: { ...f.buff } })), nearPhoto: () => v44NearPhotoId(), photo2D: () => ({ ...v44Photo3D, 'photo-inje': v44Photo3D['photo-inje'] ? { visible: v44Photo3D['photo-inje'].group.visible } : null }),
    buy: (id) => v44BuyFood(id), takePhoto: (id) => v44TakePhoto(id), lastPhoto: () => (v44PhotoLast ? { ...v44PhotoLast } : null),
    moveToStop: (id) => { const c = v44Stop3D[id]; if (!c) return null; v45ExitAnyCourse(); v44TeleportS(c.s); state.lat = c.lat; state.latVel = 0; state.speed = 0; snapCamera(); return { s: c.s, lat: c.lat }; },
    moveToSpot: (id) => { const sp = V44_PHOTO_SPOTS.find((p) => p.id === id); if (!sp) return null; if (sp.inje) { if (!inje.active) v420EnterInje(); state.s = sp.s; state.lat = sp.lat; state.latVel = 0; state.speed = 0; snapCamera(); return { s: sp.s, lat: sp.lat, inje: true }; } const c = v44Stop3D[sp.stopId]; if (!c) return null; v45ExitAnyCourse(); v44TeleportS(c.s); state.lat = c.lat; state.latVel = 0; state.speed = 0; snapCamera(); return { s: c.s, lat: c.lat }; },
    buffActive: (id) => v44Rest.buffActive(id), activeBuffs: () => v44Rest.activeBuffs(),
    hud: () => ({ open: !!(elRestHud && elRestHud.classList.contains('open')), name: elRestHudName ? elRestHudName.textContent : '', info: elRestHudInfo ? elRestHudInfo.textContent : '', promptOpen: !!(elRestPrompt && elRestPrompt.classList.contains('open')), prompt: elRestPrompt ? elRestPrompt.textContent : '', buttons: elRestHudRow ? elRestHudRow.children.length : 0, eatFill: elRestEatFill ? elRestEatFill.style.width : '', menuVal: elRestMenuVal ? elRestMenuVal.textContent : '' }),
    open: () => v44OpenPanel('rest'), close: () => v44ClosePanel('rest'),
    openState: () => ({ open: v44Panels.rest, panelOpen: !!(elRestPanel && elRestPanel.classList.contains('open')), note: elRestNote ? elRestNote.textContent : '', text: elRestBody ? elRestBody.textContent.slice(0, 1800) : '', previewSrc: v44PhotoLast ? v44PhotoLast.dataUrl.slice(0, 40) : null, imgPresent: !!document.getElementById('v44PhotoImg') }),
    constants: V44_REST_DEFAULTS,
  },
  panelsOpen: () => ({ ...v44Panels }),
};

// ==================================================================================================
// V4.5 — 계절·노면 진짜 물리 · 개인 차고 쇼룸 · 북악 와인딩 + 고스트 타임어택 · 크루 · 차박 + 실내 소품
// ==================================================================================================
const v45El = v44El, v45Clear = v44Clear;
const v45Panels = { season: false, showroom: false, winding: false, crew: false, camp: false };
const v45Rt = { hudT: 0, campT: 0, crewT: 0, lastDist: 0, lastCrewFlush: 0, windHudT: 0 };

// ---- 1) season / road physics · snow chains ---------------------------------------------------------------
function altWorld() { return inje.active || !!(v45 && v45.winding && v45.winding.active); }
function v45SeasonId() { return SP.SEASON_IDS.includes(save.v45 && save.v45.season) ? save.v45.season : 'auto'; }
function v45RoadId() { const r = save.v45 && save.v45.road; return SP.ROAD_IDS.includes(r) ? r : 'auto'; }
function v45AutoPhys() { return SP.autoPhysics(state.carSpec && state.carSpec.tireId ? state.carSpec.tireId : 'snow'); }
function v45RefreshPhys() { const rid = v45RoadId(); v45.lastPhys = rid === 'auto' ? v45AutoPhys() : SP.roadPhysics(rid, { chains: v45ChainsOn(), kmh: Math.abs(state.speed) * 3.6 }); return v45.lastPhys; }
function v45PhysNow() { const rid = v45RoadId(); return rid === 'auto' ? v45AutoPhys() : SP.roadPhysics(rid, { chains: v45ChainsOn(), kmh: Math.abs(state.speed) * 3.6 }); }
function v45ChainsOn() { return !!(save.v45 && save.v45.chainsOwned && save.v45.chainsOn); }
function v45TopMul() { return v45 && v45.lastPhys ? v45.lastPhys.topMul : 1; }
function v45RoadSurface() { const r = SP.roadById(v45RoadId()); return r.auto ? 'asphalt' : r.tireSurface; }
function v45GripMod(gr) {
  if (v45RoadId() === 'auto') { const p = v45AutoPhys(); if (v45) v45.lastPhys = p; return { ...gr, grip: gr.grip, v45: p }; }
  const p = SP.roadPhysics(v45RoadId(), { chains: v45ChainsOn(), kmh: Math.abs(state.speed) * 3.6, tireId: gr.tset ? gr.tset.tireId : 'snow' });
  if (v45) v45.lastPhys = p;
  return { ...gr, grip: gr.grip * p.gripMul, v45: p };
}
function v45SetSeason(id) {
  if (!SP.SEASON_IDS.includes(id)) return null;
  save.v45.season = id; persist(); v45RefreshPhys(); v45SyncHud(true);
  if (v45Panels.season) v45RenderSeasonPanel();
  toast(`계절 · ${SP.seasonById(id).name} — 하늘·안개·광원 톤이 바뀝니다`, 1.6);
  return SP.seasonById(id);
}
function v45SetRoad(id) {
  if (!SP.ROAD_IDS.includes(id)) return null;
  save.v45.road = id; persist(); v45RefreshPhys(); v45SyncHud(true);
  if (v45Panels.season) v45RenderSeasonPanel();
  toast(`노면 · ${SP.roadById(id).name} (마찰 ×${SP.roadById(id).mu.toFixed(2)})`, 1.6);
  return SP.roadById(id);
}
function v45BuyChains() {
  if (save.v45.chainsOwned) return { ok: false, reason: 'owned' };
  if (!spendCoins(save, SP.CHAINS.price)) { toast(`코인이 부족합니다 — 스노우체인 ${fmtNum(SP.CHAINS.price)}코인`, 1.6); return { ok: false, reason: 'coins', need: SP.CHAINS.price }; }
  save.v45.chainsOwned = true; save.v45.chainsOn = true; persist(); refreshWalletUI(); v45RefreshPhys(); v45SyncHud(true);
  if (v45Panels.season) v45RenderSeasonPanel();
  toast('스노우체인 구매 · 장착 완료 — 결빙/폭설 그립 대폭 회복', 2.0); audio.chime();
  return { ok: true, price: SP.CHAINS.price };
}
function v45SetChains(on) {
  if (on && !save.v45.chainsOwned) return { ok: false, reason: 'need_buy' };
  save.v45.chainsOn = !!on && !!save.v45.chainsOwned; persist(); v45RefreshPhys(); v45SyncHud(true);
  if (v45Panels.season) v45RenderSeasonPanel();
  toast(save.v45.chainsOn ? '스노우체인 장착 — 건조 아스팔트 최고속 −4% · 소음 ↑' : '스노우체인 해제', 1.5);
  return { ok: true, on: save.v45.chainsOn };
}
function v45SeasonMenu() {
  if (elSeasonMenuVal) elSeasonMenuVal.textContent = `${SP.seasonById(v45SeasonId()).name} · ${SP.roadById(v45RoadId()).name}`;
  if (elSeasonNote) { elSeasonNote.textContent = v45ChainsOn() ? '체인 ON' : (save.v45.chainsOwned ? '체인 OFF' : '체인 미보유'); elSeasonNote.dataset.state = v45ChainsOn() ? 'on' : 'off'; }
  if (elCampNote) { const c = v45.camp.state(); elCampNote.textContent = c.buffActive ? '휴식 중' : (c.deployed ? '전개' : '대기'); elCampNote.dataset.state = c.deployed ? 'on' : 'off'; }
  if (elCrewNote) { const cs = v45Crew.state(); elCrewNote.textContent = cs.joined ? cs.honest : '미가입'; elCrewNote.dataset.state = cs.joined ? 'on' : 'off'; }
  if (elShowroomNote) { const sr = v45Showroom.state(); elShowroomNote.textContent = v45.showroom.active ? '전시 중' : `전시 ${sr.count}/${sr.max}`; elShowroomNote.dataset.state = v45.showroom.active ? 'on' : 'off'; }
  if (elWindingNote) { const b = v45.winding.book.get(); elWindingNote.textContent = b ? formatLap(b.time) : '기록 없음'; elWindingNote.dataset.state = b ? 'ok' : 'off'; }
}
function v45SyncMenuVals() {
  v45SeasonMenu();
  if (elShowroomMenuVal) elShowroomMenuVal.textContent = v45.showroom.active ? '전시 중' : `전시 ${v45Showroom.state().count}대`;
  if (elWindingMenuVal) elWindingMenuVal.textContent = v45.winding.active ? '주행 중' : `BEST ${formatLap(v45.winding.book.get() ? v45.winding.book.get().time : 0)}`;
  if (elCrewMenuVal) { const cs = v45Crew.state(); elCrewMenuVal.textContent = cs.joined ? crewFormatTag(cs.tag) : '미가입'; }
  if (elCampMenuVal) { const cs = v45.camp.state(); const eq = v45Interior.state().equippedCount; elCampMenuVal.textContent = `${cs.deployed ? '차박 ON' : '캠프 OFF'} · 소품 ${eq}/3`; }
  if (elCampNote) { const c = v45.camp.state(); elCampNote.textContent = c.buffActive ? '휴식 중' : (c.deployed ? '전개' : '대기'); elCampNote.dataset.state = c.deployed ? 'on' : 'off'; }
  if (elCrewNote) { const cs = v45Crew.state(); elCrewNote.textContent = cs.joined ? cs.honest : '미가입'; elCrewNote.dataset.state = cs.joined ? 'on' : 'off'; }
  if (elShowroomNote) { const sr = v45Showroom.state(); elShowroomNote.textContent = v45.showroom.active ? '전시 중' : `전시 ${sr.count}/${sr.max}`; elShowroomNote.dataset.state = v45.showroom.active ? 'on' : 'off'; }
  if (elWindingNote) { const b = v45.winding.book.get(); elWindingNote.textContent = b ? formatLap(b.time) : '기록 없음'; elWindingNote.dataset.state = b ? 'ok' : 'off'; }
}
function v45SyncHud(force) {
  v45SyncMenuVals();
  const p = v45PhysNow();
  const sName = SP.seasonById(v45SeasonId()).name, rName = SP.roadById(v45RoadId()).name;
  if (elShSeason) elShSeason.textContent = `${sName} · ${rName}`;
  if (elShGrip) elShGrip.textContent = `GRIP ×${p.gripMul.toFixed(2)}${v45ChainsOn() ? ' · 체인' : ''}`;
  if (elShHydro) {
    let msg = '건조 노면';
    if (p.auto) msg = '표준 노면 — 기존 날씨·지형 물리 그대로';
    else if (p.hydroplaning) msg = `수막현상 — 전륜 그립 −${Math.round((1 - p.hydroF) * 100)}%`;
    else if (p.road === 'wet') msg = p.hydroF < 1 ? `빗길 · 수막 ${Math.round((1 - p.hydroF) * 100)}%` : '빗길 · 85 km/h↑ 수막 주의';
    else if (p.road === 'ice') msg = v45ChainsOn() ? '결빙 · 체인 장착' : '결빙 — 체인 권장';
    else if (p.road === 'snow') msg = v45ChainsOn() ? '폭설 · 체인 장착' : '폭설 — 체인 권장';
    elShHydro.textContent = msg;
    elShHydro.classList.toggle('warn', !!p.hydroplaning);
  }
  if (elSeasonHud) { elSeasonHud.classList.toggle('hydro', !!p.hydroplaning); elSeasonHud.classList.toggle('open', state.mode === 'playing' && state.appMode === 'drive' && !state.photo.on && !(v45 && v45.showroom.active)); }
}

// ---- 2) personal garage showroom ------------------------------------------------------------------------
const v45Showroom = createShowroom({ save, persist, lockedIds: () => v44Market.lockedCarIds() });
function v45ShowroomFloorTexture(floorDef) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512;
  const c = cv.getContext('2d');
  c.fillStyle = '#' + floorDef.color.toString(16).padStart(6, '0'); c.fillRect(0, 0, 512, 512);
  if (floorDef.tile) {
    c.strokeStyle = floorDef.id === 'marble' ? 'rgba(120,116,110,0.55)' : 'rgba(255,255,255,0.10)'; c.lineWidth = 3;
    for (let i = 0; i <= 4; i += 1) { c.beginPath(); c.moveTo(i * 128, 0); c.lineTo(i * 128, 512); c.stroke(); c.beginPath(); c.moveTo(0, i * 128); c.lineTo(512, i * 128); c.stroke(); }
    if (floorDef.id === 'marble') {
      c.strokeStyle = 'rgba(90,86,80,0.28)'; c.lineWidth = 1.5;
      for (let k = 0; k < 14; k += 1) { c.beginPath(); let x = (k * 97) % 512, y = 0; c.moveTo(x, y); for (let j = 0; j < 6; j += 1) { x += ((k * 37 + j * 53) % 60) - 30; y += 90; c.lineTo(x, y); } c.stroke(); }
    }
  } else {
    for (let k = 0; k < 260; k += 1) { const x = (k * 131) % 512, y = (k * 73) % 512; c.fillStyle = k % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.09)'; c.fillRect(x, y, 46, 2); }
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(4, 3.2); tex.anisotropy = 4;
  return tex;
}
function v45ShowroomSignTexture() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 192;
  const c = cv.getContext('2d');
  c.fillStyle = '#0a0c11'; c.fillRect(0, 0, 1024, 192);
  c.strokeStyle = 'rgba(200,169,106,0.85)'; c.lineWidth = 4; c.strokeRect(14, 14, 996, 164);
  c.fillStyle = '#E3C98E'; c.font = '600 64px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('P R I V A T E   S H O W R O O M', 512, 92);
  c.font = '500 24px Inter, system-ui, sans-serif'; c.fillStyle = 'rgba(241,239,234,0.55)'; c.fillText('S N O W   D R I F T   3 D   ·   V 4 . 5', 512, 148);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return tex;
}
function v45BuildShowroom() {
  const sr = v45.showroom;
  if (sr.built) return;
  const g = new THREE.Group(); g.name = 'v45_showroom'; g.visible = false;
  const W = SHOWROOM_ROOM.w, D = SHOWROOM_ROOM.d, H = SHOWROOM_ROOM.h;
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x101319, roughness: 0.86, metalness: 0.08 });
  const wallMat2 = new THREE.MeshStandardMaterial({ color: 0x171b23, roughness: 0.7, metalness: 0.18 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xC8A96A, roughness: 0.32, metalness: 0.75, emissive: 0xC8A96A, emissiveIntensity: 0.22 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.42, metalness: 0.72 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x8d949e, roughness: 0.35, metalness: 0.85 });
  // floor (material updated by the staging preset)
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x0c0f15, roughness: 0.16, metalness: 0.62, envMapIntensity: 1.0 });
  const floorTex = v45ShowroomFloorTexture(srFloorById('obsidian'));
  floorMat.map = floorTex;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat); floor.rotation.x = -Math.PI / 2; floor.position.y = SHOWROOM_ROOM.floorY; g.add(floor);
  // ceiling + walls (enclosed room so the world sky never shows)
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ color: 0x07080b, roughness: 0.95 })); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; g.add(ceil);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallMat); back.position.set(0, H / 2, -D / 2); g.add(back);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallMat); front.position.set(0, H / 2, D / 2); front.rotation.y = Math.PI; g.add(front);
  const left = new THREE.Mesh(new THREE.PlaneGeometry(D, H), wallMat); left.position.set(-W / 2, H / 2, 0); left.rotation.y = Math.PI / 2; g.add(left);
  const right = new THREE.Mesh(new THREE.PlaneGeometry(D, H), wallMat); right.position.set(W / 2, H / 2, 0); right.rotation.y = -Math.PI / 2; g.add(right);
  // back feature wall: charcoal slat panels + gold trim + sign
  for (let i = 0; i < 19; i += 1) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.34, H - 0.5, 0.08), wallMat2); slat.position.set(-8.6 + i * 0.955, (H - 0.5) / 2, -D / 2 + 0.06); g.add(slat);
  }
  const signMat = new THREE.MeshBasicMaterial({ map: v45ShowroomSignTexture(), toneMapped: false });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.35), signMat); sign.position.set(0, H - 1.05, -D / 2 + 0.14); g.add(sign);
  for (const sgn of [-1, 1]) { const line = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, D - 0.6), trimMat); line.position.set(sgn * (W / 2 - 0.25), 0.09, 0); g.add(line); }
  const ceilStrip = new THREE.Mesh(new THREE.BoxGeometry(W - 2.4, 0.035, 0.07), new THREE.MeshBasicMaterial({ color: 0xe8dfc8, toneMapped: false })); ceilStrip.position.set(0, H - 0.08, 0.4); g.add(ceilStrip);
  // spotlight rigs — 3 colour-temperature spots + hero pin spot + rim point
  const mkSpot = (x, y, z, tx, ty, tz, angle, pen) => { const l = new THREE.SpotLight(0xfff0dc, pen, 30, angle, 0.55, 1.2); l.position.set(x, y, z); l.target.position.set(tx, ty, tz); g.add(l); g.add(l.target); return l; };
  const spots = [mkSpot(0, H - 0.35, 0.6, 0, 0.4, -2.9, 0.42, 150), mkSpot(-4.7, H - 0.35, 0.9, -4.7, 0.4, -2.2, 0.40, 95), mkSpot(4.7, H - 0.35, 0.9, 4.7, 0.4, -2.2, 0.40, 95), mkSpot(-6.8, H - 0.4, 3.2, -7.5, 0.4, 0.9, 0.42, 80), mkSpot(6.8, H - 0.4, 3.2, 7.5, 0.4, 0.9, 0.42, 80)];
  const fill = new THREE.HemisphereLight(0x9aa6bd, 0x101218, 0.42); g.add(fill);
  const rim = new THREE.PointLight(0x5b5f6b, 26, 16, 1.8); rim.position.set(0, 4.4, -5.6); g.add(rim);
  // fixtures (emissive cans above each spot)
  for (const sp of spots) { const can = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.22, 12), darkMat); can.position.copy(sp.position); can.lookAt(sp.target.position); g.add(can); }
  // hydraulic lift (two posts · top beam · platform · arms) — raises the hero car in slot 0
  const lift = new THREE.Group(); lift.name = 'v45_lift';
  const postGeo = new THREE.BoxGeometry(0.30, 2.9, 0.30);
  for (const sgn of [-1, 1]) { const post = new THREE.Mesh(postGeo, steelMat); post.position.set(sgn * 1.32, 1.45, -2.9); lift.add(post); const base = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.55), darkMat); base.position.set(sgn * 1.32, 0.04, -2.9); lift.add(base); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(2.94, 0.22, 0.30), darkMat); beam.position.set(0, 2.9, -2.9); lift.add(beam);
  const platform = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.12, 4.9), darkMat); platform.position.set(0, 0.08, -2.9); lift.add(platform);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.17, 0.02, 0.16), trimMat); stripe.position.set(0, 0.15, 0.5); platform.add(stripe);
  const armGeo = new THREE.BoxGeometry(0.16, 0.16, 4.4);
  for (const sgn of [-1, 1]) { const arm = new THREE.Mesh(armGeo, steelMat); arm.position.set(sgn * 1.32, 0.5, 0); platform.add(arm); }
  g.add(lift);
  // display pins/tape markers for the 6 slots
  for (const s of SHOWROOM_SLOTS) { const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.62, 28), new THREE.MeshBasicMaterial({ color: 0x2a2f3a, toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 0.5 })); ring.rotation.x = -Math.PI / 2; ring.position.set(s.x, 0.035, s.z); g.add(ring); }
  scene.add(g);
  Object.assign(sr, { group: g, built: true, floorMat, spots, fill, rim, lift, platform, beam, cars: [], hidden: [], camSaved: null, liftT: 0, dirtyFloor: false });
}
function v45ShowroomSyncCars() {
  const sr = v45.showroom; if (!sr.built) return; const layout = v45Showroom.layout();
  // reuse / rebuild car meshes (cheap traffic prototypes created from owned car classes)
  const used = new Set();
  for (let i = 0; i < layout.length; i += 1) {
    const def = layout[i];
    let slot = sr.cars[i];
    if (!slot) { const g = mpMakeRemoteCar(def.carId, i + 1); g.name = 'v45_showroom_car_' + i; sr.group.add(g); slot = sr.cars[i] = { group: g, carId: def.carId }; }
    else if (slot.carId !== def.carId) {
      sr.group.remove(slot.group); const g = mpMakeRemoteCar(def.carId, i + 1); g.name = 'v45_showroom_car_' + i; sr.group.add(g); slot.group = g; slot.carId = def.carId;
    }
    slot.group.visible = true; slot.group.position.set(def.x, SHOWROOM_ROOM.floorY, def.z); slot.group.rotation.y = def.rot;
    slot.def = def; used.add(slot);
  }
  for (const slot of sr.cars) if (slot && !used.has(slot)) slot.group.visible = false;
  // hero car rides on the lift platform when lifted
  const hero = sr.cars[0];
  sr.hero = hero && layout[0] && layout[0].lift ? hero : null;
}
function v45ShowroomApplyStage() {
  const sr = v45.showroom; if (!sr.built) return;
  const st = v45Showroom.state();
  const L = srLightById(st.light), F = srFloorById(st.floor);
  for (const sp of sr.spots) { sp.color.setHex(L.color); sp.intensity = (sp === sr.spots[0] ? 150 : (sp === sr.spots[1] || sp === sr.spots[2] ? 95 : 80)) * (L.intensity / 1.12); }
  sr.rim.color.setHex(L.rim); sr.fill.color.setHex(L.color).lerp(new THREE.Color(0x8fa3c8), 0.55);
  sr.floorMat.color.setHex(F.color); sr.floorMat.roughness = F.roughness; sr.floorMat.metalness = F.metalness; sr.floorMat.envMapIntensity = F.reflect;
  if (sr.floorMat.map) sr.floorMat.map.dispose();
  sr.floorMat.map = v45ShowroomFloorTexture(F); sr.floorMat.needsUpdate = true;
  sr.rim.intensity = 18 + F.reflect * 10;
}
function v45ShowroomApplyCamera() {
  const sr = v45.showroom; if (!sr.built || !sr.active) return;
  const def = srCameraById(v45Showroom.state().camera);
  // camera is a child of worldRoot (rendered world pos = local − origin) → local = showroom world pos + origin
  camera.position.set(def.pos[0] + w30Origin.ox, def.pos[1], def.pos[2] + w30Origin.oz);
  // the showroom lives under `scene` at rendered-world origin → three's camera.lookAt takes the rendered world target directly
  camera.lookAt(def.look[0], def.look[1], def.look[2]);
  camera.fov = 46; camera.near = 0.15; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  sr.camDef = def;
}
function v45EnterShowroom() {
  if (v45.showroom.active) return false;
  if (inje.active) v420ExitInje();
  if (v45.winding.active) v45ExitWinding();
  if (state.photo.on) togglePhoto(false);
  if (state.auto) setAuto(false);
  if (state.appMode !== 'drive') { state.appMode = 'drive'; state.walk.moveSpeed = 0; refreshModeUI(); }
  if (jobCtx.active) endJob(false);
  closePhone(); closeProperties(); closeShop(); closeJobs(); closeStamps();
  v45BuildShowroom();
  const sr = v45.showroom;
  // hide the main world (all visible worldRoot children except camera/lights) — the showroom lives under `scene`
  sr.hidden = [];
  for (const o of worldRoot.children) {
    if (o === camera || o.isLight || o === sun || o === hemi) continue;
    if (o.visible) { sr.hidden.push(o); o.visible = false; }
  }
  sr.savedLights = { sun: sun.intensity, hemi: hemi.intensity, env: scene.environmentIntensity };
  sun.intensity = 0.04; hemi.intensity = 0.12;
  state.speed = 0; state.latVel = 0; state.gear = 'P'; state.throttle = 0; state.braking = true;
  sr.group.visible = true; sr.active = true; sr.liftT = v45Showroom.state().lift ? 1 : 0;
  v45ShowroomSyncCars(); v45ShowroomApplyStage(); v45ShowroomApplyCamera(); v45ShowroomApplyLift(0);
  document.body.classList.add('showroom-mode');
  v45ShowroomStep(0.16);
  v45SyncHud(true); if (v45Panels.showroom) v45RenderShowroomPanel();
  audio.click(520);
  const st = v45Showroom.state();
  toast(`개인 차고 쇼룸 — 보유 ${st.count}대 전시${st.shortfall ? ` (최소 ${st.min}대 권장 · 상점에서 차량 추가)` : ''}`, 2.0);
  return true;
}
function v45ExitShowroom() {
  const sr = v45.showroom; if (!sr.active) return false;
  sr.active = false;
  if (sr.group) sr.group.visible = false;
  for (const o of sr.hidden) o.visible = true; sr.hidden = [];
  if (sr.savedLights) { sun.intensity = sr.savedLights.sun; hemi.intensity = sr.savedLights.hemi; scene.environmentIntensity = sr.savedLights.env; sr.savedLights = null; }
  document.body.classList.remove('showroom-mode');
  if (elShowroomHud) elShowroomHud.classList.remove('open');
  camera.fov = 58; camera.near = 0.25; camera.updateProjectionMatrix();
  state.gear = 'P';
  snapCamera(); v45SyncHud(true); if (v45Panels.showroom) v45RenderShowroomPanel();
  toast('쇼룸에서 나왔습니다', 1.4);
  return true;
}
function v45ShowroomApplyLift(dt) {
  const sr = v45.showroom; if (!sr.built) return;
  const target = v45Showroom.state().lift ? 1 : 0;
  if (dt > 0) sr.liftT = Math.max(0, Math.min(1, sr.liftT + (target > sr.liftT ? 1 : -1) * dt / SR_LIFT.raiseSec));
  const e = sr.liftT * sr.liftT * (3 - 2 * sr.liftT);             // smoothstep
  const h = e * SR_LIFT.maxHeight;
  if (sr.platform) { sr.platform.position.y = 0.08 + h; sr.platform.position.z = -2.9; }
  if (sr.hero) {
    const d = sr.hero.def || SHOWROOM_SLOTS[0];
    sr.hero.group.position.set(d.x, SHOWROOM_ROOM.floorY + h, d.z); sr.hero.group.rotation.y = d.rot;
  }
  sr.liftHeight = h;
}
function v45ShowroomStep(dt) {
  v45ShowroomApplyLift(dt);
  v45ShowroomApplyCamera();
  v45Rt.hudT += dt;
  if (v45Rt.hudT > 0.15) {
    v45Rt.hudT = 0;
    const st = v45Showroom.state();
    if (elShowroomHud) elShowroomHud.classList.add('open');
    if (elSrhTitle) elSrhTitle.textContent = `PRIVATE SHOWROOM · ${st.count}대 전시 · ${st.lightName} ${st.kelvin}K · ${st.floorName}`;
    if (elSrhInfo) elSrhInfo.textContent = `리프트 ${v45.showroom.liftT >= 0.99 ? 'UP ' + SR_LIFT.maxHeight.toFixed(2) + ' m' : (v45.showroom.liftT <= 0.01 ? 'DOWN' : '이동 ' + Math.round(v45.showroom.liftT * 100) + '%')} · 카메라 ${st.cameraName} · 슬롯 ${st.count}/${st.max}`;
  }
}

// ---- 3) winding course + ghost time attack ---------------------------------------------------------------
function v45BuildWinding() {
  const w = v45.winding; if (w.group) return;
  const t = buildWindingTrack(); w.track = t;
  const g = new THREE.Group(); g.name = 'v45_winding'; g.visible = false;
  const rnd = mulberry32(4515);
  const M = t.M, HW = t.halfWidth;
  let cx = 0, cz = 0; for (let i = 0; i < M; i += 1) { cx += t.px[i]; cz += t.pz[i]; } cx /= M; cz /= M; w.center = { x: cx, z: cz };
  // ----- road surface ribbon (every 2 m)
  const ribbon = (latC, width, y, mat, dash) => {
    const pos = [], idx = []; let n = 0; const stepI = 2;
    for (let s = 0; s < M; s += stepI) { if (dash && (s % dash.period) > dash.len) continue; const f = t.sample(s, {}); if (n > 0) { /* noop */ } const a = s; void a; const f2 = f; pos.push(f2.px + f2.rx * (latC - width / 2), y, f2.pz + f2.rz * (latC - width / 2), f2.px + f2.rx * (latC + width / 2), y, f2.pz + f2.rz * (latC + width / 2)); }
    // build contiguous strips only for non-dashed; dashed built as quads per segment below
    if (dash) {
      const p2 = [], i2 = []; let v = 0; let prevEnd = -1;
      for (let s = 0; s < M - dash.len; s += dash.period) {
        const f0 = t.sample(s, {}), f1 = t.sample(s + dash.len, {});
        p2.push(f0.px + f0.rx * (latC - width / 2), y, f0.pz + f0.rz * (latC - width / 2), f0.px + f0.rx * (latC + width / 2), y, f0.pz + f0.rz * (latC + width / 2));
        p2.push(f1.px + f1.rx * (latC - width / 2), y, f1.pz + f1.rz * (latC - width / 2), f1.px + f1.rx * (latC + width / 2), y, f1.pz + f1.rz * (latC + width / 2));
        i2.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); v += 4; prevEnd = s;
      }
      void prevEnd;
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(p2, 3)); gg.setIndex(i2); gg.computeVertexNormals();
      const m = new THREE.Mesh(gg, mat); m.renderOrder = 2; return m;
    }
    for (let k = 0; k < n / 2; k += 1) { const a = k * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, b, c, b, d, c); }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setIndex(idx); gg.computeVertexNormals();
    return new THREE.Mesh(gg, mat);
  };
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x181b21, roughness: 0.72, metalness: 0.18 });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xd9dce2, toneMapped: false });
  const yellowMat = new THREE.MeshBasicMaterial({ color: 0xd8b25a, toneMapped: false });
  const roadMesh = ribbon(0, HW * 2, 0.02, roadMat, null); g.add(roadMesh);
  g.add(ribbon(-(HW - 0.35), 0.14, 0.035, whiteMat, null));
  g.add(ribbon((HW - 0.35), 0.14, 0.035, whiteMat, null));
  g.add(ribbon(0, 0.14, 0.036, yellowMat, { period: 12, len: 4 }));
  // ----- ground plane + guard rails + posts
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1300, 1100), new THREE.MeshStandardMaterial({ color: 0x121a20, roughness: 0.95, metalness: 0.02 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(cx, -0.06, cz); g.add(ground);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x9aa2ad, roughness: 0.34, metalness: 0.8 });
  const railGeo = new THREE.BoxGeometry(0.09, 0.30, 2.2);
  const POST_STEP = 8; const posts = [];
  for (const side of [-1, 1]) {
    const postLat = side * (HW + 0.75);
    for (let s = 0; s < M; s += POST_STEP) {
      const f = t.sample(s, {});
      const px = f.px + f.rx * postLat, pz = f.pz + f.rz * postLat;
      posts.push([px, pz, f.yaw]);
    }
  }
  const postMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.72, 0.11), railMat, posts.length);
  const railMesh = new THREE.InstancedMesh(railGeo, railMat, posts.length);
  const mtx = new THREE.Matrix4(), quat = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < posts.length; i += 1) {
    const [px, pz, yaw] = posts[i];
    quat.setFromAxisAngle(up, yaw); mtx.compose(new THREE.Vector3(px, 0.36, pz), quat, new THREE.Vector3(1, 1, 1)); postMesh.setMatrixAt(i, mtx);
    mtx.compose(new THREE.Vector3(px, 0.68, pz), quat, new THREE.Vector3(1, 1, 1)); railMesh.setMatrixAt(i, mtx);
  }
  postMesh.instanceMatrix.needsUpdate = true; railMesh.instanceMatrix.needsUpdate = true;
  g.add(postMesh); g.add(railMesh);
  // ----- hairpin chevron boards (yellow/black arrows on the outside of each switchback)
  const chevCv = document.createElement('canvas'); chevCv.width = 256; chevCv.height = 128; const cc = chevCv.getContext('2d');
  cc.fillStyle = '#f0c419'; cc.fillRect(0, 0, 256, 128); cc.strokeStyle = '#0b0c0e'; cc.lineWidth = 22;
  for (let k = 0; k < 3; k += 1) { cc.beginPath(); cc.moveTo(40 + k * 62, 22); cc.lineTo(92 + k * 62, 64); cc.lineTo(40 + k * 62, 106); cc.stroke(); }
  const chevTex = new THREE.CanvasTexture(chevCv); chevTex.colorSpace = THREE.SRGBColorSpace;
  const chevMat = new THREE.MeshStandardMaterial({ map: chevTex, roughness: 0.55, metalness: 0.1, emissive: 0x3a2e00, emissiveMap: chevTex, emissiveIntensity: 0.6, side: THREE.DoubleSide });
  let boards = 0;
  for (const hp of t.hairpins) {
    const outerLat = hp.dir === 'right' ? -(HW + 1.1) : (HW + 1.1);
    const span = hp.to - hp.from; const cnt = 5;
    for (let k = 0; k < cnt; k += 1) {
      const s = hp.from + (span * (k + 0.5)) / cnt;
      const f = t.sample(s, {});
      const px = f.px + f.rx * outerLat, pz = f.pz + f.rz * outerLat;
      const board = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), chevMat);
      board.position.set(px, 1.05, pz);
      const face = Math.atan2(-f.rx * Math.sign(outerLat) * 1.0, -f.rz * Math.sign(outerLat) * 1.0);
      board.rotation.y = Math.atan2(Math.cos(face), Math.sin(face)) - Math.PI / 2 + (hp.dir === 'right' ? Math.PI : 0);
      board.rotation.y = Math.atan2(-(-f.rx * Math.sign(outerLat)), -(-f.rz * Math.sign(outerLat)));
      g.add(board); boards += 1;
      for (const dx of [-0.55, 0.55]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.0, 0.07), railMat); post.position.set(px + f.tx * dx, 0.5, pz + f.tz * dx); g.add(post); }
    }
  }
  // ----- street lamps (emissive bulbs + a few real point lights near the hairpins and straights)
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x21252c, roughness: 0.5, metalness: 0.7 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd08a, toneMapped: false });
  const poleGeo = new THREE.CylinderGeometry(0.07, 0.1, 5.2, 8), armGeo = new THREE.BoxGeometry(0.08, 0.08, 1.7), bulbGeo = new THREE.SphereGeometry(0.15, 10, 8);
  let lampCount = 0, lampLights = 0;
  for (let s = 20, k = 0; s < M; s += 52, k += 1) {
    const side = k % 2 ? 1 : -1; const f = t.sample(s, {});
    const lat = side * (HW + 1.3); const px = f.px + f.rx * lat, pz = f.pz + f.rz * lat;
    const pole = new THREE.Mesh(poleGeo, poleMat); pole.position.set(px, 2.6, pz); g.add(pole);
    const arm = new THREE.Mesh(armGeo, poleMat); arm.position.set(px - f.rx * side * 0.75, 5.05, pz - f.rz * side * 0.75); arm.rotation.y = f.yaw; g.add(arm);
    const bulb = new THREE.Mesh(bulbGeo, bulbMat); bulb.position.set(px - f.rx * side * 1.5, 4.95, pz - f.rz * side * 1.5); g.add(bulb);
    lampCount += 1;
    if (k % 4 === 0) { const pl = new THREE.PointLight(0xffc07a, 16, 26, 1.8); pl.position.copy(bulb.position); g.add(pl); lampLights += 1; }
  }
  // ----- trees (instanced cones + trunks) and boulders on the outer slopes
  const treeN = 150; const coneGeo = new THREE.ConeGeometry(0.95, 3.4, 6), trunkGeo = new THREE.CylinderGeometry(0.12, 0.16, 1.1, 5);
  const coneMesh = new THREE.InstancedMesh(coneGeo, new THREE.MeshStandardMaterial({ color: 0x1a3527, roughness: 0.9 }), treeN);
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x2f241a, roughness: 0.9 }), treeN);
  let ti = 0, guard = 0;
  while (ti < treeN && guard < 4000) {
    guard += 1; const s = rnd() * M; const side = rnd() < 0.5 ? -1 : 1; const off = side * (HW + 4 + rnd() * 26); const f = t.sample(s, {});
    const px = f.px + f.rx * off, pz = f.pz + f.rz * off;
    // keep trees off other parts of the road
    let ok = true; for (let j = 0; j < M; j += 24) { if (Math.hypot(px - t.px[j], pz - t.pz[j]) < HW + 4.2) { ok = false; break; } }
    if (!ok) continue;
    const sc = 0.8 + rnd() * 0.9;
    mtx.compose(new THREE.Vector3(px, 1.1 * sc + 1.6 * sc, pz), quat.identity(), new THREE.Vector3(sc, sc, sc)); coneMesh.setMatrixAt(ti, mtx);
    mtx.compose(new THREE.Vector3(px, 0.55 * sc, pz), quat.identity(), new THREE.Vector3(sc, sc, sc)); trunkMesh.setMatrixAt(ti, mtx);
    ti += 1;
  }
  coneMesh.count = ti; trunkMesh.count = ti; coneMesh.instanceMatrix.needsUpdate = true; trunkMesh.instanceMatrix.needsUpdate = true; g.add(coneMesh); g.add(trunkMesh);
  // mountain silhouettes around the course
  const mountMat = new THREE.MeshStandardMaterial({ color: 0x0e151c, roughness: 1.0 });
  for (let k = 0; k < 14; k += 1) {
    const ang = (k / 14) * Math.PI * 2 + 0.4; const rad = 330 + (k % 3) * 70; const mh = 90 + (k % 4) * 45;
    const mx = cx + Math.cos(ang) * rad, mz = cz + Math.sin(ang) * rad;
    if (mz < cz - 180 && Math.abs(mx - (cx - 30)) < 300) continue;   // keep the northern horizon open for the Seoul skyline
    const cone = new THREE.Mesh(new THREE.ConeGeometry(120 + (k % 3) * 40, mh, 6), mountMat); cone.position.set(mx, mh / 2 - 6, mz); cone.rotation.y = k * 0.7; g.add(cone);
  }
  // ----- Seoul night skyline silhouette (north of the top sweep) — lit window boxes + N-tower-like silhouette
  const sky = new THREE.Group(); sky.name = 'v45_seoul_skyline';
  const winCv = document.createElement('canvas'); winCv.width = 64; winCv.height = 128; const wc = winCv.getContext('2d');
  wc.fillStyle = '#0b1322'; wc.fillRect(0, 0, 64, 128);
  for (let yy = 4; yy < 128; yy += 9) for (let xx = 2; xx < 64; xx += 7) if ((xx * 7 + yy * 13) % 5 < 2) { wc.fillStyle = (xx + yy) % 3 ? '#e8c684' : '#a9c8e6'; wc.fillRect(xx, yy, 3, 4); }
  const winTex = new THREE.CanvasTexture(winCv); winTex.colorSpace = THREE.SRGBColorSpace; winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping;
  const skyMat = new THREE.MeshBasicMaterial({ map: winTex, toneMapped: false });
  const baseX = cx - 30, baseZ = cz - 330;
  for (let k = 0; k < 26; k += 1) {
    const wdt = 13 + (k % 5) * 4.2, hgt = 30 + ((k * 37) % 66), dpt = 12 + (k % 3) * 3;
    const mat = k % 3 === 0 ? skyMat : skyMat.clone(); if (mat.map) { mat.map = winTex; }
    const b = new THREE.Mesh(new THREE.BoxGeometry(wdt, hgt, dpt), skyMat);
    b.position.set(baseX - 160 + k * 13.0, hgt / 2, baseZ - (k % 4) * 20);
    const uv = b.geometry.attributes.uv; for (let u = 0; u < uv.count; u += 1) uv.setXY(u, uv.getX(u) * (wdt / 9), uv.getY(u) * (hgt / 26)); uv.needsUpdate = true;
    sky.add(b);
  }
  const towMat = new THREE.MeshBasicMaterial({ color: 0x1b2534, toneMapped: false });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 2.9, 74, 10), new THREE.MeshBasicMaterial({ color: 0x1b2940, toneMapped: false })); tower.position.set(baseX - 44, 37, baseZ - 18); sky.add(tower);
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 4.8, 6, 12), new THREE.MeshBasicMaterial({ color: 0x243550, toneMapped: false })); deck.position.set(baseX - 44, 74, baseZ - 18); sky.add(deck);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 30, 6), new THREE.MeshBasicMaterial({ color: 0x1b2940, toneMapped: false })); ant.position.set(baseX - 44, 92, baseZ - 18); sky.add(ant);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.3, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff4a3a, toneMapped: false })); beacon.position.set(baseX - 44, 108, baseZ - 18); sky.add(beacon);
  // warm city-glow band behind the skyline so the horizon reads as a lit city at night
  const glowCv = document.createElement('canvas'); glowCv.width = 4; glowCv.height = 64; const gc = glowCv.getContext('2d');
  const gGrad = gc.createLinearGradient(0, 0, 0, 64); gGrad.addColorStop(0, 'rgba(255,170,90,0)'); gGrad.addColorStop(0.72, 'rgba(255,160,80,0.38)'); gGrad.addColorStop(1, 'rgba(255,190,120,0)'); gc.fillStyle = gGrad; gc.fillRect(0, 0, 4, 64);
  const glowTex2 = new THREE.CanvasTexture(glowCv); glowTex2.colorSpace = THREE.SRGBColorSpace;
  const glowPlane = new THREE.Mesh(new THREE.PlaneGeometry(420, 90), new THREE.MeshBasicMaterial({ map: glowTex2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.8 }));
  glowPlane.position.set(baseX + 10, 30, baseZ - 30); sky.add(glowPlane);
  g.add(sky); w.sky = sky;
  // ----- cloud sea (동해 운해) to the east of the course
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xdbe5f2, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false });
  const clouds = new THREE.Group(); clouds.name = 'v45_cloud_sea';
  for (let k = 0; k < 8; k += 1) { const p = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), cloudMat); p.rotation.x = -Math.PI / 2; p.position.set(cx + 190 + (k % 3) * 58, 3.5 + (k % 2) * 2.2, cz - 120 - k * 38); clouds.add(p); }
  g.add(clouds); w.clouds = clouds;
  // ----- ghost car (translucent — only shown while replaying a real recorded best lap)
  const ghost = mpMakeRemoteCar('sport', 90); ghost.name = 'v45_ghost_car'; ghost.visible = false;
  ghost.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.34; o.material.depthWrite = false; if (o.material.color) o.material.color.setHex(0x8fdcff); if (o.material.emissive) { o.material.emissive.setHex(0x2f8fff); o.material.emissiveIntensity = 0.9; } o.renderOrder = 6; } });
  g.add(ghost); w.ghostMesh = ghost;
  scene.add(g); w.group = g; w.meshCount = 0; g.traverse(() => { w.meshCount += 1; });
  w.stats = { meshes: w.meshCount, hairpins: t.hairpins.length, boards, lamps: lampCount, lampLights, trees: ti };
}
function v45WindingResetGrid() {
  const w = v45.winding; if (!w.active) return false;
  state.s = WINDING_GRID_S; state.lat = 0; state.latVel = 0; state.speed = 0; state.prevS = state.s; v422ResetState(vd);
  state.gear = 'D'; w.prevS = state.s; w.lap = { running: false, t0: 0, t: 0, u: 0, completed: w.lap.completed, last: w.lap.last, best: w.lap.best };
  w.ghostPose = null; if (w.ghostMesh) w.ghostMesh.visible = false;
  snapCamera(); return true;
}
function v45EnterWinding() {
  const w = v45.winding;
  if (w.active) return false;
  if (inje.active) v420ExitInje();
  if (v45.showroom.active) v45ExitShowroom();
  if (state.photo.on) togglePhoto(false);
  if (state.auto) setAuto(false);
  if (state.appMode !== 'drive') { state.appMode = 'drive'; state.walk.moveSpeed = 0; refreshModeUI(); }
  if (jobCtx.active) endJob(false);
  closePhone(); closeProperties(); closeShop(); closeJobs(); closeStamps();
  v45BuildWinding();
  w.saved = { s: state.s, lat: state.lat, biome: state.biome, destIdx: state.destIdx, speed: state.speed, latVel: state.latVel, weather: state.weather, origin: { ox: w30Origin.ox, oz: w30Origin.oz, recenters: w30Origin.recenters, maxRenderDist: w30Origin.maxRenderDist } };
  w.hidden = [];
  { const keep = new Set([car.group, skyDome, sun, hemi, sunHaze, camera, snowfall.pts, rainfall.pts, skidMesh]);
    for (const o of worldRoot.children) { if (keep.has(o) || o.isLight) continue; if (o.visible) { w.hidden.push(o); o.visible = false; } } }
  w30Origin.ox = 0; w30Origin.oz = 0; w30Origin.applyRoot(worldRoot); state.w30 = { ox: 0, oz: 0, recenters: w30Origin.recenters };
  track = w.track; L = w.track.L; mmBase = null; mmMap = null;
  state.s = WINDING_GRID_S; state.lat = 0; state.latVel = 0; state.speed = 0; state.prevS = state.s; w.prevS = state.s;
  state.biome = 0; state.tunnel = 0; state.gear = 'D'; state.gearIdx = 1; state.rpm = 0.12; state.dist = 0; state.slip = 0;
  clearSkids(); clearTrails(); resetTraffic(); clearPolice();
  if (fsd && fsd.ribbon) fsd.ribbon.visible = false;
  w.group.visible = true; w.active = true;
  w.book = w.book || createGhostBook();
  const best = w.book.get();
  w.player = best ? createGhostPlayer(best) : null;
  w.lap = { running: false, t0: 0, t: 0, u: 0, completed: 0, last: null, best: best ? Number(best.time) : null };
  w.recorder = createGhostRecorder({ book: w.book, courseId: WINDING_COURSE_ID, hz: GHOST_DEFAULTS.hz, carId: state.carId });
  w.ghostPose = null; if (w.ghostMesh) w.ghostMesh.visible = false;
  document.body.classList.add('winding-mode');
  snapCamera(); v45SyncHud(true); v45GhostHudSync();
  audio.click(520);
  toast(`${WINDING_NAME} 입장 — ${(w.track.L / 1000).toFixed(2)} km · 헤어핀 ${w.track.hairpins.length}곳 · ${best ? '베스트 고스트 재생' : '첫 완주 기록에 도전'}`, 2.2);
  return true;
}
function v45ExitWinding() {
  const w = v45.winding; if (!w.active) return false;
  w.active = false;
  if (w.group) w.group.visible = false;
  if (w.ghostMesh) w.ghostMesh.visible = false;
  if (w.recorder) w.recorder.abort();
  for (const o of w.hidden) o.visible = true; w.hidden = [];
  track = mainTrack; L = mainTrack.L; mmBase = null; mmMap = null;
  if (w.saved) {
    state.s = w.saved.s; state.lat = w.saved.lat; state.speed = 0; state.latVel = 0; state.prevS = state.s; state.biome = w.saved.biome; setDestIdx(w.saved.destIdx);
    if (w.saved.origin) { w30Origin.ox = w.saved.origin.ox; w30Origin.oz = w.saved.origin.oz; w30Origin.recenters = w.saved.origin.recenters; w30Origin.maxRenderDist = w.saved.origin.maxRenderDist; }
  } else { w30Origin.ox = 0; w30Origin.oz = 0; }
  w30Origin.applyRoot(worldRoot); state.w30 = { ox: w30Origin.ox, oz: w30Origin.oz, recenters: w30Origin.recenters };
  state.gear = 'P'; state.speed = 0; state.latVel = 0; state.distance = state.dist;
  document.body.classList.remove('winding-mode');
  world.update(state.s, true); props.update(state.s); resetTraffic(); snapCamera(); v45SyncHud(true); v45GhostHudSync();
  toast('메인 월드로 복귀', 1.4);
  return true;
}
function v45ExitAnyCourse() { if (inje.active) v420ExitInje(); if (v45 && v45.winding.active) v45ExitWinding(); }
function v45GhostHudSync() {
  const w = v45.winding; if (!elGhostHud) return;
  elGhostHud.classList.toggle('open', !!(w.active && state.mode === 'playing'));
  if (!w.active) return;
  if (elGhTitle) elGhTitle.textContent = `${WINDING_NAME} · ${(w.track.L / 1000).toFixed(2)} km · 헤어핀 ${w.track.hairpins.length}`;
  if (elGhLap) elGhLap.textContent = w.lap.running ? formatLap(w.lap.t) : (w.lap.last ? 'LAST ' + formatLap(w.lap.last.time) : 'START LINE 통과 시 계측');
  if (elGhBest) elGhBest.textContent = `BEST ${formatLap(w.lap.best)}`;
  if (elGhGhost) elGhGhost.textContent = w.ghostPose && w.ghostPose.active ? (w.ghostPose.u >= w.lap.u ? `GHOST +${(w.ghostPose.u - w.lap.u).toFixed(1)} m` : `GHOST −${(w.lap.u - w.ghostPose.u).toFixed(1)} m`) : (w.player ? (w.lap.running ? 'GHOST 준비' : 'GHOST 재생') : 'GHOST 없음 · 완주 기록 필요');
}
function v45WindingLapStep(dt) {
  const w = v45.winding; if (!w.active) return;
  const prevS = w.prevS, s = state.s, Lw = w.track.L;
  const wrapped = prevS > Lw - 140 && s < 140;
  const ds = wrapDelta(s, prevS);
  if (wrapped && ds > 0) {
    if (!w.lap.running) {
      // crossing the start/finish line → begin a timed lap (and the 10 Hz ghost recording)
      w.lap.running = true; w.lap.t0 = state.time; w.lap.t = 0; w.lap.u = 0;
      w.recorder.start(state.time); w.recorder.tick(0, { u: 0, lat: state.lat, kmh: Math.abs(state.speed) * 3.6 });
      if (w.player) w.player = createGhostPlayer(w.book.get());
      audio.chime();
    } else if (w.lap.t > 5) {
      // finish crossing → settle the real recording; a faster time becomes the saved best ghost
      const tEnd = state.time - w.lap.t0; w.lap.t = tEnd;
      const res = w.recorder.finish(tEnd);
      w.lap.completed += 1; w.lap.running = false;
      if (res && res.ok) {
        w.lap.last = { time: res.time, newBest: res.newBest, samples: res.samples, prevBest: res.prevBest };
        if (res.newBest) {
          w.lap.best = res.time; w.player = createGhostPlayer(w.book.get());
          save.v45.bestGhostTime = res.time; persist();
          toast(`와인딩 완주 — ${formatLap(res.time)} · NEW BEST! 고스트 저장 (${res.samples}샘플 · 10 Hz)`, 2.6); audio.chime();
          v45MpSendGhostSubmit(w.book.get());
        } else {
          toast(`와인딩 완주 — ${formatLap(res.time)} (베스트 ${formatLap(res.prevBest)}) · 고스트는 베스트만 저장`, 2.2); audio.click(480);
        }
      } else { toast('와인딩 랩 — 너무 짧아 기록되지 않았습니다', 1.6); }
      if (w.ghostMesh) w.ghostMesh.visible = false; w.ghostPose = null;
      v45SyncHud(true);
    }
  }
  if (w.lap.running) {
    w.lap.t = Math.max(0, state.time - w.lap.t0);
    if (ds > 0 && ds < 60) w.lap.u += ds;
    const kmh = Math.abs(state.speed) * 3.6;
    w.recorder.tick(w.lap.t, { u: w.lap.u, lat: state.lat, kmh });
    // --- real ghost replay: the translucent car follows the recorded best lap on the true recorded clock
    if (w.player && w.ghostMesh) {
      const pose = w.player.seek(w.lap.t); w.ghostPose = pose;
      if (pose.active) {
        const sg = ((WINDING_START_S + pose.u) % Lw + Lw) % Lw;
        const f = w.track.sample(sg, {});
        w.ghostMesh.visible = true;
        w.ghostMesh.position.set(f.px + f.rx * pose.lat, 0.015, f.pz + f.rz * pose.lat);
        w.ghostMesh.rotation.y = f.yaw;
      } else w.ghostMesh.visible = false;
    }
  }
  w.prevS = s;
}

// ---- 4) crew (동호회) --------------------------------------------------------------------------------------
const v45Crew = createCrewSystem({ storage: (typeof localStorage !== 'undefined' ? localStorage : null) });
function v45CrewTagInfo() {
  const m = v45.crewTagMesh;
  if (!m) return { present: false };
  const gp = m.geometry && m.geometry.parameters ? m.geometry.parameters : { width: 0, height: 0 };
  const out = { present: true, inScene: !!m.parent, text: m.userData.tagText || '', accent: m.userData.accent || '', visible: m.visible,
    w: +gp.width.toFixed(3), h: +gp.height.toFixed(3), parentName: m.parent ? (m.parent.name || 'body') : null,
    x0: +(m.position.x - gp.width / 2).toFixed(4), x1: +(m.position.x + gp.width / 2).toFixed(4),
    y0: +(m.position.y - gp.height / 2).toFixed(4), y1: +(m.position.y + gp.height / 2).toFixed(4), z: +m.position.z.toFixed(3) };
  if (car && car.plateMesh) {
    // both the plate and the decal are children of the car body — compare in that shared body space (suspension bob cancels out)
    const pp = car.plateMesh.position;
    const pgm = car.plateMesh.geometry && car.plateMesh.geometry.parameters ? car.plateMesh.geometry.parameters : { width: 0.492, height: 0.122 };
    out.sameParent = m.parent === car.plateMesh.parent;
    out.plate = { x0: +(pp.x - pgm.width / 2).toFixed(4), x1: +(pp.x + pgm.width / 2).toFixed(4), y0: +(pp.y - pgm.height / 2).toFixed(4), y1: +(pp.y + pgm.height / 2).toFixed(4), z: +pp.z.toFixed(3) };
    out.overlap = !(out.x1 <= out.plate.x0 || out.plate.x1 <= out.x0 || out.y1 <= out.plate.y0 || out.plate.y1 <= out.y0);
    out.gapY = +(out.y0 - out.plate.y1).toFixed(4);
    out.zInFront = +(out.z - out.plate.z).toFixed(4);
  }
  return out;
}
function v45ApplyCrewTag() {
  // remove the previous tag mesh, then attach the current crew decal to the car's rear — cleanly ABOVE the plate
  if (v45.crewTagMesh && v45.crewTagMesh.parent) v45.crewTagMesh.parent.remove(v45.crewTagMesh);
  v45.crewTagMesh = null;
  const cs = v45Crew.state();
  if (!cs.joined || !car || !car.group) return false;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const c = cv.getContext('2d');
  c.clearRect(0, 0, 512, 96);
  c.fillStyle = 'rgba(8,10,14,0.82)'; c.fillRect(0, 0, 512, 96);
  c.strokeStyle = cs.hex; c.lineWidth = 5; c.strokeRect(4, 4, 504, 88);
  c.fillStyle = cs.hex; c.font = '800 52px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(`${crewFormatTag(cs.tag)} ${cs.name}`.slice(0, 22), 256, 50);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false });
  // V4.5.1: the decal is anchored to the real licence plate of the current rig — right ABOVE the plate with a 16 mm gap
  // (was floating at y 0.665 / z half+0.035 and colliding with the plate top edge on the vinish rigs).
  const TAG_W = 0.54, TAG_H = 0.101, GAP = 0.016, PLATE_HALF_H = 0.061;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(TAG_W, TAG_H), mat);
  const len = state.carSpec ? state.carSpec.len : 4.5;
  // the licence plate is a child of the car body — put the decal in the same parent space so it rides the body bob
  const host = (car.plateMesh && car.plateMesh.parent) ? car.plateMesh.parent : car.group;
  const platePos = (car.plateMesh && car.plateMesh.parent) ? car.plateMesh.position.clone() : new THREE.Vector3(0, 0.6, Math.max(2.0, len * 0.5) + 0.01);
  const plateTop = platePos.y + PLATE_HALF_H;
  mesh.position.set(platePos.x, plateTop + GAP + TAG_H / 2, platePos.z + 0.012); mesh.name = 'v45_crew_tag';
  mesh.userData = { tagText: `${crewFormatTag(cs.tag)} ${cs.name}`, accent: cs.hex, gapToPlate: GAP };
  host.add(mesh); v45.crewTagMesh = mesh;
  v45UpdateCrewAjit();
  return true;
}
function v45CrewCreate(o = {}) {
  const r = v45Crew.create(o);
  if (!r.ok) {
    const msg = { already_in_crew: '이미 크루에 가입되어 있습니다', name_too_short: '크루 이름은 2자 이상이어야 합니다', tag_required: '크루 태그(영문/숫자 1~5자)가 필요합니다' }[r.reason] || '크루 생성 실패';
    toast(msg, 1.6); return r;
  }
  v45ApplyCrewTag(); v45SyncHud(true); if (v45Panels.crew) v45RenderCrewPanel();
  toast(`크루 창단 — ${crewFormatTag(r.crew.tag)} ${r.crew.name} · ${crewAccentById(r.crew.accent).name}`, 2.0); audio.chime();
  // when online, the server creates the real crew and broadcasts crew_state to the room
  v45MpSendCrewCreate(r.crew.name, r.crew.tag, r.crew.accent);
  return r;
}
function v45CrewLeave() {
  const r = v45Crew.leave(); if (!r.ok) return r;
  v45ApplyCrewTag(); v45SyncHud(true); if (v45Panels.crew) v45RenderCrewPanel();
  toast('크루에서 탈퇴했습니다', 1.5);
  v45MpSendCrewLeave();
  return r;
}
// crew clubhouse (아지트) — 3D arch · accent ring · live [TAG] sign at the coast roadside spot
const v45Ajit = { group: null, ringMat: null, accMat: null, signTex: null, signCanvas: null, light: null };
function v45BuildCrewAjit() {
  const f = mainTrack.sample(CREW_AJIT.s, {});
  const x = f.px + f.rx * CREW_AJIT.lat, z = f.pz + f.rz * CREW_AJIT.lat;
  const gy = Math.max(0.02, world.groundY ? world.groundY(CREW_AJIT.s, CREW_AJIT.lat) : 0.02);
  const g = new THREE.Group(); g.name = 'v45_crew_ajit'; g.position.set(x, gy, z); g.rotation.y = f.yaw; g.visible = false;
  const dark = new THREE.MeshStandardMaterial({ color: 0x14171d, roughness: 0.5, metalness: 0.6 });
  const acc = new THREE.MeshBasicMaterial({ color: 0xC8A96A, toneMapped: false });
  for (const sx of [-2.6, 2.6]) { const pl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 0.24), dark); pl.position.set(sx, 1.6, 0); g.add(pl); const st = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.0, 0.06), acc); st.position.set(sx, 1.6, 0.14); g.add(st); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.34, 0.34), dark); beam.position.set(0, 3.3, 0); g.add(beam);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const c = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.15), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true })); sign.position.set(0, 2.45, 0.02); g.add(sign);
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.5, 36), new THREE.MeshBasicMaterial({ color: 0xC8A96A, toneMapped: false, transparent: true, opacity: 0.8, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; g.add(ring);
  const light = new THREE.PointLight(0xC8A96A, 18, 22, 1.8); light.position.set(0, 3.0, 0.6); g.add(light);
  worldContent.add(g);
  Object.assign(v45Ajit, { group: g, signCanvas: cv, signTex: tex, signMesh: sign, ringMat: ring.material, accMat: acc, light });
  v45UpdateCrewAjit();
}
function v45UpdateCrewAjit() {
  const g = v45Ajit.group; if (!g) return;
  const cs = v45Crew.state();
  g.visible = !!cs.joined;
  if (!cs.joined) return;
  const hex = cs.hex || '#C8A96A';
  v45Ajit.accMat.color.set(hex); v45Ajit.ringMat.color.set(hex); v45Ajit.light.color.set(hex);
  const c = v45Ajit.signCanvas.getContext('2d'); const cw = 512, ch = 128;
  c.clearRect(0, 0, cw, ch); c.fillStyle = 'rgba(8,10,14,0.9)'; c.fillRect(0, 0, cw, ch);
  c.strokeStyle = hex; c.lineWidth = 6; c.strokeRect(3, 3, cw - 6, ch - 6);
  c.fillStyle = hex; c.font = '800 58px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(`${crewFormatTag(cs.tag)} ${cs.name}`.slice(0, 20), cw / 2, ch / 2 - 6);
  c.fillStyle = 'rgba(241,239,234,0.7)'; c.font = '600 20px Inter, system-ui, sans-serif'; c.fillText(`CREW CLUBHOUSE · ${cs.honest}`, cw / 2, ch - 24);
  v45Ajit.signTex.needsUpdate = true;
}
function v45OnCrewState(msg) {
  if (!msg) return;
  if (msg.crew && msg.crew.id) {
    const selfId = mpUI && mpUI.state() ? mpUI.state().selfId : null; if (selfId) v45Crew.setSelfId(selfId);
    if (v45Crew.state().joined && v45Crew.state().id === msg.crew.id) { v45Crew.onCrewState(msg); }
  } else if (msg.crew === null || msg.dissolved) {
    if (msg.dissolved) { const cur = v45Crew.state(); if (cur.joined && cur.id === msg.crewId) { v45Crew.leave(); v45ApplyCrewTag(); } }
  }
  v45SyncHud(true); if (v45Panels.crew) v45RenderCrewPanel();
}
function v45OnCrewList(msg) { if (!msg || !Array.isArray(msg.crews)) return; v45Crew.onCrewList(msg); v45SyncHud(true); if (v45Panels.crew) v45RenderCrewPanel(); }
function v45MpSendCrewCreate(name, tag, accent) { const c = v44MpClient(); if (!c || !c.joined) return false; try { return !!c.sendCrewCreate(name, tag, accent); } catch (e) { return false; } }
function v45MpSendCrewJoin(id) { const c = v44MpClient(); if (!c || !c.joined) return false; try { return !!c.sendCrewJoin(id); } catch (e) { return false; } }
function v45MpSendCrewLeave() { const c = v44MpClient(); if (!c || !c.joined) return false; try { return !!c.sendCrewLeave(); } catch (e) { return false; } }
function v45MpSendCrewStats(d, p) { const c = v44MpClient(); if (!c || !c.joined) return false; try { return !!c.sendCrewStats(d, p); } catch (e) { return false; } }
function v45MpSendCrewList() { const c = v44MpClient(); if (!c || !c.joined) return false; try { return !!c.sendCrewList(); } catch (e) { return false; } }
function v45MpSendGhostSubmit(rec) { const c = v44MpClient(); if (!c || !c.joined || !rec) return false; try { return !!c.sendGhostSubmit(rec.courseId || WINDING_COURSE_ID, rec.time, rec.samples); } catch (e) { return false; } }
function v45MpSendGhostList() { const c = v44MpClient(); if (!c || !c.joined) return false; try { return !!c.sendGhostList(WINDING_COURSE_ID); } catch (e) { return false; } }
function v45OnGhostList(msg) {
  if (!msg || !Array.isArray(msg.ghosts)) return;
  v45.winding.onlineGhosts = msg.ghosts.filter((g) => g && g.courseId === WINDING_COURSE_ID).slice(0, 16).map((g) => ({ id: g.id, name: g.name, time: Number(g.time) || 0 }));
  if (v45Panels.winding) v45RenderWindingPanel();
}
function v45OnGhostRecord(msg) {
  if (!msg || msg.courseId !== WINDING_COURSE_ID) return;
  v45.winding.lastOnlineGhost = { name: msg.name || '플레이어', time: Number(msg.time) || 0, roomBest: !!msg.roomBest };
  toast(`온라인 고스트 — ${msg.name || '플레이어'} ${formatLap(msg.time)}${msg.roomBest ? ' · 룸 베스트' : ''}`, 2.0);
  if (v45Panels.winding) v45RenderWindingPanel();
}

// ---- 5) car camping + interior props ---------------------------------------------------------------------
const v45Camp = createCamping({ save, persist, now: () => Date.now() });
const v45Interior = createInteriorCustom({ save, persist, spendCoins: (n) => spendCoins(save, n) });
const v45Camp3D = {};
function v45CampZoneWorld(def) {
  let s = def.s, lat = def.lat;
  if (def.anchor === 'landmark:campsite') { const lm = (world.landmarks || []).find((l) => l.kind === 'campsite'); if (lm) { s = lm.s; lat = (lm.side || 1) * 4.35; } }
  const f = mainTrack.sample(s, {});
  const x = f.px + f.rx * lat, z = f.pz + f.rz * lat;
  return { id: def.id, s, lat, x, z, yaw: f.yaw };
}
function v45BuildCampProps() {
  // camp-zone signboards (world markers) + the deployable camp set (tent lantern chairs table)
  const grp = new THREE.Group(); grp.name = 'v45_camp_zones'; worldContent.add(grp);
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.75 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.55, metalness: 0.45 });
  const glow = new THREE.MeshBasicMaterial({ color: 0xffc987, toneMapped: false });
  for (const def of CAMP_ZONES) {
    const c = v45CampZoneWorld(def);
    const gy = Math.max(0.02, world.groundY ? world.groundY(c.s, c.lat) : 0.02);
    const sg = new THREE.Group(); sg.name = 'v45_camp_sign_' + def.id; sg.position.set(c.x, gy, c.z); sg.rotation.y = c.yaw;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 0.14), wood); post.position.set(0, 1.1, 0); sg.add(post);
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.7, 0.08), dark); board.position.set(0, 2.25, 0); sg.add(board);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.05, 0.03), glow); strip.position.set(0, 2.5, 0.05); sg.add(strip);
    const lamp = new THREE.PointLight(0xffc07a, 14, 18, 1.8); lamp.position.set(0, 2.0, 0.3); sg.add(lamp);
    grp.add(sg);
    c.y = gy; v45Camp3D[def.id] = c;
  }
  // deployable set — parented to worldRoot? worldContent is fine (it is hidden inside alt worlds anyway)
  const cg = new THREE.Group(); cg.name = 'v45_camp_deploy'; cg.visible = false;
  const canvasMat = new THREE.MeshStandardMaterial({ color: 0x9c7a4e, roughness: 0.82, metalness: 0.02 });
  const canvasMat2 = new THREE.MeshStandardMaterial({ color: 0x33363c, roughness: 0.78, metalness: 0.05 });
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x2a3a30, roughness: 0.8 });
  // ground tent: triangular prism (ridge tent) 2.7 m × 2.3 m × 1.85 m
  const tent = new THREE.Group(); tent.name = 'v45_tent';
  const tentGeo = new THREE.CylinderGeometry(1.35, 1.35, 2.3, 3, 1, false);   // triangular prism, rotated to lie along z
  const tentBody = new THREE.Mesh(tentGeo, canvasMat); tentBody.rotation.x = Math.PI / 2; tentBody.rotation.z = Math.PI / 2; tentBody.position.y = 0.62; tent.add(tentBody);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.0), new THREE.MeshBasicMaterial({ color: 0xffc987, toneMapped: false, transparent: true, opacity: 0.85 })); door.position.set(0, 0.55, 1.16); tent.add(door);
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 2.35), dark); ridge.position.set(0, 1.33, 0); tent.add(ridge);
  // rooftop tent (on the car roof) — dark shell + warm interior strip
  const roofTent = new THREE.Group(); roofTent.name = 'v45_rooftop_tent';
  const rtShell = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.34, 1.9), canvasMat2); roofTent.add(rtShell);
  const rtIn = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.03, 1.72), new THREE.MeshBasicMaterial({ color: 0xffd08a, toneMapped: false })); rtIn.position.y = 0.17; roofTent.add(rtIn);
  roofTent.position.set(0, 1.78, -0.15);
  // lantern on a pole
  const lantern = new THREE.Group(); lantern.name = 'v45_lantern';
  const lpole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.65, 8), dark); lpole.position.y = 0.82; lantern.add(lpole);
  const lhead = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.26, 12), new THREE.MeshBasicMaterial({ color: 0xffd48f, toneMapped: false })); lhead.position.y = 1.78; lantern.add(lhead);
  const lcap = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.12, 12), dark); lcap.position.y = 1.97; lantern.add(lcap);
  const lanternLight = new THREE.PointLight(0xffb868, 0, 20, 1.7); lanternLight.position.set(0, 1.75, 0); lantern.add(lanternLight);
  const tg = new THREE.Group(); // tent group for both tents + lantern
  tg.add(tent, roofTent, lantern);
  // 2 camping chairs + table
  const chair = () => { const c = new THREE.Group(); const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.5), chairMat); seat.position.y = 0.42; c.add(seat); const back = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.5, 0.06), chairMat); back.position.set(0, 0.68, -0.22); back.rotation.x = -0.18; c.add(back); for (const [ax, az] of [[-0.22, -0.2], [0.22, -0.2], [-0.22, 0.2], [0.22, 0.2]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6), dark); leg.position.set(ax, 0.21, az); c.add(leg); } return c; };
  const chairA = chair(); chairA.position.set(1.5, 0, 1.6); chairA.rotation.y = -0.5;
  const chairB = chair(); chairB.position.set(2.6, 0, 1.9); chairB.rotation.y = -0.9;
  const table = new THREE.Group(); const ttop = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.65), wood); ttop.position.y = 0.48; table.add(ttop); for (const sx of [-0.45, 0.45]) for (const sz of [-0.25, 0.25]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.48, 0.05), dark); leg.position.set(sx, 0.24, sz); table.add(leg); } table.position.set(1.95, 0, 1.15);
  const fireRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.07, 8, 18), dark); fireRing.rotation.x = Math.PI / 2; fireRing.position.set(1.95, 0.08, 2.35); cg.add(fireRing);
  cg.add(tg, chairA, chairB, table);
  worldContent.add(cg);
  v45Camp3D.deploy = { group: cg, tentGroup: tg, tent, roofTent, lantern, lanternLight, chairA, chairB, table };
}
function v45CampDeploy() {
  const r = v45Camp.deploy();
  if (!r.ok) { toast(r.reason === 'not_in_zone' ? '캠핑 구역 안(10 km/h 이하 정차)에서만 캠프를 전개할 수 있습니다' : '이미 전개되어 있습니다', 1.7); return r; }
  toast('차박 캠프 전개 — 루프탑 텐트 · 지상 텐트 · 랜턴', 1.8); audio.click(460); v45CampHudSync(); v45SyncMenuVals();
  return r;
}
function v45CampRetract() { const r = v45Camp.retract('user'); if (r.ok) { toast('캠프 접기', 1.3); } v45CampHudSync(); v45SyncMenuVals(); return r; }
function v45CampRest() {
  const r = v45Camp.rest();
  if (!r.ok) { toast(r.reason === 'not_deployed' ? '캠프를 먼저 전개하세요' : '이미 휴식 중입니다', 1.5); return r; }
  toast('캠프 휴식 — 체력 +45 · 피로 회복', 1.4);
  return r;
}
function v45CampMoveTo(id) {
  const c = v45Camp3D[id]; const def = campZoneById(id); if (!c) return null;
  v45ExitAnyCourse();
  v44TeleportS(c.s); state.lat = c.lat; state.latVel = 0; state.speed = 0; snapCamera();
  toast(`${def.name} 도착 — 10 km/h 이하 정차 후 Y 또는 [캠프 전개]`, 1.8);
  if (v45Panels.camp) v45RenderCampPanel();
  return { s: c.s, lat: c.lat };
}
function v45CampHudSync() {
  const cs = v45Camp.state();
  const playing = state.mode === 'playing' && state.appMode === 'drive' && !state.photo.on && !inje.active && !v45.showroom.active;
  if (elCampPrompt) {
    const show = playing && !cs.deployed && !!cs.nearZoneId && (!!cs.inZoneId || !!cs.nearZoneId);
    elCampPrompt.classList.toggle('open', show);
    if (show) { const def = campZoneById(cs.inZoneId || cs.nearZoneId); elCampPrompt.textContent = cs.inZoneId ? `차박 캠프 전개 — ${def ? def.name : ''} (Y)` : `차박 구역 ${def ? def.name : ''} — 10 km/h 이하 정차`; }
  }
  if (elCampHud) {
    const showH = playing && cs.deployed;
    elCampHud.classList.toggle('open', showH);
    if (showH) {
      const def = campZoneById(cs.inZoneId || cs.lastZone);
      if (elChName) elChName.textContent = `CAR CAMP · ${def ? def.name : '차박'}`;
      if (elChInfo) elChInfo.textContent = cs.resting ? `휴식 중… ${Math.round(cs.restProgress * 100)}%` : (cs.restT ? '' : `전개 ${Math.round(cs.deployT * 100)}% · 누적 ${cs.times}회${cs.buffT > 0 ? ` · 캠프 휴식 ${Math.ceil(cs.buffT)}s` : ''}`);
      if (elChFill) elChFill.style.width = (cs.resting ? cs.restProgress * 100 : cs.deployT * 100).toFixed(0) + '%';
      if (elChRest) elChRest.disabled = cs.resting || cs.deployT < 0.999;
    }
  }
}
function v45CampSync3D(dt) {
  const cs = v45Camp.state(); const d = v45Camp3D.deploy; if (!d) return;
  const t = cs.deployT;
  const show = (cs.deployed || t > 0.01) && !inje.active && !v45.showroom.active && !v45.winding.active;
  d.group.visible = show;
  if (!show) { if (d.lanternLight) d.lanternLight.intensity = 0; return; }
  // place the camp set beside the parked car (car right side + slight forward), snapped to the road frame
  const f = track.sample(state.s, frameT);
  const side = state.lat >= 0 ? 1 : -1;     // put the tent away from the road centre
  const campLat = state.lat + side * 3.6;
  const x = f.px + f.rx * campLat + f.tx * 2.6, z = f.pz + f.rz * campLat + f.tz * 2.6;
  const gy = Math.max(0.02, (world.groundY && !altWorld()) ? world.groundY(state.s, campLat) : 0.02);
  d.group.position.set(x, gy, z); d.group.rotation.y = f.yaw + (side < 0 ? Math.PI : 0);
  const s = Math.max(0.01, t);
  d.tentGroup.scale.setScalar(0.15 + 0.85 * s);
  d.tentGroup.position.y = (1 - s) * 0.4;
  d.chairA.scale.setScalar(s); d.chairB.scale.setScalar(s); d.table.scale.setScalar(s);
  d.lanternLight.intensity = 26 * s * (0.92 + 0.08 * Math.sin(state.time * 7.3));
  // rooftop tent rides on the car roof while deployed
  d.roofTent.visible = cs.deployed && cs.deployT > 0.5;
}
function v45InteriorBuy(id) {
  const r = v45Interior.buy(id);
  if (!r.ok) { const msg = { coins: '코인이 부족합니다', already_owned: '이미 보유한 소품입니다', bad_item: '알 수 없는 소품' }[r.reason] || '구매 실패'; toast(msg, 1.5); if (r.reason === 'coins') toast(`필요 코인 ${fmtNum(r.need || 0)}`, 1.4); return r; }
  refreshWalletUI(); v45InteriorApply(); v45SyncHud(true); if (v45Panels.camp) v45RenderCampPanel();
  toast(`${r.item.name} 구매 — [장착]으로 실내에 장착하세요`, 1.8); audio.chime();
  return r;
}
function v45InteriorEquip(slot, id) {
  const r = v45Interior.equip(slot, id);
  if (!r.ok) { toast(r.reason === 'not_owned' ? '먼저 구매해야 합니다' : '장착할 수 없습니다', 1.5); return r; }
  v45InteriorApply(); v45SyncHud(true); if (v45Panels.camp) v45RenderCampPanel();
  const item = id ? interiorItemById(id) : null;
  toast(item ? `${item.name} 장착` : '소품 해제', 1.4); audio.click(520);
  return r;
}
function v45BuildInteriorProps() {
  // 3 real 3D cockpit slots parented to the camera (same local space as the V4.4 cabin rig):
  //  · pendant: hangs from the rear-view mirror area on a string, swings with lateral acceleration
  //  · figure: a small dashboard figurine on the passenger-side dash (clear of the cluster & nav)
  //  · woofer: a subwoofer box whose cone really scales with the live Web Audio bass energy
  const group = new THREE.Group(); group.name = 'v45InteriorProps'; group.visible = false;
  const mk = (color, rough, metal, emis) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal || 0.1, emissive: emis || 0x000000, emissiveIntensity: 0.35, depthTest: false, transparent: true, opacity: 0.96 });
  // --- pendant (pivot at the mirror)
  const pendantPivot = new THREE.Group(); pendantPivot.name = 'v45_air_freshener'; pendantPivot.position.set(0.36, 0.30, -0.92);
  const stringMat = new THREE.MeshBasicMaterial({ color: 0xd9d4c8, transparent: true, opacity: 0.8, depthTest: false });
  const str = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.20, 4), stringMat); str.position.y = -0.10; pendantPivot.add(str);
  const pendItems = {};
  { // pine — small layered tree
    const g = new THREE.Group(); const m = mk(0x4f9e5c, 0.6, 0.05, 0x0f3a18);
    for (let i = 0; i < 3; i += 1) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.019 - i * 0.0035, 0.030, 8), m); c.position.y = -0.225 - i * 0.019; g.add(c); }
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.014, 6), mk(0x5a3f25, 0.8)); tr.position.y = -0.208; g.add(tr);
    pendItems.pine = g; }
  { // amber glass — faceted gem
    const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0xe0a23a, roughness: 0.12, metalness: 0.2, emissive: 0x8a5a12, emissiveIntensity: 0.6, transparent: true, opacity: 0.9, depthTest: false });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), m); gem.position.y = -0.235; gem.scale.set(1, 1.35, 1); g.add(gem); pendItems.amber = g; }
  { // gold leaf — flat diamond leaf
    const g = new THREE.Group(); const m = mk(0xc8a96a, 0.22, 0.85, 0x6b5320);
    const leaf = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), m); leaf.position.y = -0.235; leaf.scale.set(0.75, 1.5, 0.22); g.add(leaf); pendItems.goldleaf = g; }
  for (const k of Object.keys(pendItems)) { pendItems[k].visible = false; pendantPivot.add(pendItems[k]); }
  group.add(pendantPivot);
  // --- dashboard figure (right side of the cluster, above the dash seam, clear of nav/font gauges)
  const figure = new THREE.Group(); figure.name = 'v45_dash_figure'; figure.position.set(0.228, -0.090, -0.93);
  const figItems = {};
  { // racer bear: body + head + helmet
    const g = new THREE.Group(); const body = mk(0xa8764c, 0.7, 0.0), helm = mk(0xc8342e, 0.35, 0.3);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), body); b.position.y = 0.021; b.scale.set(1, 1.1, 0.9); g.add(b);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), body); h.position.y = 0.052; g.add(h);
    const hm = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), helm); hm.position.y = 0.056; g.add(hm);
    for (const sx of [-0.016, 0.016]) { const ear = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), body); ear.position.set(sx, 0.07, 0); g.add(ear); }
    figItems.bear = g; }
  { // drift cat: boxy cat with ears + sunglasses
    const g = new THREE.Group(); const body = mk(0x8d97a4, 0.7, 0.0), dark = mk(0x111318, 0.3, 0.5);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.032, 0.026), body); b.position.y = 0.018; g.add(b);
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.026, 0.026), body); h.position.y = 0.047; g.add(h);
    for (const sx of [-0.011, 0.011]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.014, 4), body); ear.position.set(sx, 0.066, 0); g.add(ear); }
    const sg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.007, 0.004), dark); sg.position.set(0, 0.049, 0.014); g.add(sg);
    figItems.cat = g; }
  { // chrome bot: cylinder body + round head + antenna
    const g = new THREE.Group(); const m = mk(0xd6dde8, 0.18, 0.92), glow = new THREE.MeshBasicMaterial({ color: 0x7fd8ff, toneMapped: false, transparent: true, depthTest: false });
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.03, 10), m); b.position.y = 0.018; g.add(b);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), m); h.position.y = 0.046; g.add(h);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.005, 0.004), glow); eye.position.set(0, 0.047, 0.016); g.add(eye);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.018, 4), m); ant.position.y = 0.07; g.add(ant);
    figItems.bot = g; }
  for (const k of Object.keys(figItems)) { figItems[k].visible = false; figure.add(figItems[k]); }
  figure.traverse((o) => { if (o.isMesh && o.material && o.material.emissive && o.material.color && o.material.emissive.getHex() === 0) { o.material.emissive.copy(o.material.color).multiplyScalar(0.62); o.material.emissiveIntensity = 1.0; } });
  figure.scale.setScalar(1.3);
  group.add(figure);
  // --- subwoofer box (V4.5.1: low on the centre-right console / door side — clear of the steering wheel rim and cluster)
  const woofer = new THREE.Group(); woofer.name = 'v45_subwoofer'; woofer.position.set(0.54, -0.47, -0.95);
  const wooferItems = {};
  const mkSub = (twin) => {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(twin ? 0.24 : 0.15, twin ? 0.15 : 0.11, 0.09), mk(0x14171d, 0.5, 0.35)); g.add(box);
    const cones = [];
    const n = twin ? 2 : 1;
    for (let i = 0; i < n; i += 1) {
      const cx = twin ? (i === 0 ? -0.06 : 0.06) : 0;
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(twin ? 0.042 : 0.036, 0.012, 0.03, 20, 1, true), mk(0x1b1f27, 0.45, 0.4, 0x0aa6b8)); cone.rotation.x = Math.PI / 2; cone.position.set(cx, 0, 0.052); cone.renderOrder = 73; g.add(cone);
      const ringM = new THREE.MeshBasicMaterial({ color: 0x7fc6c0, transparent: true, opacity: 0.85, depthTest: false, toneMapped: false, blending: THREE.AdditiveBlending });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(twin ? 0.046 : 0.040, 0.003, 8, 26), ringM); ring.position.set(cx, 0, 0.062); ring.renderOrder = 74; g.add(ring);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(twin ? 0.062 : 0.054, 0.0018, 8, 26), ringM); ring2.position.set(cx, 0, 0.06); ring2.renderOrder = 74; g.add(ring2);
      cones.push({ cone, ringM });
    }
    g.userData.cones = cones; g.scale.setScalar(0.8); return g;   // V4.5.1: compact (0.8×) so the dual rings never cover the wheel
  };
  wooferItems.compact = mkSub(false); wooferItems.compact.visible = false;
  wooferItems.twin = mkSub(true); wooferItems.twin.visible = false;
  woofer.add(wooferItems.compact, wooferItems.twin);
  group.add(woofer);
  // draw last (after the opaque cabin/dash meshes) with depthTest off so the props are never buried in the dash shell
  group.traverse((o) => { if (o.isMesh) { o.renderOrder = 75; if (o.material) { o.material.depthWrite = false; o.material.needsUpdate = true; } } });
  camera.add(group);
  v45.cabinProps = { group, pendantPivot, pendItems, figure, figItems, woofer, wooferItems, runtime: { visible: false, pendantSwing: 0, figureBob: 0, wooferPulse: 0, equipped: 0 }, sway: 0, swayVel: 0 };
}
function v45InteriorApply() {
  const cp = v45.cabinProps; if (!cp) return;
  const eq = v45Interior.ensure().equipped;
  for (const k of Object.keys(cp.pendItems)) cp.pendItems[k].visible = eq.pendant === k;
  for (const k of Object.keys(cp.figItems)) cp.figItems[k].visible = eq.figure === k;
  for (const k of Object.keys(cp.wooferItems)) cp.wooferItems[k].visible = eq.woofer === k;
  cp.runtime.equipped = INTERIOR_SLOT_IDS.filter((s) => !!eq[s]).length;
}
function v45CabinPropsSync(dt) {
  const cp = v45.cabinProps; if (!cp) return;
  const show = state.cameraMode === 'cockpit' && state.appMode === 'drive' && state.mode === 'playing' && !state.photo.on && !v45.showroom.active && !inje.active;
  cp.group.visible = show; cp.runtime.visible = show;
  if (!show) return;
  const eq = v45Interior.ensure().equipped;
  // pendant pendulum: driven by real lateral acceleration (bicycle model ayG / arcade latVel) + steering
  const ay = v422Real() ? (vd.ayG || 0) * 9.81 : -(state.latVel || 0) * 3.2;
  const target = clamp(-ay * 0.028 - state.steerVis * 0.25, -0.62, 0.62);
  cp.swayVel += (target - cp.sway) * 26 * dt - cp.swayVel * 5.2 * dt;
  cp.sway += cp.swayVel * dt;
  if (eq.pendant) {
    cp.pendantPivot.rotation.z = cp.sway; cp.pendantPivot.rotation.x = clamp(-cp.swayVel * 0.05, -0.3, 0.3);
    cp.pendItems[eq.pendant].rotation.y += dt * 0.9;
    cp.runtime.pendantSwing = +cp.sway.toFixed(3);
  }
  if (eq.figure) { cp.runtime.figureBob = +(Math.sin(state.time * 17) * 0.0008 * Math.min(1, Math.abs(state.speed) / 30)).toFixed(4); cp.figure.position.y = -0.090 + cp.runtime.figureBob; }
  // subwoofer: real Web Audio rhythm bass energy (v44 rhythm AnalyserNode) → cone pulse + ring glow
  const en = v44Rhythm.energy ? v44Rhythm.energy() : { bass: 0, beat: false };
  const bass = Math.max(0, Math.min(1, en.bass || 0));
  const pulse = bass * 0.9 + (en.beat ? 0.25 : 0);
  cp.runtime.wooferPulse = +pulse.toFixed(3);
  if (eq.woofer) {
    const item = cp.wooferItems[eq.woofer];
    for (const c of item.userData.cones) { const sc = 1 + pulse * 0.85; c.cone.scale.set(sc, 1 + pulse * 1.5, sc); c.ringM.color.setHex(0x7fc6c0).multiplyScalar(0.45 + pulse * 1.4); }
    cp.woofer.scale.setScalar(1 + pulse * 0.12);
  }
}

// ---- 6) per-frame hook ------------------------------------------------------------------------------------
function v45Step(dt, f) {
  const playing = state.mode === 'playing' && state.appMode === 'drive' && !state.photo.on && !(v45 && v45.showroom.active);
  // (a) season/road HUD (throttled)
  v45Rt.hudT += dt;
  if (v45Rt.hudT > 0.15) { v45Rt.hudT = 0; v45SyncHud(false); v45SeasonMenu(); }
  // (b) fatigue from real driving + camp zones (main world only)
  if (playing) {
    const kmh = Math.abs(state.speed) * 3.6;
    if (!altWorld()) {
      const buffK = v45Camp.buffActive() ? 0.5 : 1;
      state.fatigue = clamp(state.fatigue + (dt * (0.045 + kmh * 0.0011)) * buffK, 0, 100);
      if (dt > 0 && dt < 0.12) {
        const pw = v44PlayerWorld();
        let inZ = null, nearZ = null, nd = 1e9, nzd = 1e9;
        for (const def of CAMP_ZONES) { const c = v45Camp3D[def.id]; if (!c) continue; const d = Math.hypot(c.x - pw.x, c.z - pw.z); if (d <= def.radius + 7 && d < nd) { nd = d; nearZ = def.id; } if (d <= def.radius && kmh <= def.speedKmh && d < nzd) { nzd = d; inZ = def.id; } }
        v45Camp.update(dt, inZ, nearZ);
      }
    } else v45Camp.update(dt, null, null);
    v45CampSync3D(dt);
    // (c) crew: real distance + drift points from actual driving (batched ~0.5 s), flushed + sent online
    const cs = v45Crew.state();
    if (cs.joined) {
      const dDist = Math.max(0, state.dist - v45Rt.lastDist); v45Rt.lastDist = state.dist;
      const driftDeg = Math.abs(v422Real() ? (vd.driftDeg || 0) : Math.atan2(state.latVel, Math.max(4, Math.abs(state.speed))) * 180 / Math.PI);
      const driftPts = driftDeg > 8 && kmh > 25 ? driftDeg * (kmh / 60) * dt * 0.6 : 0;
      if (dDist > 0 || driftPts > 0) v45Crew.addDrive(dDist, driftPts);
    } else v45Rt.lastDist = state.dist;
    v45Rt.crewT += dt;
    if (v45Rt.crewT > 1.0) {
      const d = v45Crew.state().pending;
      v45Rt.crewT = 0;
      if (v45Crew.flush()) {
        const after = v45Crew.state().pending;
        const sentD = d.dist - after.dist, sentP = d.drift - after.drift;
        if (sentD >= 1) { v45MpSendCrewStats(sentD, Math.max(0, sentP)); if (v45Panels.crew) v45RenderCrewPanel(); }
      }
      v45GhostHudSync();
    }
    // (d) interior props (cockpit)
    v45CabinPropsSync(dt);
    // (e) winding lap / ghost replay
    if (v45.winding.active) v45WindingLapStep(dt);
  }
  // (f) camp prompt/HUD sync (throttled)
  v45Rt.campT += dt;
  if (v45Rt.campT > 0.15) { v45Rt.campT = 0; v45CampHudSync(); if (v45Panels.camp) v45RenderCampPanel(); if (v45Panels.winding) v45RenderWindingPanel(); }
}
function v45ResetGame() {
  if (v45.showroom.active) v45ExitShowroom();
  if (v45.winding.active) v45ExitWinding();
  v45Camp.retract('reset'); v45Camp.update(0, null, null);
  state.fatigue = 18; v45Rt.lastDist = 0;
  v45CampHudSync(); v45GhostHudSync(); v45SyncHud(true); v45InteriorApply();
  if (v45.cabinProps) v45.cabinProps.group.visible = false;
}

// ---- 7) panel UI (createElement + textContent only — zero innerHTML) --------------------------------------
function v45OpenPanel(kind) {
  const map = { season: elSeasonPanel, showroom: elShowroomPanel, winding: elWindingPanel, crew: elCrewPanel, camp: elCampPanel };
  const panel = map[kind]; if (!panel) return false;
  setMenuOpen(false); v43ClosePanelsExcept('v45-' + kind);
  panel.classList.add('open'); v45Panels[kind] = true; audio.click(520);
  v45RenderPanel(kind);
  return true;
}
function v45ClosePanel(kind) {
  const map = { season: elSeasonPanel, showroom: elShowroomPanel, winding: elWindingPanel, crew: elCrewPanel, camp: elCampPanel };
  const p = map[kind]; if (p) p.classList.remove('open'); v45Panels[kind] = false;
}
function v45CloseAllPanels() { for (const k of Object.keys(v45Panels)) v45ClosePanel(k); }
function v45AnyPanelOpen() { return !!(v45Panels.season || v45Panels.showroom || v45Panels.winding || v45Panels.crew || v45Panels.camp); }
function v45RenderPanel(kind) {
  if (kind === 'season') v45RenderSeasonPanel(); else if (kind === 'showroom') v45RenderShowroomPanel(); else if (kind === 'winding') v45RenderWindingPanel(); else if (kind === 'crew') v45RenderCrewPanel(); else if (kind === 'camp') v45RenderCampPanel();
}
function v45Btn(text, cls, fn, id) { const b = v45El('button', cls || 'v4-chip', text); if (id) b.id = id; b.addEventListener('click', (e) => { e.stopPropagation(); fn(e); }); return b; }

function v45RenderSeasonPanel() {
  if (!elSeasonBody) return;
  v45Clear(elSeasonBody);
  const p = v45PhysNow();
  { const sec = v44Sec('SEASON — 계절 4종 + 자동', '하늘 · 안개 · 광원 톤 전환');
    const row = v45El('div', 'v4-row');
    for (const sd of SP.SEASONS) { const b = v45Btn(`${sd.name} ${sd.en}`, 'v4-chip' + (v45SeasonId() === sd.id ? ' on' : ''), () => v45SetSeason(sd.id)); b.dataset.season = sd.id; row.appendChild(b); }
    sec.appendChild(row);
    const kv = v45El('div', 'v4-kv');
    v44Kv(kv, '현재 계절', `${SP.seasonById(v45SeasonId()).name} — 태양광 ×${SP.seasonById(v45SeasonId()).sunMul.toFixed(2)} · 헤미 ×${SP.seasonById(v45SeasonId()).hemiMul.toFixed(2)} · 안개 ×${SP.seasonById(v45SeasonId()).fogMul.toFixed(2)}`);
    v44Kv(kv, '스카이 틴트', SP.seasonById(v45SeasonId()).skyTint.map((x) => x.toFixed(2)).join(' / '));
    sec.appendChild(kv); elSeasonBody.appendChild(sec); }
  { const sec = v44Sec('ROAD — 노면 상태 4종', '실제 마찰계수 · 노면 광택(uWet) · 강수 파티클');
    const row = v45El('div', 'v4-row');
    for (const rd of SP.ROAD_STATES) { const b = v45Btn(`${rd.name} ${rd.en}`, 'v4-chip' + (v45RoadId() === rd.id ? ' on' : ''), () => v45SetRoad(rd.id)); b.dataset.road = rd.id; row.appendChild(b); }
    sec.appendChild(row);
    const kv = v45El('div', 'v4-kv');
    for (const rd of SP.ROAD_STATES) v44Kv(kv, `${rd.name}`, `마찰 ×${rd.mu.toFixed(2)} · 젖음 ${rd.wet.toFixed(2)} · 눈 ${rd.snow.toFixed(2)} · 비 ${rd.rain.toFixed(2)} · 광택 ${rd.gloss.toFixed(2)}`, rd.id === v45RoadId() ? 'ok' : '');
    sec.appendChild(kv); elSeasonBody.appendChild(sec); }
  { const sec = v44Sec('SNOW CHAINS — 스노우체인', `구매 ${fmtNum(SP.CHAINS.price)}코인 · 1회 구매 후 장착/해제`);
    const row = v45El('div', 'v4-row');
    if (!save.v45.chainsOwned) {
      row.appendChild(v45Btn(`스노우체인 구매 · ${fmtNum(SP.CHAINS.price)}코인`, 'v4-btn', () => v45BuyChains(), 'v45BuyChains'));
    } else {
      row.appendChild(v45Btn(save.v45.chainsOn ? '체인 해제' : '체인 장착', 'v4-chip' + (save.v45.chainsOn ? ' on' : ''), () => v45SetChains(!save.v45.chainsOn), 'v45ToggleChains'));
    }
    sec.appendChild(row);
    const kv = v45El('div', 'v4-kv');
    v44Kv(kv, '체인 그립 배수', `건조 ×${SP.CHAINS.grip.dry} · 빗길 ×${SP.CHAINS.grip.wet} · 폭설 ×${SP.CHAINS.grip.snow} · 결빙 ×${SP.CHAINS.grip.ice}`);
    v44Kv(kv, '건조 페널티', `최고속도 ×${SP.CHAINS.topSpeedDryMul} · 노면 소음 ×${SP.CHAINS.noiseMul}`);
    v44Kv(kv, '장착 상태', v45ChainsOn() ? 'ON' : (save.v45.chainsOwned ? 'OFF (보유)' : '미보유'), v45ChainsOn() ? 'ok' : '');
    sec.appendChild(kv); elSeasonBody.appendChild(sec); }
  { const sec = v44Sec('LIVE — 실시간 물리', `${Math.round(Math.abs(state.speed) * 3.6)} km/h`);
    const kv = v45El('div', 'v4-kv');
    v44Kv(kv, '유효 그립 배수', `×${p.gripMul.toFixed(3)} = mu ${p.mu.toFixed(2)} × 체인 ${p.chainMul.toFixed(2)} × 수막 ${p.hydroF.toFixed(3)}`, p.hydroplaning ? 'warn' : '');
    v44Kv(kv, '수막현상', p.hydroplaning ? `발생! 전륜 그립 −${Math.round((1 - p.hydroF) * 100)}% (${SP.HYDRO.speedKmh} km/h 초과 빗길)` : `없음 (빗길 ${SP.HYDRO.speedKmh} km/h↑ → ${SP.HYDRO.fullKmh} km/h에서 −${Math.round((1 - SP.HYDRO.minGrip) * 100)}%)`, p.hydroplaning ? 'warn' : '');
    v44Kv(kv, '최고속 배수 / 소음', `×${p.topMul.toFixed(2)} / ×${p.noiseMul.toFixed(2)}`);
    v44Kv(kv, '타이어 노면', p.tireSurface, '');
    v44Kv(kv, '환경', `비 ${state.rainAmt.toFixed(2)} · 눈 ${state.snowAmt.toFixed(2)} · 젖음 ${state.wetVal.toFixed(2)} · 안개 ${fog.density.toFixed(5)}`);
    sec.appendChild(kv);
    sec.appendChild(v45El('div', 'v44-note', '계절은 태양/헤미 톤 · 안개 색·밀도 · 스카이 틴트를, 노면은 마찰·강수 파티클·노면 광택 셰이더·타이어 표면 판정을 실제로 바꿉니다. 지형 텍스처(눈밭/풀) 자체는 교체하지 않습니다 — 솔직한 한계.'));
    elSeasonBody.appendChild(sec); }
}

function v45RenderShowroomPanel() {
  if (!elShowroomBody) return;
  v45Clear(elShowroomBody);
  const st = v45Showroom.state(); const sr = v45.showroom;
  { const sec = v44Sec('SHOWROOM — 개인 차고 쇼룸', `${st.count}/${st.max}대 전시 · ${st.lightName} ${st.kelvin}K · ${st.floorName}`);
    const row = v45El('div', 'v4-row');
    row.appendChild(v45Btn(sr.active ? '쇼룸 퇴장' : '쇼룸 입장', 'v4-btn', () => { if (sr.active) v45ExitShowroom(); else v45EnterShowroom(); }, 'v45ShowroomEnter'));
    if (sr.active) { const cams = v45El('div', 'v4-row'); for (const c of SHOWROOM_CAMERAS) cams.appendChild(v45Btn(c.name, 'v4-chip' + (st.camera === c.id ? ' on' : ''), () => { v45Showroom.setCamera(c.id); v45ShowroomApplyCamera(); v45RenderShowroomPanel(); })); sec.appendChild(cams); }
    sec.appendChild(row);
    const kv = v45El('div', 'v4-kv');
    v44Kv(kv, '전시 차량', `${st.count}대 (최소 ${st.min} · 최대 ${st.max})${st.shortfall ? ` — ${st.shortfall}대 부족: 상점에서 차량을 추가 구매하세요` : ''}`, st.shortfall ? 'warn' : 'ok');
    v44Kv(kv, '전시 목록', st.cars.map((id, i) => `${i}:${getBrandInfo(id).brand || id}`).join(' · ') || '—');
    v44Kv(kv, '리프트', `${st.lift ? 'UP' : 'DOWN'} · 현재 높이 ${(sr.liftHeight || 0).toFixed(2)} m / ${SR_LIFT.maxHeight} m (${SR_LIFT.raiseSec}s 승강)`, st.lift ? 'ok' : '');
    sec.appendChild(kv);
    const row2 = v45El('div', 'v4-row');
    row2.appendChild(v45Btn(st.lift ? '유압 리프트 내리기' : '유압 리프트 올리기', 'v4-chip' + (st.lift ? ' on' : ''), () => { v45Showroom.toggleLift(); v45ShowroomApplyLift(0); v45RenderShowroomPanel(); }, 'v45LiftBtn'));
    sec.appendChild(row2);
    elShowroomBody.appendChild(sec); }
  { const sec = v44Sec('LIGHT — 스포트 조명 색온도 3종', `${st.kelvin}K · ${st.lightHex}`);
    const row = v45El('div', 'v4-row');
    for (const l of SHOWROOM_LIGHTS) { const b = v45Btn(`${l.name} · ${l.kelvin}K`, 'v4-chip' + (st.light === l.id ? ' on' : ''), () => { v45Showroom.setLight(l.id); v45ShowroomApplyStage(); v45RenderShowroomPanel(); }); b.dataset.light = l.id; b.style.borderColor = l.hex; row.appendChild(b); }
    sec.appendChild(row); elShowroomBody.appendChild(sec); }
  { const sec = v44Sec('FLOOR — 바닥 타일/반사톤 3종', `${st.floorName} · roughness ${st.floorRoughness} · reflect ${st.floorReflect}`);
    const row = v45El('div', 'v4-row');
    for (const f of SHOWROOM_FLOORS) { const b = v45Btn(f.name, 'v4-chip' + (st.floor === f.id ? ' on' : ''), () => { v45Showroom.setFloor(f.id); v45ShowroomApplyStage(); v45RenderShowroomPanel(); }); b.dataset.floor = f.id; row.appendChild(b); }
    sec.appendChild(row); elShowroomBody.appendChild(sec); }
  { const sec = v44Sec('SLOTS — 슬롯별 전시 차량 배정', `${(save.ownedCars || []).length}대 보유`);
    const owned = (save.ownedCars || []);
    for (let i = 0; i < SHOWROOM_SLOTS.length; i += 1) {
      const card = v45El('div', 'v44-card' + (st.cars[i] === st.slots[i] && st.slots[i] ? ' me' : ''));
      const top = v45El('div', 'c-top'); top.appendChild(v45El('b', null, `SLOT ${i + 1}${i === 0 ? ' · 리프트 히어로' : ''}`)); top.appendChild(v45El('span', null, st.cars[i] ? getBrandInfo(st.cars[i]).fullName : '비어 있음')); card.appendChild(top);
      const row = v45El('div', 'v4-row');
      for (const id of owned.slice(0, 10)) { const b = v45Btn(getBrandInfo(id).brand || id, 'v4-chip' + (st.cars[i] === id ? ' on' : ''), () => { v45Showroom.setSlot(i, id); v45ShowroomSyncCars(); v45ShowroomApplyLift(0); v45RenderShowroomPanel(); }); row.appendChild(b); }
      row.appendChild(v45Btn('비우기', 'v4-chip', () => { v45Showroom.setSlot(i, null); v45ShowroomSyncCars(); v45RenderShowroomPanel(); }));
      card.appendChild(row); sec.appendChild(card);
    }
    elShowroomBody.appendChild(sec); }
  { const sec = v44Sec('STAGE — 실제 3D 전시장', '다크 룸 · 슬랫 피처 월 · 마블/옵시디언 바닥 · 유압 리프트 2기둥');
    sec.appendChild(v45El('div', 'v44-note', '보유 차량 3~6대를 실제 3D 차량 모델로 동시 전시합니다. 스포트 색온도·바닥 재질(러프니스·메탈니스·반사)·리프트 승강(차량 + 플랫폼 + 기둥/암)이 실시간 반영되고 save.v45.showroom에 저장됩니다.'));
    elShowroomBody.appendChild(sec); }
}

function v45RenderWindingPanel() {
  if (!elWindingBody) return;
  v45Clear(elWindingBody);
  const w = v45.winding; const best = w.book ? w.book.get() : null;
  { const sec = v44Sec('WINDING — 북악 스카이 와인딩', `${WINDING_LENGTH} m · 헤어핀 2곳 · 인제 서킷과 별도`);
    const row = v45El('div', 'v4-row');
    row.appendChild(v45Btn(w.active ? '와인딩 퇴장' : '와인딩 입장', 'v4-btn', () => { if (w.active) v45ExitWinding(); else v45EnterWinding(); v45RenderWindingPanel(); }, 'v45WindingEnter'));
    if (w.active) row.appendChild(v45Btn('그리드로 리셋', 'v4-chip', () => { v45WindingResetGrid(); v45RenderWindingPanel(); }));
    sec.appendChild(row);
    const kv = v45El('div', 'v4-kv');
    if (w.track) {
      v44Kv(kv, '코스', `${w.track.L} m 폐루프 · 도로 폭 ${WINDING_HALF_WIDTH * 2} m · 헤어핀 ${w.track.hairpins.map((h) => `s${h.s} (R${h.radius} m · ${h.degrees}° ${h.dir === 'right' ? '우' : '좌'})`).join(' · ') || '—'}`);
      v44Kv(kv, '메시', `${w.stats ? w.stats.meshes : 0} 오브젝트 · 가로등 ${w.stats ? w.stats.lamps : 0} (실광원 ${w.stats ? w.stats.lampLights : 0}) · 쉐브론 ${w.stats ? w.stats.boards : 0} · 나무 ${w.stats ? w.stats.trees : 0} · 서울 스카이라인 + 운해`);
    }
    v44Kv(kv, '현재 랩', w.active ? (w.lap.running ? `${formatLap(w.lap.t)} · 주행 ${Math.round(w.lap.u)} m · 녹화 ${w.recorder ? w.recorder.state().samples : 0}샘플` : (w.lap.last ? `마지막 ${formatLap(w.lap.last.time)}${w.lap.last.newBest ? ' · NEW BEST' : ''}` : 'START LINE 통과 시 계측 시작')) : '—');
    v44Kv(kv, '베스트 고스트', best ? `${formatLap(best.time)} · ${best.samples.length}샘플 (${best.hz} Hz) · ${new Date(best.at).toLocaleString('ko-KR')}` : '없음 — 완주하면 본인 주행이 그대로 고스트로 저장됩니다', best ? 'ok' : '');
    v44Kv(kv, '고스트 재생', w.lap.running && w.ghostPose ? (w.ghostPose.active ? `재생 중 · u ${w.ghostPose.u.toFixed(1)} m` : '대기') : (w.player ? '다음 랩 시작 시 재생' : '기록 없음'), w.ghostPose && w.ghostPose.active ? 'ok' : '');
    sec.appendChild(kv);
    if (best) { const r2 = v45El('div', 'v4-row'); r2.appendChild(v45Btn('베스트 고스트 삭제', 'v4-chip', () => { w.book.clear(); w.player = null; w.lap.best = null; if (w.ghostMesh) w.ghostMesh.visible = false; save.v45.bestGhostTime = null; persist(); v45SyncHud(true); v45RenderWindingPanel(); toast('베스트 고스트 삭제', 1.4); })); sec.appendChild(r2); }
    elWindingBody.appendChild(sec); }
  { const sec = v44Sec('GHOST — 실제 녹화·재생 (10 Hz)', '가짜 AI 고스트 없음 — 본인 최고 기록 실측 재생');
    const kv = v45El('div', 'v4-kv');
    v44Kv(kv, '샘플링', `10 Hz · [t, 누적거리 u, 횡오프셋 lat, 속도 kmh] → localStorage '${GHOST_STORAGE_KEY}'`);
    v44Kv(kv, '재생 방식', '녹화 시각 t 그대로 보간(선형) → 반투명 고스트 차량이 같은 시각에 같은 위치를 달립니다');
    const online = !!(mpUI && mpUI.state && mpUI.state().status === 'online');
    v44Kv(kv, '온라인 고스트', online ? `${(w.onlineGhosts || []).length}명 — ghost_submit / ghost_list 프로토콜` : '오프라인 — 로컬 기록만 표시됩니다 (공개 서버 미배포)');
    sec.appendChild(kv);
    const row = v45El('div', 'v4-row');
    row.appendChild(v45Btn('온라인 고스트 목록 요청', 'v4-chip', () => { v45MpSendGhostList(); toast(online ? '고스트 목록을 요청했습니다' : '오프라인 — 서버 미연결', 1.4); }));
    row.appendChild(v45Btn('내 베스트 온라인 제출', 'v4-chip', () => { const b2 = w.book.get(); if (!b2) { toast('먼저 완주 기록을 만드세요', 1.4); return; } v45MpSendGhostSubmit(b2); toast(online ? '고스트를 서버에 제출했습니다' : '오프라인 — 제출 보류', 1.4); }));
    sec.appendChild(row);
    for (const g of (w.onlineGhosts || [])) sec.appendChild(v45El('div', 'v44-card', `${g.name} · ${formatLap(g.time)}`));
    elWindingBody.appendChild(sec); }
  { const sec = v44Sec('SCENERY — 야경 서울 뷰 · 동해 운해', '루프 클라임 · 헤어핀 2곳 · 가로등 · 가드레일');
    sec.appendChild(v45El('div', 'v44-note', '고저차 없는 평면 코스입니다(솔직한 한계 — 3D 경사/뱅크 없음). 서울 스카이라인은 북쪽 능선 너머, 운해는 동쪽에 배치한 배경 지오메트리입니다.'));
    elWindingBody.appendChild(sec); }
}

function v45RenderCrewPanel() {
  if (!elCrewBody) return;
  v45Clear(elCrewBody);
  const cs = v45Crew.state();
  if (!cs.joined) {
    const sec = v44Sec('CREW — 크루 창단', '이름 · 태그 [TAG] · 액센트 색');
    const row = v45El('div', 'v4-row');
    const ni = v45El('input', 'v44-inp'); ni.id = 'crewNameInput'; ni.placeholder = '크루 이름 (2~18자)'; ni.maxLength = 18; ni.style.width = '180px';
    const ti = v45El('input', 'v44-inp'); ti.id = 'crewTagInput'; ti.placeholder = 'TAG'; ti.maxLength = 5; ti.style.width = '86px'; ti.style.textTransform = 'uppercase';
    row.appendChild(ni); row.appendChild(ti); sec.appendChild(row);
    const accRow = v45El('div', 'v4-row');
    for (const a of CREW_ACCENTS) { const b = v45Btn(a.name, 'v4-chip' + (a.id === 'gold' ? ' on' : ''), () => { for (const ch of accRow.children) ch.classList.remove('on'); b.classList.add('on'); b.dataset.pick = a.id; v45._crewAccent = a.id; }); b.dataset.acc = a.id; b.style.borderColor = a.hex; if (a.id === 'gold') b.classList.add('on'); accRow.appendChild(b); }
    sec.appendChild(accRow);
    const cr = v45El('div', 'v4-row');
    cr.appendChild(v45Btn('크루 만들기', 'v4-btn', () => { const name = document.getElementById('crewNameInput').value; const tag = document.getElementById('crewTagInput').value; const acc = v45._crewAccent || 'gold'; v45CrewCreate({ name, tag, accent: acc }); v45RenderCrewPanel(); }, 'crewCreateBtn'));
    sec.appendChild(cr);
    sec.appendChild(v45El('div', 'v44-note', '오프라인에서는 "로컬 크루"로 저장되며 멤버는 나 혼자입니다 — 가짜 멤버·가짜 라이벌 크루는 없습니다. 온라인 방에 연결하면 실제 플레이어가 멤버가 되고 crew_state가 서버 권위로 갱신됩니다.'));
    elCrewBody.appendChild(sec);
    // online crews to join
   { const sec2 = v44Sec('ONLINE CREWS — 온라인 크루 가입', cs.online ? `${cs.onlineCrews.length}개` : '오프라인');
      const row = v45El('div', 'v4-row'); row.appendChild(v45Btn('크루 목록 새로고침', 'v4-chip', () => { v45MpSendCrewList(); toast(cs.online ? '크루 목록 요청' : '오프라인 — 서버 미연결', 1.4); })); sec2.appendChild(row);
      for (const c of cs.onlineCrews) { const card = v45El('div', 'v44-card'); const top = v45El('div', 'c-top'); top.appendChild(v45El('b', null, `${crewFormatTag(c.tag)} ${c.name}`)); top.appendChild(v45El('span', null, `멤버 ${c.members} · ${(c.dist / 1000).toFixed(1)} km · ${c.drift}점`)); card.appendChild(top); const r2 = v45El('div', 'v4-row'); r2.appendChild(v45Btn('가입', 'v4-chip', () => { const jr = v45Crew.joinOnline(c); if (jr.ok) { v45MpSendCrewJoin(c.id); v45ApplyCrewTag(); v45SyncHud(true); v45RenderCrewPanel(); toast(`온라인 크루 가입 — ${crewFormatTag(c.tag)} ${c.name}`, 1.8); } })); card.appendChild(r2); sec2.appendChild(card); }
      if (!cs.onlineCrews.length) sec2.appendChild(v45El('div', 'v4-sub', cs.online ? '서버에 등록된 크루가 없습니다.' : '오프라인 — 공개 서버 미배포. 로컬 크루만 사용할 수 있습니다.'));
      elCrewBody.appendChild(sec2); }
    return;
  }
  { const sec = v44Sec('MY CREW', `${cs.honest} · ${cs.members.length}명`);
    const card = v45El('div', 'v44-card me'); card.style.borderLeft = `3px solid ${cs.hex}`;
    const top = v45El('div', 'c-top'); const b = v45El('b', null, `${crewFormatTag(cs.tag)} ${cs.name}`); b.appendChild(v45El('i', 'v44-tag ' + (cs.source === 'online' ? 'online' : 'local'), cs.honest)); top.appendChild(b); top.appendChild(v45El('span', null, `#${cs.rank || '-'}위`)); card.appendChild(top);
    card.appendChild(v45El('div', 'c-desc', `액센트 ${cs.accentName} ${cs.hex} · 차량 후면 데칼 태그 [${cs.tag}] 반영${v45.crewTagMesh ? ' (장착됨)' : ''} · 누적 ${cs.stats.km.toFixed(2)} km · 드리프트 ${fmtNum(cs.stats.drift)}점`));
    const row = v45El('div', 'v4-row'); row.appendChild(v45Btn('크루 탈퇴', 'v4-chip', () => { v45CrewLeave(); v45RenderCrewPanel(); }, 'crewLeaveBtn'));
    row.appendChild(v45Btn('크루 목록 새로고침', 'v4-chip', () => { v45MpSendCrewList(); if (cs.online) v45MpSendCrewStats(0, 0); }));
    card.appendChild(row); sec.appendChild(card);
    const kv = v45El('div', 'v4-kv');
    v44Kv(kv, '멤버', cs.members.map((m) => `${m.name}${m.me ? ' (나)' : ''}·${m.role}·${(m.dist / 1000).toFixed(1)}km`).join(' · '));
    v44Kv(kv, '아지트', `${CREW_AJIT.name} (${CREW_AJIT.en}) · s ${CREW_AJIT.s} m · 해안 도로변`);
    sec.appendChild(kv);
    sec.appendChild(v45El('div', 'v44-note', cs.source === 'online' ? '온라인 크루 — 서버 room의 실제 플레이어가 멤버입니다 (crew_stats 1초 rate-limit로 누적 거리/드리프트 동기화).' : '로컬 크루 — 표시된 멤버는 나 한 명뿐입니다. 가짜 멤버·가짜 크루는 만들지 않습니다.'));
    elCrewBody.appendChild(sec); }
  { const sec = v44Sec('MEMBERS — 크루원', `${cs.members.length}명`);
    for (const m of cs.members) { const card = v45El('div', 'v44-card' + (m.me ? ' me' : '')); const top = v45El('div', 'c-top'); top.appendChild(v45El('b', null, `${m.name} · ${m.role}`)); top.appendChild(v45El('span', null, `${(m.dist / 1000).toFixed(2)} km · ${fmtNum(m.drift)}점`)); card.appendChild(top); sec.appendChild(card); }
    elCrewBody.appendChild(sec); }
  { const sec = v44Sec('RANKING — 크루 랭킹 보드', '누적 거리 + 드리프트 점수');
    const rows = cs.ranking || [];
    rows.forEach((r, i) => { const card = v45El('div', 'v44-card' + (r.me ? ' me' : '')); const top = v45El('div', 'c-top'); const b = v45El('b', null, `${i + 1}. ${crewFormatTag(r.tag)} ${r.name}`); b.appendChild(v45El('i', 'v44-tag ' + (r.source === 'online' ? 'online' : 'local'), r.source === 'online' ? '온라인' : '로컬')); top.appendChild(b); top.appendChild(v45El('span', null, `${(r.dist / 1000).toFixed(2)} km · ${fmtNum(r.drift)}점`)); card.appendChild(top); sec.appendChild(card); });
    if (!rows.length) sec.appendChild(v45El('div', 'v4-sub', '랭킹에 표시할 크루가 없습니다.'));
    sec.appendChild(v45El('div', 'v44-note', '온라인 크루는 서버 crew_list 스냅샷에서 합산됩니다. 오프라인에는 내 로컬 크루만 표시 — 가짜 크루 없음.'));
    elCrewBody.appendChild(sec); }
  { const sec = v44Sec('CLUBHOUSE — 크루 아지트', `s ${CREW_AJIT.s} m · lat ${CREW_AJIT.lat}`);
    const row = v45El('div', 'v4-row'); row.appendChild(v45Btn('크루 아지트로 이동', 'v4-chip', () => { v45ExitAnyCourse(); v44TeleportS(CREW_AJIT.s); state.lat = CREW_AJIT.lat; state.latVel = 0; state.speed = 0; snapCamera(); toast(`${CREW_AJIT.name} 도착 — 크루 액센트 ${cs.accentName} 조명`, 1.8); })); sec.appendChild(row);
    sec.appendChild(v45El('div', 'v44-note', '아지트에는 크루 액센트 색의 아치·링·태그 간판이 세워지며, 온라인 방에서는 같은 크루원에게 보입니다.'));
    elCrewBody.appendChild(sec); }
}

function v45RenderCampPanel() {
  if (!elCampBody) return;
  v45Clear(elCampBody);
  const cs = v45Camp.state(); const it = v45Interior.state();
  { const sec = v44Sec('CAR CAMP — 차박 캠핑', `${cs.deployed ? '전개됨' : '대기'} · 누적 ${cs.times}회`);
    const kv = v45El('div', 'v4-kv');
    v44Kv(kv, '현재 구역', `${cs.inZoneId ? (campZoneById(cs.inZoneId) || {}).name + ' — 정차 중 (캠프 전개 가능)' : (cs.nearZoneId ? (campZoneById(cs.nearZoneId) || {}).name + ' 근처 — 10 km/h 이하 정차' : '캠핑 구역 밖')}`, cs.inZoneId ? 'ok' : '');
    v44Kv(kv, '전개 상태', `${Math.round(cs.deployT * 100)}% · 텐트(지상+루프탑)·랜턴·체어 2·테이블 3D`, cs.deployT > 0.99 ? 'ok' : '');
    v44Kv(kv, '휴식', cs.resting ? `휴식 중 ${Math.round(cs.restProgress * 100)}%` : (cs.buffT > 0 ? `캠프 휴식 버프 ${Math.ceil(cs.buffT)}s — 피로 증가 ×0.5` : `차량 체력 +${CAMP.restHealth} · 피로 0 (현재 피로 ${Math.round(state.fatigue)}%)`), cs.buffT > 0 ? 'ok' : '');
    sec.appendChild(kv);
    const row = v45El('div', 'v4-row');
    row.appendChild(v45Btn('캠프 전개 (Y)', 'v4-btn', () => { v45CampDeploy(); v45RenderCampPanel(); }, 'v45CampDeploy'));
    row.appendChild(v45Btn('휴식 (체력+45·피로 0)', 'v4-chip', () => { v45CampRest(); v45RenderCampPanel(); }, 'v45CampRest'));
    row.appendChild(v45Btn('캠프 접기', 'v4-chip', () => { v45CampRetract(); v45RenderCampPanel(); }, 'v45CampRetract'));
    sec.appendChild(row);
    for (const def of CAMP_ZONES) { const c = v45Camp3D[def.id]; if (!c) continue; const card = v45El('div', 'v44-card' + (cs.inZoneId === def.id ? ' me' : '')); const top = v45El('div', 'c-top'); top.appendChild(v45El('b', null, `${def.name} · ${def.en}`)); top.appendChild(v45El('span', null, `s ${Math.round(c.s)} m · 반경 ${def.radius} m`)); card.appendChild(top); card.appendChild(v45El('div', 'c-desc', `정차 ≤ ${def.speedKmh} km/h → [캠프 전개] → 1.2초 전개 애니메이션 · 랜턴 웜 라이트 · 휴식 1.0초 후 체력 +45 · 피로 0 · 120초 버프`)); const r2 = v45El('div', 'v4-row'); r2.appendChild(v45Btn('이동', 'v4-chip', () => { v45CampMoveTo(def.id); })); card.appendChild(r2); sec.appendChild(card); }
    sec.appendChild(v45El('div', 'v44-note', '차박 카운트는 save.v45.camping에 저장됩니다. 체력·피로는 실제 상태값(health·fatigue)을 바꿉니다.'));
    elCampBody.appendChild(sec); }
  { const sec = v44Sec('INTERIOR — 실내 소품 3슬롯', `장착 ${it.equippedCount}/3 · 보유 ${it.owned.length}/${it.total}`);
    for (const sl of INTERIOR_SLOTS) {
      const card = v45El('div', 'v44-card' + (sl.equipped ? ' me' : ''));
      const top = v45El('div', 'c-top'); const b = v45El('b', null, `SLOT ${sl.slotNo} · ${sl.name}`); top.appendChild(b); top.appendChild(v45El('span', null, sl.item ? `장착: ${sl.item.name}` : '비어 있음')); card.appendChild(top);
      for (const item of INTERIOR_ITEMS.filter((x) => x.slot === sl.id)) {
        const row = v45El('div', 'v4-row'); const owned = it.owned.includes(item.id);
        const lbl = v45El('span', 'v4-sub', `${item.name} · ${fmtNum(item.price)}코인${owned ? ' · 보유' : ''}${it.equipped[sl.id] === item.id ? ' · 장착됨' : ''}`);
        lbl.style.flex = '1'; row.appendChild(lbl);
        if (!owned) row.appendChild(v45Btn(`구매 ${fmtNum(item.price)}`, 'v4-chip', () => { v45InteriorBuy(item.id); }, 'v45Buy_' + item.id));
        else if (it.equipped[sl.id] === item.id) row.appendChild(v45Btn('해제', 'v4-chip', () => { v45InteriorEquip(sl.id, null); }, 'v45Unequip_' + sl.id));
        else row.appendChild(v45Btn('장착', 'v4-chip', () => { v45InteriorEquip(sl.id, item.id); }, 'v45Equip_' + item.id));
        card.appendChild(row); card.appendChild(v45El('div', 'c-desc', item.desc));
      }
      sec.appendChild(card);
    }
    sec.appendChild(v45El('div', 'v44-note', '방향제 펜던트는 코너 횡G에 관성으로 흔들리고, 대시보드 피규어는 실제 3D 메시로 대시 위에 놓이며, 서브우퍼는 드라이브 오디오 리듬의 실측 저음 에너지에 반응합니다 (1인칭 cockpit 전용 렌더).'));
    elCampBody.appendChild(sec); }
}

// ---- 8) init: builders · event wiring · v45 object --------------------------------------------------------
v45 = {
  lastPhys: null, showroom: { active: false, built: false, group: null, cars: [], hidden: [], liftT: 0, liftHeight: 0, camDef: null },
  winding: { active: false, track: null, group: null, ghostMesh: null, recorder: null, player: null, ghostPose: null, onlineGhosts: [], lastOnlineGhost: null, prevS: 0, lap: { running: false, t0: 0, t: 0, u: 0, completed: 0, last: null, best: null }, book: null, hidden: [] },
  camp: v45Camp, interior: v45Interior, crew: v45Crew, panels: v45Panels, rt: v45Rt, cabinProps: null, crewTagMesh: null,
  envOverlay: () => SP.composeEnvOverlay(v45SeasonId(), v45RoadId()),
};
v45.winding.book = createGhostBook();
v45BuildCampProps();
v45BuildCrewAjit();
v45BuildInteriorProps();
v45InteriorApply();
v45ApplyCrewTag();
// event wiring
const v45Wire = (btn, kind) => { if (btn) btn.addEventListener('click', (e) => { e.stopPropagation(); v45OpenPanel(kind); }); };
v45Wire(elSeasonBtn, 'season'); v45Wire(elShowroomBtn, 'showroom'); v45Wire(elWindingBtn, 'winding'); v45Wire(elCrewBtn, 'crew'); v45Wire(elCampBtn, 'camp');
const v45Closer = (btn, kind) => { if (btn) btn.addEventListener('click', (e) => { e.stopPropagation(); v45ClosePanel(kind); }); };
v45Closer(elSeasonClose, 'season'); v45Closer(elShowroomClose, 'showroom'); v45Closer(elWindingClose, 'winding'); v45Closer(elCrewClose, 'crew'); v45Closer(elCampClose, 'camp');
if (elCampPrompt) elCampPrompt.addEventListener('click', (e) => { e.stopPropagation(); if (v45Camp.state().inZoneId) v45CampDeploy(); else { v45OpenPanel('camp'); } });
if (elChRest) elChRest.addEventListener('click', (e) => { e.stopPropagation(); v45CampRest(); });
if (elChFold) elChFold.addEventListener('click', (e) => { e.stopPropagation(); v45CampRetract(); });
// camp rest callback → real player state
v45Camp.onChange((ev) => {
  if (ev && ev.type === 'rest') {
    state.health = Math.min(100, state.health + CAMP.restHealth);
    state.fatigue = 0;
    toast(`캠프 휴식 완료 — 차량 체력 ${Math.round(state.health)} · 피로 0 · ${CAMP.buffLabel} ${CAMP.buffSec}s`, 2.2);
    audio.chime(); v45CampHudSync(); if (v45Panels.camp) v45RenderCampPanel(); v45SyncHud(true);
  }
});
v45Crew.onChange(() => { v45SyncMenuVals(); v45UpdateCrewAjit(); });
if (elWindingBtn) { /* handled by v45Wire */ }
v45SyncHud(true); v45CampHudSync(); v45GhostHudSync();
// Y key — camp context action (deploy when stopped in a zone · rest when deployed)
window.addEventListener('keydown', (e) => {
  if (e.code !== 'KeyY' || e.repeat || isTextEntry(e) || !v45) return;
  if (state.mode !== 'playing' || state.appMode !== 'drive') return;
  const cs = v45Camp.state();
  if (cs.inZoneId && !cs.deployed) v45CampDeploy();
  else if (cs.deployed && !cs.resting) v45CampRest();
});

const v45DebugApi = {
  season: {
    state: () => ({ season: v45SeasonId(), road: v45RoadId(), chainsOwned: !!save.v45.chainsOwned, chainsOn: v45ChainsOn(), phys: v45.lastPhys ? { ...v45.lastPhys } : null }),
    setSeason: (id) => v45SetSeason(id), setRoad: (id) => v45SetRoad(id), buyChains: () => v45BuyChains(), setChains: (on) => v45SetChains(on),
    physics: (road, o) => SP.roadPhysics(road, o || {}), hydro: (road, kmh) => SP.hydroFactor(road, kmh), constants: { SEASONS: SP.SEASONS, ROAD_STATES: SP.ROAD_STATES, CHAINS: SP.CHAINS, HYDRO: SP.HYDRO },
    panel: { open: () => v45OpenPanel('season'), close: () => v45ClosePanel('season'), openState: () => ({ open: v45Panels.season, panelOpen: !!(elSeasonPanel && elSeasonPanel.classList.contains('open')), note: elSeasonNote ? elSeasonNote.textContent : '', text: elSeasonBody ? elSeasonBody.textContent.slice(0, 1600) : '' }) },
    hud: () => ({ open: !!(elSeasonHud && elSeasonHud.classList.contains('open')), season: elShSeason ? elShSeason.textContent : '', grip: elShGrip ? elShGrip.textContent : '', hydro: elShHydro ? elShHydro.textContent : '', hydroWarn: elShHydro ? elShHydro.classList.contains('warn') : false, hydroClass: elSeasonHud ? elSeasonHud.classList.contains('hydro') : false, menuVal: elSeasonMenuVal ? elSeasonMenuVal.textContent : '' }),
    env: () => ({ wet: +state.wetVal.toFixed(2), rain: +state.rainAmt.toFixed(2), snow: +state.snowAmt.toFixed(2), rainVisible: rainfall.pts.visible, snowVisible: snowfall.pts.visible, fogDensity: +fog.density.toFixed(5), sunInt: +sun.intensity.toFixed(2), hemiInt: +hemi.intensity.toFixed(2), fogHex: '#' + fog.color.getHexString(), skyTint: skyMat.uniforms.uTint.value.toArray().map((x) => +x.toFixed(3)) }),
  },
  showroom: {
    enter: () => v45EnterShowroom(), exit: () => v45ExitShowroom(), active: () => !!v45.showroom.active, state: () => v45Showroom.state(),
    setSlot: (i, carId) => { const r = v45Showroom.setSlot(i, carId); if (r.ok) { v45ShowroomSyncCars(); v45ShowroomApplyLift(0); if (v45Panels.showroom) v45RenderShowroomPanel(); } return r; },
    setLight: (id) => { const r = v45Showroom.setLight(id); if (r) v45ShowroomApplyStage(); if (v45Panels.showroom) v45RenderShowroomPanel(); return r ? r.id : null; },
    setFloor: (id) => { const r = v45Showroom.setFloor(id); if (r) v45ShowroomApplyStage(); if (v45Panels.showroom) v45RenderShowroomPanel(); return r ? r.id : null; },
    setCamera: (id) => { const r = v45Showroom.setCamera(id); v45ShowroomApplyCamera(); if (v45Panels.showroom) v45RenderShowroomPanel(); return r ? r.id : null; },
    toggleLift: (on) => { const v = v45Showroom.toggleLift(on); if (v45Panels.showroom) v45RenderShowroomPanel(); return v; },
    step: (dt) => v45ShowroomStep(dt == null ? 1 / 60 : dt),
    live: () => { const sr = v45.showroom; const st = v45Showroom.state(); let meshes = 0; sr.cars.forEach((c) => { c.group.traverse((o) => { if (o.isMesh && c.group.visible) meshes += 1; }); });
      return { active: sr.active, built: sr.built, visible: !!(sr.group && sr.group.visible), cars: sr.cars.filter((c) => c.group.visible).map((c) => ({ carId: c.carId, x: +c.group.position.x.toFixed(2), y: +c.group.position.y.toFixed(2), z: +c.group.position.z.toFixed(2) })), meshes,
        liftT: +sr.liftT.toFixed(3), liftHeight: +(sr.liftHeight || 0).toFixed(3), platformY: sr.platform ? +sr.platform.position.y.toFixed(3) : 0, heroY: sr.hero ? +sr.hero.group.position.y.toFixed(3) : null,
        lights: sr.spots ? sr.spots.map((l) => ({ color: '#' + l.color.getHexString(), intensity: +l.intensity.toFixed(1), x: +l.position.x.toFixed(2), z: +l.position.z.toFixed(2) })) : [], lightHex: st.lightHex, kelvin: st.kelvin,
        floor: sr.floorMat ? { color: '#' + sr.floorMat.color.getHexString(), roughness: sr.floorMat.roughness, metalness: sr.floorMat.metalness, envMapIntensity: sr.floorMat.envMapIntensity } : null,
        cameraPos: [camera.position.x - w30Origin.ox, camera.position.y, camera.position.z - w30Origin.oz].map((x) => +x.toFixed(2)), camId: st.camera, hidden: sr.hidden.length, bodyClass: document.body.classList.contains('showroom-mode'), roomMeshes: sr.group ? sr.group.children.length : 0 };
    },
    panel: { open: () => v45OpenPanel('showroom'), close: () => v45ClosePanel('showroom'), openState: () => ({ open: v45Panels.showroom, panelOpen: !!(elShowroomPanel && elShowroomPanel.classList.contains('open')), note: elShowroomNote ? elShowroomNote.textContent : '', text: elShowroomBody ? elShowroomBody.textContent.slice(0, 1800) : '', menuVal: elShowroomMenuVal ? elShowroomMenuVal.textContent : '' }) },
    constants: { SHOWROOM_SLOTS, SHOWROOM_LIGHTS, SHOWROOM_FLOORS, SHOWROOM_CAMERAS, LIFT: SR_LIFT, ROOM: SHOWROOM_ROOM },
  },
  winding: {
    enter: () => v45EnterWinding(), exit: () => v45ExitWinding(), active: () => !!(v45 && v45.winding.active), resetGrid: () => v45WindingResetGrid(),
    info: () => { const w = v45.winding; const gm = w.ghostMesh;
      return { active: w.active, L: w.track ? w.track.L : 0, hairpins: w.track ? w.track.hairpins : [], halfWidth: WINDING_HALF_WIDTH, latLimit: w.track ? w.track.latLimit : 0, stats: w.stats || null, center: w.center || null,
        lap: { running: w.lap.running, t: +w.lap.t.toFixed(2), u: +w.lap.u.toFixed(1), completed: w.lap.completed, last: w.lap.last ? { time: w.lap.last.time, newBest: w.lap.last.newBest, samples: w.lap.last.samples, prevBest: w.lap.last.prevBest } : null, best: w.lap.best },
        recorder: w.recorder ? w.recorder.state() : null,
        ghost: w.player ? { duration: w.player.duration, samples: w.player.samples, hz: w.player.hz, pose: w.ghostPose ? { active: w.ghostPose.active, done: w.ghostPose.done, u: +w.ghostPose.u.toFixed(1), lat: +w.ghostPose.lat.toFixed(2), kmh: Math.round(w.ghostPose.kmh) } : null } : null,
        ghostMesh: gm ? (() => { let op = null, meshes = 0, transparent = false; gm.traverse((o) => { if (o.isMesh && o.material) { meshes += 1; if (op == null) { op = +o.material.opacity.toFixed(2); transparent = !!o.material.transparent; } } }); return { visible: gm.visible, x: +gm.position.x.toFixed(2), y: +gm.position.y.toFixed(2), z: +gm.position.z.toFixed(2), opacity: op, meshes, transparent }; })() : null,
        menuVal: elWindingMenuVal ? elWindingMenuVal.textContent : '', hud: { open: !!(elGhostHud && elGhostHud.classList.contains('open')), title: elGhTitle ? elGhTitle.textContent : '', lap: elGhLap ? elGhLap.textContent : '', best: elGhBest ? elGhBest.textContent : '', ghost: elGhGhost ? elGhGhost.textContent : '' },
        onlineGhosts: (w.onlineGhosts || []).slice(), lastOnlineGhost: w.lastOnlineGhost ? { ...w.lastOnlineGhost } : null };
    },
    best: () => v45.winding.book.get(), clearBest: () => { const w = v45.winding; w.book.clear(); w.player = null; w.lap.best = null; if (w.ghostMesh) w.ghostMesh.visible = false; save.v45.bestGhostTime = null; persist(); v45SyncHud(true); v45GhostHudSync(); return true; },
    sample: (s) => { const f = v45.winding.track.sample(s, {}); return { px: +f.px.toFixed(2), pz: +f.pz.toFixed(2), k: +f.k.toFixed(4), yaw: +f.yaw.toFixed(3), rx: +f.rx.toFixed(3), rz: +f.rz.toFixed(3) }; },
    onGhostList: (m) => v45OnGhostList(m), onGhostRecord: (m) => v45OnGhostRecord(m), sendList: () => v45MpSendGhostList(), submitBest: () => v45MpSendGhostSubmit(v45.winding.book.get()), mpSendSubmit: (rec) => v45MpSendGhostSubmit(rec),
    panel: { open: () => v45OpenPanel('winding'), close: () => v45ClosePanel('winding'), openState: () => ({ open: v45Panels.winding, panelOpen: !!(elWindingPanel && elWindingPanel.classList.contains('open')), note: elWindingNote ? elWindingNote.textContent : '', text: elWindingBody ? elWindingBody.textContent.slice(0, 2000) : '' }) },
    key: GHOST_STORAGE_KEY, constants: { WINDING_COURSE_ID, WINDING_NAME, WINDING_LENGTH, WINDING_HALF_WIDTH, WINDING_GRID_S, GHOST_DEFAULTS },
  },
  crew: {
    state: () => v45Crew.state(), create: (o) => v45CrewCreate(o), leave: () => v45CrewLeave(), addDrive: (d, p) => v45Crew.addDrive(d, p), flush: () => v45Crew.flush(), ranking: () => v45Crew.ranking(),
    sendCreate: (n, t, a) => v45MpSendCrewCreate(n, t, a), sendJoin: (id) => v45MpSendCrewJoin(id), sendLeave: () => v45MpSendCrewLeave(), sendStats: (d, p) => v45MpSendCrewStats(d, p), sendList: () => v45MpSendCrewList(),
    onState: (m) => v45OnCrewState(m), onList: (m) => { v45OnCrewList(m); return v45Crew.state().onlineCrews.length; }, setOnline: (on) => v45Crew.setOnline(on), joinOnline: (s) => { const r = v45Crew.joinOnline(s); if (r.ok) { v45ApplyCrewTag(); v45SyncHud(true); } return r; },
    decal: () => v45CrewTagInfo(), applyDecal: () => v45ApplyCrewTag(), ajit: () => ({ ...CREW_AJIT, built: !!v45Ajit.group, visible: !!(v45Ajit.group && v45Ajit.group.visible), accent: v45Ajit.accMat ? '#' + v45Ajit.accMat.color.getHexString() : null }), constants: { CREW_LIMITS, CREW_ACCENTS, CREW_AJIT, CREW_STORAGE_KEY },
    panel: { open: () => v45OpenPanel('crew'), close: () => v45ClosePanel('crew'), openState: () => ({ open: v45Panels.crew, panelOpen: !!(elCrewPanel && elCrewPanel.classList.contains('open')), note: elCrewNote ? elCrewNote.textContent : '', text: elCrewBody ? elCrewBody.textContent.slice(0, 1800) : '', menuVal: elCrewMenuVal ? elCrewMenuVal.textContent : '' }) },
  },
  camp: {
    state: () => v45Camp.state(), zones: () => CAMP_ZONES.map((d) => ({ ...d, ...(v45Camp3D[d.id] || {}) })), deploy: () => v45CampDeploy(), retract: () => v45CampRetract(), rest: () => v45CampRest(), moveTo: (id) => v45CampMoveTo(id),
    live: () => { const d = v45Camp3D.deploy; const cs = v45Camp.state(); return { visible: !!(d && d.group.visible), deployT: cs.deployT, tentScale: d ? +d.tentGroup.scale.x.toFixed(3) : 0, tentY: d ? +d.tentGroup.position.y.toFixed(3) : 0, lanternIntensity: d && d.lanternLight ? +d.lanternLight.intensity.toFixed(2) : 0, rooftopVisible: d ? !!d.roofTent.visible : false, chairs: d ? 2 : 0, pos: d ? d.group.position.toArray().map((x) => +x.toFixed(2)) : null, fatigue: +state.fatigue.toFixed(1) };
    },
    hud: () => ({ promptOpen: !!(elCampPrompt && elCampPrompt.classList.contains('open')), prompt: elCampPrompt ? elCampPrompt.textContent : '', hudOpen: !!(elCampHud && elCampHud.classList.contains('open')), name: elChName ? elChName.textContent : '', info: elChInfo ? elChInfo.textContent : '', fill: elChFill ? elChFill.style.width : '', menuVal: elCampMenuVal ? elCampMenuVal.textContent : '' }),
    fatigue: () => +state.fatigue.toFixed(1), setFatigue: (v) => { state.fatigue = clamp(Number(v) || 0, 0, 100); return state.fatigue; }, key: 'KeyY',
    interior: {
      state: () => v45Interior.state(), buy: (id) => v45InteriorBuy(id), equip: (slot, id) => v45InteriorEquip(slot, id),
      live: () => { const cp = v45.cabinProps; return { built: !!cp, visible: !!(cp && cp.group.visible), runtime: cp ? { ...cp.runtime } : null, equipped: { ...v45Interior.ensure().equipped }, slotNodes: cp ? { pendant: Object.keys(cp.pendItems).filter((k) => cp.pendItems[k].visible), figure: Object.keys(cp.figItems).filter((k) => cp.figItems[k].visible), woofer: Object.keys(cp.wooferItems).filter((k) => cp.wooferItems[k].visible) } : null, parentIsCamera: !!(cp && cp.group.parent === camera), pendantRot: cp ? +cp.pendantPivot.rotation.z.toFixed(4) : 0, wooferPulse: cp ? cp.runtime.wooferPulse : 0, wooferScale: cp && cp.woofer ? +cp.woofer.scale.x.toFixed(3) : 1 }; },
    },
    panel: { open: () => v45OpenPanel('camp'), close: () => v45ClosePanel('camp'), openState: () => ({ open: v45Panels.camp, panelOpen: !!(elCampPanel && elCampPanel.classList.contains('open')), note: elCampNote ? elCampNote.textContent : '', text: elCampBody ? elCampBody.textContent.slice(0, 2000) : '', menuVal: elCampMenuVal ? elCampMenuVal.textContent : '' }) },
    constants: { CAMP, CAMP_ZONES, INTERIOR_ITEMS, INTERIOR_SLOTS },
  },
  character: () => {
    if (!playerChar || !playerChar.root) return { present: false };
    const rt = playerChar.root; rt.updateMatrixWorld(true);
    const v = new THREE.Vector3(); let minY = Infinity, maxY = -Infinity, n = 0;
    rt.traverse((o) => {
      if (!o.isSkinnedMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
      if (o.skeleton && typeof o.skeleton.update === 'function') o.skeleton.update();
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 1) { v.fromBufferAttribute(pos, i); if (o.applyBoneTransform) o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld); const y = v.y - playerChar.group.position.y; if (y < minY) minY = y; if (y > maxY) maxY = y; n += 1; }
    });
    const cpt = playerChar.group.position.clone(); cpt.y += 0.9; const ndc = cpt.project(camera);
    const camW = [camera.position.x - w30Origin.ox, camera.position.y, camera.position.z - w30Origin.oz];
    return { present: true, rootY: +rt.position.y.toFixed(4), groupY: +playerChar.group.position.y.toFixed(4), footY: +minY.toFixed(4), headY: +maxY.toFixed(4), samples: n,
      groupPos: playerChar.group.position.toArray().map((x) => +x.toFixed(2)), ndc: [+ndc.x.toFixed(2), +ndc.y.toFixed(2), +ndc.z.toFixed(2)], cameraWorld: camW.map((x) => +x.toFixed(2)), camFov: +camera.fov.toFixed(1),
      visible: !!playerChar.group.visible, appMode: state.appMode, walkCam: state.walkCam, gender: playerChar.spec.gender, ground: rt.userData ? rt.userData.ground || null : null,
      measured: playerChar.measure ? playerChar.measure() : null };
  },
  setCharacter: async (patch) => { if (!playerChar) return null; const r = await playerChar.setSpec(patch || {}, { persist: false }); return { gender: r.gender, rootY: +(playerChar.root ? playerChar.root.position.y : 0).toFixed(4) }; },
  exitCar: () => exitCar(), enterCar: () => (typeof enterCar === 'function' ? enterCar() : null),
  dashLine: () => { const L = v44Cabin.dash, R = v44Cabin.dashR; const seg = (m) => { const w = m.geometry.parameters.width; return { w: +w.toFixed(3), y: +m.position.y.toFixed(3), z: +m.position.z.toFixed(3), x0: +(m.position.x - w / 2).toFixed(3), x1: +(m.position.x + w / 2).toFixed(3), renderOrder: m.renderOrder }; }; return { left: seg(L), right: seg(R), dialGap: [seg(L).x1, seg(R).x0], crossesDial: seg(L).x1 > -0.205 || seg(R).x0 < 0.205, visibleInCockpit: !!v44Cabin.group.visible }; },
  panelsOpen: () => ({ ...v45Panels }),
  openPanel: (k) => v45OpenPanel(k), closePanel: (k) => v45ClosePanel(k),
};

// ---- V4.5.1 debug API: CC0 character (morphs · blink · skeleton · parts · tint) · crew decal layout · cockpit woofer layout · camp HUD
const v451DebugApi = {
  character: () => (playerChar ? playerChar.info() : { present: false }),
  forceBlink: () => (playerChar ? playerChar.forceBlink() : null),
  crewTag: () => v45CrewTagInfo(),
  cockpitLayout: () => {
    camera.updateMatrixWorld(true);
    const V = camera.position.constructor; const W = innerWidth, H = innerHeight;
    const toScreen = (w) => { const p = w.clone().project(camera); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H, p.z]; };
    const out = { cameraMode: state.cameraMode, fov: +camera.fov.toFixed(2), aspect: +camera.aspect.toFixed(3), width: W, height: H };
    const cp = v45.cabinProps;
    if (cp && cp.woofer) {
      const vis = Object.keys(cp.wooferItems).filter((k) => cp.wooferItems[k].visible);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, rings = 0, pts = 0;
      cp.woofer.updateMatrixWorld(true);
      for (const k of vis) {
        cp.wooferItems[k].traverse((o) => {
          if (!o.isMesh || !o.geometry || o.geometry.type !== 'TorusGeometry') return;
          rings += 1;
          const gp = o.geometry.parameters; const r = gp.radius + gp.tube;
          for (let i = 0; i < 24; i += 1) {
            const a = i / 24 * Math.PI * 2;
            const p = new V(Math.cos(a) * r, Math.sin(a) * r, 0).applyMatrix4(o.matrixWorld);
            const s = toScreen(p);
            if (s[0] < x0) x0 = s[0]; if (s[0] > x1) x1 = s[0]; if (s[1] < y0) y0 = s[1]; if (s[1] > y1) y1 = s[1];
            pts += 1;
          }
        });
      }
      out.woofer = { item: vis[0] || null, groupVisible: cp.group.visible, rings, pts, bbox: rings ? { x0: +x0.toFixed(1), y0: +y0.toFixed(1), x1: +x1.toFixed(1), y1: +y1.toFixed(1) } : null, pos: cp.woofer.position.toArray().map((x) => +x.toFixed(3)), scale: +cp.woofer.scale.x.toFixed(3) };
    }
    if (car && car.steerPivot) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, n = 0;
      car.steerPivot.updateMatrixWorld(true);
      car.steerPivot.traverse((o) => {
        if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position || !o.visible) return;
        const pos = o.geometry.attributes.position; const stepN = Math.max(1, Math.floor(pos.count / 1500));
        for (let i = 0; i < pos.count; i += stepN) {
          const p = new V().fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          const s = toScreen(p);
          if (s[0] < x0) x0 = s[0]; if (s[0] > x1) x1 = s[0]; if (s[1] < y0) y0 = s[1]; if (s[1] > y1) y1 = s[1];
          n += 1;
        }
      });
      out.wheel = n ? { verts: n, bbox: { x0: +x0.toFixed(1), y0: +y0.toFixed(1), x1: +x1.toFixed(1), y1: +y1.toFixed(1) } } : null;
    }
    // instrument cluster: the cockpit dash cluster boxes (canvas-mapped cluster plane in the cockpit rig) if present
    if (car && car.clusterBoxes) {
      try {
        const boxes = car.clusterBoxes(); out.cluster = Array.isArray(boxes) ? { boxes: boxes.length } : { boxes: 0 };
        if (car.clusterMesh && car.clusterMesh.isMesh) {
          const bb = new THREE.Box3().setFromObject(car.clusterMesh); const pts = [];
          for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) pts.push(toScreen(new V(x, y, z)));
          const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
          out.cluster.bbox = { x0: +Math.min(...xs).toFixed(1), y0: +Math.min(...ys).toFixed(1), x1: +Math.max(...xs).toFixed(1), y1: +Math.max(...ys).toFixed(1) };
        }
      } catch (e) { out.cluster = { error: String(e) }; }
    }
    const R = (id) => { const el = document.getElementById(id); if (!el) return null; const st = getComputedStyle(el); if (st.display === 'none' || st.visibility === 'hidden') return null; const r = el.getBoundingClientRect(); return r.width > 0 ? { x0: Math.round(r.x), y0: Math.round(r.y), x1: Math.round(r.right), y1: Math.round(r.bottom) } : null; };
    out.hud = { radar: R('radarWrap'), gearBar: R('gearBar'), pedals: R('pedals'), steerWheel: R('steerWheel'), cluster: R('dashCluster') };
    return out;
  },
  campHud: () => { const el = elCampHud; const r = el ? el.getBoundingClientRect() : null; const cs = el ? getComputedStyle(el) : null; return { open: !!(el && el.classList.contains('open')), rect: r && r.width > 0 ? { x0: Math.round(r.x), y0: Math.round(r.y), x1: Math.round(r.right), y1: Math.round(r.bottom) } : null, position: cs ? cs.position : null, left: cs ? cs.left : null, top: cs ? cs.top : null, transform: cs ? cs.transform : null, promptOpen: !!(elCampPrompt && elCampPrompt.classList.contains('open')) }; },
  assets: () => (playerChar ? playerChar.assets() : null),
};


// ==================================================================================================
// V4.6 — 디테일 · 라이프 · 수익화
//   ① 3D 셀프 세차장 베이 — 아치·노즐·바닥 배수 그레이팅 · 폼건/고압수 파티클 · 차체 오염 머티리얼 · 광택 복구 · 코인 · 저장
//   ② 차량 고장·방전 & 견인 콜 — 연료 0 / HULL 임계 / 과열 → 실제 정지 · 비상등 · 3D 안전삼각대 · 로컬 긴급 출동 / 온라인 tow_call·tow_accept
//   ③ 실제 한국 시간·날씨 연동 토글 — Asia/Seoul 태양 고도 + Open-Meteo 서울 실시간 날씨 → V4.5 계절·노면 물리
//   ④ 3D 미용실(헤어 살롱) — CC0 헤어 4종 + 염색 12종 · 360° 프리뷰 · 코인 결제 · 저장 · 멀티 아바타 스펙 동기화
//   ⑤ 3D 옷가게(보세·스트리트 / 명품 부티크) — 피팅룸 360° · 실제 CC0 의류 메쉬 컬러·ccMask·패턴·광택 · 구매/착용/저장
// ==================================================================================================
const v46El = v44El, v46Clear = v44Clear;
const elV46SalonPanel = $('v46SalonPanel'), elV46SalonBody = $('v46SalonBody'), elV46SalonNote = $('v46SalonNote'), elV46SalonClose = $('v46SalonClose');
const elV46FashionPanel = $('v46FashionPanel'), elV46FashionBody = $('v46FashionBody'), elV46FashionNote = $('v46FashionNote'), elV46FashionClose = $('v46FashionClose'), elV46FashionTitle = $('v46FashionTitle');
const elV46WashPrompt = $('v46WashPrompt'), elV46WashHud = $('v46WashHud'), elV46WashName = $('v46WashName'), elV46WashInfo = $('v46WashInfo'), elV46WashInfo2 = $('v46WashInfo2'), elV46WashFill = $('v46WashFill'), elV46WashAuto = $('v46WashAuto'), elV46WashRefill = $('v46WashRefill'), elV46WashLeave = $('v46WashLeave');
const elV46TowHud = $('v46TowHud'), elV46TowName = $('v46TowName'), elV46TowMode = $('v46TowMode'), elV46TowInfo = $('v46TowInfo'), elV46TowCall = $('v46TowCall'), elV46TowCancel = $('v46TowCancel');
const elV46TowAsk = $('v46TowAsk'), elV46TowAskTxt = $('v46TowAskTxt'), elV46TowAccept = $('v46TowAccept'), elV46TowDecline = $('v46TowDecline');
const elV46RtToggle = $('v46RealtimeToggle'), elV46RtInfo = $('v46RealtimeInfo'), elV46RtHud = $('v46RealtimeHud'), elV46RtClock = $('v46RtClock'), elV46RtWeather = $('v46RtWeather');

const v46State = {
  // car wash bay
  bay: null, bayGroup: null, bayLight: null, bayNear: false, bayActive: false,
  washSeen: null, washParticles: 0, washFx: { water: 0, foam: 0, brush: 0, air: 0 }, washEmitAcc: 0,
  dirtApplyT: 0,
  // breakdown / tow
  bd: BRK.createBreakdownState(), tri: null, towAsk: null, towToastT: 0,
  // realtime env
  rt: { info: null, lastApply: -9, lastTick: -9, fetching: false, fetches: 0, nowOverride: null, liveError: null, lastPersistKey: '' },
  // salon / fashion preview
  salon: { pv: { styleIdx: null, dyeTouched: false, dyeId: null }, base: null },
  fashion: { venue: 'street', pv: { top: undefined, bottom: undefined, shoes: undefined }, base: null, tryId: null },
  panels: { salon: false, fashion: false },
  hudT: 0,
};

// =====================================================================================
// ① 3D SELF CAR WASH BAY
// =====================================================================================
function v46PlaceBay() {
  const D = L46.WASH_BAY;
  const fps = v46VenuePlace.footprints;
  const cands = [[74, 110, 1], [74, 250, -1], [73, 250, 1], [73, 110, -1], [72, 300, 1], [59, 60, -1], [74, 200, -1], [70, 60, 1]];
  for (const [ci, off, side] of cands) {
    for (const shift of [0, 26, -26, 52, -52, 80, -80, 110, -110]) {
      const s = ci * 400 + off + shift;
      if (s < ci * 400 + 36 || s > (ci + 1) * 400 - 36) continue;
      const lat = side * D.latOffset;
      const obb = makeObb(mainTrack, s, side, side * (D.latOffset - D.depth / 2), D.depth, D.len);
      if (obbRoadDistance(mainTrack, obb) - WORLD30.roadHalf < WORLD30.roadClear) continue;
      let ok = true;
      for (const p of fps) if (obbSeparation(obb, p.obb) < 4) { ok = false; break; }
      if (!ok) continue;
      return { id: D.id, venue: 'carwash', ci, s, side, lat, latFront: side * (D.latOffset - D.depth / 2), len: D.len, depth: D.depth, h: D.h, obb };
    }
  }
  return null;
}
const v46Bay = v46PlaceBay();
world.v46Bay = v46Bay;                // V4.6: city roadside pull-off latLimits window (world.js)

function v46BuildBay() {
  if (!v46Bay) return;
  const f = mainTrack.sample(v46Bay.s, {});
  const g = new THREE.Group(); g.name = 'v46_carwash_bay';
  const cx = f.px + f.rx * v46Bay.lat, cz = f.pz + f.rz * v46Bay.lat;
  g.position.set(cx, 0.02, cz); g.rotation.y = f.yaw;   // local x = lateral, local −z = +s
  const tm = (o) => { const m = new THREE.MeshStandardMaterial(o); m.userData.temp = true; return m; };
  const steel = tm({ color: 0x8d949e, roughness: 0.3, metalness: 0.85 });
  const dark = tm({ color: 0x15181e, roughness: 0.5, metalness: 0.5 });
  const concrete = tm({ color: 0x2a2d33, roughness: 0.82, metalness: 0.08 });
  const grateM = tm({ color: 0x0c0e12, roughness: 0.55, metalness: 0.6 });
  const teal = tm({ color: 0x16343a, emissive: 0x7fd4e0, emissiveIntensity: 1.7, roughness: 0.6 });
  const white = tm({ color: 0xe8edf2, roughness: 0.6, metalness: 0.1 });
  const blueTank = tm({ color: 0x2a5a78, roughness: 0.45, metalness: 0.35 });
  const boxG = new THREE.BoxGeometry(1, 1, 1);
  const add = (mat, x, y, z, sx, sy, sz, name) => { const m = new THREE.Mesh(boxG, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); if (name) m.name = name; g.add(m); return m; };
  // concrete pad flush with road level (top y = 0.0) + teal edge lines
  add(concrete, 0, -0.05, 0, 11.4, 0.1, 15.6, 'pad');
  for (const sx of [-5.5, 5.5]) add(teal, sx, 0.004, 0, 0.1, 0.012, 14.8, 'padEdge');
  // floor drain gratings (two rows of steel slats over dark channels)
  for (const dx of [-1.15, 1.15]) {
    add(grateM, dx, -0.005, 0, 0.42, 0.02, 11.4, 'drainChannel');
    for (let k = -8; k <= 8; k += 1) add(steel, dx, 0.012, k * 0.66, 0.52, 0.022, 0.08, 'drainSlat');
  }
  // steel gantry: 4 posts to 2.1 m + two round arches (torus half) + flat canopy roof above
  const archGeo = new THREE.TorusGeometry(2.95, 0.14, 10, 30, Math.PI);
  for (const dz of [-3.4, 3.4]) {
    for (const sx of [-2.95, 2.95]) add(steel, sx, 1.05, dz, 0.2, 2.1, 0.2, 'gantryPost');
    const arch = new THREE.Mesh(archGeo, steel); arch.position.set(0, 2.1, dz); arch.name = 'gantryArch'; g.add(arch);
  }
  for (const sx of [-2.95, 2.95]) add(steel, sx, 4.36, 0, 0.22, 0.2, 8.4, 'gantryBeam');
  add(steel, 0, 5.06, -3.4, 0.2, 0.14, 0.2, 'archKey'); add(steel, 0, 5.06, 3.4, 0.2, 0.14, 0.2, 'archKey');
  add(dark, 0, 5.16, 0, 6.5, 0.1, 9.0, 'bayCanopy');
  for (const sx of [-1.7, 0, 1.7]) add(teal, sx, 5.09, 0, 0.09, 0.03, 7.6, 'canopyLed');
  // nozzle heads hanging from the top beams (4 + 4) + side spray jets on the posts
  const nozGeo = new THREE.CylinderGeometry(0.055, 0.075, 0.26, 10);
  for (const dz of [-3.4, 3.4]) for (const sx of [-1.8, -0.6, 0.6, 1.8]) {
    const n = new THREE.Mesh(nozGeo, steel); n.position.set(sx, 4.98, dz); n.name = 'nozzle'; g.add(n);
    const jet = new THREE.Mesh(nozGeo, teal); jet.position.set(sx, 4.82, dz); jet.scale.set(0.6, 0.5, 0.6); jet.name = 'nozzleTip'; g.add(jet);
  }
  for (const sx of [-2.95, 2.95]) for (const dz of [-2.2, -0.7, 0.7, 2.2]) { const j = new THREE.Mesh(nozGeo, teal); j.position.set(sx - Math.sign(sx) * 0.16, 1.5, dz); j.rotation.z = Math.PI / 2; j.scale.set(0.7, 0.7, 0.7); j.name = 'sideJet'; g.add(j); }
  // foam cannon (white tank + hose reel) & water tank (blue) & coin kiosk
  const cyl = (rt, rb, h, seg) => new THREE.CylinderGeometry(rt, rb, h, seg);
  const foamTank = new THREE.Mesh(cyl(0.4, 0.42, 1.5, 16), white); foamTank.position.set(-4.4, 0.75, -4.6); foamTank.name = 'foamTank'; g.add(foamTank);
  const foamBand = new THREE.Mesh(cyl(0.43, 0.43, 0.12, 16), teal); foamBand.position.set(-4.4, 1.0, -4.6); foamBand.name = 'foamBand'; g.add(foamBand);
  const waterTank = new THREE.Mesh(cyl(0.55, 0.55, 1.8, 16), blueTank); waterTank.position.set(4.4, 0.9, -4.6); waterTank.name = 'waterTank'; g.add(waterTank);
  add(steel, 4.4, 1.86, -4.6, 0.9, 0.08, 0.9, 'tankCap');
  add(dark, 4.4, 0.85, 0.2, 0.72, 1.7, 0.55, 'kiosk');
  add(teal, 4.39, 1.28, 0.2, 0.02, 0.36, 0.42, 'kioskScreen');
  add(white, 4.39, 0.86, 0.2, 0.02, 0.12, 0.2, 'kioskCoin');
  // high-pressure wand arm + hose from the post
  add(steel, 2.3, 3.25, 3.4, 1.4, 0.06, 0.06, 'wandArm');
  add(dark, 1.62, 3.1, 3.4, 0.1, 0.34, 0.1, 'wandHead');
  // sign board (visible from the entrance) on a steel frame at the far end (-z = +s)
  const signTex = v44MakeSignTexture('셀프 세차 베이', 'SELF WASH · 24H · 셀프 세차', '#7FD4E0');
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.75, roughness: 0.5 });
  signMat.userData.temp = true;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.2), signMat); sign.position.set(0, 3.3, -7.55); sign.name = 'baySign'; g.add(sign);
  add(dark, 0, 3.3, -7.6, 4.8, 1.36, 0.06, 'signBack');
  for (const sx of [-2.2, 2.2]) add(steel, sx, 1.4, -7.6, 0.12, 2.8, 0.12, 'signPost');
  const light = new THREE.PointLight(0xcfe8ff, 34, 22, 1.5); light.position.set(0, 4.6, 0); g.add(light);
  worldContent.add(g);
  v46State.bayGroup = g; v46State.bayLight = light;
  // colliders (no ci → never dropped with a streamed chunk): 4 gantry posts · far sign wall · kiosk
  const col = (s, lat, hs, hl, name) => world.colliders.push({ s, lat, halfS: hs, halfLat: hl, kind: 'venuepart', id: 'carwash_bay', name });
  for (const dz of [-3.4, 3.4]) for (const sx of [-2.95, 2.95]) col(v46Bay.s - dz, v46Bay.lat + sx, 0.24, 0.24, 'gantryPost');
  col(v46Bay.s + 7.6, v46Bay.lat, 0.4, 3.2, 'signWall');
  col(v46Bay.s - 0.2, v46Bay.lat + 4.4, 0.45, 0.5, 'kiosk');
  col(v46Bay.s + 4.6, v46Bay.lat + 4.4, 0.7, 0.75, 'waterTank');
  col(v46Bay.s + 4.6, v46Bay.lat - 4.4, 0.7, 0.75, 'foamTank');
}
v46BuildBay();

function v46BayInfo() {
  if (!v46Bay) return { ds: 1e9, dlat: 1e9, near: false };
  const ds = wrapDelta(state.s, v46Bay.s), dlat = state.lat - v46Bay.lat;
  const D = L46.WASH_BAY;
  return { ds, dlat, near: Math.abs(ds) <= D.stopRadiusS && Math.abs(dlat) <= D.stopRadiusLat };
}
function v46WashEnterBay() {
  if (!v46Bay) return { ok: false, reason: 'no_bay' };
  v46State.bayActive = true;
  elV46WashHud.classList.add('open'); elV46WashPrompt.classList.remove('open');
  save.v46.carwash.bays = (save.v46.carwash.bays || 0) + 1;
  persist(); audio.click(480);
  v46UpdateWashHud();
  return { ok: true };
}
function v46WashLeaveBay() {
  v46State.bayActive = false; elV46WashHud.classList.remove('open');
  return { ok: true };
}
function v46WashStartAuto() {
  if (!v46State.bayActive) return { ok: false, reason: 'not_in_bay' };
  if (washSession && washSession.running) return { ok: false, reason: 'running' };
  if (!washSession || washSession.finished) v420WashNewSession();
  const r = v420WashStartStage();
  if (!r.ok) return r;
  washAuto = true;
  v46State.washSeen = washLastResult;
  toast('고압수 프리워시 시작 — 5단계 자동 세차 (폼건 · 브러시 · 헹굼 · 건조)', 1.6);
  v46UpdateWashHud();
  return r;
}
function v46WashRefill() {
  if (!v46State.bayActive) return { ok: false, reason: 'not_in_bay' };
  const r = v420WashRefill();
  v46UpdateWashHud();
  return r;
}
function v46UpdateWashHud() {
  if (!elV46WashHud) return;
  const inBay = v46State.bayActive && !!washSession;
  const prog = inBay ? CW.getWashProgress(washSession) : null;
  const vis = L46.dirtVisual(v420EnsureWash(), washSession);
  if (elV46WashFill) elV46WashFill.style.width = `${Math.round((prog ? prog.overall : 0) * 100)}%`;
  if (elV46WashName) elV46WashName.textContent = `SELF WASH · ${prog ? (prog.finished ? '세차 완료' : prog.stageName) : '셀프 세차 베이'}`;
  const glossNow = prog ? prog.gloss : CW.computeGloss(v420EnsureWash());
  if (elV46WashInfo) elV46WashInfo.textContent = `${Math.round((prog ? prog.overall : 0) * 100)}% · 광택 ${Math.round(glossNow)}%`;
  if (elV46WashInfo2) elV46WashInfo2.textContent = `오염 먼지 ${vis.dust.toFixed(0)}% · 흙탕 ${vis.mud.toFixed(0)}% · 거품 ${prog ? Math.round(prog.foam) : 0}% · 물 ${prog && washSession ? washSession.waterLeft.toFixed(0) : (save.washTank ? save.washTank.waterL : 240)} L · 거품통 ${prog && washSession ? washSession.foamLeft.toFixed(1) : (save.washTank ? save.washTank.foamL : 18)} L · 코인 ${fmtNum(save.coins)}`;
  if (elV46WashRefill) elV46WashRefill.disabled = !v46State.bayActive;
}
function v46WashFx(dt) {
  if (!v46State.bayActive || !washSession || !washSession.running) return;
  const stage = CW.WASH_STAGES[Math.min(washSession.stageIndex, CW.WASH_STAGES.length - 1)];
  const kind = stage.id === 'prewash' || stage.id === 'rinse' ? 'water' : stage.id === 'foam' ? 'foam' : stage.id === 'brush' ? 'brush' : 'air';
  const q = QUALITY[qualityName];
  const rate = (kind === 'foam' ? 26 : kind === 'water' ? 34 : kind === 'brush' ? 22 : 20) * q.particles;
  v46State.washEmitAcc += dt * rate;
  const f = mainTrack.sample(state.s, frameT);
  const cx = f.px + f.rx * state.lat, cz = f.pz + f.rz * state.lat;
  let guard = 0;
  while (v46State.washEmitAcc >= 1 && guard < 8) {
    v46State.washEmitAcc -= 1; guard += 1;
    const side = Math.random() < 0.5 ? -1 : 1;
    const along = (Math.random() - 0.5) * 4.0;
    const px = cx + f.tx * along + f.rx * side * (0.75 + Math.random() * 0.4), pz = cz + f.tz * along + f.rz * side * (0.75 + Math.random() * 0.4);
    let size = 0.13, grow = 2.4, life = 0.5, r = 0.78, g = 0.9, b = 1.0;
    if (kind === 'foam') { size = 0.24; grow = 2.0; life = 1.0; r = 0.95; g = 0.97; b = 1.0; }
    else if (kind === 'brush') { size = 0.17; grow = 2.2; life = 0.5; r = 0.9; g = 0.94; b = 1.0; }
    else if (kind === 'air') { size = 0.08; grow = 2.8; life = 0.35; r = 0.8; g = 0.86; b = 0.92; }
    if (kind === 'foam') tmpV3.set(f.rx * side * 0.35 + (Math.random() - 0.5) * 0.3, 0.25 + Math.random() * 0.5, f.rz * side * 0.35 + (Math.random() - 0.5) * 0.3);
    else tmpV3.set(f.rx * side * (1.6 + Math.random()) + (Math.random() - 0.5) * 0.5, 0.2 + Math.random() * 0.6, f.rz * side * (1.6 + Math.random()) + (Math.random() - 0.5) * 0.5);
    emitPS(spray, { x: px, y: 0.25 + Math.random() * 1.0, z: pz }, tmpV3, life, size, r, g, b, grow, 1.4, 0.9, Math.random() * 6.28, 0);
    v46State.washParticles += 1; v46State.washFx[kind] += 1;
  }
}

// car paint dirt/foam material response (real MeshStandardMaterial color · roughness · metalness · envMapIntensity)
function v46ApplyPaintVisual() {
  const mat = car && car.M ? car.M.paint : null;
  if (!mat) return null;
  const src = state.carId + '|' + (v420LiveryState.hash || 'stock') + '|' + mat.uuid;
  if (!mat.userData.v46Base || mat.userData.v46BaseSrc !== src) {
    mat.userData.v46Base = { color: mat.color.clone(), roughness: mat.roughness, metalness: mat.metalness, envMapIntensity: mat.envMapIntensity };
    mat.userData.v46BaseSrc = src;
  }
  const vis = L46.dirtVisual(v420EnsureWash(), washSession);
  const B = mat.userData.v46Base;
  const cDust = new THREE.Color(L46.DIRT_COLORS.dust), cMud = new THREE.Color(L46.DIRT_COLORS.mud), cFoam = new THREE.Color(L46.DIRT_COLORS.foam);
  const dirtCol = cDust.lerp(cMud, clamp(vis.mudShare, 0, 1));
  const c = B.color.clone().lerp(dirtCol, vis.dirtMix);
  c.lerp(cFoam, vis.foamMix * 0.85);
  mat.color.copy(c);
  mat.roughness = clamp(B.roughness + vis.roughnessAdd + vis.foamMix * 0.3, 0.05, 1);
  mat.metalness = clamp(B.metalness * vis.metalnessMul, 0, 1);
  mat.envMapIntensity = Math.max(0.05, B.envMapIntensity * vis.envMul);
  mat.userData.v46Visual = { dust: vis.dust, mud: vis.mud, dirtMix: vis.dirtMix, foamMix: vis.foamMix, wetMix: vis.wetMix, colorHex: '#' + mat.color.getHexString(), baseHex: '#' + B.color.getHexString(), roughness: +mat.roughness.toFixed(3), baseRoughness: +B.roughness.toFixed(3), metalness: +mat.metalness.toFixed(3) };
  return mat.userData.v46Visual;
}

// =====================================================================================
// ② BREAKDOWN & TOW CALL
// =====================================================================================
function v46BuildTriangle() {
  const g = new THREE.Group(); g.name = 'v46_tow_triangle'; g.visible = false;
  const orange = new THREE.MeshStandardMaterial({ color: 0xff5a2a, emissive: 0xff3a10, emissiveIntensity: 1.2, roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide });
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, emissive: 0xdddddd, emissiveIntensity: 0.9, roughness: 0.4, side: THREE.DoubleSide });
  const darkM = new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.6, metalness: 0.4 });
  g.userData.mats = [orange, white, darkM];
  const barG = new THREE.BoxGeometry(1, 1, 1);
  const tri = (S, mat, zOff) => {
    const pts = [[-S, 0], [S, 0], [0, S * Math.sqrt(3)]];
    for (let i = 0; i < 3; i += 1) {
      const a = pts[i], b = pts[(i + 1) % 3];
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      const m = new THREE.Mesh(barG, mat);
      m.position.set((a[0] + b[0]) / 2, 0.34 + (a[1] + b[1]) / 2, zOff);
      m.scale.set(len, 0.055, 0.03); m.rotation.z = Math.atan2(dy, dx);
      g.add(m);
    }
  };
  tri(0.34, orange, 0.0);
  tri(0.2, white, 0.022);
  const base = new THREE.Mesh(barG, darkM); base.position.set(0, 0.02, 0.08); base.scale.set(0.78, 0.04, 0.32); g.add(base);
  worldContent.add(g);
  return g;
}
v46State.tri = v46BuildTriangle();

function v46TowQuote() {
  const bd = v46State.bd;
  if (!bd.active) return null;
  return BRK.quoteTow(bd.reason, { health: state.health, fuel: state.fuel, kmh: Math.abs(state.speed) * 3.6 });
}
function v46MpOnline() { try { return !!(mpUI && mpUI.state().status === 'online' && v44MpClient() && v44MpClient().joined); } catch (e) { return false; } }
function v46OnBreakdown(reason) {
  const info = BRK.reasonInfo(reason);
  if (state.auto) setAuto(false);
  state.hazard = true; if (elHazardBtn) elHazardBtn.classList.add('on');
  v46State.towAsk = null; if (elV46TowAsk) elV46TowAsk.classList.remove('open');
  toast(`차량 고장 — ${info.label}: ${info.hint}`, 2.6);
  try { audio.crash(); } catch (e) { /* noop */ }
  v46UpdateTowHud(true);
}
function v46UpdateTowHud(force) {
  if (!elV46TowHud) return;
  const bd = v46State.bd;
  const show = bd.active && state.mode === 'playing' && state.appMode === 'drive' && !state.photo.on;
  elV46TowHud.classList.toggle('open', !!show);
  if (elV46TowAsk) elV46TowAsk.classList.toggle('open', !!(v46State.towAsk && state.mode === 'playing'));
  if (!show) { if (elV46TowAskTxt) elV46TowAskTxt.textContent = v46State.towAsk ? `${v46State.towAsk.name}님 견인 요청 — ${BRK.reasonInfo(v46State.towAsk.reason).label}` : '—'; return; }
  const q = v46TowQuote();
  const online = v46MpOnline();
  if (elV46TowName) elV46TowName.textContent = `${BRK.reasonInfo(bd.reason).label} · ${BRK.reasonInfo(bd.reason).en}`;
  if (elV46TowMode) elV46TowMode.textContent = online ? BRK.BREAKDOWN.tow.onlineLabel : BRK.BREAKDOWN.tow.localLabel;
  let txt = `${BRK.reasonInfo(bd.reason).hint} 견인 ${fmtNum(q ? q.cost : 0)}코인 · ${BRK.BREAKDOWN.tow.garage.name} 복구`;
  let callLabel = '견인 호출';
  if (bd.call) {
    if (bd.call.status === 'pending') { txt = `온라인 견인 요청 중… 같은 방의 실제 플레이어 응답 대기 (${Math.max(0, Math.ceil(BRK.BREAKDOWN.tow.acceptWindowMs / 1000 - (state.time - bd.call.at)))}s) — 응답 없으면 로컬 긴급 출동`; callLabel = '요청 중…'; }
    else if (bd.call.status === 'accepted') { txt = `온라인 견인 수락 — ${bd.call.helper}`; callLabel = '출동 중'; }
    else if (bd.call.status === 'expired') { txt = '온라인 응답 없음 → 로컬 긴급 출동 전환'; callLabel = '로컬 출동'; }
  }
  if (elV46TowInfo) elV46TowInfo.textContent = txt;
  if (elV46TowCall) { elV46TowCall.textContent = callLabel; elV46TowCall.disabled = !!(bd.call && (bd.call.status === 'pending' || bd.call.status === 'accepted')); }
}
function v46ResolveTow(by, helper) {
  const bd = v46State.bd;
  if (!bd.active) return { ok: false, reason: 'not_broken' };
  const q = BRK.quoteTow(bd.reason, { health: state.health, fuel: state.fuel, kmh: Math.abs(state.speed) * 3.6 });
  const pay = Math.max(0, Math.min(q.cost, save.coins));
  if (pay > 0) spendCoins(save, pay);
  const done = BRK.completeTow(bd, { cost: pay, helper: helper || null, t: state.time, by: by || 'local' });
  // real car state: repaired · fuel ≥ 40 % · engine temp 0 · towed to the tuning garage safe zone
  state.health = BRK.BREAKDOWN.tow.repairHealth; state.limping = false; state.smoke = false; state.lowFuel = false;
  v420SetFuelTankPct(Math.max(state.fuel, BRK.BREAKDOWN.tow.repairFuelPct)); state.fuel = v420EnsureFuelTank().pct;
  state.speed = 0; state.latVel = 0; state.gear = 'P'; state.hazard = false; if (elHazardBtn) elHazardBtn.classList.remove('on');
  if (v46State.tri) v46State.tri.visible = false;
  v422ResetState(vd);
  state.s = ((BRK.TOW_DEST.s % L) + L) % L; state.lat = BRK.TOW_DEST.lat; state.prevS = state.s;
  if (!altWorld()) { world.update(state.s, true); props.update(state.s); const tf = mainTrack.sample(state.s, {}); w30Recenter(tf.px + tf.rx * state.lat, tf.pz + tf.rz * state.lat); }
  clearSkids(); snapCamera();
  save.v46.tow.spent = (save.v46.tow.spent || 0) + pay;
  if (by === 'online') save.v46.tow.online = (save.v46.tow.online || 0) + 1; else save.v46.tow.local = (save.v46.tow.local || 0) + 1;
  save.v46.tow.last = { ...done.record, cost: pay, helper: helper || null, by: by || 'local' };
  persist(); refreshWalletUI();
  toast(`견인 완료 — ${q.reasonLabel} · ${by === 'online' ? `온라인 견인 (${helper || '드라이버'})` : '로컬 긴급 출동'} (-${fmtNum(pay)} 코인) · ${BRK.BREAKDOWN.tow.garage.name} 도착`, 2.6);
  try { audio.chime(); } catch (e) { /* noop */ }
  v46UpdateTowHud(true);
  return { ok: true, paid: pay, quote: q, record: done.record };
}
function v46CallTow(forceMode) {
  const bd = v46State.bd;
  if (!bd.active) return { ok: false, reason: 'not_broken' };
  if (bd.call && (bd.call.status === 'pending' || bd.call.status === 'accepted')) return { ok: false, reason: 'already_called', call: { ...bd.call } };
  const online = forceMode === 'local' ? false : (forceMode === 'online' ? true : v46MpOnline());
  const callId = 'tow' + Math.round(state.time * 100) + Math.floor(Math.random() * 900 + 100);
  const r = BRK.startTowCall(bd, { online, t: state.time, id: callId });
  if (!r.ok) return r;
  save.v46.tow.calls = (save.v46.tow.calls || 0) + 1; persist();
  if (online) {
    const sent = v44MpSendTowCall({ reason: bd.reason, carId: state.carId, s: state.s, lat: state.lat });
    if (!sent) { bd.call.mode = 'local'; bd.call.status = 'dispatched'; return v46ResolveTow('local', null); }
    toast('온라인 견인 요청 전송 — 같은 방의 실제 플레이어 응답 대기', 1.8);
    v46UpdateTowHud(true);
    return { ok: true, mode: 'online', call: { ...bd.call }, callId };
  }
  return v46ResolveTow('local', null);
}
function v46OnTowAccept(msg) {
  const bd = v46State.bd;
  if (!bd.active || !bd.call || bd.call.status !== 'pending') return { ok: false, reason: 'no_pending' };
  const r = BRK.acceptTowCall(bd, { callId: msg && msg.callId, helper: (msg && msg.name) || '온라인 드라이버', t: state.time });
  if (!r.ok) return r;
  return v46ResolveTow('online', r.helper);
}
function v46OnTowCall(msg) {   // another real player asks for a tow — offer to accept
  if (!msg || !msg.callId) return null;
  if (v46State.bd.active) return null;     // busy with my own breakdown
  v46State.towAsk = { callId: String(msg.callId).slice(0, 24), name: String(msg.name || '드라이버').slice(0, 18), reason: ['fuel', 'hull', 'overheat'].includes(msg.reason) ? msg.reason : 'hull', s: Number(msg.s) || 0, lat: Number(msg.lat) || 0, at: state.time };
  if (elV46TowAskTxt) elV46TowAskTxt.textContent = `${v46State.towAsk.name}님 견인 요청 — ${BRK.reasonInfo(v46State.towAsk.reason).label}`;
  if (elV46TowAsk) elV46TowAsk.classList.add('open');
  toast(`${v46State.towAsk.name}님이 견인을 요청했습니다 — [수락] 시 +${BRK.BREAKDOWN.tow.rewardAccept}코인`, 2.0);
  v46UpdateTowHud(true);
  return { ...v46State.towAsk };
}
function v46AcceptTowAsk() {
  const a = v46State.towAsk; if (!a) return { ok: false, reason: 'no_ask' };
  const sent = v44MpSendTowAccept(a.callId);
  v46State.towAsk = null; if (elV46TowAsk) elV46TowAsk.classList.remove('open');
  if (sent) { gainCoins(BRK.BREAKDOWN.tow.rewardAccept, 'bonus'); save.v46.tow.accepted = (save.v46.tow.accepted || 0) + 1; persist(); refreshWalletUI(); toast(`견인 요청 수락 — 출동 보상 +${BRK.BREAKDOWN.tow.rewardAccept}코인`, 1.8); }
  return { ok: !!sent, callId: a.callId, reward: sent ? BRK.BREAKDOWN.tow.rewardAccept : 0 };
}
function v46DeclineTowAsk() { v46State.towAsk = null; if (elV46TowAsk) elV46TowAsk.classList.remove('open'); return true; }
function v46AutoClearBreakdown() {
  const bd = v46State.bd; if (!bd.active) return false;
  // fuel is released once refuelled by another path; hull once repaired above the critical line; overheat only once the engine is fully repaired
  const healthy = bd.reason === 'fuel' ? state.fuel > 1 : bd.reason === 'hull' ? state.health > 12 : state.health >= 99.5;
  if (!healthy) return false;
  BRK.completeTow(bd, { cost: 0, t: state.time, by: 'self' });
  state.hazard = false; if (elHazardBtn) elHazardBtn.classList.remove('on');
  v46UpdateTowHud(true);
  return true;
}
function v46BreakdownTick(dt) {
  const bd = v46State.bd;
  if (state.mode === 'playing' && state.appMode === 'drive' && !state.photo.on && !altWorld()) {
    const res = BRK.stepBreakdown(bd, dt, { driving: true, health: state.health, fuel: state.fuel, throttle: state.throttle, kmh: Math.abs(state.speed) * 3.6, gear: state.gear });
    for (const ev of res.events) if (ev.type === 'breakdown') v46OnBreakdown(ev.reason);
  }
  if (bd.active) {
    v46AutoClearBreakdown();
    if (state.hazard !== true && state.appMode === 'drive') { state.hazard = true; if (elHazardBtn) elHazardBtn.classList.add('on'); }
    // online call timed out → honest local crew fallback
    if (bd.call && bd.call.status === 'pending') {
      const ex = BRK.expireTowCall(bd, { t: state.time });
      if (ex.ok) { toast('온라인 응답 없음 — 로컬 긴급 출동으로 전환', 1.8); v46ResolveTow('local', null); }
    }
    v46UpdateTowHud(false);
  } else if (elV46TowHud && elV46TowHud.classList.contains('open')) v46UpdateTowHud(true);
  // 3D safety triangle behind the car
  const tg = v46State.tri;
  if (tg) {
    const vis = bd.active && !altWorld() && state.appMode !== 'interior';
    tg.visible = vis;
    if (vis) { const f = mainTrack.sample(state.s, frameT); tg.position.set(f.px + f.rx * state.lat - f.tx * 3.4, 0.03, f.pz + f.rz * state.lat - f.tz * 3.4); tg.rotation.y = f.yaw; }
  }
  // incoming online tow request expires after 25 s
  if (v46State.towAsk && state.time - v46State.towAsk.at > 25) v46DeclineTowAsk();
}

// =====================================================================================
// ③ REAL KOREA TIME + OPEN-METEO WEATHER TOGGLE
// =====================================================================================
const v46NowMs = () => (v46State.rt.nowOverride != null ? v46State.rt.nowOverride : Date.now());
function v46SeasonForMonth(mo) {
  if (mo === 12 || mo === 1 || mo === 2) return 'winter';
  if (mo >= 3 && mo <= 5) return 'spring';
  if (mo >= 6 && mo <= 8) return 'summer';
  return 'autumn';
}
function v46RealtimeState() {
  const r = save.v46.realtime;
  return L46.realtimeEnvState(v46NowMs(), r.forecast, { liveError: v46State.rt.liveError || r.lastError || null });
}
function v46SyncRealtimeUI(st) {
  const r = save.v46.realtime;
  if (elV46RtToggle) { elV46RtToggle.textContent = r.on ? '연동 ON' : '연동 OFF'; elV46RtToggle.classList.toggle('on', !!r.on); }
  if (st) {
    if (elV46RtInfo) elV46RtInfo.textContent = `${st.clockText} · ${st.weatherText}`;
    if (elV46RtClock) elV46RtClock.textContent = `${st.hhmmss} KST · ${st.periodLabel}`;
    if (elV46RtWeather) elV46RtWeather.textContent = `${st.weatherText}${st.kind ? ` · ${st.road === 'snow' ? '폭설' : st.road === 'wet' ? '빗길' : st.road === 'ice' ? '결빙' : '건조'} 노면` : ''}`;
    if (elV46RtHud) elV46RtHud.classList.toggle('open', !!(r.on && state.mode === 'playing' && state.appMode === 'drive' && !state.photo.on));
  } else if (elV46RtInfo) elV46RtInfo.textContent = '실제 한국 시간 · 날씨 연동 OFF — 수동 시간대/날씨 설정을 그대로 씁니다';
  if (elV46RtHud && !r.on) elV46RtHud.classList.remove('open');
}
let v46RtPersistKey = '';
function v46RealtimeApply(force) {
  const r = save.v46.realtime;
  if (!r.on) { v46SyncRealtimeUI(null); return null; }
  const st = v46RealtimeState();
  v46State.rt.info = st;
  let changed = false;
  if (st.period && state.timeOfDay !== st.period) { state.timeOfDay = st.period; changed = true; }
  if (st.gameWeather && state.weather !== st.gameWeather && WEATHER_MODES.some((m) => m.id === st.gameWeather)) { state.weather = st.gameWeather; changed = true; }
  if (st.road && save.v45.road !== st.road) { save.v45.road = st.road; changed = true; }
  const mo = L46.kstParts(v46NowMs()).mo;
  const seas = v46SeasonForMonth(mo);
  if (save.v45.season !== seas) { save.v45.season = seas; changed = true; }
  if (changed) { syncEnvUI(); v45RefreshPhys(); v45SyncHud(true); }
  const key = `${st.date}|${st.hhmm}|${st.period}|${st.gameWeather}|${st.road}|${seas}`;
  v46SyncRealtimeUI(st);
  if (force || key !== v46RtPersistKey) { v46RtPersistKey = key; persist(); }
  return st;
}
async function v46RealtimeFetchOnce() {
  const r = save.v46.realtime;
  if (v46State.rt.fetching) return r.forecast;
  v46State.rt.fetching = true; r.lastTryAt = v46NowMs();
  try {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => { try { ctl.abort(); } catch (e) { /* */ } }, 8000) : null;
    const res = await fetch(L46.OPEN_METEO_URL, { cache: 'no-store', signal: ctl ? ctl.signal : undefined });
    if (timer) clearTimeout(timer);
    if (!res || !res.ok) throw new Error('HTTP ' + (res ? res.status : 0));
    const js = await res.json();
    const f = L46.parseOpenMeteo(js);
    if (!f) throw new Error('응답 해석 실패');
    f.atMs = v46NowMs();
    r.forecast = f; r.lastError = null; v46State.rt.liveError = null; v46State.rt.fetches += 1;
    toast(`실시간 날씨 — ${f.label}${f.tempC == null ? '' : ` ${f.tempC.toFixed(1)}°`} (서울 · Open-Meteo)`, 1.8);
  } catch (e) {
    const msg = String((e && e.message) || e).slice(0, 72);
    r.lastError = msg; v46State.rt.liveError = msg;
    if (r.forecast) toast(`실시간 날씨 갱신 실패 — 이전 캐시 사용 (${msg})`, 1.8);
    else toast(`실시간 날씨 연결 실패 — ${msg} · 시간대만 반영, 날씨는 기존 설정 유지`, 2.0);
  } finally {
    v46State.rt.fetching = false; persist();
  }
  if (r.on) v46RealtimeApply(true);
  return r.forecast;
}
function v46RealtimeSetOn(on) {
  const r = save.v46.realtime;
  r.on = !!on;
  if (r.on) {
    v46State.rt.liveError = null;
    const st = v46RealtimeApply(true);
    if (!r.forecast || v46NowMs() - (r.lastTryAt || 0) > L46.REALTIME_FETCH_MS) v46RealtimeFetchOnce();
    toast('실제 한국 시간 · 날씨 연동 ON — Asia/Seoul 시각 · Open-Meteo 서울', 1.8);
    return st;
  }
  v46SyncRealtimeUI(null); persist();
  toast('실제 한국 시간 · 날씨 연동 OFF — 수동 설정 유지', 1.4);
  return null;
}
function v46RealtimeTick(dt) {
  const r = save.v46.realtime;
  if (!r.on) return;
  if (state.time - v46State.rt.lastTick < 0.5) return;
  v46State.rt.lastTick = state.time;
  if (!v46State.rt.fetching && v46NowMs() - (r.lastTryAt || 0) > L46.REALTIME_FETCH_MS) v46RealtimeFetchOnce();
  v46RealtimeApply(false);
}

// =====================================================================================
// ④ 3D HAIR SALON · ⑤ 3D FASHION — preview, pay, save, sync
// =====================================================================================
function v46MpWireExtra() {
  const s = save.v46.salon, w = save.v46.wardrobe;
  const dyeIdx = s.dyeId ? L46.HAIR_DYES.findIndex((d) => d.id === s.dyeId) + 1 : 0;
  const code = (slot) => { const id = w.equipped[slot]; const it = id ? L46.wardrobeById(id) : null; return it ? L46.WARDROBE.findIndex((x) => x.id === it.id) + 1 : 0; };
  return { dye: dyeIdx, lookTop: code('top'), lookBottom: code('bottom'), lookShoes: code('shoes') };
}
function v46ApplyCharacterLook() {
  if (!playerChar) return null;
  const dye = save.v46.salon.dyeId ? L46.dyeById(save.v46.salon.dyeId) : null;
  return playerChar.setV46Look({ dye, outfit: L46.outfitOverlay(save.v46.wardrobe) });
}
function v46SyncMpCharacter() {
  try { const c = v44MpClient(); if (c && c.joined && ctx && ctx.mpResendCharacter) ctx.mpResendCharacter(); } catch (e) { /* */ }
}
// ---- salon ----
function v46SalonCur() {
  const ch = playerChar ? playerChar.spec : DEFAULT_SPEC;
  // the "current" hair is the PAID/base style captured when the panel opened (previews change playerChar.spec live but must not make the style look free)
  let baseStyle = v46State.salon.base && v46State.salon.base.hairStyle != null ? v46State.salon.base.hairStyle : ch.hairStyle;
  if (!CHARACTER_OPTIONS.hairStyle[baseStyle] || CHARACTER_OPTIONS.hairStyle[baseStyle].sex !== ch.gender) baseStyle = ch.hairStyle;
  return { styleIdx: baseStyle, dyeId: save.v46.salon.dyeId || null, gender: ch.gender };
}
function v46SalonPv() {
  const cur = v46SalonCur(); const pv = v46State.salon.pv;
  let styleIdx = pv.styleIdx != null ? pv.styleIdx : cur.styleIdx;
  if (!CHARACTER_OPTIONS.hairStyle[styleIdx] || CHARACTER_OPTIONS.hairStyle[styleIdx].sex !== cur.gender) styleIdx = cur.styleIdx;
  const dyeId = pv.dyeTouched ? pv.dyeId : cur.dyeId;
  return { styleIdx, dyeId, cur };
}
function v46SalonApplyPreview() {
  if (!playerChar) return null;
  const p = v46SalonPv();
  playerChar.setSpec({ hairStyle: p.styleIdx }, { persist: false });
  const dye = p.dyeId ? L46.dyeById(p.dyeId) : null;
  playerChar.setV46Look({ dye, outfit: L46.outfitOverlay(save.v46.wardrobe) });
  return p;
}
function v46SalonPickStyle(idx) {
  const cur = v46SalonCur();
  if (!CHARACTER_OPTIONS.hairStyle[idx] || CHARACTER_OPTIONS.hairStyle[idx].sex !== cur.gender) return { ok: false, reason: 'sex' };
  v46State.salon.pv.styleIdx = idx; v46SalonApplyPreview(); v46RenderSalonPanel();
  return { ok: true, styleIdx: idx };
}
function v46SalonPickDye(id) {
  if (id !== null && id !== undefined && !L46.dyeById(id)) return { ok: false, reason: 'unknown' };
  v46State.salon.pv.dyeTouched = true; v46State.salon.pv.dyeId = id || null;
  v46SalonApplyPreview(); v46RenderSalonPanel();
  return { ok: true, dyeId: id || null };
}
function v46SalonConfirm() {
  const p = v46SalonPv();
  const next = { styleIdx: p.styleIdx, dyeId: p.dyeId };
  const q = L46.salonQuote({ styleIdx: p.cur.styleIdx, dyeId: p.cur.dyeId }, next, save.v46.salon.owned || []);
  if (q.total > save.coins) { toast(`코인이 부족해요 — 시술 ${fmtNum(q.total)}코인 필요`, 1.6); return { ok: false, reason: 'coins', need: q.total, quote: q }; }
  if (q.total > 0) spendCoins(save, q.total);
  const s = save.v46.salon;
  if (!s.owned.includes('style:' + L46.SALON_STYLES[next.styleIdx].id)) s.owned.push('style:' + L46.SALON_STYLES[next.styleIdx].id);
  if (next.dyeId && !s.owned.includes('dye:' + next.dyeId)) s.owned.push('dye:' + next.dyeId);
  s.styleIdx = next.styleIdx; s.dyeId = next.dyeId; s.visits = (s.visits || 0) + 1; s.spent = (s.spent || 0) + q.total;
  s.last = { styleIdx: next.styleIdx, styleId: L46.SALON_STYLES[next.styleIdx].id, dyeId: next.dyeId, paid: q.total, at: Math.round(state.time * 10) / 10 };
  if (playerChar) { playerChar.setSpec({ hairStyle: next.styleIdx }); }   // persists into snowdrift3d.character.v1
  v46State.salon.pv = { styleIdx: null, dyeTouched: false, dyeId: null };
  if (playerChar) v46State.salon.base = { hairStyle: next.styleIdx };
  v46ApplyCharacterLook();
  persist(); refreshWalletUI();
  toast(`시술 완료 — ${L46.SALON_STYLES[next.styleIdx].name}${next.dyeId ? ` · ${L46.dyeById(next.dyeId).name}` : ' · 염색 없음'} (-${fmtNum(q.total)} 코인)`, 2.0);
  try { audio.chime(); } catch (e) { /* */ }
  v46SyncMpCharacter();
  v46RenderSalonPanel();
  return { ok: true, paid: q.total, quote: q, styleIdx: next.styleIdx, dyeId: next.dyeId };
}
function v46OpenSalonPanel() {
  if (!elV46SalonPanel) return false;
  setMenuOpen(false); v43ClosePanelsExcept('v46-salon');
  if (elV46FashionPanel) elV46FashionPanel.classList.remove('open');
  elV46SalonPanel.classList.add('open'); v46State.panels.salon = true;
  v46State.salon.previewT = 0; v46State.salon.footOff = null;   // V4.7: deterministic orbit start + re-measured foot offset
  v46State.salon.pv = { styleIdx: null, dyeTouched: false, dyeId: null };
  v46State.salon.base = { hairStyle: playerChar ? playerChar.spec.hairStyle : 0 };
  v46RenderSalonPanel(); audio.click(520);
  return true;
}
function v46CloseSalonPanel() {
  if (elV46SalonPanel) elV46SalonPanel.classList.remove('open');
  if (!v46State.panels.salon) return true;
  v46State.panels.salon = false;
  v46State.salon.pv = { styleIdx: null, dyeTouched: false, dyeId: null };
  if (playerChar && v46State.salon.base) { playerChar.setSpec({ hairStyle: v46State.salon.base.hairStyle }, { persist: false }); }
  v46ApplyCharacterLook();
  return true;
}
function v46RenderSalonPanel() {
  if (!elV46SalonBody) return;
  v46Clear(elV46SalonBody);
  const p = v46SalonPv(); const cur = p.cur; const s = save.v46.salon;
  const q = L46.salonQuote({ styleIdx: cur.styleIdx, dyeId: cur.dyeId }, { styleIdx: p.styleIdx, dyeId: p.dyeId }, s.owned || []);
  const styles = L46.salonStyleBySex(cur.gender);
  if (elV46SalonNote) { elV46SalonNote.textContent = q.total > 0 ? `결제 ${fmtNum(q.total)}코인` : (s.dyeId ? `${L46.dyeById(s.dyeId) ? L46.dyeById(s.dyeId).name : s.dyeId}` : '시술 없음'); elV46SalonNote.dataset.state = q.total > 0 ? 'warn' : 'ok'; }
  { const sec = v44Sec('PREVIEW — 360° 실시간 미리보기', '3D 살롱 실내의 원형 포디엄 · 카메라 자동 회전');
    const kv = v46El('div', 'v4-kv');
    v44Kv(kv, '현재 머리', `${L46.SALON_STYLES[cur.styleIdx].name} (${L46.SALON_STYLES[cur.styleIdx].id}) · ${cur.dyeId ? L46.dyeById(cur.dyeId).name : '염색 없음'}`);
    v44Kv(kv, '미리보기', `${L46.SALON_STYLES[p.styleIdx].name} · ${p.dyeId ? L46.dyeById(p.dyeId).name : '염색 없음'}`, 'ok');
    v44Kv(kv, '성별', cur.gender === 'f' ? '여성 (롱 · 포니테일)' : '남성 (숏 컷 · 슬릭 숏)');
    v44Kv(kv, '결제 예정', `${fmtNum(q.total)}코인 (스타일 ${fmtNum(q.styleCost)} + 염색 ${fmtNum(q.dyeCost)}) · 보유 ${fmtNum(save.coins)}코인`, q.total > save.coins ? 'warn' : '');
    sec.appendChild(kv);
    const row = v46El('div', 'v4-row');
    row.appendChild(v45Btn(`시술 확정 · 결제 (${fmtNum(q.total)}코인)`, 'v4-btn', () => { v46SalonConfirm(); }, 'v46SalonConfirm'));
    row.appendChild(v45Btn('미리보기 되돌리기', 'v4-chip', () => { v46State.salon.pv = { styleIdx: null, dyeTouched: false, dyeId: null }; v46SalonApplyPreview(); v46RenderSalonPanel(); }, 'v46SalonReset'));
    sec.appendChild(row);
    sec.appendChild(v46El('div', 'v44-note', '보유 CC0 헤어 4종(short02 · short04 · long01 · ponytail01 — 실존 메쉬만) + 염색 12종. 염색은 실제 헤어 머티리얼 틴트(sRGB × 2.0)와 _CCEDGE 하이라이트 셰이더로 들어갑니다. 없는 헤어 품목은 만들지 않았습니다.'));
    elV46SalonBody.appendChild(sec); }
  { const sec = v44Sec('HAIR STYLE — CC0 헤어 4종', cur.gender === 'f' ? '여성 스타일 2종 표시 (롱 · 포니테일)' : '남성 스타일 2종 표시 (숏 컷 · 슬릭 숏)');
    const row = v46El('div', 'v4-row');
    for (const st of styles) { const b = v45Btn(`${st.name} · ${fmtNum(st.price)}코인`, 'v4-chip' + (p.styleIdx === st.idx ? ' on' : ''), () => v46SalonPickStyle(st.idx), 'v46Style_' + st.id); b.dataset.style = st.idx; row.appendChild(b); }
    sec.appendChild(row);
    sec.appendChild(v46El('div', 'v44-note', `모델 파일: ${styles.map((x) => x.file).join(' · ')} (assets/character/cc/) — 모두 CC0-1.0`));
    elV46SalonBody.appendChild(sec); }
  { const sec = v44Sec('HAIR DYE — 염색 컬러 12종', '실제 헤어 머티리얼 틴트 + _CCEDGE 하이라이트');
    const row = v46El('div', 'v4-row');
    const nb = v45Btn('염색 없음 (자연 헤어컬러)', 'v4-chip' + (!p.dyeId ? ' on' : ''), () => v46SalonPickDye(null), 'v46DyeNone'); row.appendChild(nb);
    for (const d of L46.HAIR_DYES) {
      const b = v45Btn(`${d.name} · ${fmtNum(d.price)}`, 'v4-chip' + (p.dyeId === d.id ? ' on' : ''), () => v46SalonPickDye(d.id), 'v46Dye_' + d.id);
      b.dataset.dye = d.id;
      const sw = v46El('i', 'w46-swatch'); sw.style.background = '#' + d.color.toString(16).padStart(6, '0'); b.insertBefore(sw, b.firstChild);
      row.appendChild(b);
    }
    sec.appendChild(row);
    for (const d of L46.HAIR_DYES) { const c = v46El('div', 'v44-card' + (p.dyeId === d.id ? ' me' : '')); const top = v46El('div', 'c-top'); const bb = v46El('b', null, d.name); bb.appendChild(v46El('i', 'v44-tag ' + (s.owned.includes('dye:' + d.id) ? 'owned' : 'local'), s.owned.includes('dye:' + d.id) ? '보유' : `${fmtNum(d.price)}코인`)); top.appendChild(bb); top.appendChild(v46El('span', null, `${d.en} · 주색 #${d.color.toString(16).padStart(6, '0').toUpperCase()} · 하이라이트 #${d.highlight.toString(16).padStart(6, '0').toUpperCase()}`)); c.appendChild(top); sec.appendChild(c); }
    elV46SalonBody.appendChild(sec); }
}
// ---- fashion ----
function v46FashionOverlayPv() {
  const o = L46.outfitOverlay(save.v46.wardrobe);
  for (const slot of ['top', 'bottom', 'shoes']) if (v46State.fashion.pv[slot] !== undefined) o[slot] = v46State.fashion.pv[slot];
  return o;
}
function v46FashionApplyPreview() {
  if (!playerChar) return null;
  const o = v46FashionOverlayPv();
  const top = o.top; const ts = top ? (top.mesh === 'hoodie' ? 1 : 0) : null;
  if (ts != null && playerChar.spec.topStyle !== ts) playerChar.setSpec({ topStyle: ts }, { persist: false });
  const dye = save.v46.salon.dyeId ? L46.dyeById(save.v46.salon.dyeId) : null;
  return playerChar.setV46Look({ dye, outfit: o });
}
function v46FashionTryOn(itemId) {
  const it = L46.wardrobeById(itemId); if (!it) return { ok: false, reason: 'unknown' };
  v46State.fashion.pv[it.slot] = it; v46State.fashion.tryId = itemId; v46State.fashion.venue = it.store === 'boutique' ? 'boutique' : 'street';
  v46FashionApplyPreview(); v46RenderFashionPanel();
  return { ok: true, itemId, slot: it.slot };
}
function v46FashionResetPv() {
  v46State.fashion.pv = { top: undefined, bottom: undefined, shoes: undefined }; v46State.fashion.tryId = null;
  if (playerChar && v46State.fashion.base && playerChar.spec.topStyle !== v46State.fashion.base.topStyle) playerChar.setSpec({ topStyle: v46State.fashion.base.topStyle }, { persist: false });
  v46ApplyCharacterLook(); v46RenderFashionPanel();
  return { ok: true };
}
function v46FashionBuy(itemId) {
  const it = L46.wardrobeById(itemId); if (!it) return { ok: false, reason: 'unknown' };
  const w = save.v46.wardrobe;
  if (!w.owned.includes(itemId)) {
    if (save.coins < it.price) { toast(`코인이 부족해요 — ${it.name} ${fmtNum(it.price)}코인 필요`, 1.6); return { ok: false, reason: 'coins', need: it.price }; }
    spendCoins(save, it.price); w.owned.push(itemId); w.spent = (w.spent || 0) + it.price;
    toast(`구매 완료 — ${it.name} (-${fmtNum(it.price)} 코인)`, 1.6);
  }
  return v46FashionEquip(itemId);
}
function v46FashionEquip(itemId) {
  const it = L46.wardrobeById(itemId); const w = save.v46.wardrobe;
  if (!it || !w.owned.includes(itemId)) return { ok: false, reason: 'not_owned' };
  w.equipped[it.slot] = itemId; w.last = { id: itemId, slot: it.slot, at: Math.round(state.time * 10) / 10 };
  v46State.fashion.pv = { top: undefined, bottom: undefined, shoes: undefined }; v46State.fashion.tryId = null;
  if (playerChar) {
    // the worn top mesh follows the equipped top item — never an unpaid preview value; with no equipped top it returns to the base topStyle
    const eqTop = w.equipped.top ? L46.wardrobeById(w.equipped.top) : null;
    const curTop = eqTop ? ((eqTop.mesh === 'hoodie' ? 1 : 0)) : (v46State.fashion.base ? v46State.fashion.base.topStyle : playerChar.spec.topStyle);
    // always persist: an unpaid preview may already have set the same topStyle in memory with persist:false
    if (curTop != null) playerChar.setSpec({ topStyle: curTop });
    v46State.fashion.base = { topStyle: curTop != null ? curTop : playerChar.spec.topStyle };
  }
  persist(); refreshWalletUI(); v46ApplyCharacterLook(); v46SyncMpCharacter();
  try { audio.chime(); } catch (e) { /* */ }
  toast(`착용 완료 — ${it.name}`, 1.5);
  v46RenderFashionPanel();
  return { ok: true, equipped: { ...w.equipped }, itemId };
}
function v46FashionUnequip(slot) {
  const w = save.v46.wardrobe; if (!(slot in w.equipped)) return { ok: false, reason: 'slot' };
  w.equipped[slot] = null; persist(); v46ApplyCharacterLook(); v46SyncMpCharacter();
  v46State.fashion.pv[slot] = undefined;
  v46RenderFashionPanel();
  return { ok: true, equipped: { ...w.equipped } };
}
function v46OpenFashionPanel(venue) {
  if (!elV46FashionPanel) return false;
  v46State.fashion.venue = venue === 'boutique' ? 'boutique' : 'street';
  setMenuOpen(false); v43ClosePanelsExcept('v46-fashion');
  if (elV46SalonPanel) elV46SalonPanel.classList.remove('open');
  elV46FashionPanel.classList.add('open'); v46State.panels.fashion = true;
  v46State.fashion.previewT = 0; v46State.fashion.footOff = null;   // V4.7: deterministic orbit start + re-measured foot offset
  v46State.fashion.pv = { top: undefined, bottom: undefined, shoes: undefined }; v46State.fashion.tryId = null;
  v46State.fashion.base = { topStyle: playerChar ? playerChar.spec.topStyle : 0 };
  v46RenderFashionPanel(); audio.click(520);
  return true;
}
function v46CloseFashionPanel() {
  if (elV46FashionPanel) elV46FashionPanel.classList.remove('open');
  if (!v46State.panels.fashion) return true;
  v46State.panels.fashion = false;
  v46State.fashion.pv = { top: undefined, bottom: undefined, shoes: undefined }; v46State.fashion.tryId = null;
  if (playerChar && v46State.fashion.base && playerChar.spec.topStyle !== v46State.fashion.base.topStyle) playerChar.setSpec({ topStyle: v46State.fashion.base.topStyle }, { persist: false });
  v46ApplyCharacterLook();
  return true;
}
const V46_SLOT_NAMES = { top: '상의', bottom: '하의', shoes: '슈즈' };
function v46RenderFashionPanel() {
  if (!elV46FashionBody) return;
  v46Clear(elV46FashionBody);
  const venue = v46State.fashion.venue; const store = L46.WARDROBE_STORES[venue] || L46.WARDROBE_STORES.street;
  const w = save.v46.wardrobe;
  const items = L46.wardrobeByStore(store.id);
  const ownedHere = items.filter((i) => w.owned.includes(i.id)).length;
  if (elV46FashionTitle) elV46FashionTitle.textContent = `3D 옷가게 — ${store.name}`;
  if (elV46FashionNote) { elV46FashionNote.textContent = `보유 ${ownedHere}/${items.length} · 장착 ${['top', 'bottom', 'shoes'].filter((s) => w.equipped[s]).length}/3`; elV46FashionNote.dataset.state = 'ok'; }
  { const sec = v44Sec('FITTING ROOM — 360° 피팅룸', `${store.name} (${store.en}) · ${store.tagline}`);
    const kv = v46El('div', 'v4-kv');
    v44Kv(kv, '매장', `${store.name} · ${store.en} — ${venue === 'boutique' ? '명품 부티크 (고가)' : '보세 · 스트리트 캐주얼 (저가)'}`);
    v44Kv(kv, '장착', `상의 ${w.equipped.top ? L46.wardrobeById(w.equipped.top).name : '기본'} · 하의 ${w.equipped.bottom ? L46.wardrobeById(w.equipped.bottom).name : '기본'} · 슈즈 ${w.equipped.shoes ? L46.wardrobeById(w.equipped.shoes).name : '기본'}`);
    v44Kv(kv, '미리보기', v46State.fashion.tryId ? L46.wardrobeById(v46State.fashion.tryId).name : '없음 — [피팅]을 누르면 즉시 3D 착용', v46State.fashion.tryId ? 'ok' : '');
    v44Kv(kv, '지갑', `${fmtNum(save.coins)}코인 · 보유 의류 ${w.owned.length}/${L46.WARDROBE.length}`);
    sec.appendChild(kv);
    const row = v46El('div', 'v4-row');
    const other = venue === 'boutique' ? 'street' : 'boutique';
    row.appendChild(v45Btn(`${L46.WARDROBE_STORES[other].name} 구경`, 'v4-chip', () => { v46State.fashion.venue = other; v46RenderFashionPanel(); }, 'v46FashionSwitch'));
    row.appendChild(v45Btn('미리보기 되돌리기', 'v4-chip', () => v46FashionResetPv(), 'v46FashionReset'));
    sec.appendChild(row);
    elV46FashionBody.appendChild(sec); }
  for (const slot of ['top', 'bottom', 'shoes']) {
    const sec = v44Sec(`${slot.toUpperCase()} — ${V46_SLOT_NAMES[slot]}`, `${items.filter((i) => i.slot === slot).length}종 · 실제 CC0 ${slot === 'top' ? 'tshirt/hoodie' : slot === 'bottom' ? 'jeans' : 'shoes'} 메쉬`);
    for (const it of items.filter((i) => i.slot === slot)) {
      const owned = w.owned.includes(it.id); const equipped = w.equipped[slot] === it.id; const trying = v46State.fashion.tryId === it.id;
      const card = v46El('div', 'v44-card' + (equipped ? ' me' : ''));
      const top = v46El('div', 'c-top');
      const bb = v46El('b', null, it.name); bb.appendChild(v46El('i', 'v44-tag ' + (equipped ? 'owned' : owned ? 'local' : 'gold'), equipped ? '착용 중' : owned ? '보유' : `${fmtNum(it.price)}코인`)); top.appendChild(bb);
      top.appendChild(v46El('span', null, it.en)); card.appendChild(top);
      card.appendChild(v46El('div', 'c-desc', `${it.desc} · 패턴 ${it.pattern} · 광택 roughness ${it.roughness} / metalness ${it.metalness} · 주색 ${it.primary}${it.secondary ? ` · 보조 ${it.secondary}` : ''}`));
      const row = v46El('div', 'v4-row');
      const bTry = v45Btn(trying ? '피팅 중' : '피팅', 'v4-chip' + (trying ? ' on' : ''), () => v46FashionTryOn(it.id), 'v46Try_' + it.id); bTry.dataset.try = it.id; row.appendChild(bTry);
      if (!owned) row.appendChild(v45Btn(`구매 ${fmtNum(it.price)}코인`, 'v4-btn', () => v46FashionBuy(it.id), 'v46Buy_' + it.id));
      if (owned && !equipped) row.appendChild(v45Btn('착용', 'v4-chip', () => v46FashionEquip(it.id), 'v46Equip_' + it.id));
      if (equipped) row.appendChild(v45Btn('해제', 'v4-chip', () => v46FashionUnequip(slot), 'v46Unequip_' + slot));
      card.appendChild(row); sec.appendChild(card);
    }
    elV46FashionBody.appendChild(sec);
  }
}

// ---- interior hook: 360° preview camera while the salon / fashion panel is open inside its venue ----
function v46InteriorTick(dt) {
  const it = state.interior, info = state.buildingInterior;
  if (!info || it.kind !== 'building') return false;
  const bldg = it.bldgId;
  const isSalon = bldg === 'salon', isFash = bldg === 'street_shop' || bldg === 'boutique';
  if (!isSalon && !isFash) return false;
  const pv = (isSalon && v46State.panels.salon) || (isFash && v46State.panels.fashion);
  // V4.7: the big accent interaction ring sits exactly under the preview spot and read as a slab cutting the character's legs — hide it while the preview camera runs
  if (info.ring) info.ring.visible = !pv;
  if (!pv) return false;
  const O = props.INTERIOR_ORIGIN;
  const spot = info.previewSpot || info.interact;
  const st = isSalon ? v46State.salon : v46State.fashion;
  st.previewT = (st.previewT || 0) + dt;
  // V4.7: the salon 360° podium's real top surface height (cylinder 0.14 m tall, centred at y 0.07) — the skinned foot lands exactly on it
  const podiumTopY = isSalon ? 0.14 : 0.0;
  // character stands on the podium / fitting spot, slowly turning
  it.x = spot.x; it.z = spot.z; it.yaw = 0;
  if (playerChar) {
    playerChar.group.visible = true;
    playerChar.group.position.set(O.x + spot.x - w30Origin.ox, O.y + podiumTopY, O.z + spot.z - w30Origin.oz);
    playerChar.group.rotation.y = it.yaw + Math.PI + st.previewT * 0.0;
    playerChar.setMode('idle'); playerChar.update(dt);
    // V4.7: measure the real skinned foot height once per preview (idle pose) and offset the group so the sole rests on podiumTopY (no sink)
    if (st.footOff == null) {
      playerChar.group.updateMatrixWorld(true);
      const m = playerChar.measure();
      st.footOff = (m && Number.isFinite(m.minY)) ? (m.minY - playerChar.group.position.y) : 0;
    }
    playerChar.group.position.y = O.y + podiumTopY - st.footOff;
    playerChar.group.updateMatrixWorld(true);
  }
  const R = info.bounds;
  const a = st.previewT * 0.85;
  const rad = isSalon ? 2.05 : 1.9;
  const cx = O.x + spot.x + Math.sin(a) * rad, cz = O.z + spot.z + Math.cos(a) * rad;
  // V4.7: frame the whole body — the old eye-height look target cropped the feet/shoes and podium top out of the bottom of the frame
  const cy = O.y + (isSalon ? 1.0 : 0.94) + Math.sin(a * 0.6) * 0.05;
  camera.near = 0.05; camera.fov = isSalon ? 52 : 56; camera.updateProjectionMatrix();
  camera.position.set(cx, clamp(cy, O.y + 0.7, O.y + R.h - 0.2), cz);
  camLookAt(O.x + spot.x, O.y + (isSalon ? 0.97 : 0.9), O.z + spot.z);
  camera.updateMatrixWorld();
  // venue interior lighting (same as stepInterior's building light, with the venue ambient scale)
  const ambS = info.ambientScale || 1;
  sun.color.setHex(0xffe8cc); sun.intensity = 0.55 * ambS;
  hemi.color.setHex(0xfff1de); hemi.groundColor.setHex(0x8f7f6a); hemi.intensity = 1.15 * ambS;
  fog.color.setHex(0x1a1712); fog.density = 0.0002;
  if (FX.hdri) scene.environmentIntensity = 1.15 * ambS;
  if (FX.particles) { snowfall.pts.visible = false; rainfall.pts.visible = false; }
  updateInteriorAction();
  return true;
}

// ---- UI wiring ----
if (elV46RtToggle) elV46RtToggle.addEventListener('click', (e) => { e.stopPropagation(); v46RealtimeSetOn(!save.v46.realtime.on); });
if (elV46WashPrompt) elV46WashPrompt.addEventListener('click', (e) => { e.stopPropagation(); if (v46State.bayNear) v46WashEnterBay(); });
if (elV46WashAuto) elV46WashAuto.addEventListener('click', (e) => { e.stopPropagation(); v46WashStartAuto(); });
if (elV46WashRefill) elV46WashRefill.addEventListener('click', (e) => { e.stopPropagation(); v46WashRefill(); });
if (elV46WashLeave) elV46WashLeave.addEventListener('click', (e) => { e.stopPropagation(); v46WashLeaveBay(); });
if (elV46TowCall) elV46TowCall.addEventListener('click', (e) => { e.stopPropagation(); v46CallTow(); });
if (elV46TowCancel) elV46TowCancel.addEventListener('click', (e) => { e.stopPropagation(); const bd = v46State.bd; if (bd.active && bd.call && bd.call.status === 'pending') { bd.call = null; toast('견인 요청 취소 — 로컬 긴급 출동은 [견인 호출]로', 1.4); v46UpdateTowHud(true); } });
if (elV46TowAccept) elV46TowAccept.addEventListener('click', (e) => { e.stopPropagation(); v46AcceptTowAsk(); });
if (elV46TowDecline) elV46TowDecline.addEventListener('click', (e) => { e.stopPropagation(); v46DeclineTowAsk(); });
if (elV46SalonClose) elV46SalonClose.addEventListener('click', (e) => { e.stopPropagation(); v46CloseSalonPanel(); });
if (elV46FashionClose) elV46FashionClose.addEventListener('click', (e) => { e.stopPropagation(); v46CloseFashionPanel(); });

// ---- per-frame V4.6 hook (called from step() in drive mode) ----
function v46Step(dt, f) {
  const playing = state.mode === 'playing' && state.appMode === 'drive' && !state.photo.on;
  // (a) car wash bay proximity + HUD
  v46State.hudT += dt;
  if (playing && !altWorld() && v46Bay) {
    const info = v46BayInfo();
    const stopped = Math.abs(state.speed) * 3.6 <= L46.WASH_BAY.maxSpeedKmh + 4;
    const near = info.near && stopped;
    if (near !== v46State.bayNear) v46State.bayNear = near;
    if (elV46WashPrompt) {
      elV46WashPrompt.classList.toggle('open', !!(near && !v46State.bayActive));
      if (near && !v46State.bayActive) elV46WashPrompt.textContent = '셀프 세차 베이 — 세차 시작 (E)';
    }
    if (v46State.bayActive && !info.near) v46WashLeaveBay();
  } else if (v46State.bayNear) { v46State.bayNear = false; if (elV46WashPrompt) elV46WashPrompt.classList.remove('open'); }
  // (b) wash session progress → finish accounting + particles + paint material
  if (washSession && washSession.finished && washLastResult && washLastResult !== v46State.washSeen) {
    v46State.washSeen = washLastResult;
    if (v46State.bayActive) {
      const cw = save.v46.carwash;
      cw.washes = (cw.washes || 0) + 1; cw.spent = (cw.spent || 0) + (washLastResult.coins || 0);
      cw.last = { grade: washLastResult.grade, glossBefore: washLastResult.glossBefore, glossAfter: washLastResult.glossAfter, coins: washLastResult.coins, stages: (washLastResult.stagesDone || []).slice(), at: Math.round(state.time * 10) / 10 };
      persist();
    }
  }
  v46WashFx(dt);
  v46State.dirtApplyT += dt;
  if (v46State.dirtApplyT >= 0.12 || (washSession && washSession.running)) { v46State.dirtApplyT = 0; v46ApplyPaintVisual(); }
  // (c) breakdown & tow
  v46BreakdownTick(dt);
  // (d) real Korea time / weather
  v46RealtimeTick(dt);
  // (e) throttled DOM refresh
  if (v46State.hudT >= 0.15) {
    v46State.hudT = 0;
    if (v46State.bayActive) v46UpdateWashHud();
    if (save.v46.realtime.on) v46SyncRealtimeUI(v46State.rt.info || v46RealtimeState());
  }
}

// ---- debug / test API (__game.v46) ----
const v46DebugApi = {
  venues: () => ({ list: (world.v46VenueSlots || []).map((v) => ({ id: v.id, name: v.name, en: v.en, tpl: v.tpl, venue: v.venue, ci: v.ci, s: Math.round(v.s), side: v.side, lat: v.lat, len: v.len, depth: v.depth, h: v.h, action: v.action })), audit: { ...v46VenuePlace.audit } }),
  buildVenues: () => { const out = []; for (const ci of new Set((world.v46VenueSlots || []).map((v) => v.ci))) { world.update(ci * 400 + 200, true); const ch = world.chunks.get(ci); for (const v of (world.v46VenueSlots || []).filter((x) => x.ci === ci)) out.push({ id: v.id, built: !!(ch && ch.group.getObjectByName('civic_' + v.id)), collider: world.colliders.some((c) => c.id === v.id && c.kind === 'building') }); } return out; },
  carwash: {
    bay: () => (v46Bay ? { id: v46Bay.id, ci: v46Bay.ci, s: Math.round(v46Bay.s), side: v46Bay.side, lat: +v46Bay.lat.toFixed(2), group: !!v46State.bayGroup, light: v46State.bayLight ? +v46State.bayLight.intensity.toFixed(1) : 0,
      parts: (() => { const n = {}; if (v46State.bayGroup) v46State.bayGroup.traverse((o) => { if (o.name) n[o.name] = (n[o.name] || 0) + 1; }); return n; })(),
      meshes: (() => { let k = 0; if (v46State.bayGroup) v46State.bayGroup.traverse((o) => { if (o.isMesh) k += 1; }); return k; })() } : null),
    state: () => ({ near: v46State.bayNear, active: v46State.bayActive, promptOpen: !!(elV46WashPrompt && elV46WashPrompt.classList.contains('open')), hudOpen: !!(elV46WashHud && elV46WashHud.classList.contains('open')),
      particles: v46State.washParticles, fx: { ...v46State.washFx }, session: washSession ? { stageIndex: washSession.stageIndex, stageId: washSession.stageId, running: washSession.running, finished: washSession.finished, foam: +washSession.foam.toFixed(1), wetness: +washSession.wetness.toFixed(1), dust: +washSession.dust.toFixed(2), mud: +washSession.mud.toFixed(2), t: +washSession.t.toFixed(2) } : null,
      paint: car && car.M && car.M.paint ? car.M.paint.userData.v46Visual || null : null, last: washLastResult, saved: save.v46.carwash ? { ...save.v46.carwash } : null, hudText: elV46WashInfo2 ? elV46WashInfo2.textContent : '',
      wast: v420WashDerived() }),
    moveTo: () => { if (!v46Bay) return false; state.s = ((v46Bay.s % L) + L) % L; state.lat = v46Bay.lat; state.latVel = 0; state.speed = 0; state.gear = 'P'; state.prevS = state.s; v422ResetState(vd); world.update(state.s, true); props.update(state.s); const tf = mainTrack.sample(state.s, {}); w30Recenter(tf.px + tf.rx * state.lat, tf.pz + tf.rz * state.lat); snapCamera(); return true; },
    enter: () => (v46State.bayNear || v46BayInfo().near ? v46WashEnterBay() : { ok: false, reason: 'not_near' }),
    leave: () => v46WashLeaveBay(), startAuto: () => v46WashStartAuto(), refill: () => v46WashRefill(),
    tick: (dt) => { v46WashFx(dt == null ? 1 / 60 : dt); v46ApplyPaintVisual(); v46UpdateWashHud(); return true; },
    paint: () => v46ApplyPaintVisual(),
  },
  breakdown: {
    state: () => ({ active: v46State.bd.active, reason: v46State.bd.reason, engineTemp: +v46State.bd.engineTemp.toFixed(2), overheatPeak: +v46State.bd.overheatPeak.toFixed(2), call: v46State.bd.call ? { ...v46State.bd.call } : null, count: v46State.bd.count, resolved: v46State.bd.resolved ? { ...v46State.bd.resolved } : null,
      hudOpen: !!(elV46TowHud && elV46TowHud.classList.contains('open')), hudText: elV46TowInfo ? elV46TowInfo.textContent : '', modeText: elV46TowMode ? elV46TowMode.textContent : '', name: elV46TowName ? elV46TowName.textContent : '',
      hazard: !!state.hazard, triangle: !!(v46State.tri && v46State.tri.visible), trianglePos: v46State.tri ? v46State.tri.position.toArray().map((x) => +x.toFixed(2)) : null,
      ask: v46State.towAsk ? { ...v46State.towAsk } : null, askOpen: !!(elV46TowAsk && elV46TowAsk.classList.contains('open')), quote: v46TowQuote(),
      health: +state.health.toFixed(1), fuel: +state.fuel.toFixed(1), kmh: Math.round(Math.abs(state.speed) * 3.6), s: Math.round(state.s), lat: +state.lat.toFixed(2), gear: state.gear,
      saved: save.v46.tow ? { ...save.v46.tow } : null }),
    trigger: (reason) => { const r = ['fuel', 'hull', 'overheat'].includes(reason) ? reason : 'hull'; v46State.bd.active = true; v46State.bd.reason = r; v46State.bd.sinceT = 0; v46State.bd.hazardsOn = true; v46State.bd.triangle = true; v46State.bd.count += 1; v46State.bd.call = null; v46OnBreakdown(r); return { ...v46State.bd }; },
    call: (mode) => v46CallTow(mode), accept: (msg) => v46OnTowAccept(msg), onTowCall: (msg) => v46OnTowCall(msg), acceptAsk: () => v46AcceptTowAsk(), declineAsk: () => v46DeclineTowAsk(),
    // test hooks: emulate the online protocol events (server tow_call / tow_accept) without a live socket
    onlineSim: (helper) => { const bd = v46State.bd; if (!bd.active) return { ok: false, reason: 'not_broken' }; const cid = 'towsim' + Math.round(state.time * 10); BRK.startTowCall(bd, { online: true, t: state.time, id: cid }); save.v46.tow.calls = (save.v46.tow.calls || 0) + 1; persist(); return v46OnTowAccept({ callId: cid, name: helper || '온라인 드라이버' }); },
    askSim: (msg) => v46OnTowCall(msg || { callId: 'twsim9', name: '이웃 드라이버', reason: 'fuel', s: state.s, lat: state.lat }),
    clear: () => v46AutoClearBreakdown(), quote: (reason, car) => BRK.quoteTow(reason, car || { health: state.health, fuel: state.fuel }), constants: { BREAKDOWN: BRK.BREAKDOWN, TOW_DEST: BRK.TOW_DEST },
    step: (dt) => { v46BreakdownTick(dt == null ? 1 / 60 : dt); return v46DebugApi.breakdown.state(); },
  },
  realtime: {
    state: () => { const r = save.v46.realtime; const st = v46RealtimeState(); return { on: !!r.on, saved: { on: !!r.on, forecast: r.forecast, lastTryAt: r.lastTryAt, lastError: r.lastError }, info: st, timeOfDay: state.timeOfDay, weather: state.weather, season: save.v45.season, road: save.v45.road,
      toggleText: elV46RtToggle ? elV46RtToggle.textContent : '', panelInfo: elV46RtInfo ? elV46RtInfo.textContent : '', hudOpen: !!(elV46RtHud && elV46RtHud.classList.contains('open')), hudClock: elV46RtClock ? elV46RtClock.textContent : '', hudWeather: elV46RtWeather ? elV46RtWeather.textContent : '',
      fetches: v46State.rt.fetches, fetching: v46State.rt.fetching, env: v45DebugApi.season.env(), input: document.getElementById('v46RealtimeToggle') ? true : false }; },
    toggle: (on) => (v46RealtimeSetOn(on !== undefined ? on : !save.v46.realtime.on), v46DebugApi.realtime.state()),
    setNow: (ms) => { v46State.rt.nowOverride = ms == null ? null : Number(ms); return v46NowMs(); },
    apply: (o = {}) => { // test hook: inject clock + forecast (no network) and apply
      if (o.nowMs != null) v46State.rt.nowOverride = Number(o.nowMs);
      if (o.forecast !== undefined) { const r = save.v46.realtime; r.forecast = o.forecast ? { ...o.forecast, atMs: o.forecast.atMs != null ? o.forecast.atMs : v46NowMs() } : null; }
      if (o.liveError !== undefined) { v46State.rt.liveError = o.liveError; save.v46.realtime.lastError = o.liveError; }
      v46RealtimeApply(true);
      return v46DebugApi.realtime.state();
    },
    fetch: () => v46RealtimeFetchOnce(), url: L46.OPEN_METEO_URL, constants: { SEOUL: L46.SEOUL, REALTIME_FETCH_MS: L46.REALTIME_FETCH_MS, REALTIME_STALE_MS: L46.REALTIME_STALE_MS },
    parse: (json) => L46.parseOpenMeteo(json), weatherFromCode: (c) => L46.weatherFromCode(c), timeOfDayFor: (ms) => L46.timeOfDayFor(ms), solarElevation: (h, d) => L46.solarElevationDeg(h, d), kstParts: (ms) => L46.kstParts(ms),
  },
  salon: {
    open: () => v46OpenSalonPanel(), close: () => v46CloseSalonPanel(),
    panel: () => ({ open: v46State.panels.salon, domOpen: !!(elV46SalonPanel && elV46SalonPanel.classList.contains('open')), note: elV46SalonNote ? elV46SalonNote.textContent : '', bodyText: elV46SalonBody ? elV46SalonBody.textContent.slice(0, 1200) : '', buttons: elV46SalonBody ? elV46SalonBody.querySelectorAll('button').length : 0, dyeChips: elV46SalonBody ? elV46SalonBody.querySelectorAll('button[data-dye]').length : 0, styleChips: elV46SalonBody ? elV46SalonBody.querySelectorAll('button[data-style]').length : 0 }),
    cur: () => v46SalonCur(), pv: () => v46SalonPv(), pickStyle: (i) => v46SalonPickStyle(i), pickDye: (id) => v46SalonPickDye(id), confirm: () => v46SalonConfirm(),
    state: () => ({ saved: JSON.parse(JSON.stringify(save.v46.salon)), cur: v46SalonCur(), pv: v46SalonPv(), previewActive: v46State.panels.salon && state.appMode === 'interior' && state.interior.bldgId === 'salon', previewT: +(v46State.salon.previewT || 0).toFixed(2), base: v46State.salon.base }),
    styles: () => L46.SALON_STYLES.map((s) => ({ ...s })), dyes: () => L46.HAIR_DYES.map((d) => ({ ...d })), quote: (cur, next, owned) => L46.salonQuote(cur, next, owned || save.v46.salon.owned || []),
  },
  fashion: {
    open: (venue) => v46OpenFashionPanel(venue), close: () => v46CloseFashionPanel(),
    panel: () => ({ open: v46State.panels.fashion, domOpen: !!(elV46FashionPanel && elV46FashionPanel.classList.contains('open')), venue: v46State.fashion.venue, title: elV46FashionTitle ? elV46FashionTitle.textContent : '', note: elV46FashionNote ? elV46FashionNote.textContent : '', cards: elV46FashionBody ? elV46FashionBody.querySelectorAll('.v44-card').length : 0, buttons: elV46FashionBody ? elV46FashionBody.querySelectorAll('button').length : 0, bodyText: elV46FashionBody ? elV46FashionBody.textContent.slice(0, 1200) : '' }),
    setStore: (venue) => { v46State.fashion.venue = venue === 'boutique' ? 'boutique' : 'street'; v46RenderFashionPanel(); return v46State.fashion.venue; },
    tryOn: (id) => v46FashionTryOn(id), reset: () => v46FashionResetPv(), buy: (id) => v46FashionBuy(id), equip: (id) => v46FashionEquip(id), unequip: (slot) => v46FashionUnequip(slot),
    state: () => ({ saved: JSON.parse(JSON.stringify(save.v46.wardrobe)), venue: v46State.fashion.venue, tryId: v46State.fashion.tryId, pv: { top: v46State.fashion.pv.top ? v46State.fashion.pv.top.id : null, bottom: v46State.fashion.pv.bottom ? v46State.fashion.pv.bottom.id : null, shoes: v46State.fashion.pv.shoes ? v46State.fashion.pv.shoes.id : null }, previewActive: v46State.panels.fashion && state.appMode === 'interior' && (state.interior.bldgId === 'street_shop' || state.interior.bldgId === 'boutique'), previewT: +(v46State.fashion.previewT || 0).toFixed(2) }),
    items: () => L46.WARDROBE.map((w) => ({ ...w })), stores: () => Object.values(L46.WARDROBE_STORES).map((s) => ({ ...s })),
  },
  character: () => (playerChar ? playerChar.v46() : null),
  applyLook: () => v46ApplyCharacterLook(),
  mpCharacter: () => ({ ...(playerChar ? playerChar.spec : {}), ...v46MpWireExtra() }),
  interior: () => ({ appMode: state.appMode, bldgId: state.interior.bldgId, kind: state.interior.kind, template: state.buildingInterior ? state.buildingInterior.template : null, previewSpot: state.buildingInterior ? state.buildingInterior.previewSpot : null, items: state.buildingInterior ? state.buildingInterior.items : 0, camPos: camera.position.toArray().map((x) => +x.toFixed(2)) }),
};

// =====================================================================================
// V4.7 — 경매 · 이벤트 · 소셜
//   ① 희귀 번호판 경매  src/plate_auction.js  + 서버 plate_* 프로토콜
//   ② 게릴라 번개 이벤트 src/guerrilla_event.js — 3D 크레이트/비콘 · 히든 스페셜 랩 차량 · 야간 번개 모임 스팟
//   ③ 내 집 멀티 홈 파티 src/home_party.js     + 서버 party_* 프로토콜
// =====================================================================================
const elV47PlatePanel = $('v47PlatePanel'), elV47PlateBody = $('v47PlateBody'), elV47PlateNote = $('v47PlateNote'), elV47PlateClose = $('v47PlateClose'), elV47PlateMenuVal = $('v47PlateMenuVal');
const elV47EventPanel = $('v47EventPanel'), elV47EventBody = $('v47EventBody'), elV47EventNote = $('v47EventNote'), elV47EventClose = $('v47EventClose'), elV47EventMenuVal = $('v47EventMenuVal');
const elV47PartyPanel = $('v47PartyPanel'), elV47PartyBody = $('v47PartyBody'), elV47PartyNote = $('v47PartyNote'), elV47PartyClose = $('v47PartyClose'), elV47PartyMenuVal = $('v47PartyMenuVal');
const elV47EventHud = $('v47EventHud'), elV47EventHudName = $('v47EventHudName'), elV47EventHudDist = $('v47EventHudDist'), elV47EventHudAct = $('v47EventHudAct');
const elV47PartyHud = $('v47PartyHud'), elV47PartyHudTxt = $('v47PartyHudTxt');

function v47MpClient() { try { return (mpUI && mpUI.state().status === 'online') ? mpUI.client : null; } catch (e) { return null; } }
function v47MpOnline() { try { const c = v47MpClient(); return !!(c && c.joined); } catch (e) { return false; } }
function v47MpSelfId() { try { return (mpUI && mpUI.state().selfId) || 'me'; } catch (e) { return 'me'; } }

const v47Plate = createPlateBook({
  save, now: () => Date.now(), persist: () => persist(), getSelfId: () => v47MpSelfId(), isOnline: () => v47MpOnline(),
  onSend: (t, p) => { const c = v47MpClient(); if (!c || !c.joined) return false; try { if (t === 'plate_sell') return !!c.sendPlateSell(p); } catch (e) { /* */ } return false; },
});
const v47Guerrilla = createGuerrillaSystem({ save, now: () => Date.now(), persist: () => persist(), refS: () => state.s });
const v47Party = createPartySystem({
  save, now: () => Date.now(), persist: () => persist(), getSelfId: () => v47MpSelfId(), getSelfName: () => ((mpUI && mpUI.state().name) || '호스트'),
  isOnline: () => v47MpOnline(),
  onSend: (t, p) => {
    const c = v47MpClient(); if (!c || !c.joined) return false;
    try {
      if (t === 'party_open') return !!c.sendPartyOpen(p.code, p.homeId, p.homeName, p.state);
      if (t === 'party_kick') return !!c.sendPartyKick(p.target);
      if (t === 'party_state') return !!c.sendPartyState(p);
      if (t === 'party_close') return !!c.sendPartyClose();
    } catch (e) { /* */ }
    return false;
  },
});

const v47State = {
  panels: { plate: false, event: false, party: false },
  plateCustom: '', customMsg: '', customErr: false, joinCode: '', joinMsg: '', joinErr: false,
  ev: { group: null, builtId: null, type: null, active: null, animT: 0, near: false },
  party: { kit: null, appliedSig: '', orig: null },
  auctionT: 0, seenEventT: 0, lastTickAt: 0,
};

// ------------------------------------------------------------------ ① plate auction
const V47_PLATE_REASON = {
  bid_too_low: '입찰가가 최소 입찰가보다 낮습니다', insufficient_coins: '코인이 부족합니다', own_listing: '내 매물에는 입찰할 수 없습니다', ended: '경매가 종료되었습니다',
  already_owned: '이미 보유한 번호판입니다', online_listing: '온라인 경매 — 서버를 통해 처리됩니다', unknown_listing: '매물을 찾을 수 없습니다', listing_closed: '닫힌 경매입니다',
  not_owned: '보유하지 않은 번호판입니다', equipped: '장착 중인 번호판은 먼저 장착 해제하세요', already_listed: '이미 경매에 등록된 번호판입니다', has_bids: '입찰이 있는 경매는 취소할 수 없습니다',
  not_owner: '내 매물만 취소할 수 있습니다', buy_now_too_low: '즉시구매가는 시작가보다 높아야 합니다', no_buy_now: '즉시구매가 없는 경매입니다', max_customs: '커스텀 번호판은 최대 12장까지 발급할 수 있습니다', already_top_bidder: '이미 최고 입찰자입니다',
  length: '번호판 문구는 2~8자여야 합니다', charset: '한글 · 영문 · 숫자 · 공백만 사용할 수 있습니다', profanity: '사용할 수 없는 문구가 포함되어 있습니다', duplicate: '이미 사용 중인 번호판 문구입니다', reserved: '기본 번호판 문구는 발급할 수 없습니다',
};
function v47PlateMsg(r) { return V47_PLATE_REASON[(r && r.reason) || ''] || '처리할 수 없습니다'; }
function v47PlateFmtLeft(ms) { if (ms == null || !Number.isFinite(ms)) return '—'; const s = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }
function v47PlateRarityName(r) { return r === 'legendary' ? '전설' : r === 'epic' ? '에픽' : r === 'rare' ? '레어' : '커스텀'; }

let v47PlateAppliedKey = '';
function v47ApplyPlate(force) {
  const def = v47Plate.equippedDef();
  const text = def ? def.text : (garage.plate || PLATE_RULES.DEFAULT_TEXT);
  const style = def ? def.style : null;
  const key = text + '|' + (style || '');
  if (!force && key === v47PlateAppliedKey) return false;
  v47PlateAppliedKey = key;
  if (def && garage.plate !== def.text) { garage.plate = def.text; saveGarage(); try { syncGarageUI(); } catch (e) { /* */ } }
  try { if (car && car.setPlate) car.setPlate(text, style); } catch (e) { /* */ }
  return true;
}
function v47AfterPlateChange() {
  refreshWalletUI();
  v47ApplyPlate(true);
  v47UpdatePlateMenu();
  if (v47State.panels.plate) v47RenderPlatePanel();
}
function v47UpdatePlateMenu() {
  if (!elV47PlateMenuVal) return;
  const def = v47Plate.equippedDef();
  elV47PlateMenuVal.textContent = def ? `${def.text} 장착` : (v47MpOnline() ? '온라인 경매' : '로컬 경매');
}
function v47PlateEquip(plateId) {
  const r = v47Plate.equip(plateId);
  if (r.ok) { garage.plate = r.text; saveGarage(); v47AfterPlateChange(); try { syncGarageUI(); } catch (e) { /* */ } toast(`번호판 장착 — ${r.text}`, 1.4); audio.click(520); }
  else toast(v47PlateMsg(r), 1.4);
  return r;
}
function v47PlateUnequip() {
  const r = v47Plate.equip(null);
  garage.plate = PLATE_RULES.DEFAULT_TEXT; saveGarage(); v47AfterPlateChange(); try { syncGarageUI(); } catch (e) { /* */ }
  toast(`번호판 해제 — 기본 ${PLATE_RULES.DEFAULT_TEXT}`, 1.3); audio.click(420);
  return r;
}
function v47PlateIssue() {
  const r = v47Plate.registerCustom(v47State.plateCustom || '');
  if (r.ok) {
    v47State.customMsg = `발급 완료 — ${r.text} (${r.fee}코인) · '내 번호판'에서 장착하세요`; v47State.customErr = false; v47State.plateCustom = '';
    // auto-equip the freshly issued plate (real 3D plate texture reflects it immediately)
    const eq = v47Plate.equip(r.id); if (eq.ok) { garage.plate = eq.text; saveGarage(); try { syncGarageUI(); } catch (e) { /* */ } }
    toast(`커스텀 번호판 발급 — ${r.text}`, 1.6); audio.chime();
  } else { v47State.customMsg = v47PlateMsg(r); v47State.customErr = true; toast(v47PlateMsg(r), 1.5); }
  v47AfterPlateChange();
  return r;
}
function v47PlateBid(listingId, amount) {
  const l = v47Plate.listAll().find((x) => x.id === listingId);
  if (!l) return { ok: false, reason: 'unknown_listing' };
  const amt = amount != null ? Math.round(Number(amount)) : v47Plate.minBid(l);
  if (l.source === 'online') {
    const c = v47MpClient();
    if (!c || !c.joined) { toast('온라인 경매 — 멀티 서버 연결이 필요합니다', 1.5); return { ok: false, reason: 'offline' }; }
    if (save.coins < amt) { toast('코인이 부족합니다', 1.3); return { ok: false, reason: 'insufficient_coins' }; }
    const sent = c.sendPlateBid(l.id, amt);
    toast(sent ? `입찰 전송 — ${fmtNum(amt)}코인` : '입찰 전송 실패', 1.3);
    return { ok: !!sent, online: true, amount: amt };
  }
  const r = v47Plate.bid(listingId, amt);
  if (r.ok) { toast(`입찰 — ${fmtNum(r.amount)}코인 (최소 다음 ${fmtNum(r.min)}코인)`, 1.5); audio.click(560); v47AfterPlateChange(); }
  else toast(v47PlateMsg(r), 1.5);
  return r;
}
function v47PlateBuy(listingId) {
  const l = v47Plate.listAll().find((x) => x.id === listingId);
  if (!l) return { ok: false, reason: 'unknown_listing' };
  if (l.source === 'online') {
    const c = v47MpClient();
    if (!c || !c.joined) { toast('온라인 경매 — 멀티 서버 연결이 필요합니다', 1.5); return { ok: false, reason: 'offline' }; }
    if (l.buyNow == null) { toast('즉시구매가 없는 경매입니다', 1.3); return { ok: false, reason: 'no_buy_now' }; }
    if (save.coins < l.buyNow) { toast('코인이 부족합니다', 1.3); return { ok: false, reason: 'insufficient_coins' }; }
    const sent = c.sendPlateBuy(l.id);
    toast(sent ? `즉시구매 전송 — ${fmtNum(l.buyNow)}코인` : '즉시구매 전송 실패', 1.3);
    return { ok: !!sent, online: true, price: l.buyNow };
  }
  const r = v47Plate.buyNow(listingId);
  if (r.ok) { garage.plate = r.text; saveGarage(); try { syncGarageUI(); } catch (e) { /* */ } toast(`번호판 즉시구매 — ${r.text} (${fmtNum(r.paid)}코인) · 장착 완료`, 1.8); audio.chime(); v47AfterPlateChange(); }
  else toast(v47PlateMsg(r), 1.5);
  return r;
}
function v47PlateList(plateId, cfg) {
  const def = v47Plate.def(plateId); const rare = RARE_PLATES.find((p) => p.id === plateId);
  const use = cfg || (rare ? { startPrice: rare.basePrice, bidStep: rare.bidStep, buyNow: rare.buyNow, durationMs: PLATE_RULES.DEFAULT_DURATION_MS } : { startPrice: 300, bidStep: 50, buyNow: null, durationMs: PLATE_RULES.DEFAULT_DURATION_MS });
  const r = v47Plate.listPlate(plateId, use);
  if (r.ok) { toast(r.online ? `경매 등록 전송 — ${def ? def.text : plateId}` : `로컬 경매 등록 — ${def ? def.text : plateId} (시작 ${fmtNum(use.startPrice)}코인 · ${Math.round(use.durationMs / 1000)}초)`, 1.6); audio.click(480); v47AfterPlateChange(); }
  else toast(v47PlateMsg(r), 1.5);
  return r;
}
function v47PlateCancel(listingId) {
  const l = v47Plate.listAll().find((x) => x.id === listingId);
  if (!l) return { ok: false, reason: 'unknown_listing' };
  if (l.source === 'online') { const c = v47MpClient(); if (!c || !c.joined) return { ok: false, reason: 'offline' }; const sent = c.sendPlateCancel(l.id); toast(sent ? '경매 취소 전송' : '경매 취소 실패', 1.2); return { ok: !!sent, online: true }; }
  const r = v47Plate.cancel(listingId);
  if (r.ok) { toast('경매 취소 — 번호판이 보유 목록에 남습니다', 1.4); v47AfterPlateChange(); } else toast(v47PlateMsg(r), 1.5);
  return r;
}

function v47RenderPlatePanel() {
  if (!elV47PlateBody) return;
  v46Clear(elV47PlateBody);
  const now = Date.now();
  const snap = v47Plate.snapshot();
  const online = snap.onlineActive;
  if (elV47PlateNote) { elV47PlateNote.textContent = online ? '온라인 경매' : '로컬 경매'; elV47PlateNote.dataset.state = online ? 'ok' : 'off'; }
  // summary
  { const sec = v44Sec('번호판 경매장', `보유 ${snap.owned.length}장 · 장착 ${snap.equippedDef ? snap.equippedDef.text : PLATE_RULES.DEFAULT_TEXT} · 지갑 ${fmtNum(save.coins)}코인`);
    const kv = v46El('div', 'v4-kv');
    v44Kv(kv, '모드', online ? '온라인 경매 — 같은 방 실제 플레이어와 입찰 · 즉시구매' : '로컬 경매 — 오프라인 (가짜 입찰자 없음) · 경매장 4종 입찰/즉시구매 + 커스텀 발급', online ? 'ok' : '');
    v44Kv(kv, '장착 중', snap.equippedDef ? `${snap.equippedDef.text} · ${snap.equippedDef.name} (${v47PlateRarityName(snap.equippedDef.rarity)})` : `기본 · ${PLATE_RULES.DEFAULT_TEXT}`, snap.equippedDef ? 'ok' : '');
    v44Kv(kv, '누적', `입찰 ${snap.stats.bids} · 낙찰 ${snap.stats.won} · 판매 ${snap.stats.sold} · 지출 ${fmtNum(snap.stats.spent)} · 수익 ${fmtNum(snap.stats.earned)} · 만료 ${snap.stats.expired}`);
    sec.appendChild(kv); elV47PlateBody.appendChild(sec); }
  // house stock — 4 rare plates
  { const sec = v44Sec('경매장 매물 — 희귀 번호판 4종', '0001 · 7777 · 0404 · 1004 · 입찰(최고가 낙찰) 또는 즉시구매');
    for (const p of RARE_PLATES) {
      const owned = snap.owned.includes(p.id); const equipped = snap.equipped === p.id;
      const card = v46El('div', 'v44-card' + (equipped ? ' me' : ''));
      const top = v46El('div', 'c-top'); const bb = v46El('b', null, '');
      bb.appendChild(v46El('span', 'v47-plate-chip ' + p.style, p.text)); bb.appendChild(document.createTextNode(p.name));
      bb.appendChild(v46El('i', 'v44-tag ' + (equipped ? 'owned' : owned ? 'local' : 'gold'), equipped ? '장착 중' : owned ? '보유' : v47PlateRarityName(p.rarity)));
      top.appendChild(bb); top.appendChild(v46El('span', null, `즉시 ${fmtNum(p.buyNow)}`)); card.appendChild(top);
      const h = v47Plate.houseOffer(p.id);
      let desc = p.desc;
      if (owned) desc = `${p.desc} — 보유 중${equipped ? ' · 내 차량 3D 번호판에 장착됨' : ''}`;
      else if (h && h.activeBid) desc = `진행 중 — 최고 입찰 ${fmtNum(h.topBid)}코인 · ${h.topBidderId === 'me' ? '나' : h.topBidderName} · 남은 ${v47PlateFmtLeft(h.endsAt - now)} · 다음 최소 ${fmtNum(h.topBid + h.bidStep)}코인`;
      else desc = `${p.desc} — 시작가 ${fmtNum(p.basePrice)}코인 · 입찰 단위 ${fmtNum(p.bidStep)}코인`;   // V4.8 fix: RARE_PLATES carry basePrice (the old p.startPrice rendered '시작가 NaN코인' on 1004/0404)
      card.appendChild(v46El('div', 'c-desc', desc));
      const row = v46El('div', 'v4-row');
      if (!owned) {
        const min = h.activeBid ? h.topBid + h.bidStep : h.startPrice;
        const iAmTop = h.activeBid && h.topBidderId === 'me';
        const bBid = v45Btn(iAmTop ? `최고 입찰자 · ${fmtNum(h.topBid)}코인` : `${h.activeBid ? '입찰' : '입찰 시작'} ${fmtNum(min)}코인`, 'v4-chip' + (iAmTop ? ' on' : ''), () => v47PlateBid('house:' + p.id), 'v47BidH_' + p.id);
        if (iAmTop) { bBid.disabled = true; bBid.style.opacity = '0.55'; }
        row.appendChild(bBid);
        row.appendChild(v45Btn(`즉시구매 ${fmtNum(p.buyNow)}코인`, 'v4-btn', () => v47PlateBuy('house:' + p.id), 'v47BuyH_' + p.id));
      } else if (equipped) row.appendChild(v45Btn('장착 해제', 'v4-chip', () => v47PlateUnequip(), 'v47UnequipH_' + p.id));
      else row.appendChild(v45Btn('장착', 'v4-btn', () => v47PlateEquip(p.id), 'v47EquipH_' + p.id));
      card.appendChild(row); sec.appendChild(card);
    }
    elV47PlateBody.appendChild(sec); }
  // custom text issue
  { const sec = v44Sec('커스텀 문구 번호판 발급', `2~8자 한글·영문·숫자·공백 · 욕설/중복 차단 · 발급비 ${PLATE_RULES.CUSTOM_FEE}코인`);
    const inp = v46El('input', null, null); inp.id = 'v47PlateCustomInput'; inp.maxLength = 8; inp.placeholder = '원하는 번호판 문구 (예: SUNNY7)'; inp.value = v47State.plateCustom || ''; inp.spellcheck = false; inp.autocomplete = 'off';
    inp.addEventListener('input', () => { v47State.plateCustom = inp.value; });
    inp.addEventListener('pointerdown', (e) => e.stopPropagation());
    sec.appendChild(inp);
    const row = v46El('div', 'v4-row');
    row.appendChild(v45Btn(`발급 · ${PLATE_RULES.CUSTOM_FEE}코인`, 'v4-btn', () => v47PlateIssue(), 'v47PlateIssueBtn'));
    if (v47State.customMsg) row.appendChild(v46El('span', 'v47-tag ' + (v47State.customErr ? 'warn' : 'ok'), v47State.customMsg));
    sec.appendChild(row);
    elV47PlateBody.appendChild(sec); }
  // my plates
  { const sec = v44Sec('내 번호판', `보유 ${snap.owned.length}장 · 커스텀 ${snap.customs.length}/${PLATE_RULES.MAX_CUSTOMS}`);
    if (!snap.owned.length) sec.appendChild(v46El('div', 'c-desc', '아직 보유한 번호판이 없습니다 — 경매장 매물에 입찰/즉시구매하거나 커스텀 문구를 발급하세요.'));
    for (const def of v47Plate.ownedDefs()) {
      const equipped = snap.equipped === def.id;
      const listedLocal = snap.listings.some((l) => l.status === 'active' && l.plateId === def.id && l.source === 'local');
      const listedOnline = online && snap.online.some((l) => l.sellerId === snap.selfId && l.plateId === def.id);
      const card = v46El('div', 'v44-card' + (equipped ? ' me' : ''));
      const top = v46El('div', 'c-top'); const bb = v46El('b', null, '');
      bb.appendChild(v46El('span', 'v47-plate-chip ' + (def.style || 'none'), def.text)); bb.appendChild(document.createTextNode(def.name !== def.text ? def.name : '커스텀 문구'));
      top.appendChild(bb); top.appendChild(v46El('span', null, equipped ? '장착 중' : v47PlateRarityName(def.rarity))); card.appendChild(top);
      const row = v46El('div', 'v4-row');
      if (equipped) row.appendChild(v45Btn('장착 해제', 'v4-chip', () => v47PlateUnequip(), 'v47Unequip_' + def.id));
      else row.appendChild(v45Btn('장착', 'v4-btn', () => v47PlateEquip(def.id), 'v47Equip_' + def.id));
      if (!equipped && !listedLocal && !listedOnline) row.appendChild(v45Btn('경매 등록 (기본가)', 'v4-chip', () => v47PlateList(def.id), 'v47List_' + def.id));
      if (listedLocal || listedOnline) row.appendChild(v46El('span', 'v47-tag on', '경매 등록 중'));
      card.appendChild(row); sec.appendChild(card);
    }
    elV47PlateBody.appendChild(sec); }
  // active local + online listings
  { const act = v47Plate.listAll().filter((l) => l.source === 'local' || l.source === 'online' || (l.source === 'house' && l.activeBid));
    const sec = v44Sec('진행 중인 경매', `${act.length}건 · ${online ? '온라인(실제 플레이어)' : '로컬 경매(가짜 입찰자 없음)'}`);
    if (!act.length) sec.appendChild(v46El('div', 'c-desc', '진행 중인 경매가 없습니다.'));
    for (const l of act) {
      const mine = (l.source === 'local' && l.sellerId === 'me') || l.isMine;
      const card = v46El('div', 'v44-card');
      const top = v46El('div', 'c-top'); const bb = v46El('b', null, '');
      bb.appendChild(v46El('span', 'v47-plate-chip ' + (l.style || 'none'), l.text)); bb.appendChild(document.createTextNode(mine ? '내 경매' : `${l.sellerName}${l.source === 'online' ? ' · 온라인' : l.source === 'house' ? ' · 경매장' : ' · 로컬'}`));
      top.appendChild(bb); top.appendChild(v46El('span', null, `남은 ${v47PlateFmtLeft(l.endsAt - now)}`)); card.appendChild(top);
      const bidTxt = l.topBid == null ? `입찰 없음 · 시작 ${fmtNum(l.startPrice)}` : `최고 입찰 ${fmtNum(l.topBid)}코인 (${(l.topBidderId === 'me' || (online && l.topBidderId === snap.selfId)) ? '나' : l.topBidderName}) · ${l.bidCount}회`;
      card.appendChild(v46El('div', 'c-desc', `${bidTxt} · 입찰 단위 ${fmtNum(l.bidStep)}${l.buyNow != null ? ` · 즉시구매 ${fmtNum(l.buyNow)}` : ''} · 최소 다음 ${fmtNum(v47Plate.minBid(l))}`));
      const row = v46El('div', 'v4-row');
      if (mine) row.appendChild(v45Btn('경매 취소', 'v4-chip', () => v47PlateCancel(l.id), 'v47Cancel_' + l.id));
      else {
        if (!(l.topBidderId === 'me')) row.appendChild(v45Btn(`입찰 ${fmtNum(v47Plate.minBid(l))}코인`, 'v4-chip', () => v47PlateBid(l.id), 'v47Bid_' + l.id));
        if (l.buyNow != null) row.appendChild(v45Btn(`즉시구매 ${fmtNum(l.buyNow)}코인`, 'v4-btn', () => v47PlateBuy(l.id), 'v47Buy_' + l.id));
      }
      card.appendChild(row); sec.appendChild(card);
    }
    elV47PlateBody.appendChild(sec); }
}

// ------------------------------------------------------------------ ② guerrilla event
function v47EventWorldPos(ev) {
  const f = mainTrack.sample(((ev.s % L) + L) % L, frameT);
  return { x: f.px + f.rx * ev.lat, z: f.pz + f.rz * ev.lat, yaw: f.yaw || 0 };
}
function v47DisposeGroup(g) {
  if (!g) return;
  g.traverse((o) => { if (o.isMesh) { if (o.geometry && !(o.geometry.userData && o.geometry.userData.shared)) { try { o.geometry.dispose(); } catch (e) { /* */ } } if (o.material && !(o.material.userData && o.material.userData.shared)) { try { o.material.dispose(); } catch (e) { /* */ } } } if (o.isPointLight && o.dispose) { try { o.dispose(); } catch (e) { /* */ } } });
  if (g.parent) g.parent.remove(g);
}
function v47BuildEventGroup(ev, type) {
  const pos = v47EventWorldPos(ev);
  const g = new THREE.Group(); g.name = 'v47Event_' + type.id;
  g.position.set(pos.x, 0.03, pos.z); g.rotation.y = pos.yaw;
  const beaconMat = new THREE.MeshBasicMaterial({ color: type.color, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }); beaconMat.userData = { temp: 1 };
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.34, 34, 12, 1, true), beaconMat); beacon.position.y = 17; beacon.name = 'v47Beacon'; g.add(beacon);
  const ringMat = new THREE.MeshBasicMaterial({ color: type.color, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false, fog: false }); ringMat.userData = { temp: 1 };
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.82, 44), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; ring.name = 'v47SpotRing'; g.add(ring);
  const light = new THREE.PointLight(type.color, 5.5, 24, 1.6); light.position.set(0, 2.4, 0); g.add(light);
  g.userData.light = light; g.userData.ring = ring; g.userData.beaconMat = beaconMat; g.userData.ringMat = ringMat; g.userData.typeId = type.id;
  if (type.id === 'crate') {
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a22, metalness: 0.25, roughness: 0.55 }); wood.userData = { temp: 1 };
    const gold = new THREE.MeshStandardMaterial({ color: 0xd9a94a, metalness: 0.95, roughness: 0.25, emissive: 0x6a4a10, emissiveIntensity: 0.5 }); gold.userData = { temp: 1 };
    const glow = new THREE.MeshBasicMaterial({ color: 0xffd27a }); glow.userData = { temp: 1 };
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.66), wood); body.position.y = 0.34; body.name = 'v47Crate'; g.add(body);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.16, 0.72), gold); lid.position.set(0, 0.70, -0.04); lid.rotation.x = -0.10; lid.name = 'v47CrateLid'; g.add(lid);
    for (const dx of [-0.44, 0.44]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.66, 0.70), gold); b.position.set(dx, 0.34, 0); b.name = 'v47CrateBand'; g.add(b); }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), glow); core.position.y = 0.70; core.name = 'v47CrateCore'; g.add(core);
    g.userData.core = core;
  } else if (type.id === 'special_car') {
    // a real 3D car (traffic rig clone) wrapped in a unique cyan livery — materials cloned so the traffic pool stays untouched
    const carG = createTraffic('sport', 0);
    let painted = 0;
    carG.traverse((o) => {
      if (!o.isMesh || !o.material || !o.material.color) return;
      const nm = String((o.material && o.material.name) || o.name || '');
      if (/glass|window|tyre|tire|tread|light|lens|led|amber|mirror|plate|chrome|disc|wheel|interior|seat/i.test(nm)) return;
      o.material = o.material.clone();
      o.material.color.setHex(0x1fc8ff);
      if ('emissive' in o.material) { o.material.emissive = new THREE.Color(0x0d5f86); o.material.emissiveIntensity = 0.55; }
      if ('metalness' in o.material) { o.material.metalness = 0.85; o.material.roughness = 0.22; }
      painted += 1;
    });
    carG.position.set(0, 0.02, 0); carG.rotation.y = 0.38; carG.name = 'v47SpecialCar'; g.add(carG);
    g.userData.painted = painted;
  } else {
    // night flash meet: neon arch + 4 cones + cyan lamp
    const neon = new THREE.MeshBasicMaterial({ color: 0xb388ff }); neon.userData = { temp: 1 };
    const neon2 = new THREE.MeshBasicMaterial({ color: 0x6fe3ff }); neon2.userData = { temp: 1 };
    const steel = new THREE.MeshStandardMaterial({ color: 0x2a2d35, metalness: 0.8, roughness: 0.35 }); steel.userData = { temp: 1 };
    const arch = new THREE.Group(); arch.name = 'v47MeetArch';
    for (const dx of [-2.6, 2.6]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 3.4, 10), steel); post.position.set(dx, 1.7, 0); arch.add(post);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 3.0, 0.05), neon); strip.position.set(dx * 0.94, 1.7, 0.1); arch.add(strip);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.16, 0.3), steel); top.position.set(0, 3.42, 0); arch.add(top);
    const topGlow = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.06, 0.34), neon2); topGlow.position.set(0, 3.32, 0); topGlow.name = 'v47MeetNeon'; arch.add(topGlow);
    arch.position.z = -1.2; g.add(arch);
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xff6a2a, roughness: 0.6, emissive: 0x3a1600, emissiveIntensity: 0.4 }); coneMat.userData = { temp: 1 };
    for (let i = 0; i < 4; i += 1) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 12), coneMat); c.position.set(-1.8 + i * 1.2, 0.25, 2.6); c.name = 'v47MeetCone'; g.add(c); }
    const l2 = new THREE.PointLight(0x6fe3ff, 3.5, 18, 1.5); l2.position.set(0, 2.4, -0.6); g.add(l2); g.userData.light2 = l2;
  }
  worldContent.add(g);
  return g;
}
function v47RemoveEventGroup() { if (v47State.ev.group) { v47DisposeGroup(v47State.ev.group); v47State.ev.group = null; } v47State.ev.builtId = null; v47State.ev.type = null; }
function v47EventDistance(ev) { return Math.hypot(wrapDelta(state.s, ev.s), state.lat - ev.lat); }
function v47EventNear() {
  const ev = v47State.ev.active; if (!ev) return false;
  return v47EventDistance(ev) <= GUERRILLA.CLAIM_RADIUS_M + 2.5;
}
function v47EventInteract() {
  const ev = v47Guerrilla.activeEvent();
  if (!ev) return { ok: false, reason: 'no_event' };
  const ctx = { s: state.s, lat: state.lat, kmh: Math.abs(state.speed) * 3.6 };
  const chk = v47Guerrilla.canClaim(ev, ctx);
  if (!chk.ok) {
    if (chk.reason === 'too_far') toast(`게릴라 스팟까지 ${chk.dist} m — 더 가까이`, 1.2);
    else if (chk.reason === 'too_fast') toast(`정차에 가깝게 (${GUERRILLA.MAX_CLAIM_KMH} km/h 이하) — 현재 ${chk.kmh} km/h`, 1.3);
    else if (chk.reason === 'already_claimed') toast('이미 수령한 이벤트입니다', 1.2);
    else if (chk.reason === 'expired') toast('이벤트가 종료되었습니다', 1.2);
    return { ok: false, reason: chk.reason, check: chk };
  }
  const res = v47Guerrilla.claim(ev, ctx);
  if (res.ok) {
    const r = res.reward; const parts = [`+${fmtNum(r.coins)}코인`];
    if (r.part) parts.push(r.part.new ? `부품 ${r.part.name}` : `${r.part.name} (보유 중)`);
    if (r.wrap) parts.push(r.wrap.new ? `랩 ${r.wrap.name}` : `${r.wrap.name} (보유 중)`);
    if (r.stamp) parts.push(`스탬프 ${r.stamp.name}${r.stamp.new ? '' : ' (중복)'}`);
    toast(`게릴라 ${r.typeName} 완료 — ${parts.join(' · ')}`, 2.4);
    try { audio.chime(); } catch (e) { /* */ }
    refreshWalletUI();
    v47State.ev.seenT = save.v47.guerrilla.last ? save.v47.guerrilla.last.claimedAt : 0;
    v47RemoveEventGroup();
    v47UpdateEventMenu();
    if (v47State.panels.event) v47RenderEventPanel();
  }
  return res;
}
function v47UpdateEventMenu() {
  if (!elV47EventMenuVal) return;
  const ev = v47Guerrilla.activeEvent(Date.now());
  if (!ev) { const n = v47Guerrilla.nextSlotInfo(Date.now()); elV47EventMenuVal.textContent = `다음 ${Math.max(1, Math.ceil(n.inMs / 60000))}분`; return; }
  const type = GUERRILLA_TYPES.find((t) => t.id === ev.typeId) || GUERRILLA_TYPES[0];
  elV47EventMenuVal.textContent = `${type.name} ${Math.round(v47EventDistance(ev))}m`;
}
function v47GuerrillaTick(dt) {
  const t = Date.now();
  const playing = state.mode === 'playing' && state.appMode === 'drive' && !altWorld() && !state.photo.on;
  const ev = playing ? v47Guerrilla.activeEvent(t) : null;
  if (!ev) {
    if (v47State.ev.group) v47RemoveEventGroup();
    v47State.ev.active = null; v47State.ev.near = false;
    if (elV47EventHud) elV47EventHud.classList.remove('open');
    return;
  }
  if (v47State.ev.builtId !== ev.id) {
    v47RemoveEventGroup();
    const type = GUERRILLA_TYPES.find((x) => x.id === ev.typeId) || GUERRILLA_TYPES[0];
    v47State.ev.group = v47BuildEventGroup(ev, type); v47State.ev.builtId = ev.id; v47State.ev.type = type; v47State.ev.animT = 0;
  }
  v47State.ev.active = ev;
  const type = v47State.ev.type;
  v47State.ev.animT += dt;
  const g = v47State.ev.group;
  if (g) {
    const pulse = 0.5 + 0.5 * Math.sin(v47State.ev.animT * 2.4);
    if (g.userData.beaconMat) g.userData.beaconMat.opacity = 0.24 + 0.24 * pulse;
    if (g.userData.ring) g.userData.ring.rotation.z += dt * 0.55;
    if (g.userData.ringMat) g.userData.ringMat.opacity = 0.5 + 0.35 * pulse;
    if (g.userData.light) g.userData.light.intensity = 3.6 + 2.6 * pulse;
    if (g.userData.core) { g.userData.core.scale.setScalar(1 + 0.12 * pulse); g.userData.core.position.y = 0.70 + 0.05 * pulse; }
  }
  const dist = v47EventDistance(ev);
  const near = dist <= GUERRILLA.CLAIM_RADIUS_M;
  v47State.ev.near = near;
  if (elV47EventHud) {
    elV47EventHud.classList.add('open');
    if (elV47EventHudName) elV47EventHudName.textContent = type.name;
    if (elV47EventHudDist) elV47EventHudDist.textContent = `${Math.round(dist)} m`;
    if (elV47EventHudAct) elV47EventHudAct.textContent = near ? (Math.abs(state.speed) * 3.6 <= GUERRILLA.MAX_CLAIM_KMH ? 'E — 열기' : '정차 후 E') : '접근';
  }
  if (elV47EventMenuVal) elV47EventMenuVal.textContent = `${type.name} ${Math.round(dist)}m`;
}

function v47RenderEventPanel() {
  if (!elV47EventBody) return;
  v46Clear(elV47EventBody);
  const now = Date.now();
  const snap = v47Guerrilla.snapshot(now);
  const ev = snap.active; const type = ev ? (GUERRILLA_TYPES.find((x) => x.id === ev.typeId) || GUERRILLA_TYPES[0]) : null;
  if (elV47EventNote) { elV47EventNote.textContent = ev ? `진행 중 · ${type.name}` : `다음 ${Math.max(1, Math.ceil(snap.next.inMs / 60000))}분 후`; elV47EventNote.dataset.state = ev ? 'ok' : 'off'; }
  { const sec = v44Sec('게릴라 이벤트 현황', `30분 주기 정시(:00 · :30) · 지속 12분 · 스탬프 ${snap.stamps.length}/3`);
    const kv = v46El('div', 'v4-kv');
    if (ev) {
      const d = v47EventDistance(ev);
      v44Kv(kv, '현재 이벤트', `${type.name} — 월드 s ${Math.round(ev.s)} · lat ${ev.lat.toFixed(1)} · ${Math.round(d)} m${ev.source === 'trigger' ? ' · 테스트 트리거' : ''}`, 'ok');
      v44Kv(kv, '남은 시간', v47PlateFmtLeft(ev.expiresAt - now));
      v44Kv(kv, '상호작용', `스팟 반경 ${GUERRILLA.CLAIM_RADIUS_M} m 안에서 ${GUERRILLA.MAX_CLAIM_KMH} km/h 이하 정차 → HUD의 E`, '');
    } else {
      v44Kv(kv, '현재 이벤트', '없음 — 다음 일정을 기다리는 중');
      v44Kv(kv, '다음 일정', `${Math.max(1, Math.ceil(snap.next.inMs / 60000))}분 후 (${new Date(snap.next.at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })})`);
    }
    v44Kv(kv, '누적 보상', `코인 ${fmtNum(snap.coins)} · 보물상자 ${snap.crates} · 랩 차량 ${snap.cars} · 번개 모임 ${snap.meets}`);
    v44Kv(kv, '수집', `스탬프 ${snap.stamps.length}/3${snap.parts.length ? ` · 부품 ${snap.parts.join(', ')}` : ''}${snap.wraps.length ? ` · 랩 ${snap.wraps.join(', ')}` : ''}`);
    sec.appendChild(kv); elV47EventBody.appendChild(sec); }
  { const sec = v44Sec('이벤트 3종 — 실제 3D 스폰', '보물상자 · 히든 스페셜 랩 차량 · 야간 번개 모임 스팟');
    for (const t of GUERRILLA_TYPES) {
      const got = snap.stamps.includes(t.stamp);
      const card = v46El('div', 'v44-card' + (ev && ev.typeId === t.id ? ' me' : ''));
      const top = v46El('div', 'c-top'); const bb = v46El('b', null, t.name); bb.appendChild(v46El('i', 'v44-tag ' + (got ? 'owned' : 'gold'), got ? '스탬프 획득' : t.en)); top.appendChild(bb); top.appendChild(v46El('span', null, `+${fmtNum(t.coins)}코인`)); card.appendChild(top);
      card.appendChild(v46El('div', 'c-desc', `${t.desc}${t.part ? ` · 부품: ${t.partName}` : ''}${t.wrap ? ` · 랩: ${t.wrapName}` : ''}`));
      sec.appendChild(card);
    }
    elV47EventBody.appendChild(sec); }
  { const sec = v44Sec('테스트 · 개발 트리거', '즉시 소환(전방 120~180 m 지점 — 실제 주행으로 접근) 또는 월드 랜덤 위치');
    const row = v46El('div', 'v4-row');
    for (const t of GUERRILLA_TYPES) row.appendChild(v45Btn(`테스트: ${t.name}`, 'v4-chip', () => v47EventTrigger(t.id), 'v47Trig_' + t.id));
    sec.appendChild(row);
    const row2 = v46El('div', 'v4-row');
    row2.appendChild(v45Btn('테스트: 근처에 즉시 소환', 'v4-btn', () => v47EventTriggerNear(), 'v47TrigNear'));
    row2.appendChild(v45Btn('트리거 취소', 'v4-chip', () => { v47Guerrilla.clearTrigger(); v47State.ev.active = null; v47RemoveEventGroup(); if (v47State.panels.event) v47RenderEventPanel(); toast('게릴라 트리거 취소', 1.0); }, 'v47TrigCancel'));
    sec.appendChild(row2);
    elV47EventBody.appendChild(sec); }
  if (snap.log && snap.log.length) {
    const sec = v44Sec('최근 수령 기록', `${snap.log.length}건`);
    for (const e of snap.log.slice().reverse()) sec.appendChild(v46El('div', 'c-desc', `${e.typeName} · +${fmtNum(e.coins)}코인${e.part ? ` · ${e.part}` : ''}${e.stamp ? ` · ${e.stamp}` : ''} (${Math.round(e.dist)} m)`));
    elV47EventBody.appendChild(sec);
  }
}
function v47EventTrigger(typeId) {
  const ev = v47Guerrilla.trigger(typeId);
  const type = GUERRILLA_TYPES.find((t) => t.id === ev.typeId) || GUERRILLA_TYPES[0];
  toast(`게릴라 테스트 트리거 — ${type.name} (s ${Math.round(ev.s)} · lat ${ev.lat})`, 1.8);
  v47State.ev.builtId = null;   // force respawn next tick
  if (v47State.panels.event) v47RenderEventPanel();
  v47UpdateEventMenu();
  return ev;
}
function v47EventTriggerNear() {
  // deterministic near trigger: 130 m ahead on the road shoulder (dev/test convenience — still requires real driving to reach)
  const evT = v47Guerrilla.trigger('crate');
  const s = ((state.s + 130) % L + L) % L;
  if (v47Guerrilla.save.trigger) { v47Guerrilla.save.trigger.s = Math.round(s); v47Guerrilla.save.trigger.lat = +(state.lat >= 0 ? 3.8 : -3.8).toFixed(2); persist(); }
  v47Guerrilla.save.trigger = { ...v47Guerrilla.save.trigger, s: Math.round(s) };
  persist();
  v47State.ev.builtId = null;
  toast(`게릴라 테스트 트리거 — 보물상자 · 전방 130 m (s ${Math.round(s)})`, 1.8);
  if (v47State.panels.event) v47RenderEventPanel();
  return v47Guerrilla.save.trigger;
}

// ------------------------------------------------------------------ ③ home party
function v47PartyCanHostHere() {
  const it = state.interior, info = interiorInfo();
  return !!(state.appMode === 'interior' && it.kind === 'home' && it.owned && info && info.multiroom);
}
function v47PartyHostCtx() {
  const it = state.interior, info = interiorInfo(); const pid = it.propId; const prop = pid ? props.byId[pid] : null;
  return { homeId: pid || null, homeName: prop ? prop.name : (pid || '내 집'), owned: !!(it.kind === 'home' && it.owned), multiroom: !!(info && info.multiroom) };
}
function v47PartyOpen() {
  const c = v47PartyHostCtx();
  const r = v47Party.open(c);
  if (r.ok) { toast(`홈 파티 열기 — 초대 코드 ${save.v47.party.code} · ${v47Party.label()}`, 2.2); try { audio.chime(); } catch (e) { /* */ } v47State.party.appliedSig = ''; v47UpdatePartyMenu(); if (v47State.panels.party) v47RenderPartyPanel(); }
  else {
    const m = { already_open: '이미 파티가 열려 있습니다', not_owned: '내 소유의 집에서만 파티를 열 수 있습니다', not_multiroom: '5룸 멀티룸 집에서만 홈 파티를 열 수 있습니다', no_home: '집 안에서 열어 주세요' }[r.reason] || '파티를 열 수 없습니다';
    toast(m, 1.6);
  }
  return r;
}
function v47PartyClose() {
  const r = v47Party.close();
  if (r.ok) { toast('홈 파티 종료', 1.4); try { audio.click(360); if (state.radio !== 'off') setRadio('off'); } catch (e) { /* */ } v47State.party.appliedSig = ''; v47UpdatePartyMenu(); if (v47State.panels.party) v47RenderPartyPanel(); }
  return r;
}
function v47PartySetMood(id) { const r = v47Party.setMood(id); if (r.ok) { toast(`테라스 야경 조명 — ${r.def.name}`, 1.2); v47State.party.appliedSig = ''; if (v47State.panels.party) v47RenderPartyPanel(); } return r; }
function v47PartySetTv(on, ch) { const r = v47Party.setTv(on, ch); if (r.ok) { v47State.party.appliedSig = ''; if (v47State.panels.party) v47RenderPartyPanel(); } return r; }
function v47PartySetBgm(id) { const r = v47Party.setBgm(id); if (r.ok) { toast(`파티 BGM — ${r.def.name}`, 1.2); v47State.party.appliedSig = ''; if (v47State.panels.party) v47RenderPartyPanel(); } return r; }
function v47PartyKick(id) { const r = v47Party.kick(id); if (r.ok) { toast(`강퇴 — ${r.kicked}`, 1.4); v47State.party.appliedSig = ''; if (v47State.panels.party) v47RenderPartyPanel(); } return r; }
function v47PartyJoin(code) {
  const c = v47MpClient();
  const norm = (v47PartyCode ? v47PartyCode(code) : null);
  if (!c || !c.joined) { v47State.joinMsg = '온라인 멀티 서버에 연결되어야 코드로 참가할 수 있습니다'; v47State.joinErr = true; if (v47State.panels.party) v47RenderPartyPanel(); return { ok: false, reason: 'offline' }; }
  if (!norm) { v47State.joinMsg = '초대 코드는 6자리 영문/숫자입니다'; v47State.joinErr = true; if (v47State.panels.party) v47RenderPartyPanel(); return { ok: false, reason: 'bad_code' }; }
  const sent = c.sendPartyJoin(norm);
  v47State.joinMsg = sent ? `참가 요청 전송 — 코드 ${norm}` : '참가 요청 실패'; v47State.joinErr = !sent;
  if (sent) toast(`홈 파티 참가 요청 — ${norm}`, 1.5);
  if (v47State.panels.party) v47RenderPartyPanel();
  return { ok: !!sent, code: norm };
}
function v47UpdatePartyMenu() {
  if (elV47PartyMenuVal) elV47PartyMenuVal.textContent = save.v47.party.open ? v47Party.label() : '파티 없음';
}
function v47UpdatePartyHud() {
  if (!elV47PartyHud) return;
  const p = save.v47.party;
  const show = !!(p.open && state.appMode === 'interior' && state.interior.kind === 'home' && state.interior.owned);
  elV47PartyHud.classList.toggle('open', show);
  if (show && elV47PartyHudTxt) {
    const md = v47MoodById(p.mood), bg = v47BgmById(p.bgm);
    const txt = `${v47Party.label()} · ${p.code || '—'} · 게스트 ${p.guests.length} · 조명 ${md.name} · TV ${p.tvOn ? PARTY_TV_CHANNELS[p.tvCh] || '' : 'OFF'} · BGM ${bg.name} · 커피 ${p.coffee}`;
    if (elV47PartyHudTxt.textContent !== txt) elV47PartyHudTxt.textContent = txt;
  }
}
function v47BuildPartyKit(info) {
  const g = new THREE.Group(); g.name = 'v47PartyKit';
  const anchor = (info.lights && info.lights.key && info.lights.key.position) ? info.lights.key.position : new THREE.Vector3(0, 2.2, 0);
  const cx = anchor.x, cz = anchor.z, cy = 2.45;
  const barMat = new THREE.MeshBasicMaterial({ color: 0xff7a3c }); barMat.userData = { temp: 1 };
  for (let i = 0; i < 3; i += 1) { const bar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.05), barMat); bar.position.set(cx - 1.1 + i * 1.1, cy, cz - 0.5); bar.rotation.y = i * 0.6; bar.name = 'v47PartyBar'; g.add(bar); }
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xff7a3c, emissive: 0xff7a3c, emissiveIntensity: 1.25, metalness: 0.85, roughness: 0.2 }); ballMat.userData = { temp: 1 };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), ballMat); ball.position.set(cx, cy - 0.22, cz); ball.name = 'v47PartyBall'; g.add(ball);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff7a3c, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }); ringMat.userData = { temp: 1 };
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.75, 2.05, 48), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.set(cx, 0.045, cz); ring.name = 'v47PartyRing'; g.add(ring);
  const pl = new THREE.PointLight(0xff7a3c, 2.4, 12, 1.4); pl.position.set(cx, cy - 0.35, cz); pl.name = 'v47PartyLight'; g.add(pl);
  info.group.add(g);
  return g;
}
function v47ApplyPartyMood() {
  const info = interiorInfo(); if (!info || !info.lights) return;
  const mood = v47MoodById(save.v47.party.mood);
  if (!v47State.party.orig) v47State.party.orig = { key: info.lights.key ? info.lights.key.color.getHex() : null, fill: info.lights.fill ? info.lights.fill.color.getHex() : null, cove: info.lights.cove ? info.lights.cove.color.getHex() : null };
  if (info.lights.key) info.lights.key.color.setHex(mood.key);
  if (info.lights.fill) info.lights.fill.color.setHex(mood.fill);
  if (info.lights.cove) info.lights.cove.color.setHex(mood.cove);
  const kit = v47State.party.kit;
  if (kit) kit.traverse((o) => { if (o.isMesh && o.material && o.material.color) { o.material.color.setHex(mood.party); if (o.material.emissive) o.material.emissive.setHex(mood.party); } if (o.isPointLight) o.color.setHex(mood.party); });
  state.interior.lightPreset = 0; applyLightPreset();
  if (info.tv) { state.interior.tvOn = !!save.v47.party.tvOn; state.interior.tvCh = save.v47.party.tvCh; applyTvState(); }
}
function v47RemovePartyKit() {
  const kit = v47State.party.kit; if (kit) { v47DisposeGroup(kit); }
  v47State.party.kit = null; v47State.party.appliedSig = '';
  const info = interiorInfo();
  if (v47State.party.orig && info && info.lights) {
    const o = v47State.party.orig;
    if (info.lights.key && o.key != null) info.lights.key.color.setHex(o.key);
    if (info.lights.fill && o.fill != null) info.lights.fill.color.setHex(o.fill);
    if (info.lights.cove && o.cove != null) info.lights.cove.color.setHex(o.cove);
    try { applyLightPreset(); } catch (e) { /* */ }
  }
  v47State.party.orig = null;
}
function v47OnCloseInterior() { v47State.party.kit = null; v47State.party.appliedSig = ''; v47State.party.orig = null; if (elV47PartyHud) elV47PartyHud.classList.remove('open'); }
function v47InteriorStep(dt) {
  const it = state.interior, info = interiorInfo();
  if (!info || it.kind !== 'home' || !it.owned || !info.multiroom) { if (elV47PartyHud) elV47PartyHud.classList.remove('open'); return; }
  const p = save.v47.party;
  if (!p.open) { if (v47State.party.kit) v47RemovePartyKit(); if (elV47PartyHud) elV47PartyHud.classList.remove('open'); return; }
  if (!v47State.party.kit) { v47State.party.orig = null; v47State.party.appliedSig = ''; v47State.party.kit = v47BuildPartyKit(info); }
  const sig = [p.mood, p.tvOn ? 1 : 0, p.tvCh, p.bgm, p.coffee, p.guests.length, p.code].join('|');
  if (sig !== v47State.party.appliedSig) {
    v47State.party.appliedSig = sig;
    v47ApplyPartyMood();
    const bg = v47BgmById(p.bgm); if (state.radio !== bg.radio) { try { setRadio(bg.radio); } catch (e) { /* */ } }
    if (v47State.panels.party) v47RenderPartyPanel();
  }
  v47UpdatePartyHud();
}
function v47RenderPartyPanel() {
  if (!elV47PartyBody) return;
  v46Clear(elV47PartyBody);
  const s = v47Party.snapshot();
  if (elV47PartyNote) { elV47PartyNote.textContent = s.label; elV47PartyNote.dataset.state = s.open ? 'ok' : 'off'; }
  const canHost = v47PartyCanHostHere();
  { const sec = v44Sec('홈 파티', `${s.open ? `${s.label} · 초대 코드 ${s.code}` : '파티 없음'} · 내 집(5룸 멀티룸) 필요`);
    const kv = v46El('div', 'v4-kv');
    v44Kv(kv, '모드', s.open ? (s.mode === 'online' ? '온라인 홈 파티 — 같은 방 실제 플레이어와 초대 코드 · 상태 동기화' : '로컬 홈 파티 — 오프라인 (가짜 게스트 없음)') : (v47MpOnline() ? '온라인 접속됨 — 파티를 열면 온라인 홈 파티' : '오프라인 — 파티를 열면 로컬 홈 파티'), s.mode === 'online' ? 'ok' : '');
    if (s.open) {
      v44Kv(kv, '집', `${s.homeName || '—'} (${s.homeId || '—'})`);
      v44Kv(kv, '초대 코드', s.code, 'ok');
      v44Kv(kv, '호스트', `${s.hostId === s.selfId || s.hostId === 'me' ? '나' : (s.hostName || '—')} · 게스트 ${s.guests.length}/${PARTY_RULES.MAX_GUESTS}`);
      v44Kv(kv, '상태', `조명 ${s.moodDef.name} · TV ${s.tvOn ? s.tvName : 'OFF'} · BGM ${s.bgmDef.name} · 커피 ${s.coffee}잔`);
    } else {
      v44Kv(kv, '내 위치', canHost ? `내 집 안 (${(v47PartyHostCtx().homeName)}) — 파티를 열 수 있습니다` : '내 소유 5룸 멀티룸 집 실내에서 파티를 열 수 있습니다', canHost ? 'ok' : 'warn');
      v44Kv(kv, '누적', `연 파티 ${s.opened} · 닫음 ${s.closed} · 참가 ${s.joined} · 강퇴 ${s.kicked}`);
    }
    sec.appendChild(kv);
    const row = v46El('div', 'v4-row');
    if (!s.open) row.appendChild(v45Btn('홈 파티 열기', 'v4-btn', () => v47PartyOpen(), 'v47PartyOpenBtn'));
    else row.appendChild(v45Btn('홈 파티 닫기', 'v4-btn', () => v47PartyClose(), 'v47PartyCloseBtn'));
    sec.appendChild(row);
    if (s.open) {
      const share = v46El('div', 'v4-row');
      share.appendChild(v45Btn('초대 문구 복사', 'v4-chip', () => { const txt = v47Party.inviteText(); try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(() => toast('초대 문구를 복사했습니다', 1.3), () => toast(txt, 2.5)); } else toast(txt, 2.5); } catch (e) { toast(txt, 2.5); } return txt; }, 'v47PartyCopyBtn'));
      share.appendChild(v46El('span', 'v47-tag on', `${s.code}`));
      sec.appendChild(share);
      sec.appendChild(v46El('div', 'c-desc', v47Party.inviteText()));
    }
    elV47PartyBody.appendChild(sec); }
  if (s.open) {
    { const sec = v44Sec('테라스 야경 조명 무드', '3종 — 실제 실내 조명 색 · 파티 키트 색이 바뀝니다');
      const row = v46El('div', 'v4-row');
      for (const m of s.moods) {
        const b = v45Btn(m.name, 'v4-chip' + (s.mood === m.id ? ' on' : ''), () => v47PartySetMood(m.id), 'v47Mood_' + m.id);
        const dot = v46El('span', 'v47-mood-dot'); dot.style.background = m.css; b.insertBefore(dot, b.firstChild);
        row.appendChild(b);
      }
      sec.appendChild(row); sec.appendChild(v46El('div', 'c-desc', `${s.moodDef.desc} · ${v47State.party.kit ? '3D 파티 조명 적용 중' : '실내에서 3D 조명으로 적용됩니다'}`));
      elV47PartyBody.appendChild(sec); }
    { const sec = v44Sec('TV 채널', `현재 ${s.tvOn ? s.tvName : 'OFF'}`);
      const row = v46El('div', 'v4-row');
      row.appendChild(v45Btn(s.tvOn ? 'TV 끄기' : 'TV 켜기', 'v4-chip' + (s.tvOn ? ' on' : ''), () => v47PartySetTv(!s.tvOn, s.tvCh), 'v47TvToggle'));
      for (let i = 0; i < s.tvChannels.length; i += 1) row.appendChild(v45Btn(s.tvChannels[i], 'v4-chip' + (s.tvOn && s.tvCh === i ? ' on' : ''), () => v47PartySetTv(true, i), 'v47TvCh_' + i));
      sec.appendChild(row); elV47PartyBody.appendChild(sec); }
    { const sec = v44Sec('파티 BGM', `현재 ${s.bgmDef.name} — 라디오로 실제 재생`);
      const row = v46El('div', 'v4-row');
      for (const b of s.bgms) row.appendChild(v45Btn(b.name, 'v4-chip' + (s.bgm === b.id ? ' on' : ''), () => v47PartySetBgm(b.id), 'v47Bgm_' + b.id));
      sec.appendChild(row); elV47PartyBody.appendChild(sec); }
    { const sec = v44Sec('게스트 · 커피머신', `게스트 ${s.guests.length}명 · 커피 ${s.coffee}잔`);
      if (!s.guests.length) sec.appendChild(v46El('div', 'c-desc', s.mode === 'online' ? '아직 참가한 게스트가 없습니다 — 초대 코드를 공유하세요 (실제 플레이어만 표시).' : '로컬 홈 파티 — 게스트는 온라인 실제 플레이어만 표시됩니다 (가짜 게스트 없음).'));
      for (const g of s.guests) {
        const row = v46El('div', 'v4-row');
        row.appendChild(v46El('span', 'v47-tag on', g.name));
        row.appendChild(v45Btn('강퇴', 'v4-chip', () => v47PartyKick(g.id), 'v47Kick_' + g.id));
        sec.appendChild(row);
      }
      sec.appendChild(v46El('div', 'c-desc', `커피머신: 집 안 커피머신(E)을 쓰면 파티 커피 잔 수가 늘고 모두에게 동기화됩니다. 현재 ${s.coffee}잔.`));
      elV47PartyBody.appendChild(sec); }
  }
  if (v47MpOnline()) {
    const sec = v44Sec('초대 코드로 참가', '온라인 실제 플레이어의 파티에 코드로 참가 (party_join)');
    const inp = v46El('input', null, null); inp.id = 'v47PartyJoinInput'; inp.maxLength = 6; inp.placeholder = '초대 코드 6자리'; inp.value = v47State.joinCode || ''; inp.spellcheck = false; inp.autocomplete = 'off';
    inp.addEventListener('input', () => { v47State.joinCode = inp.value.toUpperCase(); });
    inp.addEventListener('pointerdown', (e) => e.stopPropagation());
    sec.appendChild(inp);
    const row = v46El('div', 'v4-row');
    row.appendChild(v45Btn('코드로 참가', 'v4-btn', () => v47PartyJoin(v47State.joinCode), 'v47PartyJoinBtn'));
    if (v47State.joinMsg) row.appendChild(v46El('span', 'v47-tag ' + (v47State.joinErr ? 'warn' : 'ok'), v47State.joinMsg));
    sec.appendChild(row); elV47PartyBody.appendChild(sec);
  }
}

// ------------------------------------------------------------------ online protocol hooks (real players only)
function v47OnPlateList(msg) { try { v47Plate.applyServerList(msg && msg.listings ? msg.listings : []); } catch (e) { /* */ } if (v47State.panels.plate) v47RenderPlatePanel(); v47UpdatePlateMenu(); }
function v47OnPlateBid(msg) {
  const r = v47Plate.applyServerBid(msg);
  if (r && r.ok) {
    const last = v47Plate.save.last;
    if (last && last.type === 'online_bid_me') toast(`입찰 성공 — ${fmtNum(last.amount)}코인 · 다음 최소 ${fmtNum(last.min)}코인`, 1.5);
    else if (last && last.type === 'outbid') toast(`다른 입찰자에게 밀렸습니다 — ${fmtNum(last.amount)}코인 (${last.by})`, 1.6);
  }
  if (v47State.panels.plate) v47RenderPlatePanel();
}
function v47OnPlateSold(msg) {
  const r = v47Plate.applyServerSold(msg || {});
  const last = v47Plate.save.last;
  if (last && last.type === 'won_online') { garage.plate = (v47Plate.equippedDef() || {}).text || garage.plate; saveGarage(); try { syncGarageUI(); } catch (e) { /* */ } toast(`온라인 낙찰 — ${last.text} · ${fmtNum(last.price)}코인 · 장착 완료`, 2.0); try { audio.chime(); } catch (e) { /* */ } }
  else if (last && last.type === 'sold_online') toast(`내 번호판 판매 — ${last.text} · +${fmtNum(last.price)}코인 (${last.buyerName})`, 2.0);
  else if (last && last.type === 'failed_funds') toast('낙찰했지만 코인이 부족해 번호판을 받지 못했습니다', 1.8);
  v47AfterPlateChange();
  return r;
}
function v47OnPlateExpired(msg) { v47Plate.applyServerExpired(msg || {}); if (v47State.panels.plate) v47RenderPlatePanel(); }
function v47OnPartyList(msg) { /* room party list snapshot — informational */ }
function v47OnPartyOpen(msg) { if (msg && msg.hostId !== v47MpSelfId()) v47Party.applyServerOpen(msg); }
function v47OnPartyState(msg) {
  if (!msg) return;
  const me = v47MpSelfId();
  const patch = { ...msg, open: true };
  if (msg.hostId === me) { v47Party.applyServerState(patch); }
  else {
    v47Party.applyServerState(patch);
    save.v47.party.mode = 'online'; save.v47.party.open = true;
    if (msg.joinedId === me) { v47Party.save.joined += 0; toast(`홈 파티 참가 — ${msg.hostName || '호스트'}의 「${msg.homeName || '집'}」 (코드 ${msg.code})`, 1.8); }
  }
  v47State.party.appliedSig = '';
  if (v47State.panels.party) v47RenderPartyPanel();
  v47UpdatePartyMenu();
}
function v47OnPartyClosed(msg) { v47Party.applyServerClosed(msg || {}); v47State.party.appliedSig = ''; if (v47State.panels.party) v47RenderPartyPanel(); v47UpdatePartyMenu(); }

// =====================================================================================
// V4.8 — 하이엔드 자산 · 럭셔리 소비
//   ① 상업 빌딩 4곳(카페·편의점·세차 체인·호텔) 인수/매각 + 60초 주기 매출 패시브 수익   src/luxury_assets.js
//   ② 해안 선착장 요트 — 승선 · 데크 투어 · 수상 조종(속도·조향·좌초 경계)
//   ③ 도심 외곽 헬리패드 + 헬리콥터 — 로터 스풀업 · 실제 이착륙 · 상승/하강 · 선회 · 전진 비행
//   ④ 한정판 슈퍼카 3종 × 시리얼 #001~#100 — 시리얼 지정 구매 · 경매(입찰/즉시구매) · 3D/HUD 시리얼 배지 · 차고 편입
//   ⑤ 억만장자 리더보드 + SILVER → GOLD → BLACK 멤버십 카드 (로컬 정직 표기 / 온라인 asset_report·asset_board)
// =====================================================================================
const elV48AssetPanel = $('v48AssetPanel'), elV48AssetBody = $('v48AssetBody'), elV48AssetNote = $('v48AssetNote'), elV48AssetClose = $('v48AssetClose'), elV48AssetMenuVal = $('v48AssetMenuVal');
const elV48BoardPanel = $('v48BoardPanel'), elV48BoardBody = $('v48BoardBody'), elV48BoardNote = $('v48BoardNote'), elV48BoardClose = $('v48BoardClose'), elV48BoardMenuVal = $('v48BoardMenuVal');
const elV48Prompt = $('v48Prompt'), elV48PromptTxt = $('v48PromptTxt');
const elV48CruiseHud = $('v48CruiseHud'), elV48CruiseSpd = $('v48CruiseSpd'), elV48CruiseInfo = $('v48CruiseInfo'), elV48CruiseMode = $('v48CruiseMode');
const elV48CruiseTour = $('v48CruiseTour'), elV48CruiseHelm = $('v48CruiseHelm'), elV48CruiseExit = $('v48CruiseExit');
const elV48HeliHud = $('v48HeliHud'), elV48HeliAlt = $('v48HeliAlt'), elV48HeliSpd = $('v48HeliSpd'), elV48HeliRotor = $('v48HeliRotor'), elV48HeliInfo = $('v48HeliInfo');
const elV48HeliExit = $('v48HeliExit'), elV48HeliUp = $('v48HeliUp'), elV48HeliDown = $('v48HeliDown'), elV48HeliFwd = $('v48HeliFwd'), elV48HeliBack = $('v48HeliBack'), elV48HeliLeft = $('v48HeliLeft'), elV48HeliRight = $('v48HeliRight');
const elV48SerialHud = $('v48SerialHud'), elV48SerialHudName = $('v48SerialHudName'), elV48SerialHudNo = $('v48SerialHudNo'), elV48SerialHudTier = $('v48SerialHudTier');

function v48MpClient() { try { return (mpUI && mpUI.state().status === 'online') ? mpUI.client : null; } catch (e) { return null; } }
function v48MpOnline() { if (v48State.simOnline && v48State.simOnline.on) return true; try { const c = v48MpClient(); return !!(c && c.joined); } catch (e) { return false; } }
function v48MpSelfId() { if (v48State.simOnline && v48State.simOnline.on) return v48State.simOnline.selfId || 'me'; try { return (mpUI && mpUI.state().selfId) || 'me'; } catch (e) { return 'me'; } }
function v48MpName() { if (v48State.simOnline && v48State.simOnline.on) return v48State.simOnline.name || '나'; try { return (mpUI && mpUI.state().name) || '나'; } catch (e) { return '나'; } }
function v48CarValue() { let sum = 0; for (const id of (save.ownedCars || [])) { const p = priceOfCar(id); sum += (p && Number.isFinite(p.coins) ? p.coins : 0); } return sum; }
function v48PropertyValue() { let sum = 0; for (const id of (save.ownedProperties || [])) { const p = props.byId[id]; if (p && Number.isFinite(p.price)) sum += p.price; } return sum; }
function v48BuildingById(id) { try { return (world.v48Slots || []).find((c) => c.id === id) || null; } catch (e) { return null; } }

const v48 = createLuxurySystem({
  save, now: () => Date.now(), persist: () => persist(),
  getSelfId: () => v48MpSelfId(), getSelfName: () => v48MpName(), isOnline: () => v48MpOnline(),
  getExtraAssets: () => ({ carValue: v48CarValue(), propertyValue: v48PropertyValue(), v49: v49AssetsForV48() }),
  onSend: (t, p) => { if (v48State.simOnline && v48State.simOnline.on) { v48State.simOnline.sent.push({ t, ...p }); return true; } const c = v48MpClient(); if (!c || !c.joined) return false; try { if (t === 'asset_report') return !!c.sendAssetReport(p); } catch (e) { /* */ } return false; },
});

const v48State = {
  panels: { asset: false, board: false },
  lastCarId: null, badge: null, badgeKey: '',
  limitedActive: null, serialInput: {},
  prompt: null,
  cruise: { active: false, mode: 'deck', s: YACHT_DEF.berth.s, lat: YACHT_DEF.berth.lat, hdg: 0, speed: 0, t: 0, camT: 0, seconds: 0, dist: 0, topKmh: 0, sessionOpen: false, camInit: false },
  heli: { active: false, s: 0, lat: 0, alt: 0, yaw: 0, vspd: 0, fwd: 0, rotor: 0, seconds: 0, maxAlt: 0, topKmh: 0, landings: 0, airborne: false, camInit: false, keys: { up: false, down: false, fwd: false, back: false, left: false, right: false } },
  tickT: 0, animT: 0, limGaragePaint: null, groups: { yacht: null, marina: null, helipad: null, heli: null }, simOnline: { on: false, selfId: 'me', name: '나', sent: [] },
  frames: { y: {}, h: {} },
};
const v48FrameM = {};   // dedicated track-sample scratch frame (never clobbers the car's `frame`)

// ------------------------------------------------------------------ 3D: marina dressing + yacht (no external assets — procedural geometry)
function v48CanvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function v48BuildMarina() {
  const M = YACHT_DEF.marina;
  const f = mainTrack.sample(M.s, {});
  const g = new THREE.Group(); g.name = 'v48Marina'; g.position.set(f.px, 0, f.pz); g.rotation.y = f.yaw;
  const std = (color, rough = 0.7, metal = 0.1, emissive = 0, emI = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive, emissiveIntensity: emI });
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 14), sph = new THREE.SphereGeometry(0.5, 10, 8);
  const add = (mat, x, y, z, sx, sy, sz, geo, name) => { const m = new THREE.Mesh(geo || box, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); if (name) m.name = name; g.add(m); return m; };
  const deckTop = M.deckTopY, side = M.side;
  const wood = std(0x7a5a3a, 0.86, 0.02), teak = std(0x9a7a52, 0.8, 0.02), steel = std(0xb9c0c8, 0.3, 0.85), navy = std(0x14243a, 0.6, 0.2), white = std(0xe9edf2, 0.5, 0.1), glow = std(0xffe0a8, 0.6, 0.1, 0xffd28a, 2.0), cyan = std(0x2ad0e8, 0.5, 0.2, 0x2ad0e8, 1.6);
  // marina entrance arch at the pier head (road side, lat 10.6)
  for (const dz of [-5.6, 5.6]) add(steel, side * 10.6, 3.2, dz, 0.28, 6.4, 0.28, cyl, 'v48MarinaPost');
  add(navy, side * 10.6, 6.5, 0, 0.42, 0.5, 12.0, box, 'v48MarinaBeam');
  const signTex = v48CanvasTex(512, 96, (x, w, h) => {
    x.fillStyle = '#0d1218'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#C8A96A'; x.lineWidth = 4; x.strokeRect(4, 4, w - 8, h - 8);
    x.fillStyle = '#E8D9B0'; x.font = '700 44px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('선셋 마리나 · SUNSET MARINA', w / 2, h / 2 + 2);
  });
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.7, roughness: 0.5 });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 1.9), signMat); sign.position.set(side * 10.38, 6.55, 0); sign.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; sign.name = 'v48MarinaSign'; g.add(sign);
  // mooring bollards along the pier head edge (lat 52~56) + lantern string posts
  for (let i = 0; i < 5; i++) {
    const lat = 50.5 + i * 1.6;
    add(steel, side * lat, deckTop + 0.28, 9.5, 0.34, 0.56, 0.34, cyl, 'v48Bollard');
    add(steel, side * lat, deckTop + 0.28, -9.5, 0.34, 0.56, 0.34, cyl, 'v48Bollard');
  }
  for (let i = 0; i < 6; i++) {
    const lat = 16 + i * 7.2;
    for (const dz of [-11.5, 11.5]) {
      add(navy, side * lat, deckTop + 1.6, dz, 0.12, 3.2, 0.12, cyl, 'v48LampPost');
      add(glow, side * lat, deckTop + 3.28, dz, 0.32, 0.32, 0.32, sph, 'v48LampBulb');
    }
  }
  // marina kiosk (small ticket booth at the pier root, lat 15.5)
  add(white, side * 15.0, deckTop + 1.35, -6.5, 3.0, 2.7, 4.2, box, 'v48Kiosk');
  add(navy, side * 15.0, deckTop + 2.82, -6.5, 3.5, 0.24, 4.8, box, 'v48KioskRoof');
  add(glow, side * 13.46, deckTop + 1.65, -6.5, 0.08, 1.1, 2.6, box, 'v48KioskWindow');
  add(cyan, side * 15.0, deckTop + 3.05, -6.5, 3.56, 0.1, 4.86, box, 'v48KioskLed');
  // fuel dock pump
  add(navy, side * 30, deckTop + 1.1, -10.2, 1.6, 2.2, 1.0, box, 'v48FuelDock');
  add(cyan, side * 30, deckTop + 2.26, -10.2, 1.7, 0.12, 1.1, box, 'v48FuelDockLed');
  worldContent.add(g);
  v48State.groups.marina = g;
  return g;
}
// V4.9 eye-review polish: the 62 ft yacht hull is now a real curved hull (26 stations · rounded bow · flared sides ·
// rising keel) instead of stacked boxes, with a boot stripe, chrome rub rail, a thick teak swim platform braced to the
// transom + a stern ladder — no more floating plank / boxy silhouette in the sunset marina shot.
function v48YachtHullProfile(LEN, B) {
  const N = 26, zStern = LEN * 0.52, zBow = -LEN * 0.60;
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const st = [];
  for (let i = 0; i < N; i += 1) {
    const t = i / (N - 1);
    const z = zStern + (zBow - zStern) * t;
    let f;
    if (t < 0.46) f = 0.90 + 0.10 * Math.sin((t / 0.46) * Math.PI * 0.5);
    else { const u = (t - 0.46) / 0.54; f = Math.sqrt(Math.max(0.015, 1 - u * u * 0.985)); }
    const w = (B / 2) * f;
    const yDeck = 1.50 + 0.66 * ss(0.52, 1, t);
    const keelY = -0.95 + 0.88 * Math.pow(t, 2.3);
    const yChine = keelY + 0.40;
    const ySide = yChine + (yDeck - yChine) * 0.46;
    st.push({ t, z, w, yDeck, keelY, yChine, ySide });
  }
  return { st, zStern, zBow };
}
function v48HullWidthAtFrac(s0, f) { return f < 0.46 ? s0.w * (0.84 + 0.16 * (f / 0.46)) : s0.w * (1.0 - 0.045 * ((f - 0.46) / 0.54)); }
function v48BuildHullGeometry(LEN, B) {
  const P = v48YachtHullProfile(LEN, B), st = P.st, N = st.length, cols = 7;
  const pos = [], uv = [], idx = [];
  const push = (x, y, z, u, v) => { pos.push(x, y, z); uv.push(u, v); return pos.length / 3 - 1; };
  const rows = [];
  for (let i = 0; i < N; i += 1) {
    const s0 = st[i], row = [], u = i / (N - 1);
    row.push(push(0, s0.keelY, s0.z, u, 0));
    row.push(push(s0.w * 0.84, s0.yChine, s0.z, u, 0.2));
    row.push(push(s0.w * 1.0, s0.ySide, s0.z, u, 0.55));
    row.push(push(s0.w * 0.955, s0.yDeck, s0.z, u, 1.0));
    row.push(push(-s0.w * 0.955, s0.yDeck, s0.z, u, 1.0));
    row.push(push(-s0.w * 1.0, s0.ySide, s0.z, u, 0.55));
    row.push(push(-s0.w * 0.84, s0.yChine, s0.z, u, 0.2));
    rows.push(row);
  }
  const quad = (a, b, c, d) => { idx.push(a, b, d, b, c, d); };
  for (let i = 0; i < N - 1; i += 1) for (const [a, b] of [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [6, 0]]) quad(rows[i][a], rows[i][b], rows[i + 1][b], rows[i + 1][a]);
  for (let k = 1; k < cols - 1; k += 1) { idx.push(rows[0][k], rows[0][k + 1], rows[0][0]); idx.push(rows[N - 1][k], rows[N - 1][0], rows[N - 1][k + 1]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return { geo: g, profile: P };
}
function v48DeckRibbon(P) {
  const st = P.st, N = st.length, pos = [], uv = [], idx = [];
  for (let i = 0; i < N; i += 1) {
    const s0 = st[i]; const u = i / (N - 1);
    pos.push(s0.w * 0.955, s0.yDeck + 0.012, s0.z); uv.push(u, 0);
    pos.push(-s0.w * 0.955, s0.yDeck + 0.012, s0.z); uv.push(u, 1);
  }
  for (let i = 0; i < N - 1; i += 1) { const a = i * 2, b = a + 2; idx.push(a, a + 1, b + 1, a, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function v48HullBandGeometry(P, fracLo, fracHi, outK = 0.014) {
  const st = P.st, N = st.length, pos = [], uv = [], idx = [];
  for (let i = 0; i < N; i += 1) {
    const s0 = st[i], u = i / (N - 1);
    const yLo = s0.yChine + (s0.yDeck - s0.yChine) * fracLo, yHi = s0.yChine + (s0.yDeck - s0.yChine) * fracHi;
    const wLo = v48HullWidthAtFrac(s0, fracLo) + outK, wHi = v48HullWidthAtFrac(s0, fracHi) + outK;
    pos.push(wLo, yLo, s0.z); uv.push(u, 0); pos.push(wHi, yHi, s0.z); uv.push(u, 1);
    pos.push(-wLo, yLo, s0.z); uv.push(u, 0); pos.push(-wHi, yHi, s0.z); uv.push(u, 1);
  }
  for (let i = 0; i < N - 1; i += 1) {
    const a = i * 4, b = (i + 1) * 4;
    idx.push(a, a + 1, b + 1, a, b + 1, b);
    idx.push(a + 2, b + 3, a + 3, a + 2, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function v48BuildYacht() {
  const g = new THREE.Group(); g.name = 'v48Yacht';
  const std = (color, rough = 0.5, metal = 0.2, emissive = 0, emI = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive, emissiveIntensity: emI });
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 16), sph = new THREE.SphereGeometry(0.5, 12, 10);
  const hullM = new THREE.MeshStandardMaterial({ color: 0xf1f3f6, roughness: 0.26, metalness: 0.28, side: THREE.DoubleSide });
  const stripeM = std(0x12263e, 0.32, 0.45), bottomM = std(0x0d1a2a, 0.6, 0.2, 0, 0);
  const bootM = new THREE.MeshStandardMaterial({ color: 0x0e2238, roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide });
  const chromeBandM = new THREE.MeshStandardMaterial({ color: 0xcfd4da, roughness: 0.18, metalness: 0.9, side: THREE.DoubleSide });
  const teakM = std(0xa07c52, 0.82, 0.02), glassM = std(0x0a1826, 0.06, 0.85, 0x1f4a6a, 0.55), chromeM = std(0xcfd4da, 0.16, 0.95);
  const add = (mat, x, y, z, sx, sy, sz, geo, name) => { const m = new THREE.Mesh(geo || box, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); if (name) m.name = name; g.add(m); return m; };
  const LEN = YACHT_DEF.len, B = YACHT_DEF.beam;
  // ---- curved hull (v48Hull) + teak deck ribbon (v48Deck) + boot stripe + chrome rub rail
  const hullData = v48BuildHullGeometry(LEN, B);
  const hullMesh = new THREE.Mesh(hullData.geo, hullM); hullMesh.name = 'v48Hull'; g.add(hullMesh);
  const P = hullData.profile;
  const deckRibbon = new THREE.Mesh(v48DeckRibbon(P), teakM); deckRibbon.name = 'v48Deck'; g.add(deckRibbon);
  const boot = new THREE.Mesh(v48HullBandGeometry(P, 0.02, 0.2, 0.012), bootM); boot.name = 'v48HullBootStripe'; g.add(boot);
  const railBand = new THREE.Mesh(v48HullBandGeometry(P, 0.48, 0.54, 0.02), chromeBandM); railBand.name = 'v48RubRail'; g.add(railBand);
  const sheerBand = new THREE.Mesh(v48HullBandGeometry(P, 0.955, 1.0, 0.016), stripeM); sheerBand.name = 'v48Stripe'; g.add(sheerBand);
  // hull side windows (portholes) follow the real hull width at their z station
  const st = P.st;
  const hullAtZ = (z) => { let best = st[0]; for (const s0 of st) if (Math.abs(s0.z - z) < Math.abs(best.z - z)) best = s0; return best; };
  for (const pz of [-3.2, -0.4, 2.4, 5.2]) { const s0 = hullAtZ(pz); const wy = s0.yChine + (s0.yDeck - s0.yChine) * 0.52; const ww = v48HullWidthAtFrac(s0, 0.52) + 0.03; for (const sg of [-1, 1]) add(std(0x9fe0ff, 0.3, 0.2, 0x9fe0ff, 1.3), sg * ww, wy, pz, 0.05, 0.26, 0.72, box, 'v48Porthole'); }
  // ---- superstructure: saloon + glass band + roof
  add(hullM, 0, 2.6, 2.2, B - 1.0, 2.1, LEN * 0.40, box, 'v48Saloon');
  add(glassM, 0, 2.85, 2.2, B - 0.82, 0.95, LEN * 0.40 + 0.06, box, 'v48SaloonGlass');
  add(teakM, 0, 3.72, 2.4, B - 0.9, 0.16, LEN * 0.44, box, 'v48FlyDeck');
  // flybridge console + hard top + radar arch + dome + antenna mast
  add(hullM, 0, 4.25, 3.6, B - 2.2, 0.9, 4.2, box, 'v48FlyConsole');
  add(glassM, 0, 4.45, 3.6, B - 2.05, 0.42, 4.3, box, 'v48FlyGlass');
  add(teakM, 0, 5.9, 3.2, B - 1.4, 0.18, 6.4, box, 'v48HardTop');
  for (const dx of [-1.55, 1.55]) for (const dz of [0.4, 5.9]) add(chromeM, dx, 4.85, dz, 0.14, 2.0, 0.14, cyl, 'v48HardTopPost');
  for (const dx of [-1.2, 1.2]) { const a = add(chromeM, dx, 6.75, 6.2, 0.16, 1.7, 0.16, cyl, 'v48RadarLeg'); a.rotation.x = 0.35; }
  add(chromeM, 0, 7.55, 6.45, 3.0, 0.18, 0.3, box, 'v48RadarArch');
  add(new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.4, metalness: 0.3 }), 0, 7.95, 6.45, 0.85, 0.5, 0.85, sph, 'v48RadarDome');
  add(chromeM, 0, 8.7, 6.45, 0.08, 1.6, 0.08, cyl, 'v48Mast');
  add(std(0xff5a4a, 0.5, 0.1, 0xff5a4a, 2.2), 0, 9.55, 6.45, 0.18, 0.18, 0.18, sph, 'v48MastLight');
  // ---- bow rails follow the rising sheer line of the real bow
  for (let i = 0; i < 9; i += 1) {
    const s0 = st[Math.min(st.length - 1, Math.round((0.60 + i / 8 * 0.38) * (st.length - 1)))];
    const w = s0.w * 0.88;
    for (const sg of [-1, 1]) add(chromeM, sg * w, s0.yDeck + 0.52, s0.z, 0.06, 1.04, 0.06, cyl, 'v48RailPost');
    if (i > 0) {
      const sp = st[Math.min(st.length - 1, Math.round((0.60 + (i - 1) / 8 * 0.38) * (st.length - 1)))];
      const wp = sp.w * 0.88;
      for (const sg of [-1, 1]) { const r = add(chromeM, sg * (w + wp) / 2, s0.yDeck + 1.04, (s0.z + sp.z) / 2, 0.055, 0.055, Math.abs(s0.z - sp.z) + 0.04, box, 'v48Rail'); r.rotation.x = Math.atan2(sp.yDeck - s0.yDeck, Math.abs(sp.z - s0.z)) * Math.sign(s0.z - sp.z); }
    }
  }
  // ---- stern swim platform: thick teak slab flush to the transom, braced to the hull, with a stainless ladder
  const zS = P.zStern;
  add(teakM, 0, 0.62, zS + 1.15, B - 0.8, 0.26, 2.5, box, 'v48SwimPlatform');
  add(hullM, 0, 0.48, zS + 1.15, B - 0.95, 0.16, 2.34, box, 'v48SwimPlatformBase');
  for (let i = 0; i < 10; i += 1) add(std(0x8a6642, 0.85, 0.02), -((B - 1.1) / 2) + i * ((B - 1.1) / 9), 0.755, zS + 1.15, 0.07, 0.025, 2.44, box, 'v48SwimPlank');
  for (const sg of [-1, 1]) {
    add(chromeM, sg * (B / 2 - 0.5), 0.5, zS - 0.1, 0.16, 0.5, 0.3, box, 'v48SwimBracket');
    const strut = add(chromeM, sg * (B / 2 - 0.7), -0.12, zS + 0.72, 0.1, 0.1, 1.55, cyl, 'v48SwimStrut'); strut.rotation.x = Math.PI / 2 - 0.52;
  }
  for (const sg of [-1, 1]) add(chromeM, 0.9 + sg * 0.24, 0.95, zS + 2.12, 0.05, 0.62, 0.05, cyl, 'v48SwimLadderRail');
  for (let i = 0; i < 3; i += 1) add(chromeM, 0.9, 0.74 + i * 0.18, zS + 2.12, 0.5, 0.045, 0.045, cyl, 'v48SwimLadderRung');
  // stern name plate + nav lights
  const nameTex = v48CanvasTex(512, 96, (x, w, h) => { x.fillStyle = '#0d1a2a'; x.fillRect(0, 0, w, h); x.fillStyle = '#E8D9B0'; x.font = '800 54px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('SUNSET 62', w / 2, h / 2 + 2); });
  const nameMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.8), new THREE.MeshStandardMaterial({ map: nameTex, roughness: 0.5, metalness: 0.3, emissive: 0xffffff, emissiveMap: nameTex, emissiveIntensity: 0.25 }));
  nameMesh.position.set(0, 1.12, zS + 0.06); nameMesh.name = 'v48YachtName'; g.add(nameMesh);
  add(std(0xff3a3a, 0.4, 0.1, 0xff3a3a, 2.6), -B * 0.32, 1.9, -LEN * 0.30, 0.16, 0.16, 0.16, sph, 'v48NavRed');
  add(std(0x2aff8a, 0.4, 0.1, 0x2aff8a, 2.6), B * 0.32, 1.9, -LEN * 0.30, 0.16, 0.16, 0.16, sph, 'v48NavGreen');
  add(std(0xfff0c8, 0.4, 0.1, 0xfff0c8, 2.2), 0, 6.0, LEN * 0.40, 1.6, 0.08, 0.08, box, 'v48SternLight');
  // wake (transparent plane behind the stern — visible only while moving)
  const wakeMat = new THREE.MeshBasicMaterial({ color: 0xdfeef6, transparent: true, opacity: 0.0, depthWrite: false });
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 14), wakeMat); wake.rotation.x = -Math.PI / 2; wake.position.set(0, 0.2, zS + 8.4); wake.name = 'v48Wake'; g.add(wake);
  g.userData.wakeMat = wakeMat;
  worldContent.add(g);
  v48State.groups.yacht = g;
  return g;
}

// ------------------------------------------------------------------ 3D: helipad + helicopter
function v48BuildHelipad() {
  const hp = v48Place.helipad;
  if (!hp) return null;
  const f = mainTrack.sample(hp.s, {});
  const g = new THREE.Group(); g.name = 'v48Helipad'; g.position.set(f.px, 0.15, f.pz); g.rotation.y = f.yaw;
  const std = (color, rough = 0.7, metal = 0.1, emissive = 0, emI = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive, emissiveIntensity: emI });
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 36), sph = new THREE.SphereGeometry(0.5, 10, 8);
  const add = (mat, x, y, z, sx, sy, sz, geo, name) => { const m = new THREE.Mesh(geo || box, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); if (name) m.name = name; g.add(m); return m; };
  const cx = hp.side * (Math.abs(hp.latFront) + hp.depth / 2);     // local lateral centre of the pad (lat 27)
  const R = HELI_DEF.padRadius;
  // concrete apron + asphalt pad + elevation lip
  add(std(0x3a3f46, 0.9, 0.05), cx, -0.02, 0, 24, 0.2, 24, box, 'v48PadApron');
  add(std(0x20252b, 0.82, 0.08), cx, 0.1, 0, R * 2 + 0.6, 0.14, R * 2 + 0.6, cyl, 'v48PadCyl');
  // 'H' pad marking (canvas decal)
  const padTex = v48CanvasTex(1024, 1024, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    const c = w / 2;
    x.strokeStyle = '#F2C230'; x.lineWidth = 26; x.beginPath(); x.arc(c, c, 462, 0, Math.PI * 2); x.stroke();
    x.setLineDash([46, 30]); x.lineWidth = 12; x.strokeStyle = 'rgba(242,194,48,0.8)'; x.beginPath(); x.arc(c, c, 372, 0, Math.PI * 2); x.stroke(); x.setLineDash([]);
    x.fillStyle = '#F4F6F8'; x.fillRect(322, 292, 96, 440); x.fillRect(606, 292, 96, 440); x.fillRect(322, 468, 380, 88);
    x.font = '800 54px sans-serif'; x.textAlign = 'center'; x.fillStyle = '#E3C98E'; x.fillText('AEROX X1 · HELIPAD', c, 984 - 20);
  });
  const padMat = new THREE.MeshBasicMaterial({ map: padTex, transparent: true, depthWrite: false, toneMapped: false });
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(R * 2 - 0.2, R * 2 - 0.2), padMat); decal.rotation.x = -Math.PI / 2; decal.rotation.z = Math.PI / 2; decal.position.set(cx, 0.185, 0); decal.name = 'v48PadMarking'; g.add(decal);
  // perimeter lights (12 amber emissive domes)
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, px = cx + Math.cos(a) * (R + 0.2), pz = Math.sin(a) * (R + 0.2);
    add(std(0xffc14d, 0.4, 0.1, 0xffc14d, 2.4), px, 0.22, pz, 0.34, 0.2, 0.34, sph, 'v48PadLight');
  }
  // windsock pole + sock
  add(std(0x9aa0a8, 0.4, 0.8), cx + R + 1.6, 3.0, -R + 2.0, 0.14, 6.0, 0.14, cyl, 'v48WindPole');
  const sock = add(std(0xff7a2a, 0.7, 0.05, 0xff7a2a, 0.35), cx + R + 2.9, 5.7, -R + 2.0, 2.4, 0.5, 0.5, cyl, 'v48Windsock'); sock.rotation.z = Math.PI / 2; sock.rotation.y = 0.3;
  // operations kiosk at the back of the pad
  add(std(0x1d232b, 0.7, 0.1), cx, 1.6, R + 3.4, 7.0, 3.0, 4.2, box, 'v48HeliOps');
  add(std(0x14181e, 0.5, 0.2), cx, 3.22, R + 3.4, 7.6, 0.26, 4.8, box, 'v48HeliOpsRoof');
  add(std(0xffd28a, 0.5, 0.1, 0xffd28a, 1.9), cx - hp.side * 0, 2.0, R + 1.28, 4.6, 1.0, 0.08, box, 'v48HeliOpsWindow');
  add(std(0xE3C98E, 0.4, 0.4, 0xE3C98E, 1.2), cx, 3.55, R + 1.28, 5.4, 0.3, 0.1, box, 'v48HeliOpsSign');
  // collider so the car cannot drive through the kiosk
  world.addCollider(hp.ci, { s: hp.s, lat: cx, halfS: 3.7, halfLat: 2.3, kind: 'building' });
  worldContent.add(g);
  v48State.groups.helipad = g;
  return g;
}
function v48BuildHeli() {
  const g = new THREE.Group(); g.name = 'v48Heli';
  const std = (color, rough = 0.45, metal = 0.3, emissive = 0, emI = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive, emissiveIntensity: emI });
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 14), sph = new THREE.SphereGeometry(0.5, 18, 14);
  const body = std(0x23272e, 0.3, 0.55), stripe = std(0xD9B877, 0.28, 0.8), glass = std(0x0b1a28, 0.06, 0.9, 0x1a3a55, 0.5), dark = std(0x0e1014, 0.5, 0.5), steel = std(0xaab1ba, 0.3, 0.85);
  const add = (mat, x, y, z, sx, sy, sz, geo, name) => { const m = new THREE.Mesh(geo || box, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); if (name) m.name = name; g.add(m); return m; };
  // fuselage (egg) + belly stripe + cockpit canopy
  add(body, 0, 0.55, 0, 2.7, 2.5, 6.0, sph, 'v48HeliFuselage');
  add(stripe, 0, 0.62, 0.1, 2.78, 0.34, 5.7, sph, 'v48HeliStripe');
  add(glass, 0, 0.6, -1.9, 2.2, 1.72, 2.6, sph, 'v48HeliCanopy');
  add(dark, 0, -0.15, 0.2, 2.2, 0.7, 4.6, sph, 'v48HeliBelly');
  // engine cowl + exhausts
  add(body, 0, 1.62, 0.9, 1.5, 0.9, 2.2, box, 'v48HeliCowl');
  for (const sx of [-0.55, 0.55]) add(steel, sx, 1.62, 2.25, 0.34, 0.34, 0.6, cyl, 'v48HeliExhaust');
  // tail boom + fin + stabiliser
  const boom = add(body, 0, 1.15, 4.6, 0.62, 0.62, 5.2, cyl, 'v48HeliBoom'); boom.rotation.x = Math.PI / 2 - 0.06;
  add(body, 0, 2.15, 7.2, 0.14, 1.8, 1.3, box, 'v48HeliFin');
  add(body, 0, 1.2, 6.9, 2.5, 0.12, 0.8, box, 'v48HeliStab');
  add(stripe, 0, 2.25, 7.24, 0.16, 0.7, 0.9, box, 'v48HeliFinStripe');
  // main rotor hub + 4 blades + blur disc
  add(steel, 0, 2.05, 0, 0.36, 0.5, 0.36, cyl, 'v48HeliRotorMast');
  const rotor = new THREE.Group(); rotor.name = 'v48HeliMainRotor'; rotor.position.set(0, 2.42, 0); g.add(rotor);
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(box, dark); b.scale.set(0.3, 0.045, 6.4); b.position.set(Math.sin(i * Math.PI / 2) * 3.2, 0, Math.cos(i * Math.PI / 2) * 3.2); b.rotation.y = i * Math.PI / 2; b.name = 'v48HeliBlade'; rotor.add(b); }
  const discMat = new THREE.MeshBasicMaterial({ color: 0xbfc8d4, transparent: true, opacity: 0.04, depthWrite: false, side: THREE.DoubleSide });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(6.5, 40), discMat); disc.rotation.x = -Math.PI / 2; disc.position.y = 2.44; disc.name = 'v48HeliRotorDisc'; g.add(disc);
  // tail rotor (spin around X)
  const tail = new THREE.Group(); tail.name = 'v48HeliTailRotor'; tail.position.set(0.42, 2.05, 7.55); g.add(tail);
  for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(box, dark); b.scale.set(0.05, 1.3, 0.2); b.rotation.x = i * Math.PI / 2; b.name = 'v48HeliTailBlade'; tail.add(b); }
  // skids
  for (const sx of [-1.05, 1.05]) {
    add(steel, sx, -0.72, 0.2, 0.1, 0.1, 3.9, cyl, 'v48HeliSkid').rotation.x = Math.PI / 2;
    add(steel, sx, -0.7, -1.5, 0.1, 0.1, 0.7, cyl, 'v48HeliSkidStrut').rotation.x = 0.7;
    add(steel, sx, -0.7, 1.2, 0.1, 0.1, 0.7, cyl, 'v48HeliSkidStrut').rotation.x = -0.7;
  }
  // lights: red beacon + landing light + position lights
  const beacon = add(std(0xff3a3a, 0.4, 0.1, 0xff3a3a, 2.4), 0, 2.95, 7.2, 0.18, 0.18, 0.18, sph, 'v48HeliBeacon');
  add(std(0xfff2c8, 0.3, 0.1, 0xfff2c8, 2.6), 0, 0.3, -2.95, 0.3, 0.22, 0.3, sph, 'v48HeliLandingLight');
  add(std(0xff4a4a, 0.5, 0.1, 0xff4a4a, 1.8), -0.9, 1.1, 6.9, 0.12, 0.12, 0.12, sph, 'v48HeliPosRed');
  add(std(0x36ff8a, 0.5, 0.1, 0x36ff8a, 1.8), 0.9, 1.1, 6.9, 0.12, 0.12, 0.12, sph, 'v48HeliPosGreen');
  g.userData.mainRotor = rotor; g.userData.tailRotor = tail; g.userData.disc = disc; g.userData.beacon = beacon;
  worldContent.add(g);
  v48State.groups.heli = g;
  return g;
}
function v48BuildGroups() {
  try { v48BuildMarina(); } catch (e) { console.warn('v48 marina build failed', e); }
  try { v48BuildYacht(); } catch (e) { console.warn('v48 yacht build failed', e); }
  try { v48BuildHelipad(); } catch (e) { console.warn('v48 helipad build failed', e); }
  try { v48BuildHeli(); } catch (e) { console.warn('v48 heli build failed', e); }
  const hp = v48Place.helipad;
  if (hp) { v48State.heli.s = hp.s; v48State.heli.lat = hp.lat; }
  v48State.heli.alt = 0;
}

// ------------------------------------------------------------------ yacht · helicopter visual + camera
function v48YachtWorldPos(s, lat, out) {
  const f = mainTrack.sample(s, v48FrameM);
  out.x = f.px + f.rx * lat; out.z = f.pz + f.rz * lat; out.yaw = f.yaw; out.tx = -Math.sin(f.yaw); out.tz = -Math.cos(f.yaw); out.rx = f.rx; out.rz = f.rz;
  return out;
}
const v48YachtPos = { x: 0, y: 0, z: 0, yaw: 0, tx: 0, tz: 0, rx: 0, rz: 0 };
const v48HeliPos = { x: 0, y: 0, z: 0, yaw: 0, tx: 0, tz: 0, rx: 0, rz: 0 };
function v48UpdateYachtVisual(dt) {
  const g = v48State.groups.yacht; if (!g) return;
  const c = v48State.cruise;
  // V4.9: while the owner is at the private-island villa the yacht stays moored at the island dock (c.parked)
  const s = c.active ? c.s : (c.parked ? c.parked.s : YACHT_DEF.berth.s), lat = c.active ? c.lat : (c.parked ? c.parked.lat : YACHT_DEF.berth.lat), hdg = c.active ? c.hdg : (c.parked ? (c.parked.hdg || 0) : 0);
  const p = v48YachtWorldPos(s, lat, v48YachtPos);
  const bob = Math.sin(state.time * 1.15) * 0.09 + Math.sin(state.time * 0.53 + 1.2) * 0.05;
  const roll = Math.sin(state.time * 0.9) * 0.022 + (c.active && c.mode === 'helm' && Math.abs(c.speed) > 0.2 ? -Math.sign(c.hdg || 0.0001) * Math.min(0.09, Math.abs(c.speed) / YACHT_DEF.maxSpeed * 0.09) : 0);
  g.position.set(p.x, YACHT_DEF.marina.seaY + bob, p.z);
  g.rotation.y = p.yaw - hdg;
  g.rotation.z = roll;
  g.rotation.x = Math.sin(state.time * 0.7) * 0.012;
  if (g.userData.wakeMat) g.userData.wakeMat.opacity = c.active && c.mode === 'helm' ? Math.min(0.5, Math.abs(c.speed) / YACHT_DEF.maxSpeed * 0.55) : 0;
  p.y = YACHT_DEF.marina.seaY + bob;
  v48YachtPos.y = p.y;
}
function v48YachtCamera(dt) {
  const c = v48State.cruise; const p = v48YachtPos;
  camera.near = 0.3; camera.fov = 58; camera.updateProjectionMatrix();
  if (c.mode === 'deck') {
    // slow cinematic orbit around the moored yacht — pier, deck and sunset sea in frame
    const a = c.camT * (Math.PI * 2 / YACHT_DEF.tour.period) + 0.9;
    const R = YACHT_DEF.tour.radius;
    const ox = (p.tx * Math.cos(a) + p.rx * Math.sin(a)) * R, oz = (p.tz * Math.cos(a) + p.rz * Math.sin(a)) * R;
    camera.position.set(p.x + ox, p.y + YACHT_DEF.tour.height + Math.sin(a * 1.3) * 0.9, p.z + oz);
    camLookAt(p.x, p.y + YACHT_DEF.tour.lookY, p.z);
  } else {
    // helm chase camera
    const hx = p.tx * Math.cos(c.hdg) + p.rx * Math.sin(c.hdg), hz = p.tz * Math.cos(c.hdg) + p.rz * Math.sin(c.hdg);
    const dist = 26 - Math.min(4, Math.abs(c.speed) * 0.2), h = 9.5;
    const tx = p.x - hx * dist, ty = p.y + h, tz = p.z - hz * dist;
    if (!c.camInit) { camPos.set(tx, ty, tz); camLook.set(p.x, p.y + 2.4, p.z); c.camInit = true; }
    const k = 1 - Math.exp(-dt * 3.2);
    camPos.lerp(new THREE.Vector3(tx, ty, tz), k); camLook.lerp(new THREE.Vector3(p.x + hx * 8, p.y + 2.6, p.z + hz * 8), k);
    camera.position.copy(camPos); camLookAt(camLook);
  }
  camera.updateMatrixWorld();
}
function v48UpdateHeliVisual(dt) {
  const g = v48State.groups.heli; if (!g) return;
  const h = v48State.heli;
  const p = v48YachtWorldPos(h.s, h.lat, v48HeliPos);
  let gy = 0; try { gy = world.groundY ? world.groundY(h.s, h.lat) : 0; } catch (e) { gy = 0; }
  try { const islGy = (typeof v49HeliGround === 'function') ? v49HeliGround(h.s, h.lat) : null; if (islGy != null) gy = islGy - 0.16; } catch (e) { /* */ }
  gy += 0.16;                                                 // pad top surface
  const y = gy + h.alt + 0.95;                                // skid offset (skids sit at local y −0.72)
  g.position.set(p.x, y, p.z);
  g.rotation.y = p.yaw - h.yaw;
  if (g.userData.mainRotor) {
    const spin = 2 + 52 * h.rotor + (h.rotor > 0.9 ? 22 : 0);
    g.userData.mainRotor.rotation.y -= dt * spin;
    if (g.userData.tailRotor) g.userData.tailRotor.rotation.x += dt * spin * 1.9;
    if (g.userData.disc) g.userData.disc.material.opacity = 0.02 + 0.14 * h.rotor;
    if (g.userData.beacon) g.userData.beacon.material.emissiveIntensity = (Math.sin(state.time * 7) > 0.1 ? 2.8 : 0.35) * (h.rotor > 0.15 ? 1 : 0.25);
  }
  g.rotation.x = clamp(h.fwd / HELI_DEF.maxSpeed, -1, 1) * 0.13 - clamp(h.vspd / HELI_DEF.climbRate, -1, 1) * 0.05;
  g.rotation.z = clamp(h.yaw * 0.0, -1, 1);
  p.y = y;
  v48HeliPos.y = y;
}
function v48HeliCamera(dt) {
  const h = v48State.heli; const p = v48HeliPos;
  camera.near = 0.3; camera.fov = 62; camera.updateProjectionMatrix();
  const hx = p.tx * Math.cos(h.yaw) + p.rx * Math.sin(h.yaw), hz = p.tz * Math.cos(h.yaw) + p.rz * Math.sin(h.yaw);
  const spd = Math.abs(h.fwd) / HELI_DEF.maxSpeed;
  const dist = 17 + spd * 5, up = 5.6 + h.alt * 0.03;
  const tx = p.x - hx * dist, ty = p.y + up, tz = p.z - hz * dist;
  if (!h.camInit) { camPos.set(tx, ty, tz); camLook.set(p.x, p.y + 1.2, p.z); h.camInit = true; }
  const k = 1 - Math.exp(-dt * 4.2);
  camPos.lerp(new THREE.Vector3(tx, ty, tz), k); camLook.lerp(new THREE.Vector3(p.x + hx * 7, p.y + 1.2, p.z + hz * 7), k);
  camera.position.copy(camPos); camLookAt(camLook);
  camera.updateMatrixWorld();
}

// ------------------------------------------------------------------ board / exit
function v48BoardNear() {
  if (state.mode !== 'playing' || state.appMode !== 'drive' || state.photo.on || altWorld()) return null;
  const dS = wrapDelta(state.s, YACHT_DEF.marina.s);
  if (Math.abs(dS) <= YACHT_DEF.approachS) return { kind: 'marina' };
  const h = v48State.heli;
  const dH = wrapDelta(state.s, h.s);
  if (Math.abs(dH) <= HELI_DEF.approachS) return { kind: 'helipad' };
  return null;
}
function v48PromptLabel(hit) {
  if (!hit) return '';
  if (hit.kind === 'marina') return v48.ownsVehicle('yacht') ? 'E — 요트 승선 / 데크 투어' : `E — 선셋 마리나 · 요트 ${fmtNum(YACHT_DEF.price)}코인`;
  return v48.ownsVehicle('heli') ? 'E — 헬리콥터 탑승' : `E — 헬리패드 · 헬기 ${fmtNum(HELI_DEF.price)}코인`;
}
function v48PromptInteract() {
  const hit = v48BoardNear();
  if (!hit) return { ok: false, reason: 'not_near' };
  if (Math.abs(state.speed) * 3.6 > 6) { toast('정차 후 상호작용하세요', 1.3); return { ok: false, reason: 'moving' }; }
  if (hit.kind === 'marina') {
    if (!v48.ownsVehicle('yacht')) { v48OpenPanel('asset'); toast('선셋 마리나 — 요트를 먼저 인수하세요', 1.6); return { ok: false, reason: 'not_owned', opened: true }; }
    return v48BoardYacht('deck');
  }
  if (!v48.ownsVehicle('heli')) { v48OpenPanel('asset'); toast('헬리패드 — 헬리콥터를 먼저 인수하세요', 1.6); return { ok: false, reason: 'not_owned', opened: true }; }
  return v48BoardHeli();
}
function v48BoardYacht(mode) {
  if (!v48.ownsVehicle('yacht')) return { ok: false, reason: 'not_owned' };
  if (state.appMode !== 'drive') return { ok: false, reason: 'not_drive' };
  if (state.photo.on) togglePhoto(false);
  if (state.auto) setAuto(false);
  v48CloseAllPanels();
  const c = v48State.cruise;
  c.active = true; c.mode = mode === 'helm' ? 'helm' : 'deck';
  if (!c.sessionOpen) {
    c.s = YACHT_DEF.berth.s; c.lat = YACHT_DEF.berth.lat; c.hdg = 0; c.speed = 0; c.t = 0; c.camT = 0; c.seconds = 0; c.dist = 0; c.topKmh = 0; c.camInit = false; c.sessionOpen = true;
  }
  if (state.gear !== 'P') setGear('P');
  state.speed = 0; state.latVel = 0;
  document.body.classList.add('v48-cruise');
  if (elV48Prompt) elV48Prompt.classList.remove('open');
  if (elV48CruiseHud) elV48CruiseHud.classList.add('open');
  v48UpdateYachtVisual(0);
  v48State.cruise.camInit = false;
  try { audio.click(520); } catch (e) { /* */ }
  toast(c.mode === 'helm' ? '요트 조종 — W/S 스로틀 · A/D 조향 · T 데크 투어 · E 하선' : '요트 데크 투어 — T 조종석 · E 하선', 2.2);
  return { ok: true, mode: c.mode };
}
function v48SetYachtMode(mode) {
  const c = v48State.cruise; if (!c.active) return { ok: false, reason: 'not_active' };
  c.mode = mode === 'helm' ? 'helm' : 'deck'; c.camInit = false; c.t = 0; c.camT = 0;
  return { ok: true, mode: c.mode };
}
function v48ExitYacht() {
  const c = v48State.cruise; if (!c.active) return { ok: false, reason: 'not_active' };
  c.active = false; c.sessionOpen = false; c.mode = 'deck'; c.speed = 0;
  document.body.classList.remove('v48-cruise');
  if (elV48CruiseHud) elV48CruiseHud.classList.remove('open');
  const km = c.dist / 1000;
  const rec = v48.recordYacht({ seconds: c.seconds, km, topKmh: c.topKmh });
  v48UpdateYachtVisual(0);
  refreshWalletUI(); snapCamera();
  if (v48State.panels.asset) v48RenderAssetPanel();
  toast(`요트 하선 — ${Math.round(c.dist)} m 항해 · 최고 ${c.topKmh.toFixed(0)} km/h (누적 ${rec.trips}회)`, 2.2);
  return { ok: true, km, seconds: c.seconds, topKmh: c.topKmh, trips: rec.trips };
}
function v48BoardHeli() {
  if (!v48.ownsVehicle('heli')) return { ok: false, reason: 'not_owned' };
  if (state.appMode !== 'drive') return { ok: false, reason: 'not_drive' };
  const hp = v48Place.helipad; if (!hp) return { ok: false, reason: 'no_helipad' };
  if (state.photo.on) togglePhoto(false);
  if (state.auto) setAuto(false);
  v48CloseAllPanels();
  const h = v48State.heli;
  h.active = true; h.alt = 0; h.yaw = 0; h.vspd = 0; h.fwd = 0; h.rotor = 0; h.seconds = 0; h.maxAlt = 0; h.topKmh = 0; h.landings = 0; h.airborne = false; h.camInit = false;
  for (const k of Object.keys(h.keys)) h.keys[k] = false;
  if (state.gear !== 'P') setGear('P');
  state.speed = 0; state.latVel = 0;
  document.body.classList.add('v48-heli');
  if (elV48Prompt) elV48Prompt.classList.remove('open');
  if (elV48HeliHud) elV48HeliHud.classList.add('open');
  world.update(h.s, true); props.update(h.s);
  v48UpdateHeliVisual(0);
  try { audio.click(600); } catch (e) { /* */ }
  toast('헬리콥터 탑승 — W 상승 · S 하강 · A/D 선회 · ↑/↓ 전진/후진 · 착륙 후 E 하기', 2.8);
  return { ok: true };
}
function v48ExitHeli() {
  const h = v48State.heli; if (!h.active) return { ok: false, reason: 'not_active' };
  if (h.alt > 0.6) { toast('착륙 후 헬기에서 내릴 수 있어요 — S 로 하강', 1.6); return { ok: false, reason: 'airborne', alt: +h.alt.toFixed(2) }; }
  if (Math.abs(h.fwd) > 1.5) { toast('거의 정지 후 내리세요', 1.4); return { ok: false, reason: 'moving' }; }
  h.active = false; h.rotor = 0; h.vspd = 0; h.fwd = 0;
  document.body.classList.remove('v48-heli');
  if (elV48HeliHud) elV48HeliHud.classList.remove('open');
  const rec = v48.recordHeli({ seconds: h.seconds, maxAlt: h.maxAlt, maxKmh: h.topKmh, landings: h.landings });
  if (!altWorld() && state.appMode === 'drive') {
    // the car is summoned to the road lane nearest the landing spot
    state.s = ((h.s % L) + L) % L; state.lat = clamp(h.lat, -5.2, 5.2); state.latVel = 0; state.speed = 0; state.gear = 'P'; state.prevS = state.s;
    v422ResetState(vd);
    world.update(state.s, true); props.update(state.s);
    const tf = track.sample(state.s, {}); w30Recenter(tf.px + tf.rx * state.lat, tf.pz + tf.rz * state.lat);
    snapCamera();
  }
  refreshWalletUI();
  if (v48State.panels.asset) v48RenderAssetPanel();
  toast(`헬기 하기 — 비행 ${Math.round(h.seconds)}초 · 최고 고도 ${h.maxAlt.toFixed(0)} m · 최고 ${h.topKmh.toFixed(0)} km/h (누적 ${rec.flights}회)`, 2.5);
  return { ok: true, maxAlt: h.maxAlt, topKmh: h.topKmh, seconds: h.seconds, landings: h.landings, flights: rec.flights };
}

// ------------------------------------------------------------------ per-step modes (called from step() before the car sim)
function v48CruiseStep(dt) {
  const c = v48State.cruise;
  c.t = (c.t || 0) + dt; c.camT += dt; c.seconds += dt;
  if (c.mode === 'deck') {
    c.speed *= Math.max(0, 1 - dt * 2.4); if (Math.abs(c.speed) < 0.01) c.speed = 0;
  } else {
    const thr = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    const st = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const D = YACHT_DEF;
    if (thr > 0) c.speed = Math.min(D.maxSpeed, c.speed + (c.speed < 0 ? D.brake : D.accel) * dt);
    else if (thr < 0) c.speed = Math.max(-D.reverse, c.speed - (c.speed > 0 ? D.brake : D.accel * 0.7) * dt);
    else c.speed *= Math.max(0, 1 - D.drag * dt);
    if (Math.abs(c.speed) < 0.02) c.speed = 0;
    const auth = clamp(Math.abs(c.speed) / 4.0, 0, 1);
    c.hdg += st * D.turnRate * auth * dt * (c.speed < 0 ? -1 : 1);
    c.hdg = clamp(c.hdg, -1.35, 1.35);
  }
  const ds = c.speed * Math.cos(c.hdg) * dt, dl = c.speed * Math.sin(c.hdg) * dt;
  let ns = c.s + ds, nlat = c.lat + dl, hit = null;
  const B = YACHT_DEF.bounds;
  if (nlat < B.latMin) { nlat = B.latMin; hit = 'shallow'; }
  if (nlat > B.latMax) { nlat = B.latMax; hit = 'bound'; }
  if (ns < B.s0) { ns = B.s0; hit = 'bound'; }
  if (ns > B.s1) { ns = B.s1; hit = 'bound'; }
  if (hit) { c.speed *= 0.15; if (!v48State.cruise.hitMsgT || state.time - v48State.cruise.hitMsgT > 2.5) { v48State.cruise.hitMsgT = state.time; toast(hit === 'shallow' ? '얕은 바다 — 더 나가면 좌초합니다 (lat 15.5 경계)' : '항로 경계 — 해안 구역 안에서만 운항할 수 있습니다', 1.6); } }
  c.s = ns; c.lat = nlat;
  c.dist += Math.abs(c.speed) * dt;
  const kmh = Math.abs(c.speed) * 3.6; if (kmh > c.topKmh) c.topKmh = kmh;
  world.update(c.s, true); props.update(c.s);
  const f = mainTrack.sample(c.s, v48FrameM);
  w30Recenter(f.px + f.rx * c.lat, f.pz + f.rz * c.lat);
  v48UpdateYachtVisual(dt);
  v48YachtCamera(dt);
  v48CruiseHudSync();
  audio.update({ rpm: 0.12 + 0.25 * Math.abs(c.speed) / YACHT_DEF.maxSpeed, speedNorm: 0, throttle: 0, nitro: 0, slip: 0, braking: 0, gear: 1, exhaust: garage.exhaust, tunnel: 0 });
  v48State.tickT += dt;
  if (v48State.tickT >= 1) { v48State.tickT = 0; v48.tick(Date.now()); }
}
function v48CruiseHudSync() {
  const c = v48State.cruise;
  if (elV48CruiseSpd) elV48CruiseSpd.textContent = `${(Math.abs(c.speed) * 3.6).toFixed(1)} km/h`;
  if (elV48CruiseMode) elV48CruiseMode.textContent = c.mode === 'helm' ? '수상 조종' : '데크 투어';
  if (elV48CruiseInfo) elV48CruiseInfo.textContent = c.mode === 'helm' ? `선착장 기준 ${Math.round(c.lat - YACHT_DEF.berth.lat)} m · 항해 ${Math.round(c.dist)} m · 최고 ${c.topKmh.toFixed(0)} km/h` : `정박 중 · 투어 ${Math.round(c.camT)}초 / ${YACHT_DEF.tour.period}초 주기`;
  if (elV48CruiseTour) elV48CruiseTour.classList.toggle('on', c.mode === 'deck');
  if (elV48CruiseHelm) elV48CruiseHelm.classList.toggle('on', c.mode === 'helm');
}
function v48HeliStep(dt) {
  const h = v48State.heli, K = h.keys, D = HELI_DEF;
  h.seconds += dt;
  const onGround = h.alt <= 0.001;
  // rotor spool up: spools while the collective is pulled (W) or once airborne; winds down after landing
  if (K.up || !onGround) h.rotor = Math.min(1, h.rotor + dt * 1000 / D.rotorSpoolMs);
  else h.rotor = Math.max(0, h.rotor - dt * 1000 / (D.rotorSpoolMs * 1.5));
  if (!onGround || h.rotor >= 0.85) {
    if (K.up && h.rotor >= 0.85) h.vspd = Math.min(D.climbRate, h.vspd + 6.5 * dt);
    else if (K.down) h.vspd = Math.max(-D.descendRate, h.vspd - 7.0 * dt);
    else h.vspd += (-h.vspd) * Math.min(1, dt * 2.4);
    h.alt += h.vspd * dt;
    if (h.alt <= 0) {
      h.alt = 0;
      if (h.vspd < 0) h.vspd = 0;
      if (h.airborne) { h.airborne = false; h.landings += 1; toast('헬기 착륙 완료 — E 로 내리기', 1.6); }
    }
    if (h.alt > D.maxAlt) { h.alt = D.maxAlt; h.vspd = Math.min(0, h.vspd); }
    if (h.alt > 1.0) h.airborne = true;
  } else { h.vspd = 0; }
  if (h.alt > h.maxAlt) h.maxAlt = h.alt;
  // yaw (A = left · D = right; stronger in the air)
  const yawRate = D.yawRate * (0.4 + 0.6 * h.rotor) * (onGround ? 0.55 : 1);
  h.yaw += ((K.right ? 1 : 0) - (K.left ? 1 : 0)) * yawRate * dt;
  if (h.yaw > Math.PI) h.yaw -= Math.PI * 2; else if (h.yaw < -Math.PI) h.yaw += Math.PI * 2;
  // cyclic: forward / back (needs air)
  if (!onGround) {
    const fin = (K.fwd ? 1 : 0) - (K.back ? 1 : 0);
    if (fin > 0) h.fwd = Math.min(D.maxSpeed, h.fwd + D.accel * dt);
    else if (fin < 0) h.fwd = Math.max(-D.maxSpeed * 0.5, h.fwd - D.accel * dt);
    else h.fwd *= Math.max(0, 1 - D.drag * dt);
    if (Math.abs(h.fwd) < 0.02) h.fwd = 0;
  } else h.fwd *= Math.max(0, 1 - dt * 5);
  const ds = h.fwd * Math.cos(h.yaw) * dt, dl = h.fwd * Math.sin(h.yaw) * dt;
  h.s = ((h.s + ds) % L + L) % L; h.lat = clamp(h.lat + dl, -420, 420);
  const kmh = Math.abs(h.fwd) * 3.6; if (kmh > h.topKmh) h.topKmh = kmh;
  world.update(h.s, true); props.update(h.s);
  const f = mainTrack.sample(h.s, v48FrameM);
  w30Recenter(f.px + f.rx * h.lat, f.pz + f.rz * h.lat);
  v48UpdateHeliVisual(dt);
  v48HeliCamera(dt);
  v48HeliHudSync();
  audio.update({ rpm: 0.2 + 0.65 * h.rotor, speedNorm: Math.abs(h.fwd) / D.maxSpeed, throttle: h.rotor, nitro: 0, slip: 0, braking: 0, gear: 1, exhaust: garage.exhaust, tunnel: 0 });
  v48State.tickT += dt;
  if (v48State.tickT >= 1) { v48State.tickT = 0; v48.tick(Date.now()); }
}
function v48HeliHudSync() {
  const h = v48State.heli;
  if (elV48HeliAlt) elV48HeliAlt.textContent = `${h.alt.toFixed(1)} m`;
  if (elV48HeliSpd) elV48HeliSpd.textContent = `${(Math.abs(h.fwd) * 3.6).toFixed(0)} km/h`;
  if (elV48HeliRotor) elV48HeliRotor.textContent = `${Math.round(h.rotor * 100)}%`;
  if (elV48HeliInfo) elV48HeliInfo.textContent = h.alt > 0.6 ? `고도 ${h.alt.toFixed(1)} m · 최고 ${h.maxAlt.toFixed(0)} m · 착륙 ${h.landings}회 · 착륙 후 E 하기` : (h.rotor >= 0.85 ? '이륙 가능 — W 상승' : '로터 스풀업 — W 를 누르고 있으세요');
}
function v48ResetModes() {
  const c = v48State.cruise, h = v48State.heli;
  if (c.active) { c.active = false; c.sessionOpen = false; c.mode = 'deck'; c.speed = 0; document.body.classList.remove('v48-cruise'); if (elV48CruiseHud) elV48CruiseHud.classList.remove('open'); }
  if (h.active) { h.active = false; h.rotor = 0; h.vspd = 0; h.fwd = 0; h.alt = 0; document.body.classList.remove('v48-heli'); if (elV48HeliHud) elV48HeliHud.classList.remove('open'); }
  if (elV48Prompt) elV48Prompt.classList.remove('open');
  v48CloseAllPanels();
}
function v48ModeKeyDown(c) {
  if (v48State.heli.active) {
    const K = v48State.heli.keys;
    if (c === 'KeyW') K.up = true; else if (c === 'KeyS') K.down = true;
    else if (c === 'ArrowUp') K.fwd = true; else if (c === 'ArrowDown') K.back = true;
    else if (c === 'KeyA' || c === 'ArrowLeft') K.left = true; else if (c === 'KeyD' || c === 'ArrowRight') K.right = true;
    else if (c === 'KeyE') v48ExitHeli();
    return true;
  }
  if (v48State.cruise.active) {
    if (c === 'KeyE') v48ExitYacht();
    else if (c === 'KeyT') { const m = v48SetYachtMode(v48State.cruise.mode === 'helm' ? 'deck' : 'helm'); toast(m.mode === 'helm' ? '요트 조종 모드 — W/S 스로틀 · A/D 조향' : '요트 데크 투어 모드', 1.6); }
    return true;
  }
  return false;
}
function v48ModeKeyUp(c) {
  if (!v48State.heli.active) return false;
  const K = v48State.heli.keys;
  if (c === 'KeyW') K.up = false; else if (c === 'KeyS') K.down = false;
  else if (c === 'ArrowUp') K.fwd = false; else if (c === 'ArrowDown') K.back = false;
  else if (c === 'KeyA' || c === 'ArrowLeft') K.left = false; else if (c === 'KeyD' || c === 'ArrowRight') K.right = false;
  return true;
}
if (elV48CruiseTour) elV48CruiseTour.addEventListener('click', (e) => { e.stopPropagation(); v48SetYachtMode('deck'); });
if (elV48CruiseHelm) elV48CruiseHelm.addEventListener('click', (e) => { e.stopPropagation(); v48SetYachtMode('helm'); });
if (elV48CruiseExit) elV48CruiseExit.addEventListener('click', (e) => { e.stopPropagation(); v48ExitYacht(); });
if (elV48HeliExit) elV48HeliExit.addEventListener('click', (e) => { e.stopPropagation(); v48ExitHeli(); });
{
  const hold = (id, k) => { const el = $(id); if (!el) return; const on = (v) => (e) => { e.stopPropagation(); e.preventDefault(); v48State.heli.keys[k] = v; }; el.addEventListener('pointerdown', on(true)); el.addEventListener('pointerup', on(false)); el.addEventListener('pointerleave', on(false)); el.addEventListener('pointercancel', on(false)); };
  hold('v48HeliUp', 'up'); hold('v48HeliDown', 'down'); hold('v48HeliFwd', 'fwd'); hold('v48HeliBack', 'back'); hold('v48HeliLeft', 'left'); hold('v48HeliRight', 'right');
}

// ------------------------------------------------------------------ limited serial badge (3D mesh + HUD)
function v48BadgeTexture(def, serial) {
  return v48CanvasTex(512, 128, (x, w, h) => {
    x.fillStyle = '#0b0d11'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#C8A96A'; x.lineWidth = 5; x.strokeRect(4, 4, w - 8, h - 8);
    x.fillStyle = '#C8A96A'; x.font = '700 16px sans-serif'; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    x.fillText('LIMITED EDITION · 1 OF ' + V48_RULES.SERIAL_MAX, 22, 32);
    // V4.9 eye-review fix: the old 44 px name + 52 px serial overlapped ('AURORA V12#001/100').
    // The serial keeps a fixed right-aligned slot; the name is auto-fitted into the remaining width with a clear ' · ' separator.
    const nameTxt = def.name.split(' ').slice(-2).join(' ');
    const serialTxt = `· ${fmtSerial(serial)}/${V48_RULES.SERIAL_MAX}`;
    x.font = '800 40px sans-serif'; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
    const sw = x.measureText(serialTxt).width;
    const sx = w - 20 - sw;
    x.fillStyle = '#E3C98E'; x.fillText(serialTxt, w - 20, 100);
    const gap = 14;
    const avail = sx - gap - 22;
    let fs = 42; x.font = `800 ${fs}px sans-serif`;
    while (fs > 16 && x.measureText(nameTxt).width > avail) { fs -= 2; x.font = `800 ${fs}px sans-serif`; }
    x.textAlign = 'left'; x.fillStyle = '#F6E7BF'; x.fillText(nameTxt, 22, 100);
    const nw = x.measureText(nameTxt).width;
    v48BadgeLayout = { name: nameTxt, serial: serialTxt, nameFont: fs, nameRight: +(22 + nw).toFixed(1), serialLeft: +sx.toFixed(1), gapPx: +(sx - 22 - nw).toFixed(1), sepX: +(22 + nw + gap / 2).toFixed(1) };
  });
}
let v48BadgeLayout = null;
function v48RemoveBadge() {
  const b = v48State.badge;
  if (b) { try { if (b.parent) b.parent.remove(b); if (b.geometry) b.geometry.dispose(); if (b.material) { if (b.material.map) b.material.map.dispose(); b.material.dispose(); } } catch (e) { /* */ } }
  v48State.badge = null; v48State.badgeKey = '';
}
function v48AttachBadge(rec) {
  v48RemoveBadge();
  const def = limitedDef(rec.model); if (!def || !car || !car.plateMesh) return false;
  try {
    const tex = v48BadgeTexture(def, rec.serial);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.6, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.22 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.155), mat); mesh.name = 'v48SerialBadge';
    const pm = car.plateMesh;
    mesh.position.copy(pm.position); mesh.position.y += 0.26; mesh.quaternion.copy(pm.quaternion);
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(pm.quaternion).multiplyScalar(0.02);
    mesh.position.add(n);
    (pm.parent || car.group).add(mesh);
    v48State.badge = mesh; v48State.badgeKey = rec.id;
    return true;
  } catch (e) { return false; }
}
function v48ActiveLimited() {
  const rec = v48.equippedRecord(); if (!rec) return null;
  const def = limitedDef(rec.model); if (!def) return null;
  if (state.carId !== def.baseCarId) return null;
  return { rec, def };
}
function v48ApplyLimitedVisual() {
  if (state.carId !== v48State.lastCarId) { v48State.lastCarId = state.carId; if (v48State.badge && v48State.badgeKey && !v48ActiveLimited()) v48RemoveBadge(); }
  const act = v48ActiveLimited();
  if (!act) {
    if (v48State.badge) v48RemoveBadge();
    v48State.limitedActive = null;
    if (elV48SerialHud) elV48SerialHud.classList.remove('open');
    return false;
  }
  try {
    if (car && car.M) {
      // the V4.6 car-wash dirt layer keeps its own "clean paint" base (userData.v46Base) and re-applies it every frame,
      // so the limited finish must invalidate that base whenever it differs — the dirt/foam overlay then sits on top of the limited paint
      const mat = car.M.paint;
      if (mat && mat.color) {
        const ud = mat.userData || (mat.userData = {});
        const baseHex = ud.v46Base && ud.v46Base.color ? ud.v46Base.color.getHex() : null;
        // a garage paint change (garage.paint) while the limited finish is equipped also forces a re-apply
        const gp = garage && garage.paint !== undefined ? garage.paint : '';
        const garagePaintChanged = v48State.limGaragePaint !== gp;
        if (garagePaintChanged) v48State.limGaragePaint = gp;
        if (baseHex !== act.def.paint || garagePaintChanged) {
          if (mat.color.getHex() !== act.def.paint) mat.color.setHex(act.def.paint);
          ud.v46BaseSrc = ''; delete ud.v46Base;
        }
      }
      if (car.M.rim && car.M.rim.color && car.M.rim.color.getHex() !== act.def.rim) car.M.rim.color.setHex(act.def.rim);
      if (car.M.caliper && car.M.caliper.color && car.M.caliper.color.getHex() !== act.def.caliper) car.M.caliper.color.setHex(act.def.caliper);
    }
  } catch (e) { /* */ }
  if (!v48State.badge || v48State.badgeKey !== act.rec.id || !v48State.badge.parent) v48AttachBadge(act.rec);
  v48State.limitedActive = act.rec.id;
  if (elV48SerialHud) {
    elV48SerialHud.classList.add('open');
    if (elV48SerialHudName) elV48SerialHudName.textContent = act.def.name;
    if (elV48SerialHudNo) elV48SerialHudNo.textContent = `${fmtSerial(act.rec.serial)} / ${V48_RULES.SERIAL_MAX}`;
    if (elV48SerialHudTier) elV48SerialHudTier.textContent = `${serialTier(act.rec.serial).label} 한정`;
  }
  return true;
}
function v48EquipLimited(modelId, serial) {
  const key = serialKey(modelId, serial);
  const r = v48.equipLimited(key);
  if (!r.ok) { toast('보유하지 않은 한정판입니다', 1.4); return r; }
  const def = limitedDef(modelId);
  try { if (def && !save.ownedCars.includes(def.baseCarId)) { save.ownedCars.push(def.baseCarId); persist(); } } catch (e) { /* */ }
  // mount the base car so the limited finish + 3D serial badge really appear on the vehicle
  if (def && state.appMode === 'drive' && def.baseCarId !== state.carId) { selectCar(def.baseCarId, { silent: true }); } else { try { car.applyGarage(garage); } catch (e) { /* */ } }
  v48State.lastCarId = null;
  v47ApplyPlate(true);
  syncGarageUI();
  toast(`한정판 장착 — ${def ? def.name : modelId} ${fmtSerial(serial)}/${V48_RULES.SERIAL_MAX}`, 1.8); try { audio.chime(); } catch (e) { /* */ }
  if (v48State.panels.asset) v48RenderAssetPanel();
  if (v48State.panels.board) v48RenderBoardPanel();
  return r;
}
function v48UnequipLimited() {
  const r = v48.unequipLimited();
  v48RemoveBadge(); v48State.limitedActive = null; v48State.lastCarId = null; v48State.limGaragePaint = null;
  if (elV48SerialHud) elV48SerialHud.classList.remove('open');
  try { car.applyGarage(garage); const m = car && car.M ? car.M.paint : null; if (m && m.userData) { m.userData.v46BaseSrc = ''; delete m.userData.v46Base; } } catch (e) { /* */ }
  v47ApplyPlate(true);
  if (v48State.panels.asset) v48RenderAssetPanel();
  if (v48State.panels.board) v48RenderBoardPanel();
  toast('한정판 해제 — 기본 마감으로 복귀', 1.5);
  return r;
}

// ------------------------------------------------------------------ panel actions (commercial · vehicles · limited)
function v48AfterAssetChange() {
  refreshWalletUI();
  v48UpdateMenus();
  if (v48State.panels.asset) v48RenderAssetPanel();
  if (v48State.panels.board) v48RenderBoardPanel();
}
function v48BuyBiz(id) {
  const r = v48.buyCommercial(id);
  if (r.ok) { toast(`인수 완료 — ${r.name} (${fmtNum(r.price)}코인) · 1분마다 매출이 쌓입니다`, 2.0); try { audio.chime(); } catch (e) { /* */ } }
  else toast(r.reason === 'insufficient_coins' ? `코인이 부족합니다 — ${fmtNum(r.need)}코인 필요` : r.reason === 'already_owned' ? '이미 보유한 사업장입니다' : '인수할 수 없습니다', 1.6);
  v48AfterAssetChange();
  return r;
}
function v48SellBiz(id) {
  const r = v48.sellCommercial(id);
  if (r.ok) { toast(`매각 완료 — 환급 ${fmtNum(r.refund)} + 미수령 ${fmtNum(r.unpaid)} = ${fmtNum(r.payout)}코인`, 2.0); try { audio.click(420); } catch (e) { /* */ } }
  else toast('매각할 수 없습니다', 1.4);
  v48AfterAssetChange();
  return r;
}
function v48ClaimBiz(id) {
  const r = v48.claim(id || null);
  if (r.ok) { toast(`임대료 수령 — +${fmtNum(r.amount)}코인`, 1.6); try { audio.chime(); } catch (e) { /* */ } }
  else toast('수령할 금액이 아직 없습니다', 1.2);
  v48AfterAssetChange();
  return r;
}
function v48ClaimAll() { return v48ClaimBiz(null); }
function v48BuyVehicle(kind) {
  const r = v48.buyVehicle(kind);
  if (r.ok) { toast(`인수 완료 — ${r.name} (${fmtNum(r.price)}코인)`, 2.0); try { audio.chime(); } catch (e) { /* */ } }
  else toast(r.reason === 'insufficient_coins' ? `코인이 부족합니다 — ${fmtNum(r.need)}코인 필요` : '이미 보유 중입니다', 1.6);
  v48AfterAssetChange();
  return r;
}
function v48SellVehicle(kind) {
  const r = v48.sellVehicle(kind);
  if (r.ok) toast(`매각 완료 — 환급 ${fmtNum(r.refund)}코인`, 1.8); else toast('매각할 수 없습니다', 1.4);
  v48AfterAssetChange();
  return r;
}
function v48LimitedBuySerial(modelId) {
  const raw = v48State.serialInput[modelId] != null ? v48State.serialInput[modelId] : '7';
  const n = parseInt(String(raw).replace(/[^0-9]/g, ''), 10);
  const r = v48.buySerial(modelId, n);
  if (r.ok) {
    const def = limitedDef(modelId);
    toast(`시리얼 구매 완료 — ${def.name} ${fmtSerial(n)}/${V48_RULES.SERIAL_MAX} (${fmtNum(r.price)}코인) · 차고 편입`, 2.2); try { audio.chime(); } catch (e) { /* */ }
    v48EquipLimited(modelId, n);
  } else toast(r.reason === 'serial_taken' ? `#${fmtSerial(n)} 는 이미 보유 중입니다` : r.reason === 'invalid_serial' ? '시리얼은 1~100 사이의 번호입니다' : r.reason === 'insufficient_coins' ? `코인이 부족합니다 — ${fmtNum(r.need)}코인 필요` : '구매할 수 없습니다', 1.7);
  v48AfterAssetChange();
  return r;
}
function v48LimitedBid(modelId, amount) {
  const offer = v48.houseListing(modelId, Date.now());
  const amt = amount != null ? amount : (offer ? (offer.topBid != null ? offer.topBid + offer.bidStep : offer.startPrice) : 0);
  const r = v48.bidLimited(modelId, amt);
  if (r.ok) { toast(`입찰 — ${limitedDef(modelId).name} ${fmtSerial(r.serial)} ${fmtNum(r.amount)}코인 (타이머 ${Math.round(V48_RULES.HOUSE_AUCTION_MS / 1000)}초 · 다음 최소 ${fmtNum(r.min)}코인)`, 2.2); try { audio.click(560); } catch (e) { /* */ } }
  else toast(r.reason === 'insufficient_coins' ? `코인이 부족합니다 — ${fmtNum(r.min)}코인 필요` : r.reason === 'bid_too_low' ? `최소 입찰가보다 낮습니다 — ${fmtNum(r.min)}코인` : r.reason === 'already_top_bidder' ? '이미 최고 입찰자입니다 — 타이머 후 낙찰' : '입찰할 수 없습니다', 1.7);
  v48AfterAssetChange();
  return r;
}
function v48LimitedBuyNow(modelId) {
  const r = v48.buyNowLimited(modelId);
  if (r.ok) {
    const def = limitedDef(modelId);
    toast(`즉시구매 완료 — ${def.name} ${fmtSerial(r.record.serial)}/${V48_RULES.SERIAL_MAX} (${fmtNum(r.price)}코인) · 차고 편입`, 2.2); try { audio.chime(); } catch (e) { /* */ }
    v48EquipLimited(modelId, r.record.serial);
  } else toast(r.reason === 'insufficient_coins' ? `코인이 부족합니다 — ${fmtNum(r.need)}코인 필요` : '즉시구매할 수 없습니다', 1.6);
  v48AfterAssetChange();
  return r;
}
function v48SettleLimited(nowMs) {
  const r = v48.tickLimited(nowMs == null ? Date.now() : nowMs);
  const last = v48.save.limited.last;
  if (r.changed && last) {
    if (last.type === 'limited_won') { const def = limitedDef(last.model); toast(`한정판 낙찰 — ${def ? def.name : last.model} ${fmtSerial(last.serial)} (${fmtNum(last.price)}코인) · 차고 편입`, 2.4); try { audio.chime(); } catch (e) { /* */ } if (def) v48EquipLimited(last.model, last.serial); }
    else if (last.type === 'limited_failed_funds') toast(`낙찰 실패 — 코인 부족 (${fmtNum(last.need)}코인 필요)`, 2.0);
    v48AfterAssetChange();
  }
  return r;
}
function v48OnAssetBoard(msg) {
  const entries = v48.applyBoard(msg || {});
  if (v48State.panels.board) v48RenderBoardPanel();
  return entries;
}
function v48RefreshBoard(force) {
  v48.noteBest();
  const r = v48.reportBoard(force !== false);
  v48UpdateMenus();
  if (v48State.panels.board) v48RenderBoardPanel();
  return r;
}

// ------------------------------------------------------------------ per-frame hook (called from step() in drive mode, after v47Step)
function v48Step(dt) {
  // 1 s settle tick: passive income accrual (auto collect when ON) + limited auction timer + best-asset record
  v48State.tickT += dt;
  if (v48State.tickT >= 1.0) {
    v48State.tickT = 0;
    const t = Date.now();
    const lastLim = v48.save.limited.last ? `${v48.save.limited.last.type}|${v48.save.limited.last.t}` : '';
    const r = v48.tick(t);
    const lastLim2 = v48.save.limited.last ? `${v48.save.limited.last.type}|${v48.save.limited.last.t}` : '';
    if (r.autoPaid > 0) { toast(`자동 적립 — 상업 빌딩 매출 +${fmtNum(r.autoPaid)}코인`, 1.6); refreshWalletUI(); if (v48State.panels.asset) v48RenderAssetPanel(); }
    if (lastLim2 !== lastLim) v48SettleLimited(t);
    v48UpdateMenus();
  }
  // idle 3D animation (moored yacht bob · parked helicopter)
  if (!v48State.cruise.active) v48UpdateYachtVisual(dt);
  if (!v48State.heli.active) v48UpdateHeliVisual(dt);
  // limited serial finish + badge on the mounted car
  v48ApplyLimitedVisual();
  // marina / helipad prompt
  const hit = v48BoardNear();
  v48State.prompt = hit;
  if (hit) {
    const label = v48PromptLabel(hit);
    if (elV48Prompt && !elV48Prompt.classList.contains('open')) elV48Prompt.classList.add('open');
    if (elV48PromptTxt && elV48PromptTxt.textContent !== label) elV48PromptTxt.textContent = label;
  } else if (elV48Prompt && elV48Prompt.classList.contains('open')) elV48Prompt.classList.remove('open');
  // auto-refresh open panels (1 s cadence) — accrual counters tick live
  if (v48State.panels.asset && (v48State.panelT = (v48State.panelT || 0) + dt) >= 1.0) { v48State.panelT = 0; v48RenderAssetPanel(); }
  if (v48State.panels.board && (v48State.panelBT = (v48State.panelBT || 0) + dt) >= 1.0) { v48State.panelBT = 0; v48RenderBoardPanel(); }
}
function v48Boot() {
  if (v48Place.helipad) { v48State.heli.s = v48Place.helipad.s; v48State.heli.lat = v48Place.helipad.lat; v48State.heli.alt = 0; }
  try { v48.tick(Date.now()); } catch (e) { /* */ }
  v48State.lastCarId = null;
  v48ApplyLimitedVisual();
  v48UpdateMenus();
}
function v48UpdateMenus() {
  if (elV48AssetMenuVal) {
    const owned = v48.save.commercial.owned.length; const v = v48.save.vehicles;
    elV48AssetMenuVal.textContent = `${owned}/4 · ${v.yacht.owned ? '요트' : ''}${v.heli.owned ? ' 헬기' : ''}`.trim() || '0/4';
  }
  if (elV48BoardMenuVal) {
    const m = v48.membership();
    elV48BoardMenuVal.textContent = `${m.tierName} · ${fmtNum(m.total)}`;
  }
}

// ------------------------------------------------------------------ panels
function v48CloseAllPanels(except) {
  for (const k of ['asset', 'board']) {
    if (k === except) continue;
    if (v48State.panels[k]) { v48State.panels[k] = false; const el = k === 'asset' ? elV48AssetPanel : elV48BoardPanel; if (el) el.classList.remove('open'); }
  }
}
function v48OpenPanel(k) {
  setMenuOpen(false);
  try { v43ClosePanelsExcept('v48-' + k); } catch (e) { /* */ }
  try { if (v46State.panels.salon) v46CloseSalonPanel(); if (v46State.panels.fashion) v46CloseFashionPanel(); } catch (e) { /* */ }
  v48CloseAllPanels(k);
  v48State.panels[k] = true;
  const el = k === 'asset' ? elV48AssetPanel : elV48BoardPanel;
  if (el) el.classList.add('open');
  if (k === 'asset') { v48.accrue(Date.now()); v48RenderAssetPanel(); }
  else { v48.noteBest(); if (v48MpOnline()) v48.reportBoard(false); v48RenderBoardPanel(); }
  try { audio.click(520); } catch (e) { /* */ }
}
function v48ClosePanel(k) { v48State.panels[k] = false; const el = k === 'asset' ? elV48AssetPanel : elV48BoardPanel; if (el) el.classList.remove('open'); }
if ($('v48AssetBtn')) $('v48AssetBtn').addEventListener('click', (e) => { e.stopPropagation(); v48OpenPanel('asset'); });
if ($('v48BoardBtn')) $('v48BoardBtn').addEventListener('click', (e) => { e.stopPropagation(); v48OpenPanel('board'); });
if (elV48AssetClose) elV48AssetClose.addEventListener('click', (e) => { e.stopPropagation(); v48ClosePanel('asset'); });
if (elV48BoardClose) elV48BoardClose.addEventListener('click', (e) => { e.stopPropagation(); v48ClosePanel('board'); });
for (const id of ['v48AssetPanel', 'v48BoardPanel']) { const p = $(id); if (p) p.addEventListener('pointerdown', (e) => e.stopPropagation()); }

function v48RenderAssetPanel() {
  if (!elV48AssetBody) return;
  v46Clear(elV48AssetBody);
  const now = Date.now();
  const online = v48MpOnline();
  const snap = v48.snapshot(now);
  const m = snap.membership;
  if (elV48AssetNote) { elV48AssetNote.textContent = online ? '온라인' : '로컬 자산'; elV48AssetNote.dataset.state = online ? 'ok' : 'off'; }
  // 1) portfolio summary
  { const sec = v44Sec('하이엔드 포트폴리오', `총자산 ${fmtNum(m.total)}코인 · ${m.tierName} 멤버십 · 지갑 ${fmtNum(save.coins)}코인`);
    const kv = v46El('div', 'v4-kv');
    v44Kv(kv, '총자산', `${fmtNum(m.total)}코인 → ${m.tierName} (${m.tierKo}) · ${m.next ? `다음 ${m.nextName} 까지 ${fmtNum(m.toNext)}코인` : '최상위 BLACK 등급'}`, 'ok');
    v44Kv(kv, '구성', `현금 ${fmtNum(m.breakdown.cash)} · 차량 ${fmtNum(m.breakdown.cars)} · 부동산 ${fmtNum(m.breakdown.properties)} · 상업 ${fmtNum(m.breakdown.commercial)} · 한정판 ${fmtNum(m.breakdown.limited)} · 요트 ${fmtNum(m.breakdown.yacht)} · 헬기 ${fmtNum(m.breakdown.heli)}`);
    v44Kv(kv, '매출 자동 적립', snap.commercial.auto ? 'ON — 1분마다 매출이 지갑으로 자동 입금' : 'OFF — [수령] 버튼으로 직접 받기', snap.commercial.auto ? 'ok' : '');
    sec.appendChild(kv); elV48AssetBody.appendChild(sec); }
  // 2) commercial buildings
  { const sec = v44Sec('상업 빌딩 · 가게 인수 — 패시브 수익', `도심 상업 건물 4곳 · 60초 주기 매출 · 보유 중에만 발생 · 보유 ${snap.commercial.owned.length}/4 · 오프라인 최대 12시간 적립`);
    const rowA = v46El('div', 'v4-row');
    rowA.appendChild(v45Btn(snap.commercial.auto ? '자동 적립 ON — 끄기' : '자동 적립 OFF — 켜기', 'v4-chip' + (snap.commercial.auto ? ' on' : ''), () => { v48.setAuto(!v48.save.commercial.auto); toast(v48.save.commercial.auto ? '매출 자동 적립 ON' : '매출 자동 적립 OFF — 수령 버튼으로 받기', 1.4); v48AfterAssetChange(); }, 'v48BizAuto'));
    rowA.appendChild(v45Btn('전체 수령', 'v4-btn', () => v48ClaimAll(), 'v48BizClaimAll'));
    sec.appendChild(rowA);
    for (const b of snap.commercial.list) {
      const card = v46El('div', 'v44-card' + (b.owned ? ' me' : ''));
      const top = v46El('div', 'c-top'); const bb = v46El('b', null, '');
      bb.appendChild(document.createTextNode(b.name)); bb.appendChild(v46El('i', 'v44-tag ' + (b.owned ? 'owned' : 'gold'), b.owned ? '보유' : b.kind));
      top.appendChild(bb); top.appendChild(v46El('span', null, `${fmtNum(b.price)}코인`)); card.appendChild(top);
      const desc = b.owned
        ? `매출 ${fmtNum(b.incomePerMin)}코인/분 · 미수령 ${fmtNum(b.unclaimed)}코인 · 누적 수익 ${fmtNum(b.total)}코인 (회수율 ${b.paybackPct}% · ${b.cycles}회 정산) · 회수까지 ${b.paybackLeftMin}분`
        : `${b.desc} — 매출 ${fmtNum(b.incomePerMin)}코인/분 · 회수 ${b.paybackLeftMin}분`;
      card.appendChild(v46El('div', 'c-desc', desc));
      const row = v46El('div', 'v4-row');
      if (!b.owned) {
        row.appendChild(v45Btn(`인수 ${fmtNum(b.price)}코인`, 'v4-btn', () => v48BuyBiz(b.id), 'v48BizBuy_' + b.id));
      } else {
        row.appendChild(v45Btn(`수령 +${fmtNum(b.unclaimed)}`, 'v4-btn', () => v48ClaimBiz(b.id), 'v48BizClaim_' + b.id));
        row.appendChild(v45Btn(`매각 +${fmtNum(b.refund + b.unclaimed)}`, 'v4-chip', () => v48SellBiz(b.id), 'v48BizSell_' + b.id));
      }
      card.appendChild(row); sec.appendChild(card);
    }
    elV48AssetBody.appendChild(sec); }
  // 3) yacht · helicopter
  { const sec = v44Sec('요트 · 헬리콥터 — 해안 선착장 · 도심 헬리패드', '구매 후 실제 3D 탈것 승선 → 수상 조종 / 비행');
    const vy = snap.vehicles.yacht, vh = snap.vehicles.heli;
    { // yacht
      const card = v46El('div', 'v44-card' + (vy.owned ? ' me' : ''));
      const top = v46El('div', 'c-top'); const bb = v46El('b', null, ''); bb.appendChild(document.createTextNode(YACHT_DEF.name)); bb.appendChild(v46El('i', 'v44-tag ' + (vy.owned ? 'owned' : 'gold'), vy.owned ? '보유' : '요트'));
      top.appendChild(bb); top.appendChild(v46El('span', null, `${fmtNum(YACHT_DEF.price)}코인`)); card.appendChild(top);
      card.appendChild(v46El('div', 'c-desc', vy.owned ? `${YACHT_DEF.desc} — 누적 ${vy.trips}회 항해 · ${fmtNum(Math.round(vy.km * 1000))} m · 최고 ${vy.topKmh.toFixed(0)} km/h` : `${YACHT_DEF.desc} — 해안 선착장(s 19,000) 정박`));
      const row = v46El('div', 'v4-row');
      if (!vy.owned) row.appendChild(v45Btn(`요트 인수 ${fmtNum(YACHT_DEF.price)}코인`, 'v4-btn', () => v48BuyVehicle('yacht'), 'v48YachtBuy'));
      else {
        row.appendChild(v45Btn('데크 투어', 'v4-chip', () => { v48CloseAllPanels(); v48BoardYacht('deck'); }, 'v48YachtTour'));
        row.appendChild(v45Btn('수상 조종', 'v4-btn', () => { v48CloseAllPanels(); if (state.appMode === 'drive') v48BoardYacht('helm'); else toast('도로에서 승선하세요 — 선착장으로 이동', 1.4); }, 'v48YachtHelm'));
        row.appendChild(v45Btn(`매각 +${fmtNum(Math.floor(YACHT_DEF.price * V48_RULES.SELL_REFUND))}`, 'v4-chip', () => v48SellVehicle('yacht'), 'v48YachtSell'));
      }
      card.appendChild(row); sec.appendChild(card);
    }
    { // helicopter
      const card = v46El('div', 'v44-card' + (vh.owned ? ' me' : ''));
      const top = v46El('div', 'c-top'); const bb = v46El('b', null, ''); bb.appendChild(document.createTextNode(HELI_DEF.name)); bb.appendChild(v46El('i', 'v44-tag ' + (vh.owned ? 'owned' : 'gold'), vh.owned ? '보유' : '헬기'));
      top.appendChild(bb); top.appendChild(v46El('span', null, `${fmtNum(HELI_DEF.price)}코인`)); card.appendChild(top);
      card.appendChild(v46El('div', 'c-desc', vh.owned ? `${HELI_DEF.desc} — 누적 ${vh.flights}회 비행 · 최고 고도 ${vh.maxAlt.toFixed(0)} m · 최고 ${vh.maxKmh.toFixed(0)} km/h · 착륙 ${vh.landings}회` : `${HELI_DEF.desc} — 도심 외곽 헬리패드`));
      const row = v46El('div', 'v4-row');
      if (!vh.owned) row.appendChild(v45Btn(`헬기 인수 ${fmtNum(HELI_DEF.price)}코인`, 'v4-btn', () => v48BuyVehicle('heli'), 'v48HeliBuy'));
      else {
        row.appendChild(v45Btn('탑승 · 비행', 'v4-btn', () => { v48CloseAllPanels(); if (state.appMode === 'drive') v48BoardHeli(); else toast('도로에서 탑승하세요 — 헬리패드로 이동', 1.4); }, 'v48HeliBoardBtn'));
        row.appendChild(v45Btn(`매각 +${fmtNum(Math.floor(HELI_DEF.price * V48_RULES.SELL_REFUND))}`, 'v4-chip', () => v48SellVehicle('heli'), 'v48HeliSell'));
      }
      card.appendChild(row); sec.appendChild(card);
    }
    elV48AssetBody.appendChild(sec); }
  // 4) limited-edition supercars — 3 models × 100 serials
  { const sec = v44Sec('희귀 한정판 슈퍼카 — 시리얼 #001 / 100', '3종 × 100대 한정 · 시리얼 지정 구매(번호별 프리미엄 가격) · 경매(입찰 → 타이머 정산 / 즉시구매) · 차고 편입 + 3D 시리얼 배지');
    for (const def of LIMITED_DEFS) {
      const owned = snap.limited.owned.filter((r) => r.model === def.id);
      const card = v46El('div', 'v44-card' + (owned.length ? ' me' : ''));
      const top = v46El('div', 'c-top'); const bb = v46El('b', null, '');
      bb.appendChild(document.createTextNode(def.name)); bb.appendChild(v46El('i', 'v44-tag ' + (owned.length ? 'owned' : 'gold'), owned.length ? `보유 ${owned.length}/100` : `#001~#100`));
      top.appendChild(bb); top.appendChild(v46El('span', null, `${fmtNum(def.basePrice)}~`)); card.appendChild(top);
      card.appendChild(v46El('div', 'c-desc', `${def.desc} · 베이스 ${def.baseCarName} · #001 ${fmtNum(serialPrice(def, 1))} · #002~010 ${fmtNum(serialPrice(def, 2))} · #011~050 ${fmtNum(serialPrice(def, 11))} · #051~100 ${fmtNum(serialPrice(def, 51))}코인`));
      // house auction
      const offer = v48.houseListing(def.id, now);
      if (offer) {
        const aDesc = offer.topBid != null
          ? `경매 진행 중 — ${fmtSerial(offer.serial)} 최고 입찰 ${fmtNum(offer.topBid)}코인 (나) · 남은 ${v47PlateFmtLeft(offer.endsAt - now)} · 다음 최소 ${fmtNum(offer.topBid + offer.bidStep)}코인`
          : `오늘의 경매 — ${fmtSerial(offer.serial)} / ${V48_RULES.SERIAL_MAX} · 시작가 ${fmtNum(offer.startPrice)}코인 · 입찰 단위 ${fmtNum(offer.bidStep)}코인 · 즉시구매 ${fmtNum(offer.buyNow)}코인`;
        card.appendChild(v46El('div', 'c-desc', aDesc));
        const rowA = v46El('div', 'v4-row');
        const iAmTop = offer.topBid != null && offer.topBidder === 'me';
        const bBid = v45Btn(iAmTop ? `최고 입찰자 · ${fmtNum(offer.topBid)}코인` : `${offer.topBid != null ? '입찰' : '입찰 시작'} ${fmtNum(offer.topBid != null ? offer.topBid + offer.bidStep : offer.startPrice)}코인`, 'v4-chip' + (iAmTop ? ' on' : ''), () => v48LimitedBid(def.id, null), 'v48LimBid_' + def.id);
        if (iAmTop) { bBid.disabled = true; bBid.style.opacity = '0.55'; }
        rowA.appendChild(bBid);
        rowA.appendChild(v45Btn(`즉시구매 ${fmtNum(offer.buyNow)}코인`, 'v4-btn', () => v48LimitedBuyNow(def.id), 'v48LimBuyNow_' + def.id));
        card.appendChild(rowA);
      } else card.appendChild(v46El('div', 'c-desc', '100대 모두 보유 — 한정판 컬렉션 완성'));
      // direct serial pick
      const inpRow = v46El('div', 'v4-row');
      const inp = v46El('input', null, null); inp.id = 'v48LimSerialInput_' + def.id; inp.type = 'number'; inp.min = '1'; inp.max = '100'; inp.placeholder = '시리얼 1~100';
      inp.value = v48State.serialInput[def.id] != null ? v48State.serialInput[def.id] : '7';
      inp.style.cssText = 'width:96px;padding:6px 8px;background:rgba(255,255,255,0.05);border:1px solid var(--line);color:#F1EFEA;font-family:var(--sans);font-size:12px;border-radius:2px;';
      inp.addEventListener('input', () => { v48State.serialInput[def.id] = inp.value; const pv = $(`v48LimSerialBuy_${def.id}`); if (pv) { const n = parseInt(String(inp.value).replace(/[^0-9]/g, ''), 10); const pr = serialPrice(def, n); pv.textContent = pr ? `시리얼 구매 ${fmtRound(pr)}코인` : '시리얼 1~100'; } });
      inp.addEventListener('pointerdown', (e) => e.stopPropagation());
      inpRow.appendChild(inp);
      const cur = parseInt(String(v48State.serialInput[def.id] != null ? v48State.serialInput[def.id] : '7').replace(/[^0-9]/g, ''), 10);
      const curP = serialPrice(def, cur);
      inpRow.appendChild(v45Btn(curP ? `시리얼 구매 ${fmtRound(curP)}코인` : '시리얼 1~100', 'v4-btn', () => v48LimitedBuySerial(def.id), 'v48LimSerialBuy_' + def.id));
      card.appendChild(inpRow);
      // owned serials with equip / unequip
      for (const rec of owned) {
        const eq = snap.limited.equipped === rec.id;
        const rrow = v46El('div', 'v4-row');
        rrow.appendChild(v46El('span', 'v47-plate-chip ' + (eq ? 'gold' : 'none'), `${def.name.split(' ').slice(-2).join(' ')} ${fmtSerial(rec.serial)}/${V48_RULES.SERIAL_MAX}`));
        if (eq) rrow.appendChild(v45Btn('장착 해제', 'v4-chip', () => v48UnequipLimited(), 'v48LimUnequip_' + def.id + '_' + rec.serial));
        else rrow.appendChild(v45Btn('장착', 'v4-btn', () => v48EquipLimited(def.id, rec.serial), 'v48LimEquip_' + def.id + '_' + rec.serial));
        card.appendChild(rrow);
      }
      sec.appendChild(card);
    }
    elV48AssetBody.appendChild(sec); }
  // 5) link to the billionaire board
  { const sec = v44Sec('억만장자 리더보드 · 멤버십 카드', `${m.tierName} 멤버십 · 총자산 ${fmtNum(m.total)}코인`);
    sec.appendChild(v46El('div', 'c-desc', `현재 등급 ${m.tierName} (${m.tierKo}) · ${m.next ? `다음 ${m.nextName} 까지 ${fmtNum(m.toNext)}코인 (${Math.round(m.progress * 100)}%)` : '최상위 BLACK 등급 달성'} — [억만장자 랭킹]에서 카드와 리더보드를 확인하세요.`));
    const row = v46El('div', 'v4-row');
    row.appendChild(v45Btn('억만장자 랭킹 열기', 'v4-btn', () => v48OpenPanel('board'), 'v48OpenBoardBtn'));
    sec.appendChild(row); elV48AssetBody.appendChild(sec); }
}
function fmtRound(n) { return fmtNum(Math.round(Number(n) || 0)); }

function v48RenderBoardPanel() {
  if (!elV48BoardBody) return;
  v46Clear(elV48BoardBody);
  const view = v48.boardView();
  const card = v48.card(v48MpName());
  const m = v48.membership();
  if (elV48BoardNote) { elV48BoardNote.textContent = view.online ? '온라인 리더보드' : '로컬 기록'; elV48BoardNote.dataset.state = view.online ? 'ok' : 'off'; }
  // membership card
  const c = v46El('div', 'v48-card tier-' + card.tier); c.id = 'v48Card'; c.dataset.tier = card.tier;
  c.appendChild(v46El('div', 'vc-top', 'SNOW DRIFT 3D · BILLIONAIRE MEMBERSHIP · 자동 승급'));
  const tierEl = v46El('div', 'vc-tier', `${card.tierName} · ${card.tierKo}`); tierEl.id = 'v48CardTier'; c.appendChild(tierEl);
  const totEl = v46El('div', 'vc-total', `${fmtNum(card.total)} 코인`); totEl.id = 'v48CardTotal'; c.appendChild(totEl);
  const noEl = v46El('div', 'vc-no', card.number); noEl.id = 'v48CardNo'; c.appendChild(noEl);
  const bar = v46El('div', 'vc-bar'); const fill = v46El('i'); fill.id = 'v48CardProgress'; fill.style.width = `${Math.round(card.progress * 100)}%`; bar.appendChild(fill); c.appendChild(bar);
  const nextEl = v46El('div', 'vc-progress-txt', card.next ? `다음 등급 ${card.nextName} 까지 ${fmtNum(card.toNext)}코인 · ${Math.round(card.progress * 100)}%` : '최상위 BLACK 등급 — 총자산 200,000코인 이상'); nextEl.id = 'v48CardNext'; c.appendChild(nextEl);
  const holder = v46El('div', 'vc-holder'); holder.appendChild(v46El('span', null, `MEMBER · ${card.holder}`)); holder.appendChild(v46El('span', null, 'V4.8 · NON-TRANSFERABLE')); c.appendChild(holder);
  elV48BoardBody.appendChild(c);
  // breakdown
  { const sec = v44Sec('총자산 실시간 계산', `현금 + 보유 차량 + 부동산 + 상업 빌딩 + 한정판 + 요트 + 헬기 = ${fmtNum(m.total)}코인`);
    const kv = v46El('div', 'v4-kv');
    v44Kv(kv, '현금', `${fmtNum(m.breakdown.cash)}코인`);
    v44Kv(kv, '보유 차량', `${fmtNum(m.breakdown.cars)}코인 (${(save.ownedCars || []).length}대)`);
    v44Kv(kv, '부동산', `${fmtNum(m.breakdown.properties)}코인 (${(save.ownedProperties || []).length}채)`);
    v44Kv(kv, '상업 빌딩', `${fmtNum(m.breakdown.commercial)}코인 (${v48.save.commercial.owned.length}/4)`);
    v44Kv(kv, '한정판 슈퍼카', `${fmtNum(m.breakdown.limited)}코인 (${v48.save.limited.owned.length}대)`);
    v44Kv(kv, '요트 · 헬기', `${fmtNum(m.breakdown.yacht)} + ${fmtNum(m.breakdown.heli)}코인`);
    v44Kv(kv, '총자산', `${fmtNum(m.total)}코인 → ${m.tierName}`, 'ok');
    sec.appendChild(kv); elV48BoardBody.appendChild(sec); }
  // tiers
  { const sec = v44Sec('멤버십 등급 — SILVER → GOLD → BLACK', '총자산이 기준을 넘으면 카드가 자동으로 승급됩니다');
    for (const t of MEMBERSHIP_TIERS) {
      const cur = t.id === card.tier;
      const row = v46El('div', 'v44-card' + (cur ? ' me' : ''));
      const top = v46El('div', 'c-top'); const bb = v46El('b', null, ''); bb.appendChild(document.createTextNode(`${t.name} · ${t.ko}`)); bb.appendChild(v46El('i', 'v44-tag ' + (cur ? 'owned' : 'gold'), cur ? '현재 등급' : `총자산 ${fmtNum(t.min)}코인~`)); top.appendChild(bb);
      row.appendChild(top); row.appendChild(v46El('div', 'c-desc', t.desc)); sec.appendChild(row);
    }
    elV48BoardBody.appendChild(sec); }
  // billionaire leaderboard
  { const sec = v44Sec('억만장자 리더보드', view.honestLabel);
    const list = v46El('div', 'v48-lb'); list.id = 'v48BoardList';
    for (const e of view.entries) {
      const row = v46El('div', 'v48-lb-row' + (e.isMe ? ' me' : ''));
      row.appendChild(v46El('span', 'lb-rank', `#${e.rank}`));
      row.appendChild(v46El('span', 'lb-name', e.isMe ? `${e.name} (나)` : e.name));
      row.appendChild(v46El('span', 'lb-tier t-' + e.tier, String(e.tier).toUpperCase()));
      row.appendChild(v46El('span', 'lb-total', `${fmtNum(e.total)}코인`));
      list.appendChild(row);
    }
    sec.appendChild(list);
    const row = v46El('div', 'v4-row');
    row.appendChild(v45Btn(view.online ? '자산 보고 · 리더보드 갱신' : '총자산 갱신', 'v4-btn', () => { const r = v48RefreshBoard(true); toast(r.ok ? '자산 보고 전송 — 같은 방 실제 플레이어와 순위 비교' : (view.online ? '잠시 후 다시 시도하세요' : '로컬 기록 갱신 — 온라인 방에 접속하면 실제 플레이어와 비교됩니다'), 1.6); }, 'v48BoardRefresh'));
    sec.appendChild(row);
    sec.appendChild(v46El('div', 'c-desc', `역대 최고 총자산 ${fmtNum(view.best)}코인${view.bestAt ? ` · ${new Date(view.bestAt).toLocaleString('ko-KR', { hour12: false })}` : ''} · 온라인 보고 ${v48.save.board.reports}회 · ${view.online ? '온라인 방 접속 중 — asset_report → asset_board (실제 플레이어만)' : '오프라인 — 다른 플레이어 순위는 표시하지 않습니다'}`));
    if (view.online && view.myRank) sec.appendChild(v46El('div', 'c-desc', `내 순위 #${view.myRank} / ${view.entries.length}명`));
    elV48BoardBody.appendChild(sec); }
}

// ------------------------------------------------------------------ debug / test API (__game.v48)
const v48DebugApi = {
  state: (nowMs) => v48.snapshot(nowMs == null ? Date.now() : nowMs),
  tierInfo: (total) => { const r = tierForTotal(Number(total) || 0); return { total: Number(total) || 0, tier: r.cur.id, tierName: r.cur.name, tierKo: r.cur.ko, next: r.next ? r.next.id : null, nextName: r.next ? r.next.name : null, nextMin: r.next ? r.next.min : null, progress: r.progress, toNext: r.toNext }; },
  membership: () => v48.membership(), card: () => v48.card(v48MpName()), board: () => v48.boardView(), applyBoard: (msg) => v48OnAssetBoard(msg), reportBoard: (force) => v48.reportBoard(force),
  simOnline: (on, selfId, name) => { const o = v48State.simOnline; o.on = !!on; if (selfId) o.selfId = String(selfId); if (name) o.name = String(name); if (!on) { o.sent.length = 0; } v48UpdateMenus(); return { on: o.on, selfId: o.selfId, name: o.name }; },
  simSent: () => v48State.simOnline.sent.slice(),
  total: () => v48.assetsBreakdown(),
  constants: { ...V48_RULES }, defs: { commercial: COMMERCIAL_DEFS.map((d) => ({ ...d })), yacht: { ...YACHT_DEF }, heli: { ...HELI_DEF }, limited: LIMITED_DEFS.map((d) => ({ ...d })), tiers: MEMBERSHIP_TIERS.map((t) => ({ ...t })) },
  place: () => ({ commercial: (world.v48Slots || []).map((v) => ({ id: v.id, name: v.name, ci: v.ci, s: Math.round(v.s), side: v.side, len: v.len, depth: v.depth, h: v.h, tpl: v.tpl })), audit: { ...v48Place.commercialAudit }, helipad: v48Place.helipad ? { ci: v48Place.helipad.ci, s: Math.round(v48Place.helipad.s), lat: Math.round(v48Place.helipad.lat), side: v48Place.helipad.side } : null }),
  // commercial
  buyBiz: (id) => v48BuyBiz(id), sellBiz: (id) => v48SellBiz(id), claimBiz: (id) => v48ClaimBiz(id), claimAll: () => v48ClaimAll(),
  setAuto: (on) => { const r = v48.setAuto(on); v48AfterAssetChange(); return r; },
  accrue: (ms) => v48.accrue(ms == null ? Date.now() : ms), tick: (ms) => { const r = v48.tick(ms == null ? Date.now() : ms); v48AfterAssetChange(); return r; },
  commercial: (ms) => v48.commercialList(ms == null ? Date.now() : ms),
  // vehicles
  buyVehicle: (k) => v48BuyVehicle(k), sellVehicle: (k) => v48SellVehicle(k),
  boardYacht: (mode) => v48BoardYacht(mode || 'deck'), setYachtMode: (m) => v48SetYachtMode(m), exitYacht: () => v48ExitYacht(),
  setHeli: (o = {}) => { const h = v48State.heli; for (const k of ['s', 'lat', 'alt', 'yaw', 'fwd', 'vspd']) if (o[k] != null) h[k] = Number(o[k]); return { s: h.s, lat: h.lat, alt: h.alt, yaw: h.yaw }; },
  setCruise: (o = {}) => { const c = v48State.cruise; for (const k of ['s', 'lat', 'hdg', 'speed']) if (o[k] != null) c[k] = Number(o[k]); c.camInit = false; return { s: c.s, lat: c.lat, hdg: c.hdg, speed: c.speed }; },
  boardHeli: () => v48BoardHeli(), exitHeli: () => v48ExitHeli(),
  cruise: () => ({ active: v48State.cruise.active, mode: v48State.cruise.mode, s: +v48State.cruise.s.toFixed(2), lat: +v48State.cruise.lat.toFixed(2), hdg: +v48State.cruise.hdg.toFixed(3), speed: +v48State.cruise.speed.toFixed(2), kmh: +(Math.abs(v48State.cruise.speed) * 3.6).toFixed(1), dist: +v48State.cruise.dist.toFixed(1), topKmh: +v48State.cruise.topKmh.toFixed(1), seconds: +v48State.cruise.seconds.toFixed(1),
    hud: { open: !!(elV48CruiseHud && elV48CruiseHud.classList.contains('open')), spd: elV48CruiseSpd ? elV48CruiseSpd.textContent : '', mode: elV48CruiseMode ? elV48CruiseMode.textContent : '', info: elV48CruiseInfo ? elV48CruiseInfo.textContent : '' }, bodyClass: document.body.classList.contains('v48-cruise'), camera: camera.position.toArray().map((v) => +v.toFixed(2)) }),
  heli: () => ({ active: v48State.heli.active, s: +v48State.heli.s.toFixed(2), lat: +v48State.heli.lat.toFixed(2), alt: +v48State.heli.alt.toFixed(3), yaw: +v48State.heli.yaw.toFixed(3), vspd: +v48State.heli.vspd.toFixed(2), fwd: +v48State.heli.fwd.toFixed(2), rotor: +v48State.heli.rotor.toFixed(3), kmh: +(Math.abs(v48State.heli.fwd) * 3.6).toFixed(1), maxAlt: +v48State.heli.maxAlt.toFixed(2), topKmh: +v48State.heli.topKmh.toFixed(1), landings: v48State.heli.landings, airborne: v48State.heli.airborne, seconds: +v48State.heli.seconds.toFixed(1),
    hud: { open: !!(elV48HeliHud && elV48HeliHud.classList.contains('open')), alt: elV48HeliAlt ? elV48HeliAlt.textContent : '', spd: elV48HeliSpd ? elV48HeliSpd.textContent : '', rotor: elV48HeliRotor ? elV48HeliRotor.textContent : '', info: elV48HeliInfo ? elV48HeliInfo.textContent : '' }, bodyClass: document.body.classList.contains('v48-heli'), camera: camera.position.toArray().map((v) => +v.toFixed(2)), pos: v48HeliPos.y ? [+v48HeliPos.x.toFixed(2), +v48HeliPos.y.toFixed(2), +v48HeliPos.z.toFixed(2)] : null }),
  driveKeys: (o = {}) => { for (const k of ['up', 'down', 'left', 'right', 'nitro', 'brake']) if (o[k] != null) keys[k] = !!o[k]; return { up: keys.up, down: keys.down, left: keys.left, right: keys.right }; },
  heliKeys: (o = {}) => { const K = v48State.heli.keys; for (const k of Object.keys(K)) if (o[k] != null) K[k] = !!o[k]; return { ...K }; },
  // limited
  buySerial: (m, s) => { const r = v48.buySerial(m, s); v48AfterAssetChange(); return r; }, buySerialAndEquip: (m) => v48LimitedBuySerial(m),
  bid: (m, amt) => v48LimitedBid(m, amt), buyNow: (m) => v48LimitedBuyNow(m), settle: (ms) => v48SettleLimited(ms),
  houseOffer: (m, ms) => v48.houseListing(m, ms == null ? Date.now() : ms), slotSerial: (m, ms) => v48.slotSerial(m, ms == null ? Date.now() : ms), serialPrice: (m, s) => serialPrice(m, s),
  equip: (m, s) => v48EquipLimited(m, s), unequip: () => v48UnequipLimited(),
  setSerialInput: (m, v) => { v48State.serialInput[m] = String(v); return v48State.serialInput[m]; },
  limited: () => ({ badgeLayout: v48BadgeLayout ? { ...v48BadgeLayout } : null, owned: JSON.parse(JSON.stringify(v48.save.limited.owned)), equipped: v48.save.limited.equipped, auctions: JSON.parse(JSON.stringify(v48.save.limited.auctions)), stats: { ...v48.save.limited.stats }, last: v48.save.limited.last ? JSON.parse(JSON.stringify(v48.save.limited.last)) : null,
    active: v48ActiveLimited() ? { id: v48ActiveLimited().rec.id, model: v48ActiveLimited().rec.model, serial: v48ActiveLimited().rec.serial, name: v48ActiveLimited().def.name, paint: '#' + v48ActiveLimited().def.paint.toString(16).padStart(6, '0') } : null,
    badge: v48State.badge ? { name: v48State.badge.name, inScene: !!v48State.badge.parent, pos: v48State.badge.position.toArray().map((v) => +v.toFixed(3)), hasMap: !!(v48State.badge.material && v48State.badge.material.map) } : null,
    hud: { open: !!(elV48SerialHud && elV48SerialHud.classList.contains('open')), name: elV48SerialHudName ? elV48SerialHudName.textContent : '', no: elV48SerialHudNo ? elV48SerialHudNo.textContent : '', tier: elV48SerialHudTier ? elV48SerialHudTier.textContent : '' },
    car: { id: state.carId, paint: car && car.M && car.M.paint ? '#' + car.M.paint.color.getHexString() : null, rim: car && car.M && car.M.rim ? '#' + car.M.rim.color.getHexString() : null, caliper: car && car.M && car.M.caliper ? '#' + car.M.caliper.color.getHexString() : null, inGarage: (save.ownedCars || []).slice() } }),
  // 3D groups
  world: () => {
    const out = {};
    for (const k of ['marina', 'yacht', 'helipad', 'heli']) {
      const g = v48State.groups[k]; if (!g) { out[k] = null; continue; }
      const names = {}; let meshes = 0; g.traverse((o) => { if (o.isMesh) meshes += 1; if (o.name) names[o.name] = (names[o.name] || 0) + 1; });
      out[k] = { meshes, names, inWorld: !!g.parent, pos: g.position.toArray().map((v) => +v.toFixed(2)), visible: g.visible };
    }
    return out;
  },
  prompt: () => ({ open: !!(elV48Prompt && elV48Prompt.classList.contains('open')), text: elV48PromptTxt ? elV48PromptTxt.textContent : '', kind: v48State.prompt ? v48State.prompt.kind : null }),
  interact: () => v48PromptInteract(),
  panel: (k) => { const isA = k !== 'board'; const body = isA ? elV48AssetBody : elV48BoardBody; const el = isA ? elV48AssetPanel : elV48BoardPanel; return { open: v48State.panels[isA ? 'asset' : 'board'], domOpen: !!(el && el.classList.contains('open')), note: (isA ? elV48AssetNote : elV48BoardNote) ? (isA ? elV48AssetNote : elV48BoardNote).textContent : '', cards: body ? body.querySelectorAll('.v44-card').length : 0, buttons: body ? body.querySelectorAll('button').length : 0, text: body ? body.textContent.slice(0, 2400) : '', html: body ? body.innerHTML.length : 0, card: body && body.querySelector('#v48Card') ? { tier: body.querySelector('#v48Card').dataset.tier, text: body.querySelector('#v48Card').textContent.slice(0, 220) } : null, rows: body ? body.querySelectorAll('#v48BoardList .v48-lb-row').length : 0 } },
  open: (k) => v48OpenPanel(k || 'asset'), close: (k) => v48ClosePanel(k || 'asset'),
  save: () => JSON.parse(JSON.stringify(save.v48)),
};

try { v48BuildGroups(); } catch (e) { console.warn('v48 groups init failed', e); }

// =====================================================================================
// V4.9 — 오너십 · 랜드마크 과시
//   ① 프라이빗 아일랜드 별장 (AURORA CAY) — 요트 선착장 · 헬기 헬리패드로만 입장 · 실내/인피니티 풀/조명 무드/휴식
//   ② 커스텀 브랜드 창업 — 캔버스 로고(brandLogoTex) + 튜닝샵 프랜차이즈 3지점(도심 · 해안 · 인제 패독) + 차량 데칼 · 매장 간판
//   ③ 도심 대형 LED 전광판 3곳 — 타워 월 · 스카이 게이트 · 파일론 (단기/장기 임대 · 실시간 캔버스 송출)
// =====================================================================================
const elV49OwnPanel = $('v49OwnPanel'), elV49OwnBody = $('v49OwnBody'), elV49OwnNote = $('v49OwnNote'), elV49OwnClose = $('v49OwnClose'), elV49OwnMenuVal = $('v49OwnMenuVal');
const elV49Prompt = $('v49Prompt'), elV49PromptTxt = $('v49PromptTxt');
const elV49Hud = $('v49IslandHud'), elV49HudView = $('v49IslandView'), elV49HudMood = $('v49IslandMood'), elV49HudInfo = $('v49IslandInfo');

const v49 = createOwnershipSystem({
  save, now: () => Date.now(), persist: () => persist(),
  getSelfName: () => { try { return v48MpName() || '드라이버'; } catch (e) { return '드라이버'; } },
});

const v49State = {
  panels: { own: false },
  island: { active: false, from: null, view: 'arrival', t: 0, seconds: 0 },
  prompt: null,
  groups: { island: null, branches: {}, billboards: {}, inje: null },
  lights: { poolMat: null, poolLight: null, interior: [], stringMat: null, party: [], glassMats: [], ledMats: [], fireMat: null, tvMat: null, lampMats: [] },
  tex: { sign: {}, bill: {}, decal: null },
  branchMats: {},
  brandDecal: { meshes: [], key: '', sig: '' },
  bb: { animT: 0, frame: 0, info: {} },
  islandCenter: { x: 0, z: 0, yaw: 0, tx: 0, tz: 0, rx: 0, rz: 0 },
  tickT: 0, panelT: 0,
  brandDraft: { name: '', emblem: 'hex', color: '#C8A96A' },
  adDraft: null,
  counts: { signDraws: 0, decalDraws: 0, billDraws: 0 },
};

// ------------------------------------------------------------------ canvas helpers
function v49Tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'); if (draw) draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { canvas: c, ctx, tex: t, w, h };
}
function v49RoundRect(x, px, py, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  x.beginPath(); x.moveTo(px + rr, py); x.lineTo(px + w - rr, py); x.quadraticCurveTo(px + w, py, px + w, py + rr);
  x.lineTo(px + w, py + h - rr); x.quadraticCurveTo(px + w, py + h, px + w - rr, py + h); x.lineTo(px + rr, py + h);
  x.quadraticCurveTo(px, py + h, px, py + h - rr); x.lineTo(px, py + rr); x.quadraticCurveTo(px, py, px + rr, py); x.closePath();
}
function v49FitFont(x, text, maxW, start, weight, fam) {
  let fs = start; x.font = `${weight} ${fs}px ${fam || 'sans-serif'}`;
  while (fs > 12 && x.measureText(text).width > maxW) { fs -= 2; x.font = `${weight} ${fs}px ${fam || 'sans-serif'}`; }
  return fs;
}
function v49BrandSig() { const b = v49.brandState(); return b.created ? `${b.name}|${b.emblem}|${b.color}` : ''; }
function v49HexToInt(hex) { const n = parseInt(String(hex || '').replace('#', ''), 16); return Number.isFinite(n) ? n : 0xC8A96A; }

// geometric emblem #1..#6 — every emblem is drawn on a canvas (filled shape + bg-coloured inner cut + detail)
function v49DrawEmblem(x, cx, cy, r, color, emblem, bg) {
  x.save(); x.translate(cx, cy);
  x.fillStyle = color; x.strokeStyle = color; x.lineJoin = 'miter'; x.lineCap = 'butt';
  if (emblem === 'orbit') {
    x.lineWidth = Math.max(2, r * 0.15); x.beginPath(); x.arc(0, 0, r * 0.92, 0, Math.PI * 2); x.stroke();
    x.beginPath(); x.arc(0, 0, r * 0.33, 0, Math.PI * 2); x.fill();
    for (let i = 0; i < 3; i += 1) { const a = i * Math.PI * 2 / 3 - Math.PI / 2; x.beginPath(); x.arc(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92, r * 0.17, 0, Math.PI * 2); x.fill(); }
  } else if (emblem === 'diamond') {
    x.beginPath(); x.moveTo(0, -r); x.lineTo(r * 0.84, 0); x.lineTo(0, r); x.lineTo(-r * 0.84, 0); x.closePath(); x.fill();
    x.fillStyle = bg; x.beginPath(); x.moveTo(0, -r * 0.58); x.lineTo(r * 0.48, 0); x.lineTo(0, r * 0.58); x.lineTo(-r * 0.48, 0); x.closePath(); x.fill();
    x.fillStyle = color; x.beginPath(); x.moveTo(0, -r * 0.26); x.lineTo(r * 0.2, 0); x.lineTo(0, r * 0.26); x.lineTo(-r * 0.2, 0); x.closePath(); x.fill();
  } else if (emblem === 'hex') {
    const hex = (rad) => { x.beginPath(); for (let i = 0; i < 6; i += 1) { const a = i * Math.PI / 3 - Math.PI / 2; const px = Math.cos(a) * rad, py = Math.sin(a) * rad; if (i === 0) x.moveTo(px, py); else x.lineTo(px, py); } x.closePath(); };
    hex(r); x.fill(); x.fillStyle = bg; hex(r * 0.62); x.fill();
    x.fillStyle = color; x.fillRect(-r * 0.5, -r * 0.15, r * 1.0, r * 0.3);
  } else if (emblem === 'bolt') {
    x.beginPath(); x.moveTo(r * 0.18, -r); x.lineTo(-r * 0.55, r * 0.1); x.lineTo(-r * 0.02, r * 0.1); x.lineTo(-r * 0.22, r); x.lineTo(r * 0.58, -r * 0.16); x.lineTo(r * 0.06, -r * 0.16); x.closePath(); x.fill();
  } else if (emblem === 'crest') {
    x.beginPath(); x.moveTo(-r * 0.82, -r * 0.86); x.lineTo(r * 0.82, -r * 0.86); x.lineTo(r * 0.82, r * 0.1); x.quadraticCurveTo(r * 0.7, r * 0.78, 0, r); x.quadraticCurveTo(-r * 0.7, r * 0.78, -r * 0.82, r * 0.1); x.closePath(); x.fill();
    x.fillStyle = bg; x.beginPath(); x.moveTo(-r * 0.52, -r * 0.56); x.lineTo(r * 0.52, -r * 0.56); x.lineTo(r * 0.52, r * 0.02); x.quadraticCurveTo(r * 0.42, r * 0.46, 0, r * 0.62); x.quadraticCurveTo(-r * 0.42, r * 0.46, -r * 0.52, r * 0.02); x.closePath(); x.fill();
    x.fillStyle = color; x.beginPath(); x.moveTo(0, -r * 0.3); x.lineTo(r * 0.3, r * 0.14); x.lineTo(0, r * 0.34); x.lineTo(-r * 0.3, r * 0.14); x.closePath(); x.fill();
  } else { // apex
    x.beginPath(); x.moveTo(0, -r); x.lineTo(r * 0.96, r * 0.84); x.lineTo(-r * 0.96, r * 0.84); x.closePath(); x.fill();
    x.fillStyle = bg; x.beginPath(); x.moveTo(0, -r * 0.42); x.lineTo(r * 0.56, r * 0.62); x.lineTo(-r * 0.56, r * 0.62); x.closePath(); x.fill();
    x.fillStyle = color; x.beginPath(); x.moveTo(0, r * 0.02); x.lineTo(r * 0.22, r * 0.5); x.lineTo(-r * 0.22, r * 0.5); x.closePath(); x.fill();
  }
  x.restore();
}

// ---- brand logo canvases: ① car decal (transparent 2:1) ② store sign (4:1) ③ preview -------------------
function v49DrawBrandDecal(x, w, h) {
  x.clearRect(0, 0, w, h);
  const b = v49.brandState(); if (!b.created) return;
  const col = b.color;
  // light vinyl plate so the brand decal reads clearly on any paint (dark cars included)
  x.fillStyle = 'rgba(244,242,236,0.96)'; v49RoundRect(x, 8, 8, w - 16, h - 16, 26); x.fill();
  x.strokeStyle = col; x.lineWidth = 8; v49RoundRect(x, 12, 12, w - 24, h - 24, 22); x.stroke();
  x.fillStyle = '#0b0d11'; x.beginPath(); x.arc(h * 0.52, h * 0.5, h * 0.34, 0, Math.PI * 2); x.fill();
  v49DrawEmblem(x, h * 0.52, h * 0.5, h * 0.22, col, b.emblem, '#0b0d11');
  const tx = h * 0.98, maxW = w - tx - 26;
  const fs = v49FitFont(x, b.name, maxW, 64, 800);
  x.fillStyle = '#14171d'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(b.name, tx, h * 0.42);
  x.fillStyle = col; x.font = '800 23px sans-serif'; x.fillText('TUNING BRAND · OWNER', tx + 2, h * 0.71);
  x.fillStyle = 'rgba(20,23,29,0.62)'; x.font = '700 17px sans-serif'; x.fillText(`EMBLEM ${b.emblem.toUpperCase()} · ${fs >= 40 ? 'SIGNATURE' : 'COMPACT'}`, tx + 2, h * 0.86);
}
function v49DrawBranchSign(id) {
  const H = v49State.tex.sign[id]; if (!H) return;
  const x = H.ctx, w = H.w, h = H.h;
  const def = franchiseDef(id); const b = v49.brandState();
  const fr = v49.franchiseList().find((f) => f.id === id) || { open: false, level: 0 };
  const accent = b.created ? b.color : '#' + (def.accent || 0x4c8dff).toString(16).padStart(6, '0');
  const bg = '#0b0e14';
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  const grad = x.createLinearGradient(0, 0, w, h); grad.addColorStop(0, 'rgba(255,255,255,0.06)'); grad.addColorStop(0.55, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(255,255,255,0.03)');
  x.fillStyle = grad; x.fillRect(0, 0, w, h);
  x.strokeStyle = accent; x.lineWidth = 8; x.strokeRect(6, 6, w - 12, h - 12);
  const lines = [];
  if (b.created) {
    x.fillStyle = '#0b0d11'; x.beginPath(); x.arc(142, h / 2, 86, 0, Math.PI * 2); x.fill();
    x.strokeStyle = accent; x.lineWidth = 6; x.beginPath(); x.arc(142, h / 2, 86, 0, Math.PI * 2); x.stroke();
    v49DrawEmblem(x, 142, h / 2, 52, accent, b.emblem, '#0b0d11');
    x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    x.fillStyle = '#F6F2EA'; const fs = v49FitFont(x, b.name, 520, 96, 800); x.fillText(b.name, 256, 118);
    x.fillStyle = accent; x.font = '700 30px sans-serif'; x.fillText(`${def.name} · ${def.en}`, 258, 166);
    x.fillStyle = 'rgba(241,239,234,0.72)'; x.font = '600 22px sans-serif';
    const stateTxt = fr.open ? `OPEN · Lv ${fr.level} · ${fr.incomePerMin}코인/분` : 'BRAND FRANCHISE · 개점 가능';
    x.fillText(stateTxt, 258, 206);
    x.textAlign = 'right'; x.fillStyle = fr.open ? '#7CFFB2' : 'rgba(241,239,234,0.5)'; x.font = '800 30px sans-serif';
    x.fillText(fr.open ? '● OPEN' : '○ CLOSED', w - 34, 78);
    x.fillStyle = 'rgba(241,239,234,0.45)'; x.font = '700 18px sans-serif'; x.fillText('SNOW DRIFT 3D · TUNING FRANCHISE', w - 34, h - 30);
    lines.push(b.name, def.name, def.en, stateTxt, fr.open ? 'OPEN' : 'CLOSED');
  } else {
    x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    x.fillStyle = accent; x.font = '800 30px sans-serif'; x.fillText('TUNING FRANCHISE', 40, 70);
    x.fillStyle = '#F6F2EA'; const fs = v49FitFont(x, def.name, 620, 84, 800); x.fillText(def.name, 40, 144);
    x.fillStyle = 'rgba(241,239,234,0.66)'; x.font = '600 24px sans-serif'; x.fillText(`${def.en} — 브랜드 창업 후 이 간판에 내 로고가 송출됩니다`, 42, 190);
    x.textAlign = 'right'; x.fillStyle = accent; x.font = '800 26px sans-serif'; x.fillText('BRAND LOGO REQUIRED', w - 36, 76);
    x.fillStyle = 'rgba(241,239,234,0.5)'; x.font = '700 20px sans-serif'; x.fillText(`개점 ${fmtNum(def.price)}코인 · 매출 ${def.income[0]}코인/분~`, w - 36, 118);
    lines.push('TUNING FRANCHISE', def.name, def.en);
  }
  H.tex.needsUpdate = true; H.lines = lines; H.draws = (H.draws || 0) + 1; v49State.counts.signDraws += 1;
}
function v49DrawBrandPreview(canvasEl, w, h) {
  if (!canvasEl) return;
  const c = canvasEl; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const x = c.getContext('2d'); x.clearRect(0, 0, w, h);
  const b = v49.brandState();
  const draft = v49State.brandDraft;
  const name = b.created ? b.name : (draft.name || 'MY BRAND');
  const emblem = b.created ? b.emblem : draft.emblem;
  const col = b.created ? b.color : draft.color;
  x.fillStyle = '#0b0e14'; v49RoundRect(x, 2, 2, w - 4, h - 4, 14); x.fill();
  x.strokeStyle = col; x.lineWidth = 4; v49RoundRect(x, 4, 4, w - 8, h - 8, 12); x.stroke();
  x.fillStyle = '#0b0d11'; x.beginPath(); x.arc(h * 0.52, h * 0.5, h * 0.33, 0, Math.PI * 2); x.fill();
  v49DrawEmblem(x, h * 0.52, h * 0.5, h * 0.21, col, emblem, '#0b0d11');
  const tx = h * 0.98, maxW = w - tx - 20;
  v49FitFont(x, name, maxW, Math.round(h * 0.34), 800);
  x.fillStyle = '#F6F2EA'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(name, tx, h * 0.44);
  x.fillStyle = col; x.font = `700 ${Math.round(h * 0.13)}px sans-serif`; x.fillText('BRAND LOGO · CANVAS', tx + 2, h * 0.72);
}

// ---- billboard LED canvases (real-time canvas texture, scrolling ticker while rented) --------------------
function v49AdLineList() {
  const b = v49.brandState(); const c = v49.adContentView();
  const out = [];
  if (b.created && b.name) out.push(b.name);
  if (c.carLabel) out.push(c.carLabel);
  if (c.crewTag) out.push(c.crewTag);
  if (c.ownerName) out.push(c.ownerName);
  if (c.headline) out.push(c.headline);
  return out;
}
function v49DrawBillboard(id) {
  const H = v49State.tex.bill[id]; if (!H) return;
  const x = H.ctx, w = H.w, h = H.h;
  const def = billboardDef(id);
  const now = Date.now();
  const rented = v49.billboardActive(id, now);
  const b = v49.brandState(); const c = v49.adContentView();
  const accent = b.created ? b.color : '#C8A96A';
  x.fillStyle = '#070a10'; x.fillRect(0, 0, w, h);
  const lines = [];
  if (!rented) {
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#0a1018'); g.addColorStop(1, '#131a24');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(200,169,106,0.7)'; x.lineWidth = Math.max(4, h * 0.012); x.strokeRect(6, 6, w - 12, h - 12);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#E3C98E'; v49FitFont(x, 'AD SPACE · LED 광고판 임대', w * 0.86, Math.round(h * 0.3), 800); x.fillText('AD SPACE · LED 광고판 임대', w / 2, h * 0.4);
    x.fillStyle = '#F1EFEA'; x.font = `700 ${Math.round(h * 0.085)}px sans-serif`; x.fillText(`${def.name} · ${def.en}`, w / 2, h * 0.6);
    x.fillStyle = 'rgba(241,239,234,0.72)'; x.font = `600 ${Math.round(h * 0.068)}px sans-serif`;
    x.fillText('단기 30분 2,400코인 · 장기 24시간 12,000코인 — 오너십 패널에서 임대', w / 2, h * 0.78);
    lines.push('AD SPACE', def.name, def.en, '광고판 임대');
  } else {
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#0b0d12'); g.addColorStop(0.55, '#12151d'); g.addColorStop(1, '#0b0d12');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = accent; x.globalAlpha = 0.16; x.fillRect(0, 0, w * 0.34, h); x.globalAlpha = 1;
    x.strokeStyle = accent; x.lineWidth = Math.max(5, h * 0.014); x.strokeRect(5, 5, w - 10, h - 10);
    // left: brand emblem + brand name (or owner initial plate)
    const lw = w * 0.32;
    if (b.created) {
      x.fillStyle = '#0b0d11'; x.beginPath(); x.arc(lw * 0.5, h * 0.42, Math.min(lw * 0.3, h * 0.27), 0, Math.PI * 2); x.fill();
      x.strokeStyle = accent; x.lineWidth = Math.max(3, h * 0.012); x.beginPath(); x.arc(lw * 0.5, h * 0.42, Math.min(lw * 0.3, h * 0.27), 0, Math.PI * 2); x.stroke();
      v49DrawEmblem(x, lw * 0.5, h * 0.42, Math.min(lw * 0.19, h * 0.17), accent, b.emblem, '#0b0d11');
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#F6F2EA';
      v49FitFont(x, b.name, lw * 0.88, Math.round(h * 0.12), 800); x.fillText(b.name, lw * 0.5, h * 0.76);
      lines.push(b.name);
    } else {
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = accent; v49FitFont(x, 'SNOW DRIFT 3D', lw * 0.9, Math.round(h * 0.13), 800); x.fillText('SNOW DRIFT 3D', lw * 0.5, h * 0.34);
      x.fillStyle = '#F1EFEA'; x.font = `700 ${Math.round(h * 0.085)}px sans-serif`; x.fillText('OWNER AD', lw * 0.5, h * 0.56);
      lines.push('SNOW DRIFT 3D', 'OWNER AD');
    }
    // right: headline + car + owner + crew
    const rx = lw + w * 0.035, rw = w - rx - w * 0.03; const bottomReserve = h * 0.17;
    x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    const head = c.headline || (c.ownerName ? `${c.ownerName}의 광고` : 'SNOW DRIFT 3D');
    x.fillStyle = '#FFFFFF'; v49FitFont(x, head, rw, Math.round(h * 0.2), 900); x.fillText(head, rx, h * 0.30);
    let yy = h * 0.47;
    if (c.carLabel) { x.fillStyle = accent; v49FitFont(x, c.carLabel, rw, Math.round(h * 0.115), 800); x.fillText(c.carLabel, rx, yy); lines.push(c.carLabel); yy += h * 0.125; }
    { x.fillStyle = '#EDEAE3'; x.font = `700 ${Math.round(h * 0.095)}px sans-serif`; const line = `${c.crewTag ? c.crewTag + ' · ' : ''}${c.ownerName || ''}`.trim(); if (line) { x.fillText(line.slice(0, 46), rx, yy); lines.push(line); } }
    lines.push(head, c.ownerName, c.carLabel, c.crewTag, c.headline);
    // bottom ticker: scrolling marquee (moves every redraw → real-time canvas texture)
    const ty = h - bottomReserve;
    x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(0, ty, w, bottomReserve);
    x.fillStyle = accent; x.fillRect(0, ty, w, Math.max(2, h * 0.008));
    const ticker = v49AdLineList().filter(Boolean).join('  ·  ') + '  ·  ';
    x.font = `800 ${Math.round(h * 0.1)}px sans-serif`; x.textBaseline = 'middle'; x.textAlign = 'left';
    const tw = x.measureText(ticker).width || 1;
    const off = (v49State.bb.frame * (w * 0.012)) % tw;
    x.fillStyle = '#F6F2EA';
    for (let px = -off; px < w; px += tw) x.fillText(ticker, px, ty + bottomReserve * 0.54);
    lines.push(ticker.trim());
  }
  H.tex.needsUpdate = true;
  const prev = v49State.bb.info[id] || { draws: 0 };
  v49State.bb.info[id] = { rented, lines, w, h, draws: prev.draws + 1, frame: v49State.bb.frame, accent, name: def.name };
  v49State.counts.billDraws += 1;
}
function v49RefreshAllBillboards() { for (const id of BILLBOARD_IDS) v49DrawBillboard(id); }

// ------------------------------------------------------------------ 3D: PRIVATE ISLAND (AURORA CAY)
function v49PalmLeafTex() {
  return v49Tex(128, 256, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.fillStyle = '#2f6b3a';
    x.beginPath(); x.moveTo(w * 0.5, h * 0.02);
    for (let i = 0; i <= 10; i += 1) { const t = i / 10; x.lineTo(w * (0.5 + 0.42 * Math.sin(t * Math.PI) * (1 - t * 0.35)), h * t); }
    x.lineTo(w * 0.5, h);
    for (let i = 10; i >= 0; i -= 1) { const t = i / 10; x.lineTo(w * (0.5 - 0.42 * Math.sin(t * Math.PI) * (1 - t * 0.35)), h * t); }
    x.closePath(); x.fill();
    x.strokeStyle = '#1e4a28'; x.lineWidth = 4; x.beginPath(); x.moveTo(w * 0.5, 0); x.lineTo(w * 0.5, h); x.stroke();
  }).tex;
}
function v49BuildIsland() {
  const D = ISLAND_DEF;
  const f = mainTrack.sample(D.s, {});
  const g = new THREE.Group(); g.name = 'v49Island';
  // island centre = track frame at s 22,400 offset 104 m seaward (+lat) — local x = lat − 104, local z = −(s − 22,400)
  const icx = f.px + f.rx * D.lat, icz = f.pz + f.rz * D.lat;
  g.position.set(icx, 0, icz); g.rotation.y = f.yaw;
  v49State.islandCenter = { x: icx, z: icz, yaw: f.yaw, tx: -Math.sin(f.yaw), tz: -Math.cos(f.yaw), rx: Math.cos(f.yaw), rz: -Math.sin(f.yaw) };
  const std = (color, rough = 0.7, metal = 0.05, emissive = 0, emI = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive, emissiveIntensity: emI });
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 16), sph = new THREE.SphereGeometry(0.5, 12, 10);
  const add = (mat, x, y, z, sx, sy, sz, geo, name) => { const m = new THREE.Mesh(geo || box, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); if (name) m.name = name; g.add(m); return m; };

  // ---- terrain: underwater rock base · sand beach frustum · grass plateau (canvas noise textures — no flat plastic discs)
  const beachT = v49Tex(256, 256, (x, w, h) => {
    x.fillStyle = '#E7D3A8'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i += 1) { x.fillStyle = i % 2 ? 'rgba(255,255,255,0.07)' : 'rgba(120,95,55,0.08)'; x.fillRect((i * 73) % w, (i * 151) % h, 2 + (i % 3), 1 + (i % 2)); }
    for (let i = 0; i < 11; i += 1) { x.strokeStyle = 'rgba(170,145,100,0.22)'; x.lineWidth = 2; x.beginPath(); for (let k = 0; k <= 16; k += 1) { const px = k / 16 * w, py = i * 24 + 8 + Math.sin(k * 0.8 + i) * 4; if (k) x.lineTo(px, py); else x.moveTo(px, py); } x.stroke(); }
  });
  beachT.tex.wrapS = beachT.tex.wrapT = THREE.RepeatWrapping; beachT.tex.repeat.set(5, 5);
  const grassT = v49Tex(256, 256, (x, w, h) => {
    x.fillStyle = '#4F8B4C'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i += 1) { const px = (i * 97) % w, py = (i * 53) % h, r = 4 + (i % 9); x.fillStyle = i % 3 === 0 ? 'rgba(190,220,150,0.07)' : (i % 3 === 1 ? 'rgba(38,80,40,0.10)' : 'rgba(120,170,90,0.07)'); x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill(); }
  });
  grassT.tex.wrapS = grassT.tex.wrapT = THREE.RepeatWrapping; grassT.tex.repeat.set(4, 4);
  const sandMat = new THREE.MeshStandardMaterial({ map: beachT.tex, roughness: 0.93, metalness: 0.02 });
  const grassMat = new THREE.MeshStandardMaterial({ map: grassT.tex, roughness: 0.92, metalness: 0.02 });
  const rockMat = std(0x3f444a, 0.9, 0.05);
  const rockBase = new THREE.Mesh(new THREE.CylinderGeometry(D.sandR + 11, D.sandR + 17, 1.6, 40), rockMat); rockBase.position.set(0, -3.15, 0); rockBase.name = 'v49IslandRock'; g.add(rockBase);
  const beach = new THREE.Mesh(new THREE.CylinderGeometry(D.sandR, D.sandR + 12, 3.8, 48), sandMat); beach.position.set(0, -1.45, 0); beach.name = 'v49Beach'; g.add(beach);
  const plateau = new THREE.Mesh(new THREE.CylinderGeometry(D.plateauR, D.plateauR + 3.2, 0.5, 40), grassMat); plateau.position.set(0, 0.30, 0); plateau.name = 'v49Grass'; g.add(plateau);

  // ---- palms (12) — ring on the sand, avoiding the dock & helipad axis (-x)
  const leafTex = v49PalmLeafTex();
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, metalness: 0.0 });
  const trunkMat = std(0x8a6a45, 0.9, 0.02), cocoMat = std(0x5a4028, 0.8, 0.02);
  const palmAngles = [18, 52, 88, 122, 152, 208, 238, 272, 306, 340, 6, 68];
  palmAngles.forEach((deg, i) => {
    const a = deg * Math.PI / 180, r = 19.8 + (i % 3) * 0.9;
    const px = Math.cos(a) * r, pz = Math.sin(a) * r;
    const py = 0.44;
    const pg = new THREE.Group(); pg.name = 'v49Palm'; pg.position.set(px, py, pz); pg.rotation.y = a + i * 0.7;
    let ty = 0, tx = 0; const lean = 0.10 + (i % 3) * 0.035;
    for (let s = 0; s < 6; s += 1) {
      const seg = new THREE.Mesh(cyl, trunkMat); seg.scale.set(0.30 - s * 0.028, 0.82, 0.30 - s * 0.028);
      tx += lean * 0.62; seg.position.set(tx, ty + 0.41, 0); seg.rotation.z = -lean * 1.05; seg.name = 'v49PalmTrunk'; pg.add(seg); ty += 0.78;
    }
    const crown = new THREE.Group(); crown.name = 'v49PalmCrown'; crown.position.set(tx + lean * 0.5, ty + 0.1, 0); pg.add(crown);
    for (let k = 0; k < 8; k += 1) {
      const fr = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 3.3), leafMat); fr.name = 'v49PalmFrond';
      const ang = k / 8 * Math.PI * 2; fr.position.set(Math.cos(ang) * 1.25, 0.05 - (k % 2) * 0.25, Math.sin(ang) * 1.25);
      fr.rotation.order = 'YXZ'; fr.rotation.y = -ang + Math.PI / 2; fr.rotation.x = 1.05 + (k % 3) * 0.16; crown.add(fr);
    }
    for (let k = 0; k < 3; k += 1) { const cc = new THREE.Mesh(sph, cocoMat); cc.scale.setScalar(0.22); cc.position.set(Math.cos(k * 2.1) * 0.22, -0.12, Math.sin(k * 2.1) * 0.22); cc.name = 'v49Coconut'; crown.add(cc); }
    g.add(pg);
  });

  // ---- infinity pool + terrace (seaward +x)
  const whiteM = std(0xF2F3F4, 0.5, 0.04), whiteWarm = std(0xE6E0D4, 0.62, 0.03), darkM = std(0x14181E, 0.45, 0.2);
  const woodM = std(0x9a6a3e, 0.78, 0.02), floorWood = std(0x8a6440, 0.68, 0.02), floorDark = std(0x2c2f36, 0.5, 0.1);
  const fabric = std(0xDCD6CA, 0.92, 0.0), chrome = std(0xcfd4da, 0.2, 0.9), teakDock = std(0xB5885A, 0.8, 0.02);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1c3b52, roughness: 0.08, metalness: 0.85, emissive: 0x2E6E9E, emissiveIntensity: 0.3, transparent: true, opacity: 0.6 });
  v49State.lights.glassMats.push(glassMat);
  const warmEm = std(0xffe0a8, 5, 0.1, 0xffc47a, 2.2);
  v49State.lights.lampMats.push(warmEm);

  // terrace deck
  add(whiteWarm, 13.2, 0.56, 0, 9.2, 0.1, 18.0, box, 'v49PoolDeck');
  // pool coping frame (x 12.3..15.7 · z -6..6)
  add(whiteM, 12.2, 0.63, 0, 0.28, 0.16, 12.5, box, 'v49PoolCoping');
  add(whiteM, 15.82, 0.63, 0, 0.24, 0.16, 12.5, box, 'v49PoolCoping');
  add(whiteM, 14.0, 0.63, -6.2, 3.9, 0.16, 0.28, box, 'v49PoolCoping');
  add(whiteM, 14.0, 0.63, 6.2, 3.9, 0.16, 0.28, box, 'v49PoolCoping');
  // pool basin floor + water surface + infinity edge sheet
  add(std(0x123a4a, 0.5, 0.2, 0x0a2a3a, 0.4), 14.0, 0.32, 0, 3.3, 0.06, 12.1, box, 'v49PoolBasin');
  const poolMat = new THREE.MeshStandardMaterial({ color: 0x35c8e8, roughness: 0.06, metalness: 0.35, emissive: 0x2fd0ff, emissiveIntensity: 0.45, transparent: true, opacity: 0.86 });
  const poolWater = new THREE.Mesh(new THREE.PlaneGeometry(3.24, 12.0), poolMat); poolWater.rotation.x = -Math.PI / 2; poolWater.position.set(14.0, 0.615, 0); poolWater.name = 'v49PoolWater'; g.add(poolWater);
  v49State.lights.poolMat = poolMat;
  const infMat = new THREE.MeshBasicMaterial({ color: 0x8fe8ff, toneMapped: false, transparent: true, opacity: 0.85 });
  const infEdge = add(infMat, 15.96, 0.605, 0, 0.06, 0.05, 12.0, box, 'v49PoolInfinityEdge'); v49State.lights.ledMats.push(infMat);
  // underwater pool lights (point light — colour/intensity per mood)
  const poolLight = new THREE.PointLight(0x9fe0ff, 8, 26, 1.8); poolLight.position.set(14.0, 1.2, 0); poolLight.name = 'v49PoolLight'; g.add(poolLight); v49State.lights.poolLight = poolLight;
  // loungers + umbrella + outdoor sofa
  for (const zz of [-8.0, 8.0]) {
    add(whiteM, 13.9, 0.82, zz, 0.72, 0.28, 2.0, box, 'v49PoolLounger');
    add(fabric, 13.9, 0.98, zz, 0.66, 0.1, 1.92, box, 'v49PoolLoungerPad');
    const back = add(fabric, 14.28, 1.28, zz - Math.sign(zz) * 0.78, 0.66, 0.1, 0.9, box, 'v49PoolLoungerBack'); back.rotation.x = Math.sign(zz) * -0.62;
  }
  add(whiteWarm, 17.0, 2.2, 7.0, 0.1, 3.2, 0.1, cyl, 'v49PoolUmbrellaPole');
  const umb = new THREE.Mesh(new THREE.ConeGeometry(1.9, 0.7, 16, 1, true), std(0xE8D9B8, 0.9, 0.02)); umb.position.set(17.0, 3.7, 7.0); umb.name = 'v49PoolUmbrella'; g.add(umb);
  add(fabric, 9.9, 0.95, -4.6, 1.0, 0.5, 2.8, box, 'v49PoolOutdoorSofa');
  add(whiteM, 9.52, 1.18, -4.6, 0.22, 0.86, 2.8, box, 'v49PoolOutdoorSofaBack');
  add(woodM, 11.0, 0.86, -4.6, 0.9, 0.08, 1.3, box, 'v49PoolOutdoorTable');
  // string lights — two catenary lines of warm bulbs over the terrace
  const stringMat = std(0xfff0c8, 5, 0.1, 0xffcf8a, 1.6);
  v49State.lights.stringMat = stringMat;
  for (const px of [9.1, 17.6]) {
    for (const pz of [-8.6, -2.9, 2.9, 8.6]) { add(darkM, px, 1.9, pz, 0.1, 2.8, 0.1, cyl, 'v49StringPost'); }
    for (let i = 0; i < 12; i += 1) { const b = add(stringMat, px, 3.0 - Math.abs(Math.sin(i / 11 * Math.PI)) * 0.3, -8.2 + i * 1.49, 0.16, 0.16, 0.16, sph, 'v49StringBulb'); }
  }

  // ---- villa (white modern · 2 floors · x 0.5..8.5 · z -6..6 · floor1 0.68..3.6 · floor2 3.72..6.75)
  add(whiteM, 4.5, 0.62, 0, 8.8, 0.3, 12.8, box, 'v49VillaFloor1');
  add(whiteM, 0.65, 2.14, 0, 0.32, 2.94, 12.6, box, 'v49VillaWallBack');
  add(whiteM, 4.55, 2.14, -6.1, 8.1, 2.94, 0.32, box, 'v49VillaWallSide');
  add(whiteM, 4.55, 2.14, 6.1, 8.1, 2.94, 0.32, box, 'v49VillaWallSide');
  add(glassMat, 8.32, 2.18, 0, 0.1, 2.82, 10.9, box, 'v49VillaGlass1');
  for (const mz of [-5.45, -1.85, 1.85, 5.45]) add(whiteM, 8.28, 2.14, mz, 0.24, 2.94, 0.24, box, 'v49VillaMullion');
  add(whiteM, 8.28, 3.5, 0, 0.34, 0.24, 12.2, box, 'v49VillaMullion');
  add(whiteM, 4.6, 3.62, 0, 9.7, 0.24, 13.6, box, 'v49VillaFloor2');
  add(whiteM, 0.95, 5.16, 0, 0.32, 2.82, 11.4, box, 'v49VillaWallBack2');
  add(whiteM, 4.62, 5.16, -5.7, 7.6, 2.82, 0.32, box, 'v49VillaWallSide2');
  add(whiteM, 4.62, 5.16, 5.7, 7.6, 2.82, 0.32, box, 'v49VillaWallSide2');
  add(glassMat, 8.3, 5.2, 0, 0.1, 2.62, 9.7, box, 'v49VillaGlass2');
  for (const mz of [-4.85, 0, 4.85]) add(whiteM, 8.26, 5.16, mz, 0.22, 2.82, 0.22, box, 'v49VillaMullion2');
  add(whiteM, 4.95, 6.86, 0, 10.8, 0.26, 14.4, box, 'v49VillaRoof');
  add(darkM, 4.95, 6.71, 0, 10.7, 0.06, 14.3, box, 'v49VillaRoofFascia');
  // cantilever balcony + glass rail + LED soffit strip
  add(woodM, 9.35, 3.74, 0, 1.7, 0.1, 8.6, box, 'v49VillaBalcony');
  add(glassMat, 10.16, 4.3, 0, 0.06, 1.0, 8.6, box, 'v49VillaBalconyRail');
  add(chrome, 10.16, 4.82, 0, 0.1, 0.06, 8.6, box, 'v49VillaBalconyRailTop');
  const stripMat = std(0x9fe0ff, 4, 0.1, 0x8fe0ff, 1.8);
  add(stripMat, 9.5, 3.49, 0, 0.06, 0.05, 13.2, box, 'v49VillaLedStrip'); v49State.lights.lampMats.push(stripMat);
  // wood slat accent on the +z side (vertical slats)
  for (let i = 0; i < 9; i += 1) add(woodM, 1.4 + i * 0.78, 2.15, 6.28, 0.18, 2.8, 0.12, box, 'v49VillaSlat');

  // ---- 1F living room interior (camera view 'living')
  add(floorWood, 4.5, 0.80, 0, 7.5, 0.04, 11.5, box, 'v49IntFloor1');
  add(std(0x2a2f3a, 0.95, 0.02), 5.4, 0.84, 2.4, 3.6, 0.03, 4.4, box, 'v49IntRug');
  add(fabric, 3.35, 1.04, 3.0, 1.02, 0.44, 3.2, box, 'v49IntSofa');
  add(fabric, 2.9, 1.4, 3.0, 0.28, 0.76, 3.2, box, 'v49IntSofaBack');
  add(fabric, 3.35, 1.2, 1.42, 1.02, 0.64, 0.24, box, 'v49IntSofaArm');
  add(fabric, 3.35, 1.2, 4.58, 1.02, 0.64, 0.24, box, 'v49IntSofaArm');
  add(darkM, 5.3, 1.0, 2.6, 1.14, 0.08, 2.2, box, 'v49IntCoffeeTable');
  for (const [lx, lz] of [[4.86, 1.7], [5.74, 1.7], [4.86, 3.5], [5.74, 3.5]]) add(darkM, lx, 0.86, lz, 0.08, 0.36, 0.08, box, 'v49IntCoffeeLeg');
  add(darkM, 0.88, 2.16, 0.4, 0.1, 1.56, 3.1, box, 'v49IntTvBack');
  const tvMat = new THREE.MeshBasicMaterial({ color: 0x1b2c40, toneMapped: false });
  const tv = add(tvMat, 0.96, 2.18, 0.4, 0.04, 1.32, 2.7, box, 'v49IntTv'); v49State.lights.tvMat = tvMat;
  const fireMat = std(0xff9a4a, 4, 0.1, 0xff7a2a, 2.4), fire = add(fireMat, 0.9, 1.12, 0.4, 0.12, 0.28, 2.4, box, 'v49IntFireplace'); v49State.lights.fireMat = fireMat;
  add(whiteM, 2.6, 1.32, -3.6, 1.42, 0.92, 3.6, box, 'v49IntKitchenIsland');
  add(darkM, 2.6, 1.81, -3.6, 1.54, 0.08, 3.8, box, 'v49IntKitchenTop');
  for (const sz of [-4.5, -2.7]) { add(darkM, 3.62, 1.16, sz, 0.42, 0.72, 0.42, cyl, 'v49IntStool'); add(fabric, 3.62, 1.55, sz, 0.46, 0.08, 0.46, cyl, 'v49IntStoolSeat'); }
  add(woodM, 5.95, 1.3, -3.6, 1.5, 0.08, 2.7, box, 'v49IntDiningTable');
  for (const [dx, dz] of [[5.95, -2.6], [5.95, -4.6], [5.3, -2.6], [6.6, -2.6], [5.95, -3.6]]) add(darkM, dx, 0.98, dz, 0.5, 0.42, 0.5, box, 'v49IntDiningChair');
  const pendantMat = std(0xffe6b8, 4, 0.1, 0xffc87a, 2.4);
  for (const pz of [-4.4, -3.6, -2.8]) add(pendantMat, 5.95, 3.2, pz, 0.26, 0.26, 0.26, sph, 'v49IntPendant');
  add(darkM, 1.6, 1.06, 5.2, 0.5, 0.5, 0.5, cyl, 'v49IntPlantPot');
  add(std(0x3a7a44, 0.9, 0.02), 1.6, 1.75, 5.2, 0.9, 1.2, 0.9, new THREE.ConeGeometry(0.5, 1, 8), 'v49IntPlant');
  add(chrome, 6.9, 1.5, 5.0, 0.07, 1.5, 0.07, cyl, 'v49IntFloorLamp'); add(warmEm, 6.9, 2.36, 5.0, 0.44, 0.44, 0.44, sph, 'v49IntLampShade');
  const inLight1 = new THREE.PointLight(0xffd9a0, 5, 15, 1.8); inLight1.position.set(5.0, 2.9, 1.2); inLight1.name = 'v49IntLight'; g.add(inLight1);
  const inLight2 = new THREE.PointLight(0xffd9a0, 5, 15, 1.8); inLight2.position.set(3.4, 5.9, 0.2); inLight2.name = 'v49IntLight2'; g.add(inLight2);
  v49State.lights.interior.push(inLight1, inLight2);

  // ---- 2F master bedroom interior (camera view 'bedroom')
  add(floorWood, 4.6, 3.77, 0, 7.4, 0.05, 11.0, box, 'v49IntFloor2');
  add(std(0x3a3340, 0.95, 0.02), 4.6, 3.81, 0.4, 3.6, 0.03, 4.6, box, 'v49IntRug2');
  add(fabric, 1.18, 4.55, 0.4, 0.18, 1.5, 2.9, box, 'v49IntHeadboard');
  add(whiteWarm, 2.55, 4.18, 0.4, 2.5, 0.52, 2.7, box, 'v49IntBed');
  add(std(0xEDE8DD, 0.9, 0.0), 2.35, 4.5, 0.4, 2.0, 0.16, 2.56, box, 'v49IntBedSheet');
  for (const pz of [-0.3, 1.1]) add(std(0xFAF7F0, 0.9, 0.0), 1.62, 4.62, pz, 0.5, 0.16, 1.05, box, 'v49IntPillow');
  add(std(0x2f5f8a, 0.9, 0.02), 3.25, 4.46, 0.4, 0.86, 0.08, 2.72, box, 'v49IntThrow');
  for (const nz of [-1.45, 2.25]) { add(darkM, 1.32, 4.22, nz, 0.52, 0.56, 0.56, box, 'v49IntNightstand'); add(chrome, 1.32, 4.66, nz, 0.08, 0.3, 0.08, cyl, 'v49IntBedLampStem'); add(pendantMat, 1.32, 4.92, nz, 0.3, 0.3, 0.3, sph, 'v49IntBedLamp'); }
  add(whiteM, 1.26, 5.32, 4.5, 0.62, 2.6, 2.0, box, 'v49IntWardrobe');
  add(std(0x8a5a4a, 0.9, 0.02), 6.6, 4.26, -3.4, 0.96, 0.82, 0.96, box, 'v49IntArmchair');
  add(whiteM, 6.6, 4.72, -3.9, 0.9, 0.5, 0.18, box, 'v49IntArmchairBack');
  add(woodM, 7.75, 4.06, 0, 0.8, 0.44, 4.6, box, 'v49IntWindowBench');
  add(pendantMat, 4.6, 6.24, 0.4, 0.9, 0.12, 0.9, cyl, 'v49IntChandelier');

  // ---- front-yard helipad (H) — lat 91 → local x −13
  const padX = D.pad.lat - D.lat, padR = D.pad.r;
  const padApron = new THREE.Mesh(new THREE.CylinderGeometry(padR + 0.9, padR + 0.9, 0.08, 44), std(0x3a3f46, 0.9, 0.05)); padApron.position.set(padX, 0.57, 0); padApron.name = 'v49IslandPadApron'; g.add(padApron);
  const padCyl = new THREE.Mesh(new THREE.CylinderGeometry(padR, padR, 0.12, 44), std(0x20252b, 0.82, 0.08)); padCyl.position.set(padX, 0.56, 0); padCyl.name = 'v49IslandPadCyl'; g.add(padCyl);
  const padTex = v49Tex(1024, 1024, (x, w, h) => {
    x.clearRect(0, 0, w, h); const c = w / 2;
    x.strokeStyle = '#F2C230'; x.lineWidth = 26; x.beginPath(); x.arc(c, c, 462, 0, Math.PI * 2); x.stroke();
    x.setLineDash([46, 30]); x.lineWidth = 12; x.strokeStyle = 'rgba(242,194,48,0.8)'; x.beginPath(); x.arc(c, c, 372, 0, Math.PI * 2); x.stroke(); x.setLineDash([]);
    x.fillStyle = '#F4F6F8'; x.fillRect(322, 282, 96, 440); x.fillRect(606, 282, 96, 440); x.fillRect(322, 458, 380, 88);
    x.font = '800 50px sans-serif'; x.textAlign = 'center'; x.fillStyle = '#E3C98E'; x.fillText('AURORA CAY · HELIPAD', c, 964);
  });
  const padMark = new THREE.Mesh(new THREE.PlaneGeometry(padR * 2 - 0.2, padR * 2 - 0.2), new THREE.MeshBasicMaterial({ map: padTex.tex, transparent: true, depthWrite: false, toneMapped: false }));
  padMark.rotation.x = -Math.PI / 2; padMark.rotation.z = Math.PI / 2; padMark.position.set(padX, 0.625, 0); padMark.name = 'v49IslandPadMarking'; g.add(padMark);
  for (let i = 0; i < 10; i += 1) { const a = i / 10 * Math.PI * 2; add(std(0xffc14d, 0.4, 0.1, 0xffc14d, 2.4), padX + Math.cos(a) * (padR + 0.15), 0.66, Math.sin(a) * (padR + 0.15), 0.3, 0.18, 0.3, sph, 'v49IslandPadLight'); }
  add(std(0x9aa0a8, 0.4, 0.8), padX + padR + 1.4, 1.9, -padR + 1.4, 0.12, 3.8, 0.12, cyl, 'v49IslandWindsockPole');
  const sock = add(std(0xff7a2a, 0.7, 0.05, 0xff7a2a, 0.4), padX + padR + 2.1, 3.6, -padR + 1.4, 1.5, 0.36, 0.36, cyl, 'v49IslandWindsock'); sock.rotation.z = Math.PI / 2; sock.rotation.y = 0.3;

  // ---- private dock (from shore lat 80.5 → lat 68 · local x −23.5 .. −36)
  const dockX0 = D.dock.rootLat - D.lat, dockX1 = 68 - D.lat;   // -23.5 .. -36
  const dockCx = (dockX0 + dockX1) / 2, dockLen = Math.abs(dockX1 - dockX0);
  add(teakDock, dockCx, D.dock.deckY - 0.14, 0, dockLen + 1.6, 0.28, 4.4, box, 'v49DockDeck');
  for (let i = 0; i < 10; i += 1) add(std(0x8a6642, 0.85, 0.02), dockCx, D.dock.deckY + 0.01, -1.9 + i * 0.42, dockLen + 1.5, 0.03, 0.06, box, 'v49DockPlank');
  for (const px of [dockX0 - 1.2, dockCx, dockX1 + 0.8]) for (const pz of [-2.05, 2.05]) add(std(0x5a5048, 0.85, 0.05), px, -1.1, pz, 0.34, 3.2, 0.34, cyl, 'v49DockPile');
  for (const px of [dockX1 + 1.0, dockX1 + 3.2]) for (const pz of [-1.9, 1.9]) add(chrome, px, D.dock.deckY + 0.24, pz, 0.26, 0.5, 0.26, cyl, 'v49DockBollard');
  for (const px of [dockX0 - 1.5, dockX1 + 1.5]) for (const pz of [-2.2, 2.2]) { add(darkM, px, D.dock.deckY + 1.5, pz, 0.1, 3.0, 0.1, cyl, 'v49DockLampPost'); add(warmEm, px, D.dock.deckY + 3.08, pz, 0.28, 0.28, 0.28, sph, 'v49DockLamp'); }
  // dock entrance arch + island name sign
  for (const dz of [-2.7, 2.7]) add(chrome, dockX0 - 0.4, 2.1, dz, 0.18, 4.2, 0.18, cyl, 'v49DockArchPost');
  add(darkM, dockX0 - 0.4, 4.25, 0, 0.22, 0.32, 6.0, box, 'v49DockArchBeam');
  const signTex = v49Tex(1024, 160, (x, w, h) => {
    x.fillStyle = '#0d1218'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#C8A96A'; x.lineWidth = 6; x.strokeRect(5, 5, w - 10, h - 10);
    x.fillStyle = '#E8D9B0'; x.font = '800 56px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('AURORA CAY · PRIVATE ISLAND', w / 2, h * 0.42);
    x.fillStyle = '#C8A96A'; x.font = '700 26px sans-serif'; x.fillText('요트 · 헬기 전용 입장 — 육상 차량 진입 불가', w / 2, h * 0.78);
  });
  const dockSign = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 0.9), new THREE.MeshStandardMaterial({ map: signTex.tex, emissive: 0xffffff, emissiveMap: signTex.tex, emissiveIntensity: 0.6, roughness: 0.5 }));
  dockSign.position.set(dockX0 - 0.28, 4.25, 0); dockSign.rotation.y = Math.PI / 2; dockSign.name = 'v49IslandDockSign'; g.add(dockSign);
  // fuel/power pedestal
  add(whiteM, dockX0 - 1.6, D.dock.deckY + 0.6, 1.4, 0.8, 1.2, 0.6, box, 'v49DockPedestal');

  // ---- party lights (dark by day / sunset · pulsing magenta-cyan by night)
  const party = [];
  for (const [lx, lz, col] of [[14.0, 0.0, 0xff5fd2], [4.0, 0.0, 0x6a5cff], [-13.0, 0.0, 0x2ad0e8]]) {
    const pl = new THREE.PointLight(col, 0, 34, 1.7); pl.position.set(lx, 5.2, lz); pl.name = 'v49PartyLight'; g.add(pl);
    const pm = std(col, 4, 0.1, col, 0.2); const bulb = add(pm, lx, 6.2, lz, 0.34, 0.34, 0.34, sph, 'v49PartyBulb');
    party.push({ light: pl, mat: pm, bulb });
  }
  v49State.lights.party = party;

  worldContent.add(g);
  v49State.groups.island = g;
  v49ApplyIslandMood(v49.save.island.mood || 'day', false);
  return g;
}

function v49ApplyIslandMood(moodId, pulse = false) {
  const L = v49State.lights; const mood = islandMoodDef(moodId);
  const cfg = mood.id === 'day'
    ? { pool: 0x35c8e8, poolEm: 0.35, poolL: 0x9fe0ff, poolI: 7, insideI: 4.5, stringC: 0xffcf8a, stringI: 0.18, partyI: 0, glassI: 0.22, fireI: 1.4, ledC: 0x8fe0ff, ledI: 1.2 }
    : mood.id === 'sunset'
      ? { pool: 0x3fb8e0, poolEm: 0.5, poolL: 0x6fd8ff, poolI: 12, insideI: 11, stringC: 0xffb46a, stringI: 2.4, partyI: 0, glassI: 0.45, fireI: 2.6, ledC: 0xffc98a, ledI: 1.8 }
      : { pool: 0xff4fd2, poolEm: 1.5, poolL: 0xff4fd2, poolI: 20, insideI: 13, stringC: 0xff5fd2, stringI: 3.2, partyI: 22, glassI: 0.6, fireI: 3.0, ledC: 0xff5fd2, ledI: 2.2 };
  if (L.poolMat) { L.poolMat.color.setHex(cfg.pool); L.poolMat.emissive.setHex(cfg.pool); L.poolMat.emissiveIntensity = cfg.poolEm; }
  if (L.poolLight) { L.poolLight.color.setHex(cfg.poolL); L.poolLight.intensity = cfg.poolI; }
  for (const l of L.interior) l.intensity = cfg.insideI;
  if (L.stringMat) { L.stringMat.color.setHex(0xfff0c8); L.stringMat.emissive.setHex(cfg.stringC); L.stringMat.emissiveIntensity = cfg.stringI; }
  for (const p of L.party) { p.light.intensity = cfg.partyI; p.mat.emissiveIntensity = cfg.partyI > 0 ? 2.6 : 0.15; p.bulb.visible = true; }
  for (const m of L.glassMats) m.emissiveIntensity = cfg.glassI;
  if (L.fireMat) L.fireMat.emissiveIntensity = cfg.fireI;
  for (const m of L.ledMats) { m.color.setHex(cfg.ledC); }
  if (L.tvMat) L.tvMat.color.setHex(mood.id === 'party' ? 0x5b2a6a : mood.id === 'sunset' ? 0x5a3a22 : 0x1b2c40);
  if (pulse) { /* pulse handled per-frame in v49IslandStep */ }
  return cfg;
}

// island-local (lx = lat offset, lz = −(s offset)) → absolute world coords
function v49IslandAbs(lx, ly, lz) {
  const c = v49State.islandCenter;
  return { x: c.x + lx * c.rx + lz * (-c.tx), y: ly, z: c.z + lx * c.rz + lz * (-c.tz) };
}
function v49IslandCamPose(view) {
  switch (view) {
    case 'living': return { p: [5.6, 1.95, 3.4], l: [13.0, 1.3, 2.2], fov: 62 };
    case 'bedroom': return { p: [4.6, 5.15, 2.6], l: [12.6, 4.4, -1.6], fov: 60 };
    case 'pool': return { p: [10.3, 1.55, -5.4], l: [16.8, 0.7, 3.4], fov: 58 };
    default: return { p: [-41, 17.5, 25], l: [4.0, 3.2, 0.0], fov: 52 };
  }
}
function v49IslandCamera(dt) {
  const st = v49State.island;
  const pose = v49IslandCamPose(st.view);
  const sway = st.view === 'arrival' ? 0.0 : 1.0;
  const px = pose.p[0] + Math.sin(st.t * 0.33) * 0.16 * sway, py = pose.p[1] + Math.sin(st.t * 0.47) * 0.05 * sway, pz = pose.p[2] + Math.cos(st.t * 0.29) * 0.16 * sway;
  const P = v49IslandAbs(px, py, pz), Lk = v49IslandAbs(pose.l[0], pose.l[1], pose.l[2]);
  camera.near = st.view === 'arrival' ? 0.4 : 0.12; camera.fov = pose.fov; camera.updateProjectionMatrix();
  camera.position.set(P.x, P.y, P.z);
  camLookAt(Lk.x, Lk.y, Lk.z);
  camera.updateMatrixWorld();
}
function v49IslandHudSync() {
  const st = v49State.island; const sv = v49.save.island; const vd = islandViewDef(st.view); const md = islandMoodDef(sv.mood);
  if (elV49HudView) elV49HudView.textContent = `${vd.name} · ${vd.en}`;
  if (elV49HudMood) elV49HudMood.textContent = `조명 ${md.name}`;
  if (elV49HudInfo) elV49HudInfo.textContent = st.from === 'heli' ? '헬리패드 착륙 · AURORA CAY' : '전용 선착장 접안 · AURORA CAY';
  document.querySelectorAll('#v49IslandHud [data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === st.view));
}
function v49IslandStep(dt) {
  const st = v49State.island; st.t += dt; st.seconds += dt;
  // keep the parked yacht / helicopter (if here) gently bobbing
  if (!v48State.cruise.active) v48UpdateYachtVisual(dt);
  if (!v48State.heli.active) v48UpdateHeliVisual(dt);
  // party lights pulse
  const sv = v49.save.island;
  if (sv.mood === 'party') {
    const k = 0.65 + 0.35 * Math.sin(state.time * 5.2);
    for (const p of v49State.lights.party) p.light.intensity = 22 * k;
    if (v49State.lights.poolMat) v49State.lights.poolMat.emissiveIntensity = 1.2 + 0.6 * Math.sin(state.time * 4.1);
  }
  // pool shimmer (subtle emissive wave)
  if (v49State.lights.poolMat && sv.mood !== 'party') v49State.lights.poolMat.emissiveIntensity = (sv.mood === 'sunset' ? 0.5 : 0.35) + 0.08 * Math.sin(state.time * 2.2);
  v49IslandCamera(dt);
  v49IslandHudSync();
  v49State.tickT += dt;
  if (v49State.tickT >= 1) { v49State.tickT = 0; const r = v49.tick(Date.now()); if (r.autoPaid > 0) { refreshWalletUI(); } if (r.expired > 0) v49RefreshAllBillboards(); v49UpdateMenus(); }
  try { audio.update({ rpm: 0.08, speedNorm: 0, throttle: 0, nitro: 0, slip: 0, braking: 0, gear: 1, exhaust: garage.exhaust, tunnel: 0 }); } catch (e) { /* */ }
}
function v49SetIslandView(view, silent) {
  const st = v49State.island; if (!st.active) return { ok: false, reason: 'not_active' };
  if (!ISLAND_VIEWS.includes(view)) return { ok: false, reason: 'unknown_view' };
  st.view = view; st.t = 0; v49.recordIslandView(view);
  v49IslandCamera(0); v49IslandHudSync();
  if (!silent) toast(`별장 — ${islandViewDef(view).name}`, 1.1);
  if (v49State.panels.own) v49RenderOwnPanel();
  return { ok: true, view };
}
function v49CycleIslandMood() {
  if (!v49State.island.active) return { ok: false, reason: 'not_active' };
  const order = ISLAND_MOODS; const cur = v49.save.island.mood; const next = order[(order.indexOf(cur) + 1) % order.length];
  const r = v49.setIslandMood(next);
  if (r.ok) { v49ApplyIslandMood(next); v49IslandHudSync(); toast(`아일랜드 조명 무드 — ${islandMoodDef(next).name}`, 1.4); try { audio.click(560); } catch (e) { /* */ } }
  if (v49State.panels.own) v49RenderOwnPanel();
  return r;
}
function v49SetIslandMood(mood) {
  const r = v49.setIslandMood(mood);
  if (r.ok) { v49ApplyIslandMood(mood); if (v49State.island.active) v49IslandHudSync(); toast(`아일랜드 조명 무드 — ${islandMoodDef(mood).name}`, 1.4); }
  if (v49State.panels.own) v49RenderOwnPanel();
  return r;
}
function v49IslandRest() {
  if (!v49State.island.active) return { ok: false, reason: 'not_active' };
  const healed = 100 - state.health, fuelAdd = 100 - state.fuel;
  state.health = 100; state.fuel = 100; v420SetFuelTankPct(100); state.wanted = 0; state.fine = 0; state.wantedEscape = 0; clearPolice();
  state.autoTimePhase = (state.autoTimePhase + 0.25) % 1;
  const r = v49.recordIslandRest(); persist(); refreshWalletUI();
  toast('별장 휴식 — 차량 정비 · 연료 충전 · 수배 해제 · 저장 · 6시간 경과', 2.2); try { audio.chime(); } catch (e) { /* */ }
  if (v49State.panels.own) v49RenderOwnPanel();
  return { ok: true, healed, fuelAdd, rests: r.rests, saved: true, phase: +state.autoTimePhase.toFixed(3) };
}
function v49EnterIsland(from) {
  const st = v49State.island;
  if (!v49.save.island.owned) return { ok: false, reason: 'not_owned' };
  if (st.active) return { ok: false, reason: 'already_active' };
  if (state.appMode !== 'drive') return { ok: false, reason: 'not_drive' };
  if (from !== 'yacht' && from !== 'heli') return { ok: false, reason: 'bad_access' };
  if (state.photo.on) togglePhoto(false);
  if (state.auto) setAuto(false);
  v48CloseAllPanels(); v49CloseAllPanels();
  if (from === 'yacht') {
    const c = v48State.cruise; if (!c.active) return { ok: false, reason: 'not_on_yacht' };
    // record the sailing session and park the yacht at the island dock (it stays moored there while we are at the villa)
    c.active = false; c.sessionOpen = false; c.mode = 'deck'; c.speed = 0;
    c.parked = { s: c.s, lat: c.lat, hdg: c.hdg || 0 };
    document.body.classList.remove('v48-cruise');
    if (elV48CruiseHud) elV48CruiseHud.classList.remove('open');
    v48.recordYacht({ seconds: c.seconds, km: c.dist / 1000, topKmh: c.topKmh });
  } else {
    const h = v48State.heli; if (!h.active) return { ok: false, reason: 'not_in_heli' };
    if (elV48HeliHud) elV48HeliHud.classList.remove('open');
    document.body.classList.remove('v48-heli');
    h.rotor = 0; h.vspd = 0; h.fwd = 0;
  }
  st.active = true; st.from = from; st.view = 'arrival'; st.t = 0; st.seconds = 0;
  if (state.gear !== 'P') setGear('P');
  state.speed = 0; state.latVel = 0;
  if (elV49Prompt) elV49Prompt.classList.remove('open');
  v49State.prompt = null;
  document.body.classList.add('v49-island');
  if (elV49Hud) elV49Hud.classList.add('open');
  // world streaming around the island + floating origin
  world.update(ISLAND_DEF.s, true); props.update(ISLAND_DEF.s);
  const ctr = v49State.islandCenter; w30Recenter(ctr.x, ctr.z);
  v49ApplyIslandMood(v49.save.island.mood || 'day');
  v49.recordIslandView('arrival');
  v49IslandCamera(0); v49IslandHudSync();
  try { audio.click(600); } catch (e) { /* */ }
  toast(from === 'yacht' ? '프라이빗 아일랜드 상륙 — 1 도착 · 2 거실 · 3 침실 · 4 인피니티 풀 · M 조명 · R 휴식 · E 나가기' : '헬리패드 착륙 — 아일랜드 별장 입장 (1~4 뷰 · M 조명 · R 휴식 · E 나가기)', 3.0);
  return { ok: true, from, view: st.view };
}
function v49ExitIsland() {
  const st = v49State.island; if (!st.active) return { ok: false, reason: 'not_active' };
  st.active = false;
  v49.save.island.seconds = int9(v49.save.island.seconds + Math.round(st.seconds));
  persist();
  document.body.classList.remove('v49-island');
  if (elV49Hud) elV49Hud.classList.remove('open');
  const from = st.from;
  if (from === 'yacht') {
    const c = v48State.cruise; const pk = c.parked || { s: ISLAND_DEF.dock.s, lat: ISLAND_DEF.dock.lat, hdg: 0 };
    c.active = true; c.mode = 'deck'; c.sessionOpen = true; c.s = pk.s; c.lat = pk.lat; c.hdg = pk.hdg || 0; c.speed = 0; c.camInit = false; c.t = 0; c.camT = 0; c.seconds = 0; c.dist = 0; c.topKmh = 0; c.parked = null;
    document.body.classList.add('v48-cruise'); if (elV48CruiseHud) elV48CruiseHud.classList.add('open');
    v48UpdateYachtVisual(0); v48YachtCamera(0); v48CruiseHudSync();
    toast('요트로 복귀 — 데크 투어 · T 조종석 · E 하선', 1.8);
  } else {
    const h = v48State.heli;
    h.active = true; h.alt = 0; h.vspd = 0; h.fwd = 0; h.rotor = 0; h.camInit = false;
    document.body.classList.add('v48-heli'); if (elV48HeliHud) elV48HeliHud.classList.add('open');
    v48UpdateHeliVisual(0); v48HeliCamera(0); v48HeliHudSync();
    toast('헬기로 복귀 — W 상승 · E 하기', 1.8);
  }
  st.from = null;
  if (v49State.panels.own) v49RenderOwnPanel();
  return { ok: true, from };
}
function int9(v) { return Math.max(0, Math.round(Number(v) || 0)); }

// ------------------------------------------------------------------ island access prompts (yacht dock / helicopter pad / road guard)
function v49SetPrompt(kind, text) {
  v49State.prompt = kind ? { kind, text } : null;
  if (!elV49Prompt) return;
  if (kind) { if (!elV49Prompt.classList.contains('open')) elV49Prompt.classList.add('open'); if (elV49PromptTxt && elV49PromptTxt.textContent !== text) elV49PromptTxt.textContent = text; }
  else if (elV49Prompt.classList.contains('open')) elV49Prompt.classList.remove('open');
}
function v49DockNear() {
  const c = v48State.cruise; if (!c.active) return false;
  const dS = Math.abs(wrapDelta(c.s, ISLAND_DEF.dock.s)), dL = Math.abs(c.lat - ISLAND_DEF.dock.lat);
  return dS <= ISLAND_DEF.approachDock && dL <= 12 && Math.abs(c.speed) * 3.6 <= 5.0;
}
function v49PadNear() {
  const h = v48State.heli; if (!h.active) return false;
  const dS = Math.abs(wrapDelta(h.s, ISLAND_DEF.pad.s)), dL = Math.abs(h.lat - ISLAND_DEF.pad.lat);
  return h.alt <= 0.6 && Math.abs(h.fwd) <= 1.5 && dS <= 3.2 && dL <= 3.2;
}
function v49RoadNear() {
  if (state.mode !== 'playing' || state.appMode !== 'drive' || state.photo.on || altWorld()) return null;
  if (v48State.cruise.active || v48State.heli.active || v49State.island.active) return null;
  if (Math.abs(wrapDelta(state.s, ISLAND_DEF.s)) > ISLAND_DEF.roadGuardS) return null;
  return { kind: 'island_road' };
}
function v49VehiclePromptTick() {
  // called right after the V4.8 yacht cruise / helicopter step — yacht dock & helipad landing prompts
  if (v49State.island.active) return;
  if (v49State.prompt && v49State.prompt.kind === 'island_road') return;
  const owned = v49.save.island.owned;
  if (v49DockNear()) { v49SetPrompt('island_dock', owned ? 'E — 프라이빗 아일랜드 상륙 (전용 선착장)' : `E — 프라이빗 아일랜드 ${fmtNum(ISLAND_DEF.price)}코인 · 패널에서 인수`); return; }
  if (v49PadNear()) { v49SetPrompt('island_pad', owned ? 'E — 프라이빗 아일랜드 별장 입장 (헬리패드 착륙)' : `E — 프라이빗 아일랜드 ${fmtNum(ISLAND_DEF.price)}코인 · 패널에서 인수`); return; }
  if (v49State.prompt && (v49State.prompt.kind === 'island_dock' || v49State.prompt.kind === 'island_pad')) v49SetPrompt(null);
}
function v49PromptInteract() {
  const pr = v49State.prompt; if (!pr) return { ok: false, reason: 'no_prompt' };
  if (pr.kind === 'island_road') return v49RoadInteract();
  if (!v49.save.island.owned) { v49OpenPanel('own'); toast(`프라이빗 아일랜드 — ${fmtNum(ISLAND_DEF.price)}코인에 인수하세요`, 1.8); return { ok: false, reason: 'not_owned', opened: true }; }
  if (pr.kind === 'island_dock') return v49EnterIsland('yacht');
  if (pr.kind === 'island_pad') return v49EnterIsland('heli');
  return { ok: false, reason: 'unknown' };
}
function v49RoadInteract() {
  toast('프라이빗 아일랜드 — 육상 차량은 진입할 수 없습니다 · 요트(선셋 마리나 s 19,000) 또는 헬기(헬리패드)로만 입장', 2.6);
  return { ok: false, reason: 'land_blocked' };
}
function v49ModeKeyDown(c) {
  const st = v49State.island;
  if (st.active) {
    if (c === 'KeyE' || c === 'Escape') { v49ExitIsland(); return true; }
    if (c === 'Digit1') { v49SetIslandView('arrival'); return true; }
    if (c === 'Digit2') { v49SetIslandView('living'); return true; }
    if (c === 'Digit3') { v49SetIslandView('bedroom'); return true; }
    if (c === 'Digit4') { v49SetIslandView('pool'); return true; }
    if (c === 'KeyV') { const i = ISLAND_VIEWS.indexOf(st.view); v49SetIslandView(ISLAND_VIEWS[(i + 1) % ISLAND_VIEWS.length]); return true; }
    if (c === 'KeyM') { v49CycleIslandMood(); return true; }
    if (c === 'KeyR') { v49IslandRest(); return true; }
    return true;
  }
  if (c === 'KeyE' && (v49State.prompt && (v49State.prompt.kind === 'island_dock' || v49State.prompt.kind === 'island_pad'))) { v49PromptInteract(); return true; }
  return false;
}
function v49ResetModes() {
  const st = v49State.island;
  if (st.active) { st.active = false; st.from = null; document.body.classList.remove('v49-island'); if (elV49Hud) elV49Hud.classList.remove('open'); }
  v49SetPrompt(null);
  v49CloseAllPanels();
  if (v48State.cruise && v48State.cruise.parked) v48State.cruise.parked = null;
}
if (elV49Hud) {
  elV49Hud.addEventListener('pointerdown', (e) => e.stopPropagation());
  elV49Hud.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); v49SetIslandView(b.dataset.view); }));
  const mb = $('v49MoodCycle'); if (mb) mb.addEventListener('click', (e) => { e.stopPropagation(); v49CycleIslandMood(); });
  const rb = $('v49RestBtn'); if (rb) rb.addEventListener('click', (e) => { e.stopPropagation(); v49IslandRest(); });
  const xb = $('v49ExitBtn'); if (xb) xb.addEventListener('click', (e) => { e.stopPropagation(); v49ExitIsland(); });
}

// ------------------------------------------------------------------ 3D: TUNING-SHOP FRANCHISE BRANCHES (city · coast · inje paddock)
function v49BuildFranchise(def, slot) {
  const g = new THREE.Group(); g.name = 'v49Fr_' + def.id;
  const roadDir = slot.lat < 0 ? 1 : -1;                       // local X direction toward the road
  const len = def.len, depth = def.depth, h = def.h;
  let baseY = 0;
  if (slot.zone === 'inje') {
    const p = INJE.sampleTrack(slot.inje.s, {});
    g.position.set(p.x + p.rx * slot.inje.lat, p.y + (slot.inje.groundOffset || 0), p.z + p.rz * slot.inje.lat);
    g.rotation.y = p.yaw;
    baseY = 0;
  } else {
    const f = mainTrack.sample(slot.s, {});
    const cx = f.px + f.rx * slot.lat, cz = f.pz + f.rz * slot.lat;
    // ground height at the road-facing front edge & the back edge (coast cliff → terrace plinth)
    let gyFront; try { gyFront = world.groundY(slot.s, slot.latFront); } catch (e) { gyFront = 0; }
    baseY = slot.zone === 'coast' ? Math.max(0.15, gyFront + 0.05) : Math.max(0.05, gyFront || 0.15);
    g.position.set(cx, baseY, cz); g.rotation.y = f.yaw;
  }
  const std = (color, rough = 0.65, metal = 0.1, emissive = 0, emI = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive, emissiveIntensity: emI });
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
  const add = (mat, x, y, z, sx, sy, sz, geo, name) => { const m = new THREE.Mesh(geo || box, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); if (name) m.name = name; g.add(m); return m; };
  const facadeM = std(0x1a1e25, 0.5, 0.25), trimM = std(0x2b3038, 0.45, 0.3), whiteM = std(0xE8EAED, 0.5, 0.05);
  const accent = std(def.accent, 0.4, 0.2, def.accent, 1.6);
  v49State.branchMats[def.id] = accent;
  const glassEC = std(0x0d2a3d, 0.12, 0.8, 0x3a9ad0, 0.8);
  // deep plinth (extends underground; doubles as a coast-cliff terrace retaining base)
  add(std(0x3a3f46, 0.9, 0.05), 0, -2.6, 0, depth + 0.8, 5.2, len + 0.8, box, 'v49FrPlinth');
  add(std(0x2a2e34, 0.85, 0.1), 0, -0.02, 0, depth + 1.6, 0.12, len + 1.6, box, 'v49FrApron');
  // body + roof parapet
  add(facadeM, 0, h / 2, 0, depth - 0.6, h, len - 0.6, box, 'v49FrBody');
  add(trimM, 0, h + 0.22, 0, depth + 0.1, 0.44, len + 0.1, box, 'v49FrRoof');
  add(trimM, roadDir * (depth / 2 - 0.4), h * 0.5 + 0.8, 0, 0.3, h - 1.6, len - 1.0, box, 'v49FrFacadeBand');
  // 2 roll-up service bays + glowing glass office band on the road-facing wall
  const doorTex = v49Tex(256, 256, (x, w, hh) => {
    x.fillStyle = '#2b3038'; x.fillRect(0, 0, w, hh);
    for (let i = 0; i < 10; i += 1) { x.fillStyle = i % 2 ? '#343a44' : '#262b32'; x.fillRect(0, i * hh / 10, w, hh / 10 - 3); }
    x.fillStyle = '#E3C98E'; x.fillRect(w / 2 - 22, hh - 26, 44, 10);
  });
  const doorM = new THREE.MeshStandardMaterial({ map: doorTex.tex, roughness: 0.55, metalness: 0.35, emissive: 0xffffff, emissiveMap: doorTex.tex, emissiveIntensity: 0.12 });
  const fx = roadDir * (depth / 2 - 0.26);
  for (const dz of [-len * 0.24, len * 0.08]) { const d = add(doorM, fx, 1.95, dz, 0.1, 3.6, 4.4, box, 'v49FrDoor'); }
  add(glassEC, fx, 4.75, -len * 0.16, 0.08, 0.95, len * 0.56, box, 'v49FrGlassBand');
  // brand colour neon strips (recoloured to the brand colour when a brand exists)
  add(accent, fx + roadDir * 0.02, 0.22, 0, 0.1, 0.16, len - 1.2, box, 'v49FrNeon');
  add(accent, roadDir * (depth / 2 + 0.2), h + 0.5, 0, 0.24, 0.12, len - 0.6, box, 'v49FrRoofLed');
  // big roof sign frame + canvas sign board (brand logo + name + branch — redrawn whenever the brand changes)
  add(trimM, roadDir * (depth / 2 + 0.1), h + 1.65, 0, 0.34, 2.3, Math.min(len - 2.4, 11.2), box, 'v49FrSignBack');
  const signHolder = v49Tex(1024, 256, (x, w, hh) => { x.fillStyle = '#0b0e14'; x.fillRect(0, 0, w, hh); });
  v49State.tex.sign[def.id] = signHolder;
  v49DrawBranchSign(def.id);
  const signMat = new THREE.MeshStandardMaterial({ map: signHolder.tex, emissive: 0xffffff, emissiveMap: signHolder.tex, emissiveIntensity: 0.85, roughness: 0.5 });
  const signW = Math.min(len - 2.6, 11.0) - 0.3;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(signW, signW / 4), signMat);
  sign.position.set(roadDir * (depth / 2 + 0.3), h + 1.65, 0); sign.rotation.y = roadDir > 0 ? Math.PI / 2 : -Math.PI / 2; sign.name = 'v49FrSign_' + def.id; g.add(sign);
  // corner pylon sign (square brand emblem board)
  const pyHolder = v49Tex(256, 256, () => {});
  v49State.tex.sign[def.id + '_pylon'] = pyHolder;
  const pyMat = new THREE.MeshStandardMaterial({ map: pyHolder.tex, emissive: 0xffffff, emissiveMap: pyHolder.tex, emissiveIntensity: 0.8, roughness: 0.5 });
  const py = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), pyMat);
  py.position.set(roadDir * (depth / 2 + 0.55), 3.4, len / 2 - 1.3); py.rotation.y = roadDir > 0 ? Math.PI / 2 : -Math.PI / 2; py.name = 'v49FrPylon_' + def.id; g.add(py);
  add(trimM, roadDir * (depth / 2 + 0.4), 1.6, len / 2 - 1.3, 0.3, 3.2, 0.3, box, 'v49FrPylonPost');
  add(trimM, roadDir * (depth / 2 + 0.45), 3.4, len / 2 - 1.3, 0.2, 2.45, 2.45, box, 'v49FrPylonFrame');
  // roof AC units + antenna (2 meshes)
  add(trimM, -roadDir * 2.0, h + 0.85, 2.2, 2.4, 0.8, 2.8, box, 'v49FrRoofUnit');
  add(trimM, -roadDir * 2.0, h + 0.85, -2.6, 2.4, 0.8, 2.8, box, 'v49FrRoofUnit');
  add(accent, roadDir * (depth / 2 - 0.6), h + 3.0, -len / 2 + 1.6, 0.12, 4.2, 0.12, cyl, 'v49FrAntenna');
  // collider (main world only)
  if (slot.zone !== 'inje') { try { world.addCollider(slot.ci, { s: slot.s, lat: slot.lat, halfS: len / 2, halfLat: depth / 2, kind: 'building', id: def.id }); } catch (e) { /* */ } }
  return { g, sign, py, def, slot, roadDir, baseY };
}
function v49DrawBranchPylon(id) {
  const H = v49State.tex.sign[id + '_pylon']; if (!H) return;
  const x = H.ctx, w = H.w, h = H.h; const b = v49.brandState();
  const accent = b.created ? b.color : '#C8A96A';
  x.fillStyle = '#0b0e14'; x.fillRect(0, 0, w, h);
  x.strokeStyle = accent; x.lineWidth = 10; x.strokeRect(6, 6, w - 12, h - 12);
  if (b.created) { x.fillStyle = '#0b0d11'; x.beginPath(); x.arc(w / 2, h * 0.44, 74, 0, Math.PI * 2); x.fill(); v49DrawEmblem(x, w / 2, h * 0.44, 52, accent, b.emblem, '#0b0d11'); x.fillStyle = '#F6F2EA'; v49FitFont(x, b.name, w - 36, 34, 800); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(b.name, w / 2, h - 26); }
  else { x.fillStyle = accent; x.font = '800 34px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('TUNING', w / 2, h * 0.4); x.fillStyle = '#F1EFEA'; x.font = '700 22px sans-serif'; x.fillText('BRAND', w / 2, h * 0.62); }
  H.tex.needsUpdate = true; H.draws = (H.draws || 0) + 1;
}
function v49RefreshBranchVisual() {
  const b = v49.brandState(); const colHex = b.created ? v49HexToInt(b.color) : null;
  for (const def of FRANCHISE_DEFS) {
    if (v49State.tex.sign[def.id]) v49DrawBranchSign(def.id);
    if (v49State.tex.sign[def.id + '_pylon']) v49DrawBranchPylon(def.id);
    const mat = v49State.branchMats[def.id];
    if (mat) { const c = colHex != null ? colHex : def.accent; mat.color.setHex(c); mat.emissive.setHex(c); }
  }
  v49RefreshAllBillboards();
  // car decal canvas (existing meshes keep their material map; the per-frame hook re-attaches on brand/car change)
  if (!b.created) v49RemoveBrandDecal();
  else if (v49State.tex.decal) { const H = v49State.tex.decal; v49DrawBrandDecal(H.ctx, H.w, H.h); H.tex.needsUpdate = true; v49State.counts.decalDraws += 1; v49State.brandDecal.key = ''; }
}

// ------------------------------------------------------------------ 3D: CITY LED BILLBOARDS (3)
function v49BuildBillboard(def, slot) {
  const g = new THREE.Group(); g.name = 'v49Bb_' + def.id;
  const std = (color, rough = 0.6, metal = 0.25, emissive = 0, emI = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive, emissiveIntensity: emI });
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 16), sph = new THREE.SphereGeometry(0.5, 12, 10);
  const add = (mat, x, y, z, sx, sy, sz, geo, name) => { const m = new THREE.Mesh(geo || box, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); if (name) m.name = name; g.add(m); return m; };
  const dark = std(0x161a21, 0.55, 0.35), steel = std(0x3a414c, 0.45, 0.6), edge = std(0x0c0f14, 0.4, 0.4);
  const W = Math.round(def.screenW * 80), H = Math.round(def.screenH * 80);
  const holder = v49Tex(W, H, (x, w, hh) => { x.fillStyle = '#070a10'; x.fillRect(0, 0, w, hh); });
  v49State.tex.bill[def.id] = holder;
  const ledMat = new THREE.MeshBasicMaterial({ map: holder.tex, toneMapped: false });
  v49DrawBillboard(def.id);
  let roadDir = -1, cx = 0;
  if (def.kind === 'gantry') {
    const f = mainTrack.sample(slot.s, {});
    g.position.set(f.px, 0, f.pz); g.rotation.y = f.yaw;
    const pl = def.pillarLat;
    for (const sx of [-pl, pl]) {
      add(steel, sx, def.beamY / 2, 0, 0.62, def.beamY, 0.62, box, 'v49BbPillar');
      add(dark, sx, 0.3, 0, 1.3, 0.6, 1.3, box, 'v49BbPillarBase');
      add(edge, sx - Math.sign(sx) * 0.45, def.beamY * 0.55, 0, 0.14, def.beamY * 0.6, 0.14, cyl, 'v49BbBrace');
    }
    add(steel, 0, def.beamY, 0, pl * 2 + 0.9, 0.55, 0.85, box, 'v49BbBeam');
    add(steel, 0, def.beamY + 0.45, -0.15, pl * 2 + 0.2, 0.12, 0.5, box, 'v49BbCatwalk');
    // LED panel facing approaching traffic (+Z local = decreasing s)
    const led = new THREE.Mesh(new THREE.PlaneGeometry(def.screenW, def.screenH), ledMat);
    led.position.set(0, def.screenY, 0.5); led.name = 'v49Led_' + def.id; g.add(led);
    add(edge, 0, def.screenY, 0.12, def.screenW + 0.6, def.screenH + 0.6, 0.34, box, 'v49BbFrame');
    // top light bar
    add(std(0x2a2f38, 0.4, 0.5, 0xffd28a, 0.8), 0, def.screenY + def.screenH / 2 + 0.55, 0.25, def.screenW * 0.9, 0.12, 0.2, box, 'v49BbTopBar');
    try { world.addCollider(slot.ci, { s: slot.s, lat: pl, halfS: 0.6, halfLat: 0.6, kind: 'building', id: def.id + '_p' }); world.addCollider(slot.ci, { s: slot.s, lat: -pl, halfS: 0.6, halfLat: 0.6, kind: 'building', id: def.id + '_m' }); } catch (e) { /* */ }
  } else {
    const f = mainTrack.sample(slot.s, {});
    roadDir = slot.side > 0 ? -1 : 1;
    g.position.set(f.px + f.rx * slot.lat, 0, f.pz + f.rz * slot.lat); g.rotation.y = f.yaw;
    if (def.kind === 'tower') {
      const len = slot.len, depth = slot.depth, h = slot.h;
      add(dark, 0, h / 2, 0, depth - 0.8, h, len - 0.8, box, 'v49BbTower');
      add(edge, 0, h + 0.3, 0, depth + 0.2, 0.6, len + 0.2, box, 'v49BbTowerRoof');
      add(steel, 0, h + 3.2, 0, 0.3, 6.2, 0.3, cyl, 'v49BbAntenna');
      add(std(0xff3a3a, 0.4, 0.1, 0xff3a3a, 2.6), 0, h + 6.4, 0, 0.3, 0.3, 0.3, sph, 'v49BbBeacon');
      // lit window bands on the two flanks (so the tower reads as a real high-rise)
      for (let i = 0; i < 7; i += 1) {
        add(std(0x223044, 0.2, 0.6, 0x6fc8ff, 0.65), 0, 3.2 + i * 2.9, 0, depth - 0.7, 0.55, len - 0.7 + 0.02, box, 'v49BbFloorBand');
      }
      const led = new THREE.Mesh(new THREE.PlaneGeometry(def.screenW, def.screenH), ledMat);
      led.position.set(roadDir * (depth / 2 + 0.28), def.screenY, 0); led.rotation.y = roadDir > 0 ? Math.PI / 2 : -Math.PI / 2; led.name = 'v49Led_' + def.id; g.add(led);
      add(edge, roadDir * (depth / 2 + 0.16), def.screenY, 0, 0.36, def.screenH + 0.7, def.screenW + 0.7, box, 'v49BbFrame');
      try { world.addCollider(slot.ci, { s: slot.s, lat: slot.lat, halfS: len / 2, halfLat: depth / 2, kind: 'building', id: def.id }); } catch (e) { /* */ }
    } else { // pylon
      add(edge, 0, 0.9, 0, 4.2, 1.8, 4.2, box, 'v49BbPylonBase');
      add(steel, 0, 6.0, 0, 1.0, 10.2, 1.0, box, 'v49BbPylonPole');
      add(std(0x2a2f38, 0.4, 0.5, 0xffd28a, 0.9), 0, def.screenY + def.screenH / 2 + 0.42, 0, 1.2, 0.14, 1.2, box, 'v49BbPylonTop');
      const led = new THREE.Mesh(new THREE.PlaneGeometry(def.screenW, def.screenH), ledMat);
      led.position.set(roadDir * 1.1, def.screenY, 1.1); led.rotation.y = roadDir * Math.PI / 4; led.name = 'v49Led_' + def.id; g.add(led);
      const fr2 = add(edge, roadDir * 0.96, def.screenY, 0.96, def.screenW + 0.6, def.screenH + 0.6, 0.32, box, 'v49BbFrame'); fr2.rotation.y = roadDir * Math.PI / 4;
      add(dark, roadDir * 0.6, def.screenY, 0.6, 1.2, 2.0, 1.2, box, 'v49BbPylonNeck');
      try { world.addCollider(slot.ci, { s: slot.s, lat: slot.lat, halfS: 5, halfLat: 4, kind: 'building', id: def.id }); } catch (e) { /* */ }
    }
  }
  return { g, ledMat, holder, def, slot, roadDir };
}
function v49BuildGroups() {
  try { v49BuildIsland(); } catch (e) { console.warn('v49 island build failed', e); }
  // franchise branches — main world (city · coast) + Inje paddock (circuit-only group under worldRoot)
  for (const slot of v49Place.franchises) {
    if (slot.missing) continue;
    const def = franchiseDef(slot.id); if (!def) continue;
    try {
      const built = v49BuildFranchise(def, slot);
      if (slot.zone === 'inje') {
        if (!v49State.groups.inje) { const ig = new THREE.Group(); ig.name = 'v49InjeBranch'; ig.visible = false; worldRoot.add(ig); v49State.groups.inje = ig; }
        v49State.groups.inje.add(built.g);
      } else { worldContent.add(built.g); }
      v49State.groups.branches[def.id] = built;
    } catch (e) { console.warn('v49 franchise build failed', def.id, e); }
  }
  for (const slot of v49Place.billboards) {
    if (slot.missing) continue;
    const def = billboardDef(slot.id); if (!def) continue;
    try { const built = v49BuildBillboard(def, slot); worldContent.add(built.g); v49State.groups.billboards[def.id] = built; } catch (e) { console.warn('v49 billboard build failed', def.id, e); }
  }
  // inje circuit toggles (branch + its signs only live on the circuit)
  try { if (v49State.groups.inje && inje.active) v49State.groups.inje.visible = true; } catch (e) { /* */ }
}
let v49InjeWasActive = false;

// ------------------------------------------------------------------ brand decal on my car (canvas texture on both doors)
function v49CarBodyBounds(host) {
  // box of every car mesh in the plate host's local space (rotation-proof) — skips the 28 m headlight beam shader cones
  car.group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(host.matrixWorld).invert();
  const box = new THREE.Box3(); const v = new THREE.Vector3(); const M = new THREE.Matrix4();
  car.group.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
    if (o.material && o.material.type === 'ShaderMaterial') return;
    if (o.name && (o.name.includes('v49BrandDecal') || o.name === 'v48SerialBadge' || o.name === 'v45_crew_tag')) return;
    const pos = o.geometry.attributes.position; const step = Math.max(1, Math.floor(pos.count / 160));
    M.multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < pos.count; i += step) { v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(M); box.expandByPoint(v); }
  });
  return box;
}
function v49RemoveBrandDecal() {
  for (const m of v49State.brandDecal.meshes) { try { if (m.parent) m.parent.remove(m); } catch (e) { /* */ } }
  v49State.brandDecal.meshes = []; v49State.brandDecal.key = ''; v49State.brandDecal.sig = '';
}
function v49AttachBrandDecal() {
  v49RemoveBrandDecal();
  const b = v49.brandState(); if (!b.created) return false;
  if (!car || !car.group) return false;
  let host = (car.plateMesh && car.plateMesh.parent) ? car.plateMesh.parent : (car.body || car.group);
  let box; try { car.group.updateMatrixWorld(true); box = v49CarBodyBounds(host); } catch (e) { return false; }
  if (!box || !isFinite(box.max.x) || box.max.x - box.min.x < 0.8) return false;
  if (!v49State.tex.decal) { const dc = document.createElement('canvas'); dc.width = 512; dc.height = 256; const dctx = dc.getContext('2d', { willReadFrequently: true }); const dt = new THREE.CanvasTexture(dc); dt.colorSpace = THREE.SRGBColorSpace; dt.anisotropy = 4; v49State.tex.decal = { canvas: dc, ctx: dctx, tex: dt, w: 512, h: 256 }; }
  const H = v49State.tex.decal; v49DrawBrandDecal(H.ctx, H.w, H.h); H.tex.needsUpdate = true; v49State.counts.decalDraws += 1;
  const mat = new THREE.MeshBasicMaterial({ map: H.tex, transparent: true, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const halfW = Math.max(box.max.x, -box.min.x) + 0.014;
  const len = box.max.z - box.min.z, hgt = box.max.y - box.min.y;
  const dw = Math.min(1.0, Math.max(0.68, len * 0.22)), dh = dw * 0.5;
  const y = box.min.y + hgt * 0.56, z = (box.min.z + box.max.z) / 2 + len * 0.05;
  const geo = new THREE.PlaneGeometry(dw, dh);
  for (const sgn of [1, -1]) {
    const m = new THREE.Mesh(geo, mat); m.name = 'v49BrandDecal';
    m.position.set(sgn * halfW, y, z); m.rotation.y = sgn > 0 ? Math.PI / 2 : -Math.PI / 2;
    m.userData = { brand: b.name, side: sgn > 0 ? 'right' : 'left' };
    host.add(m); v49State.brandDecal.meshes.push(m);
  }
  v49State.brandDecal.sig = v49BrandSig(); v49State.brandDecal.key = v49BrandSig() + '|' + state.carId;
  return true;
}
function v49ApplyBrandDecal() {
  const sig = v49BrandSig();
  if (!sig) { if (v49State.brandDecal.meshes.length || v49State.brandDecal.key) v49RemoveBrandDecal(); return false; }
  const key = sig + '|' + state.carId;
  const meshes = v49State.brandDecal.meshes;
  if (v49State.brandDecal.key === key && meshes.length && meshes[0].parent) return true;
  return v49AttachBrandDecal();
}
function v49RefreshBrandDecal() {
  // redraw every brand texture in place (signs · pylons · billboards · car decal) — the per-frame hook re-attaches the decal
  v49RefreshBranchVisual();
  return true;
}

// ------------------------------------------------------------------ brand / billboard actions (UI)
function v49BrandCreate(input) {
  const r = v49.createBrand(input || v49State.brandDraft);
  if (r.ok) { v49RefreshBranchVisual(); toast(`브랜드 창업 — ${r.brand.name} (${fmtNum(V49_RULES.BRAND_FEE)}코인) · 로고 생성 완료`, 2.2); try { audio.chime(); } catch (e) { /* */ } }
  else toast(r.reason === 'insufficient_coins' ? `코인이 부족합니다 — ${fmtNum(r.need)}코인 필요` : r.reason === 'profanity' ? '브랜드 이름에 사용할 수 없는 단어가 포함되어 있습니다' : r.reason === 'too_short' ? `이름은 ${V49_RULES.BRAND_NAME_MIN}자 이상이어야 합니다` : r.reason === 'too_long' ? `이름은 ${V49_RULES.BRAND_NAME_MAX}자 이하여야 합니다` : r.reason === 'invalid_chars' ? '한글·영문·숫자와 . & _ - + ! 만 사용할 수 있습니다' : r.reason === 'already_created' ? '이미 브랜드가 있습니다' : '브랜드를 만들 수 없습니다', 1.9);
  v49AfterOwnChange();
  return r;
}
function v49BrandUpdate(patch) {
  const r = v49.updateBrand(patch);
  if (r.ok) { if (r.changed) { v49RefreshBranchVisual(); toast(`브랜드 리브랜딩 — ${r.brand.name} · 간판 · 데칼 · 광고 갱신`, 1.8); try { audio.click(560); } catch (e) { /* */ } } }
  else toast(r.reason === 'profanity' ? '브랜드 이름에 사용할 수 없는 단어가 포함되어 있습니다' : r.reason === 'not_created' ? '먼저 브랜드를 창업하세요' : '적용할 수 없습니다', 1.6);
  v49AfterOwnChange();
  return r;
}
function v49BuyFranchise(id) {
  const r = v49.buyFranchise(id);
  if (r.ok) { v49RefreshBranchVisual(); toast(`프랜차이즈 개점 — ${r.name} (${fmtNum(r.price)}코인) · 1분마다 매출이 쌓입니다`, 2.0); try { audio.chime(); } catch (e) { /* */ } }
  else toast(r.reason === 'brand_required' ? '먼저 커스텀 브랜드를 창업하세요' : r.reason === 'insufficient_coins' ? `코인이 부족합니다 — ${fmtNum(r.need)}코인 필요` : r.reason === 'already_open' ? '이미 개점한 지점입니다' : '개점할 수 없습니다', 1.7);
  v49AfterOwnChange();
  return r;
}
function v49UpgradeFranchise(id) {
  const r = v49.upgradeFranchise(id);
  if (r.ok) { v49RefreshBranchVisual(); toast(`프랜차이즈 업그레이드 — Lv ${r.level} · 매출 ${r.incomePerMin}코인/분`, 2.0); try { audio.chime(); } catch (e) { /* */ } }
  else toast(r.reason === 'max_level' ? '이미 최고 레벨입니다' : r.reason === 'insufficient_coins' ? `코인이 부족합니다 — ${fmtNum(r.need)}코인 필요` : r.reason === 'not_open' ? '먼저 지점을 개점하세요' : '업그레이드할 수 없습니다', 1.7);
  v49AfterOwnChange();
  return r;
}
function v49ClaimFranchise(id) {
  const r = v49.claimFranchise(id || null);
  if (r.ok) { toast(`프랜차이즈 매출 수령 — +${fmtNum(r.amount)}코인`, 1.6); try { audio.chime(); } catch (e) { /* */ } }
  else toast('수령할 매출이 아직 없습니다', 1.2);
  v49AfterOwnChange();
  return r;
}
function v49BuyIsland() {
  const r = v49.buyIsland();
  if (r.ok) { v49ApplyIslandMood('day'); toast(`프라이빗 아일랜드 인수 — ${fmtNum(r.price)}코인 · 요트/헬기로만 입장`, 2.4); try { audio.chime(); } catch (e) { /* */ } }
  else toast(r.reason === 'insufficient_coins' ? `코인이 부족합니다 — ${fmtNum(r.need)}코인 필요` : r.reason === 'already_owned' ? '이미 보유한 아일랜드입니다' : '인수할 수 없습니다', 1.7);
  v49AfterOwnChange();
  return r;
}
function v49RentBillboard(id, slotId) {
  const defaults = v49AdDefaults();
  const saved = v49.adContentView();
  const draft = v49State.adDraft || {};
  const content = {};
  // precedence: what the player just typed (draft) → already-saved ad content → live defaults (name · car · crew · brand)
  for (const k of Object.keys(defaults)) content[k] = sanitizeAdDraft(draft[k]) || saved[k] || defaults[k] || '';
  const r = v49.rentBillboard(id, slotId || 'short', content);
  if (r.ok) {
    v49State.adDraft = { ...r.content };
    v49RefreshAllBillboards(); v49RefreshBrandDecal();
    toast(`전광판 임대 — ${billboardDef(id).name} · ${billboardSlotDef(r.slot).name} (${fmtNum(r.price)}코인) · 송출 시작`, 2.2); try { audio.chime(); } catch (e) { /* */ }
  } else toast(r.reason === 'insufficient_coins' ? `코인이 부족합니다 — ${fmtNum(r.need)}코인 필요` : r.reason === 'already_active' ? '이미 임대 중인 전광판입니다 (만료 후 재임대)' : '임대할 수 없습니다', 1.7);
  v49AfterOwnChange();
  return r;
}
function sanitizeAdDraft(v) { return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim(); }
function v49AdDefaults() {
  let cs = {}; try { cs = v45Crew.state(); } catch (e) { cs = {}; }
  let carLabel = '';
  try { carLabel = (getBrandInfo(state.carId) || {}).fullName || ''; } catch (e) { carLabel = state.carSpec ? state.carSpec.name : state.carId; }
  try { const act = v48ActiveLimited(); if (act) carLabel += ` ${fmtSerial(act.rec.serial)}/${V48_RULES.SERIAL_MAX}`; } catch (e) { /* */ }
  let ownerName = ''; try { ownerName = v48MpName() || '드라이버'; } catch (e) { ownerName = '드라이버'; }
  const b = v49.brandState();
  return {
    ownerName: ownerName.slice(0, V49_RULES.AD_TEXT_MAX.ownerName),
    carLabel: carLabel.slice(0, V49_RULES.AD_TEXT_MAX.carLabel),
    crewTag: (cs.joined && cs.tag ? crewFormatTag(cs.tag) : '').slice(0, V49_RULES.AD_TEXT_MAX.crewTag),
    headline: (b.created ? b.name : 'SNOW DRIFT 3D').slice(0, V49_RULES.AD_TEXT_MAX.headline),
  };
}
function v49SetAdContent(patch) {
  v49State.adDraft = { ...(v49State.adDraft || {}), ...patch };
  const r = v49.setAdContent(patch);
  if (r.changed) { v49RefreshAllBillboards(); if (v49SyncLiveAd()) v49RefreshAllBillboards(); }
  v49AfterOwnChange();
  return r;
}
function v49SyncLiveAd() {
  // keep the live ad content fields filled from the current car / crew / name when empty (defaults at rent time)
  return false;
}
function v49AfterOwnChange() {
  refreshWalletUI(); v49UpdateMenus();
  if (v49State.panels.own) v49RenderOwnPanel();
}

// ------------------------------------------------------------------ per-frame hook (called from step() in drive mode, after v48Step)
function v49Step(dt) {
  v49State.tickT += dt;
  if (v49State.tickT >= 1.0) {
    v49State.tickT = 0;
    const t = Date.now();
    const r = v49.tick(t);
    if (r.autoPaid > 0) { toast(`프랜차이즈 자동 적립 +${fmtNum(r.autoPaid)}코인`, 1.6); refreshWalletUI(); if (v49State.panels.own) v49RenderOwnPanel(); }
    if (r.expired > 0) { v49RefreshAllBillboards(); if (v49State.panels.own) v49RenderOwnPanel(); }
    v49UpdateMenus();
  }
  // billboard marquee (real-time canvas texture while any rental is active)
  v49State.bb.animT += dt;
  if (v49State.bb.animT >= 0.12) {
    v49State.bb.animT = 0;
    const now = Date.now(); let any = false;
    for (const id of BILLBOARD_IDS) if (v49.billboardActive(id, now)) { any = true; break; }
    if (any) { v49State.bb.frame += 1; v49RefreshAllBillboards(); }
  }
  v49ApplyBrandDecal();
  // inje circuit branch visibility
  try {
    if (v49State.groups.inje) {
      if (inje.active && !v49State.groups.inje.visible) v49State.groups.inje.visible = true;
      else if (!inje.active && v49State.groups.inje.visible) v49State.groups.inje.visible = false;
    }
  } catch (e) { /* */ }
  // island road guard prompt (land vehicles are refused)
  const hit = v49RoadNear();
  if (hit) v49SetPrompt('island_road', '프라이빗 아일랜드 — 요트 · 헬기로만 입장 (차량 진입 불가 · E 안내)');
  else if (v49State.prompt && v49State.prompt.kind === 'island_road') v49SetPrompt(null);
  // auto-refresh the open own panel (1 s cadence)
  if (v49State.panels.own && (v49State.panelT = (v49State.panelT || 0) + dt) >= 1.0) { v49State.panelT = 0; v49RenderOwnPanel(); }
}
function v49Boot() {
  try { v49.tick(Date.now()); } catch (e) { /* */ }
  try { v49ApplyIslandMood(v49.save.island.mood || 'day', false); } catch (e) { /* */ }
  try { v49RefreshBranchVisual(); } catch (e) { /* */ }
  try { if (v49.brandState().created) v49ApplyBrandDecal(); } catch (e) { /* */ }
  v49State.brandDraft = { name: '', emblem: 'hex', color: '#C8A96A' };
  v49UpdateMenus();
}
function v49UpdateMenus() {
  if (!elV49OwnMenuVal) return;
  const isl = v49.save.island.owned ? '섬 보유' : '섬 —';
  const b = v49.brandState();
  const opened = Object.keys(v49.save.brand.branches).length;
  const btxt = b.created ? `${b.name} ${opened}/3` : '브랜드 —';
  const now = Date.now(); let bb = 0; for (const id of BILLBOARD_IDS) if (v49.billboardActive(id, now)) bb += 1;
  elV49OwnMenuVal.textContent = `${isl} · ${btxt} · 광고 ${bb}/3`;
}

// ------------------------------------------------------------------ V4.9 helpers shared with the V4.8 system
function v49AssetsForV48() {
  try { const a = v49.assetsV49(); return { island: a.island, brand: a.brand, billboard: a.billboard }; } catch (e) { return { island: 0, brand: 0, billboard: 0 }; }
}
function v49HeliGround(s, lat) {
  // the private-island front-yard helipad sits on the grass plateau (pad top y = ISLAND_DEF.pad.y) — heli skids rest on it
  if (!v49State.groups.island) return null;
  const dS = Math.abs(wrapDelta(s, ISLAND_DEF.pad.s)), dL = Math.abs(lat - ISLAND_DEF.pad.lat);
  if (dS <= ISLAND_DEF.pad.r + 0.4 && dL <= ISLAND_DEF.pad.r + 0.4) return ISLAND_DEF.pad.y - 0.18;
  return null;
}

// ------------------------------------------------------------------ own panel (island · brand/franchise · billboards)
function v49CloseAllPanels(except) {
  if (except === 'own') return;
  if (v49State.panels.own) { v49State.panels.own = false; if (elV49OwnPanel) elV49OwnPanel.classList.remove('open'); }
}
function v49OpenPanel(k) {
  if ((k || 'own') !== 'own') return;
  setMenuOpen(false);
  try { v43ClosePanelsExcept('v49-own'); } catch (e) { /* */ }
  try { if (v46State.panels.salon) v46CloseSalonPanel(); if (v46State.panels.fashion) v46CloseFashionPanel(); } catch (e) { /* */ }
  try { v48CloseAllPanels(); } catch (e) { /* */ }
  v49State.panels.own = true;
  if (elV49OwnPanel) elV49OwnPanel.classList.add('open');
  if (!v49State.adDraft) v49State.adDraft = v49AdDefaults();
  v49.accrueFranchises(Date.now());
  v49RenderOwnPanel();
  try { audio.click(520); } catch (e) { /* */ }
}
function v49ClosePanel() { v49State.panels.own = false; if (elV49OwnPanel) elV49OwnPanel.classList.remove('open'); }
if ($('v49OwnBtn')) $('v49OwnBtn').addEventListener('click', (e) => { e.stopPropagation(); v49OpenPanel('own'); });
if (elV49OwnClose) elV49OwnClose.addEventListener('click', (e) => { e.stopPropagation(); v49ClosePanel(); });
if (elV49OwnPanel) elV49OwnPanel.addEventListener('pointerdown', (e) => e.stopPropagation());

function v49Input(placeholder, value, onInput, id, maxLen) {
  const inp = v46El('input', null, null); if (id) inp.id = id;
  inp.type = 'text'; inp.placeholder = placeholder || ''; inp.value = value || '';
  if (maxLen) inp.maxLength = maxLen;
  inp.style.cssText = 'width:100%;padding:7px 9px;background:rgba(255,255,255,0.05);border:1px solid var(--line);color:#F1EFEA;font-family:var(--sans);font-size:12px;border-radius:2px;box-sizing:border-box;';
  inp.addEventListener('input', () => onInput(inp.value));
  inp.addEventListener('pointerdown', (e) => e.stopPropagation());
  return inp;
}
function v49RenderOwnPanel() {
  if (!elV49OwnBody) return;
  v46Clear(elV49OwnBody);
  const now = Date.now();
  const snap = v49.snapshot(now);
  const b = v49.brandState(); const br = snap.brand;
  if (elV49OwnNote) { elV49OwnNote.textContent = '로컬 자산'; elV49OwnNote.dataset.state = 'off'; }
  // 1) portfolio summary
  { const a = snap.assets;
    const sec = v44Sec('오너십 포트폴리오', `총자산 가산 ${fmtNum(a.total)}코인 · 아일랜드 ${a.island ? '보유' : '미보유'} · 브랜드 ${b.created ? b.name : '—'} · 전광판 ${snap.billboards.list.filter((x) => x.active).length}/3 임대 중`);
    const kv = v46El('div', 'v4-kv');
    v44Kv(kv, '프라이빗 아일랜드', a.island ? `보유 · 장부가 ${fmtNum(a.island)}코인 · 조명 ${snap.island.moodName}` : `미보유 — 인수 ${fmtNum(ISLAND_DEF.price)}코인 (요트·헬기 전용)`, a.island ? 'ok' : '');
    v44Kv(kv, '브랜드 · 프랜차이즈', b.created ? `${b.name} (${b.emblemName} · ${b.color}) · 프랜차이즈 장부가 ${fmtNum(a.franchise)}코인` : `미창업 — 창업비 ${fmtNum(V49_RULES.BRAND_FEE)}코인 + 프랜차이즈 3지점`);
    v44Kv(kv, '도심 전광판', a.billboard ? `임대 중 ${snap.billboards.list.filter((x) => x.active).length}/3 · 임대 장부가 ${fmtNum(a.billboard)}코인` : '3곳 모두 유휴 — 단기 30분 2,400 / 장기 24시간 12,000코인');
    v44Kv(kv, 'V4.8 총자산 합산', `아일랜드 + 브랜드 + 전광판 = +${fmtNum(a.total)}코인 (억만장자 리더보드에 실시간 반영)`, 'ok');
    sec.appendChild(kv); elV49OwnBody.appendChild(sec); }

  // 2) private island
  { const isl = snap.island;
    const sec = v44Sec('프라이빗 아일랜드 · AURORA CAY', '노을 해안도로 외해(s 22,400 · lat 104) 3D 섬 · 요트 선착장 / 헬기 헬리패드로만 입장 · 육상 차량 진입 불가');
    const card = v46El('div', 'v44-card' + (isl.owned ? ' me' : ''));
    const top = v46El('div', 'c-top'); const bb = v46El('b', null, '');
    bb.appendChild(document.createTextNode('AURORA CAY · 프라이빗 아일랜드')); bb.appendChild(v46El('i', 'v44-tag ' + (isl.owned ? 'owned' : 'gold'), isl.owned ? '보유' : '매물'));
    top.appendChild(bb); top.appendChild(v46El('span', null, `${fmtNum(isl.price)}코인`)); card.appendChild(top);
    card.appendChild(v46El('div', 'c-desc', isl.owned ? `${isl.desc} — 방문 거실 ${isl.views.find((v) => v.id === 'living').visits} · 침실 ${isl.views.find((v) => v.id === 'bedroom').visits} · 풀 ${isl.views.find((v) => v.id === 'pool').visits}회 · 휴식 ${isl.rests}회 · 현재 조명 ${isl.moodName}` : `${isl.desc} — 섬 인수 후 요트로 선착장에 접안하거나 헬리콥터로 앞마당 H 패드에 착륙하면 별장에 입장할 수 있습니다.`));
    const row = v46El('div', 'v4-row');
    if (!isl.owned) row.appendChild(v45Btn(`아일랜드 인수 ${fmtNum(isl.price)}코인`, 'v4-btn', () => v49BuyIsland(), 'v49IslandBuy'));
    else {
      for (const m of ISLAND_DEF.moods) row.appendChild(v45Btn(`${isl.mood === m.id ? '● ' : ''}조명 ${m.name}`, 'v4-chip' + (isl.mood === m.id ? ' on' : ''), () => v49SetIslandMood(m.id), 'v49Mood_' + m.id));
    }
    card.appendChild(row); sec.appendChild(card); elV49OwnBody.appendChild(sec); }

  // 3) custom brand
  { const sec = v44Sec('커스텀 브랜드 창업 · 내 로고', `브랜드 이름(욕설 필터 · 2~${V49_RULES.BRAND_NAME_MAX}자) · 대표 색상 8종 · 기하학 엠블럼 6종 → 캔버스 로고(brandLogoTex)를 차량 데칼 · 매장 간판 · 전광판에 실제 송출`);
    const card = v46El('div', 'v44-card' + (b.created ? ' me' : ''));
    const pv = document.createElement('canvas'); pv.id = 'v49BrandPreview'; pv.style.cssText = 'width:100%;height:72px;display:block;margin:2px 0 8px;border-radius:4px;';
    card.appendChild(pv);
    if (!b.created) {
      const nameRow = v46El('div', 'v4-row');
      nameRow.appendChild(v49Input('브랜드 이름 (예: AURORA WORKS)', v49State.brandDraft.name, (v) => { v49State.brandDraft.name = v; v49DrawBrandPreview(pv, 600, 144); }, 'v49BrandNameInput', 20));
      card.appendChild(nameRow);
      const emRow = v46El('div', 'v4-row');
      for (const em of BRAND_EMBLEMS) emRow.appendChild(v45Btn(`${v49State.brandDraft.emblem === em.id ? '● ' : ''}${em.name}`, 'v4-chip' + (v49State.brandDraft.emblem === em.id ? ' on' : ''), () => { v49State.brandDraft.emblem = em.id; v49RenderOwnPanel(); }, 'v49Emblem_' + em.id));
      card.appendChild(v46El('div', 'c-desc', '엠블럼 6종 — ' + BRAND_EMBLEMS.map((e) => `${e.name}(${e.desc})`).join(' · ')));
      card.appendChild(emRow);
      const coRow = v46El('div', 'v4-row');
      for (const c of BRAND_COLORS) { const bt = v45Btn(`${v49State.brandDraft.color === c.hex ? '● ' : ''}${c.name}`, 'v4-chip' + (v49State.brandDraft.color === c.hex ? ' on' : ''), () => { v49State.brandDraft.color = c.hex; v49RenderOwnPanel(); }, 'v49Color_' + c.id); bt.style.borderColor = c.hex; coRow.appendChild(bt); }
      card.appendChild(coRow);
      const goRow = v46El('div', 'v4-row');
      goRow.appendChild(v45Btn(`브랜드 창업 ${fmtNum(V49_RULES.BRAND_FEE)}코인`, 'v4-btn', () => v49BrandCreate(v49State.brandDraft), 'v49BrandCreateBtn'));
      card.appendChild(goRow);
      v49DrawBrandPreview(pv, 600, 144);
      card.appendChild(v46El('div', 'c-desc', `이름 검증: 2~${V49_RULES.BRAND_NAME_MAX}자 · 한글/영문/숫자/. & _ - + ! · 욕설 필터 적용`));
    } else {
      const top = v46El('div', 'c-top'); const bb = v46El('b', null, '');
      bb.appendChild(document.createTextNode(`${b.name} · ${b.emblemName}`)); bb.appendChild(v46El('i', 'v44-tag owned', '브랜드'));
      top.appendChild(bb); top.appendChild(v46El('span', null, b.color)); card.appendChild(top);
      const nameRow = v46El('div', 'v4-row');
      nameRow.appendChild(v49Input('브랜드 이름', b.name, (v) => { v49State.brandDraft.name = v; }, 'v49BrandNameInput', 20));
      card.appendChild(nameRow);
      const emRow = v46El('div', 'v4-row');
      for (const em of BRAND_EMBLEMS) emRow.appendChild(v45Btn(`${v49State.brandDraft.emblem === em.id ? '● ' : ''}${em.name}`, 'v4-chip' + (b.emblem === em.id ? ' on' : ''), () => { v49State.brandDraft.emblem = em.id; v49BrandUpdate({ emblem: em.id }); }, 'v49Emblem_' + em.id));
      card.appendChild(emRow);
      const coRow = v46El('div', 'v4-row');
      for (const c of BRAND_COLORS) { const bt = v45Btn(`${b.color === c.hex ? '● ' : ''}${c.name}`, 'v4-chip' + (b.color === c.hex ? ' on' : ''), () => { v49State.brandDraft.color = c.hex; v49BrandUpdate({ color: c.hex }); }, 'v49Color_' + c.id); bt.style.borderColor = c.hex; coRow.appendChild(bt); }
      card.appendChild(coRow);
      const goRow = v46El('div', 'v4-row');
      goRow.appendChild(v45Btn('이름 적용', 'v4-btn', () => v49BrandUpdate({ name: v49State.brandDraft.name || b.name }), 'v49BrandApplyBtn'));
      card.appendChild(goRow);
      v49DrawBrandPreview(pv, 600, 144);
      const dec = v49State.brandDecal;
      card.appendChild(v46El('div', 'c-desc', `로고 캔버스 ${v49State.counts.decalDraws}회 생성 · 간판 ${v49State.counts.signDraws}회 갱신 · 내 차량 데칼 ${dec.meshes.length ? dec.meshes.length + '면 송출 중' : '장착 대기'} · 브랜드 장부가 ${fmtNum(V49_RULES.BRAND_FEE)}코인`));
    }
    sec.appendChild(card); elV49OwnBody.appendChild(sec); }

  // 4) franchise branches (3)
  { const frs = br.branches; const opened = frs.filter((f) => f.open).length;
    const sec = v44Sec('튜닝샵 프랜차이즈 — 3지점', `도심 · 해안 · 인제 패독 · 개점 후 60초 주기 매출 · 보유 ${opened}/3 · 오프라인 최대 12시간 적립`);
    const rowA = v46El('div', 'v4-row');
    rowA.appendChild(v45Btn(br.auto ? '자동 적립 ON — 끄기' : '자동 적립 OFF — 켜기', 'v4-chip' + (br.auto ? ' on' : ''), () => { v49.setFranchiseAuto(!v49.save.brand.auto); toast(v49.save.brand.auto ? '프랜차이즈 자동 적립 ON' : '프랜차이즈 자동 적립 OFF', 1.4); v49AfterOwnChange(); }, 'v49FrAuto'));
    rowA.appendChild(v45Btn('전체 수령', 'v4-btn', () => v49ClaimFranchise(null), 'v49FrClaimAll'));
    sec.appendChild(rowA);
    for (const f of frs) {
      const def = franchiseDef(f.id);
      const card = v46El('div', 'v44-card' + (f.open ? ' me' : ''));
      const top = v46El('div', 'c-top'); const bb = v46El('b', null, '');
      bb.appendChild(document.createTextNode(f.name)); bb.appendChild(v46El('i', 'v44-tag ' + (f.open ? 'owned' : 'gold'), f.open ? `Lv ${f.level}` : (f.zone === 'inje' ? '인제 패독' : f.zone === 'coast' ? '해안' : '도심')));
      top.appendChild(bb); top.appendChild(v46El('span', null, f.open ? `${fmtNum(f.incomePerMin)}코인/분` : `${fmtNum(f.price)}코인`)); card.appendChild(top);
      card.appendChild(v46El('div', 'c-desc', f.open
        ? `${f.desc} — 미수령 ${fmtNum(f.unclaimed)}코인 · 누적 수익 ${fmtNum(f.total)}코인 (회수율 ${f.paybackPct}% · ${f.cycles}회) · 회수까지 ${f.paybackLeftMin}분 · 장부가 ${fmtNum(f.bookValue)}코인${f.nextCost != null ? ` · 다음 Lv ${f.level + 1} ${fmtNum(f.nextCost)}코인 → ${f.nextIncome}코인/분` : ' · 최고 레벨'}`
        : `${f.desc} — 매출 ${def.income[0]}코인/분 · 회수 ${f.paybackLeftMin}분`));
      const row = v46El('div', 'v4-row');
      if (!f.open) row.appendChild(v45Btn(`개점 ${fmtNum(f.price)}코인`, 'v4-btn', () => v49BuyFranchise(f.id), 'v49FrBuy_' + f.id));
      else {
        row.appendChild(v45Btn(`수령 +${fmtNum(f.unclaimed)}`, 'v4-btn', () => v49ClaimFranchise(f.id), 'v49FrClaim_' + f.id));
        if (f.nextCost != null) row.appendChild(v45Btn(`업그레이드 Lv ${f.level + 1} · ${fmtNum(f.nextCost)}코인`, 'v4-chip', () => v49UpgradeFranchise(f.id), 'v49FrUp_' + f.id));
      }
      card.appendChild(row); sec.appendChild(card);
    }
    elV49OwnBody.appendChild(sec); }

  // 5) city LED billboards (3)
  { const bl = snap.billboards.list; const ad = v49State.adDraft || v49AdDefaults();
    const sec = v44Sec('도심 대형 LED 전광판 — 3곳 임대', '타워 월 · 스카이 게이트(고가) · 시티 파일론 · 단기 30분 2,400코인 / 장기 24시간 12,000코인 · 내 이름 · 차/시리얼 · 브랜드 로고 · 크루 태그 · 한줄 문구 실시간 송출');
    const form = v46El('div', 'v44-card');
    form.appendChild(v46El('div', 'c-desc', '광고 문구 (전광판 3곳에 실시간 캔버스 텍스처로 크게 송출 + 하단 스크롤 티커)'));
    const fr1 = v46El('div', 'v4-row'); fr1.appendChild(v49Input('한줄 문구 (헤드라인)', ad.headline, (v) => { v49State.adDraft = { ...ad, headline: v }; v49SetAdContent({ headline: v }); }, 'v49AdHeadline', V49_RULES.AD_TEXT_MAX.headline)); form.appendChild(fr1);
    const fr2 = v46El('div', 'v4-row'); fr2.appendChild(v49Input('내 이름', ad.ownerName, (v) => { v49State.adDraft = { ...ad, ownerName: v }; v49SetAdContent({ ownerName: v }); }, 'v49AdOwner', V49_RULES.AD_TEXT_MAX.ownerName)); form.appendChild(fr2);
    const fr3 = v46El('div', 'v4-row'); fr3.appendChild(v49Input('내 차 이름 · 시리얼', ad.carLabel, (v) => { v49State.adDraft = { ...ad, carLabel: v }; v49SetAdContent({ carLabel: v }); }, 'v49AdCar', V49_RULES.AD_TEXT_MAX.carLabel)); form.appendChild(fr3);
    const fr4 = v46El('div', 'v4-row'); fr4.appendChild(v49Input('크루 태그 (예: [BKD])', ad.crewTag, (v) => { v49State.adDraft = { ...ad, crewTag: v }; v49SetAdContent({ crewTag: v }); }, 'v49AdCrew', V49_RULES.AD_TEXT_MAX.crewTag)); form.appendChild(fr4);
    sec.appendChild(form);
    for (const x of bl) {
      const card = v46El('div', 'v44-card' + (x.active ? ' me' : ''));
      const top = v46El('div', 'c-top'); const bb = v46El('b', null, '');
      bb.appendChild(document.createTextNode(x.name)); bb.appendChild(v46El('i', 'v44-tag ' + (x.active ? 'owned' : 'gold'), x.active ? `${billboardSlotDef(x.slot).name} · ${x.remainMin}분 남음` : x.kind === 'gantry' ? '고가' : x.kind === 'tower' ? '빌딩 외벽' : '로드사이드'));
      top.appendChild(bb); top.appendChild(v46El('span', null, x.active ? `${fmtNum(x.price)}코인` : `${x.screenW}×${x.screenH} m`)); card.appendChild(top);
      card.appendChild(v46El('div', 'c-desc', `${x.desc}${x.active ? ` — 만료 ${new Date(x.endsAt).toLocaleTimeString('ko-KR', { hour12: false })} · 누적 ${x.rented}회 임대` : ''}`));
      const row = v46El('div', 'v4-row');
      if (!x.active) {
        row.appendChild(v45Btn(`단기 30분 · ${fmtNum(V49_RULES.BILLBOARD_SHORT_PRICE)}코인`, 'v4-btn', () => v49RentBillboard(x.id, 'short'), 'v49BbShort_' + x.id));
        row.appendChild(v45Btn(`장기 24시간 · ${fmtNum(V49_RULES.BILLBOARD_LONG_PRICE)}코인`, 'v4-chip', () => v49RentBillboard(x.id, 'long'), 'v49BbLong_' + x.id));
      } else {
        row.appendChild(v46El('span', 'v47-plate-chip gold', `송출 중 · ${x.content.headline || x.content.ownerName}`));
      }
      card.appendChild(row); sec.appendChild(card);
    }
    elV49OwnBody.appendChild(sec); }
}

// ------------------------------------------------------------------ debug / test API (__game.v49)
const v49DebugApi = {
  constants: { ...V49_RULES },
  defs: () => ({
    island: { ...ISLAND_DEF, dock: { ...ISLAND_DEF.dock }, pad: { ...ISLAND_DEF.pad }, moods: ISLAND_DEF.moods.map((m) => ({ ...m })), views: ISLAND_DEF.views.map((v) => ({ ...v })) },
    emblems: BRAND_EMBLEMS.map((e) => ({ ...e })), colors: BRAND_COLORS.map((c) => ({ ...c })),
    franchises: FRANCHISE_DEFS.map((d) => ({ ...d })), billboards: BILLBOARD_DEFS.map((d) => ({ ...d })), slots: BILLBOARD_SLOTS.map((s) => ({ ...s })),
  }),
  place: () => ({
    franchises: v49Place.franchises.map((f) => ({ id: f.id, zone: f.zone, ci: f.ci, s: f.s == null ? null : Math.round(f.s), side: f.side, lat: f.lat == null ? null : Math.round(f.lat), len: f.len, depth: f.depth, h: f.h, missing: !!f.missing, inje: f.inje || null })),
    billboards: v49Place.billboards.map((b) => ({ id: b.id, kind: b.kind, ci: b.ci, s: Math.round(b.s), side: b.side, lat: b.lat == null ? null : Math.round(b.lat), len: b.len || null, depth: b.depth || null, h: b.h || null, screenW: b.screenW, screenH: b.screenH, curv: b.curv == null ? null : b.curv, missing: !!b.missing })),
    audit: { ...v49Place.audit }, island: { s: ISLAND_DEF.s, lat: ISLAND_DEF.lat, price: ISLAND_DEF.price },
  }),
  state: (nowMs) => v49.snapshot(nowMs == null ? Date.now() : nowMs),
  assets: () => ({ ...v49.assetsV49(), v48: v48.assetsBreakdown(), v48total: v48.membership().total }),
  save: () => JSON.parse(JSON.stringify(save.v49)),
  tick: (ms) => { const r = v49.tick(ms == null ? Date.now() : ms); v49RefreshAllBillboards(); v49AfterOwnChange(); return r; },
  // ---- island
  buyIsland: () => v49BuyIsland(),
  island: () => {
    const st = v49State.island; const v = v49.islandView();
    const c = v49State.islandCenter;
    return { ...v, active: st.active, from: st.from, view: st.view, seconds: +st.seconds.toFixed(1),
      hud: { open: !!(elV49Hud && elV49Hud.classList.contains('open')), view: elV49HudView ? elV49HudView.textContent : '', mood: elV49HudMood ? elV49HudMood.textContent : '', info: elV49HudInfo ? elV49HudInfo.textContent : '', btns: document.querySelectorAll('#v49IslandHud button').length },
      bodyClass: document.body.classList.contains('v49-island'),
      camera: camera.position.toArray().map((x) => +x.toFixed(2)), fov: +camera.fov.toFixed(1), center: { x: +c.x.toFixed(1), z: +c.z.toFixed(1) },
      lights: { pool: v49State.lights.poolMat ? '#' + v49State.lights.poolMat.color.getHexString() : null, poolEm: v49State.lights.poolMat ? +v49State.lights.poolMat.emissiveIntensity.toFixed(2) : null, poolI: v49State.lights.poolLight ? +v49State.lights.poolLight.intensity.toFixed(1) : null, insideI: v49State.lights.interior[0] ? +v49State.lights.interior[0].intensity.toFixed(1) : null, stringI: v49State.lights.stringMat ? +v49State.lights.stringMat.emissiveIntensity.toFixed(2) : null, partyI: v49State.lights.party[0] ? +v49State.lights.party[0].light.intensity.toFixed(1) : null } };
  },
  enterIsland: (from) => v49EnterIsland(from || 'yacht'), exitIsland: () => v49ExitIsland(),
  setView: (view) => v49SetIslandView(view), cycleView: () => { const st = v49State.island; return v49SetIslandView(ISLAND_VIEWS[(ISLAND_VIEWS.indexOf(st.view) + 1) % ISLAND_VIEWS.length]); },
  setMood: (m) => v49SetIslandMood(m), cycleMood: () => v49CycleIslandMood(), rest: () => v49IslandRest(),
  prompt: () => ({ open: !!(elV49Prompt && elV49Prompt.classList.contains('open')), text: elV49PromptTxt ? elV49PromptTxt.textContent : '', kind: v49State.prompt ? v49State.prompt.kind : null }),
  interact: () => v49PromptInteract(), roadInteract: () => v49RoadInteract(),
  dockNear: () => v49DockNear(), padNear: () => v49PadNear(), roadNear: () => !!v49RoadNear(),
  // ---- brand + franchise
  validateName: (n) => validateBrandName(n),
  setBrandDraft: (o = {}) => { for (const k of Object.keys(v49State.brandDraft)) if (o[k] != null) v49State.brandDraft[k] = String(o[k]); return { ...v49State.brandDraft }; },
  createBrand: (input) => v49BrandCreate(input || v49State.brandDraft),
  updateBrand: (patch) => v49BrandUpdate(patch || {}),
  brand: () => {
    const b = v49.brandState(); const dec = v49State.brandDecal; const H = v49State.tex.decal;
    const signs = {}; for (const def of FRANCHISE_DEFS) { const h = v49State.tex.sign[def.id]; const m = v49State.groups.branches[def.id] ? v49State.groups.branches[def.id].sign : null; signs[def.id] = h ? { draws: h.draws || 0, lines: h.lines || [], canvas: [h.w, h.h], texIsCanvas: !!h.tex.isCanvasTexture, inScene: !!(m && m.parent), mapped: !!(m && m.material && m.material.map === h.tex), w: m ? +m.geometry.parameters.width.toFixed(2) : null, h: m ? +m.geometry.parameters.height.toFixed(2) : null } : null; }
    return { ...b, branches: v49.franchiseList(), stats: { ...v49.save.brand.stats },
      logo: { decalDraws: v49State.counts.decalDraws, signDraws: v49State.counts.signDraws, hasTex: !!(H && H.tex), decalHasMap: !!(dec.meshes[0] && dec.meshes[0].material && dec.meshes[0].material.map === (H && H.tex)),
        decal: dec.meshes.length ? { count: dec.meshes.length, inScene: dec.meshes.some((m) => !!m.parent), names: dec.meshes.map((m) => m.name), sides: dec.meshes.map((m) => m.userData.side), pos: dec.meshes.map((m) => m.position.toArray().map((x) => +x.toFixed(3))) } : null,
        previewLen: (() => { try { return H ? H.canvas.toDataURL('image/png').length : 0; } catch (e) { return 0; } })(),
        canvasPixels: (() => { try { if (!H) return 0; const d = H.ctx.getImageData(0, 0, H.w, H.h).data; let n = 0; for (let i = 3; i < d.length; i += 4 * 17) if (d[i] > 20) n += 1; return n; } catch (e) { return 0; } })() },
      signs, pylonDraws: FRANCHISE_DEFS.map((d) => (v49State.tex.sign[d.id + '_pylon'] ? v49State.tex.sign[d.id + '_pylon'].draws || 0 : 0)) };
  },
  buyFranchise: (id) => v49BuyFranchise(id), upgradeFranchise: (id) => v49UpgradeFranchise(id), claimFranchise: (id) => v49ClaimFranchise(id || null),
  setFranchiseAuto: (on) => { const r = v49.setFranchiseAuto(on); v49AfterOwnChange(); return r; },
  franchises: (ms) => v49.franchiseList(ms == null ? Date.now() : ms),
  // ---- billboards
  setAdDraft: (o = {}) => { v49State.adDraft = { ...(v49State.adDraft || v49AdDefaults()), ...o }; return { ...v49State.adDraft }; },
  adDefaults: () => v49AdDefaults(),
  rentBillboard: (id, slot, content) => { if (content) v49State.adDraft = { ...(v49State.adDraft || v49AdDefaults()), ...content }; const r = v49RentBillboard(id, slot || 'short'); return r; },
  setAdContent: (patch) => v49SetAdContent(patch || {}),
  billboards: (ms) => v49.billboardList(ms == null ? Date.now() : ms),
  billboard: (id) => {
    const H = v49State.tex.bill[id]; const info = v49State.bb.info[id] || {}; const built = v49State.groups.billboards[id];
    return { id, ...info, canvas: H ? [H.w, H.h] : null, texIsCanvas: !!(H && H.tex.isCanvasTexture), texVersion: H ? H.tex.version : null, texUuid: H ? H.tex.uuid : null,
      mesh: built ? { name: built.g.name, ledInScene: !!built.g.parent, ledName: built.ledMat ? 'v49Led_' + id : null, mapped: !!(H && built.ledMat.map === H.tex), ledChildren: (() => { let n = 0; built.g.traverse((o) => { if (o.isMesh && o.name === 'v49Led_' + id) n += 1; }); return n; })(), pos: built.g.position.toArray().map((x) => +x.toFixed(1)), rotationY: +built.g.rotation.y.toFixed(3) } : null,
      active: v49.billboardActive(id, Date.now()) };
  },
  // ---- 3D
  world: () => {
    const summarize = (g) => { if (!g) return null; const names = {}; let meshes = 0; g.traverse((o) => { if (o.isMesh) meshes += 1; if (o.name) names[o.name] = (names[o.name] || 0) + 1; }); return { meshes, names, inWorld: !!g.parent, visible: g.visible, pos: g.position.toArray().map((x) => +x.toFixed(2)) }; };
    const branches = {}; for (const def of FRANCHISE_DEFS) branches[def.id] = v49State.groups.branches[def.id] ? summarize(v49State.groups.branches[def.id].g) : null;
    const billboards = {}; for (const def of BILLBOARD_DEFS) billboards[def.id] = v49State.groups.billboards[def.id] ? summarize(v49State.groups.billboards[def.id].g) : null;
    return { island: summarize(v49State.groups.island), branches, billboards, inje: summarize(v49State.groups.inje) };
  },
  injeBranchVisible: () => !!(v49State.groups.inje && v49State.groups.inje.visible),
  // ---- panel
  panel: () => { const body = elV49OwnBody; const el = elV49OwnPanel; return { open: v49State.panels.own, domOpen: !!(el && el.classList.contains('open')), note: elV49OwnNote ? elV49OwnNote.textContent : '', cards: body ? body.querySelectorAll('.v44-card').length : 0, buttons: body ? body.querySelectorAll('button').length : 0, inputs: body ? body.querySelectorAll('input').length : 0, hasPreview: !!(body && body.querySelector('#v49BrandPreview')), text: body ? body.textContent.slice(0, 2600) : '' }; },
  open: () => v49OpenPanel('own'), close: () => v49ClosePanel(),
  menuVal: () => (elV49OwnMenuVal ? elV49OwnMenuVal.textContent : ''),
};
try { v49BuildGroups(); } catch (e) { console.warn('v49 groups init failed', e); }

// ------------------------------------------------------------------ panels open / close
function v47CloseAllPanels(except) {
  for (const k of ['plate', 'event', 'party']) { if (k === except) continue; if (v47State.panels[k]) { v47State.panels[k] = false; const el = k === 'plate' ? elV47PlatePanel : k === 'event' ? elV47EventPanel : elV47PartyPanel; if (el) el.classList.remove('open'); } }
}
function v47OpenPanel(k) {
  setMenuOpen(false); v43ClosePanelsExcept('v47-' + k);
  try { if (k !== 'plate' && v46State.panels.salon) v46CloseSalonPanel(); if (k !== 'party' && v46State.panels.fashion) v46CloseFashionPanel(); } catch (e) { /* */ }
  v47CloseAllPanels(k);
  v47State.panels[k] = true;
  const el = k === 'plate' ? elV47PlatePanel : k === 'event' ? elV47EventPanel : elV47PartyPanel;
  if (el) el.classList.add('open');
  if (k === 'plate') { v47Plate.tick(Date.now()); v47RenderPlatePanel(); }
  else if (k === 'event') v47RenderEventPanel();
  else v47RenderPartyPanel();
  try { audio.click(520); } catch (e) { /* */ }
}
function v47ClosePanel(k) { v47State.panels[k] = false; const el = k === 'plate' ? elV47PlatePanel : k === 'event' ? elV47EventPanel : elV47PartyPanel; if (el) el.classList.remove('open'); }
if ($('v47PlateBtn')) $('v47PlateBtn').addEventListener('click', (e) => { e.stopPropagation(); v47OpenPanel('plate'); });
if ($('v47EventBtn')) $('v47EventBtn').addEventListener('click', (e) => { e.stopPropagation(); v47OpenPanel('event'); });
if ($('v47PartyBtn')) $('v47PartyBtn').addEventListener('click', (e) => { e.stopPropagation(); v47OpenPanel('party'); });
if (elV47PlateClose) elV47PlateClose.addEventListener('click', (e) => { e.stopPropagation(); v47ClosePanel('plate'); });
if (elV47EventClose) elV47EventClose.addEventListener('click', (e) => { e.stopPropagation(); v47ClosePanel('event'); });
if (elV47PartyClose) elV47PartyClose.addEventListener('click', (e) => { e.stopPropagation(); v47ClosePanel('party'); });
for (const id of ['v47PlatePanel', 'v47EventPanel', 'v47PartyPanel']) { const p = $(id); if (p) p.addEventListener('pointerdown', (e) => e.stopPropagation()); }

// ------------------------------------------------------------------ per-frame V4.7 hook (called from step() in drive mode)
function v47Step(dt) {
  // (a) plate: 3D plate texture stays in sync even after garage re-applies · auction settlement tick (1 s)
  v47ApplyPlate(false);
  v47State.auctionT += dt;
  if (v47State.auctionT >= 1.0) {
    v47State.auctionT = 0;
    const before = v47Plate.save.last ? `${v47Plate.save.last.type}|${v47Plate.save.last.t}` : '';
    v47Plate.tick(Date.now());
    const after = v47Plate.save.last ? `${v47Plate.save.last.type}|${v47Plate.save.last.t}` : '';
    if (after !== before) {
      const last = v47Plate.save.last;
      if (last.type === 'won') { garage.plate = (v47Plate.equippedDef() || {}).text || garage.plate; saveGarage(); try { syncGarageUI(); } catch (e) { /* */ } toast(`낙찰 — ${last.text} · ${fmtNum(last.price)}코인 · 장착 완료`, 2.0); try { audio.chime(); } catch (e) { /* */ } }
      else if (last.type === 'failed_funds') toast(`낙찰 실패 — 코인 부족 (${fmtNum(last.need)}코인 필요) · 번호판이 경매장으로 돌아갑니다`, 2.0);
      else if (last.type === 'expired') toast(`경매 만료 — ${last.source === 'house' ? '경매장 매물' : '내 번호판'} (입찰자 없음)`, 1.6);
      else if (last.type === 'won_remote') toast(`경매 낙찰 — ${last.buyerName} (${fmtNum(last.price)}코인)`, 1.6);
      else if (last.type === 'sold') toast(`판매 완료 — ${fmtNum(last.price)}코인 · ${last.buyerName}`, 1.8);
      v47AfterPlateChange();
    }
    if (v47State.panels.plate) { const now = Date.now(); v47State.panelRefresh = (v47State.panelRefresh || 0) + 1; if (v47State.panelRefresh % 2 === 0) v47RenderPlatePanel(); }
  }
  // (b) guerrilla event: spawn / despawn / animate + HUD
  v47GuerrillaTick(dt);
  // (c) drone / altWorld → hide the party HUD
  if (elV47PartyHud && state.appMode !== 'interior') elV47PartyHud.classList.remove('open');
}

function v47Boot() {
  // restore the equipped plate onto the freshly mounted car (3D plateMesh texture)
  const def = v47Plate.equippedDef();
  if (def) { garage.plate = def.text; }
  v47ApplyPlate(true);
  // settle auctions that ran out while the game was closed (offline honest settlement)
  try { v47Plate.tick(Date.now()); } catch (e) { /* */ }
  v47UpdatePlateMenu(); v47UpdateEventMenu(); v47UpdatePartyMenu();
  if (v47State.seenEventT === 0 && save.v47.guerrilla.last) v47State.seenEventT = save.v47.guerrilla.last.claimedAt || 0;
}

// ------------------------------------------------------------------ debug / test API (__game.v47)
const v47DebugApi = {
  plate: {
    state: () => v47Plate.snapshot(), list: () => v47Plate.listAll(), pool: RARE_PLATES.map((p) => ({ ...p })),
    bid: (id, amount) => v47Plate.bid(id, amount), buyNow: (id) => v47Plate.buyNow(id), listPlate: (id, cfg) => v47Plate.listPlate(id, cfg), cancel: (id) => v47Plate.cancel(id),
    equip: (id) => v47PlateEquip(id), unequip: () => v47PlateUnequip(), registerCustom: (t) => v47Plate.registerCustom(t), issue: (t) => { v47State.plateCustom = t; return v47PlateIssue(); },
    tick: (nowMs) => { const r = v47Plate.tick(nowMs == null ? Date.now() : nowMs); v47AfterPlateChange(); return r; }, minBid: (l) => v47Plate.minBid(l), validateCustom: (t) => v47Plate.validateCustomText(t),
    applyServerList: (list) => { const r = v47Plate.applyServerList(list); if (v47State.panels.plate) v47RenderPlatePanel(); return r; },
    applyServerBid: (msg) => { v47OnPlateBid(msg); return v47Plate.snapshot(); },
    applyServerSold: (msg) => { v47OnPlateSold(msg); return v47Plate.snapshot(); },
    applyServerExpired: (msg) => { v47OnPlateExpired(msg); return v47Plate.snapshot(); },
    simRemoteBid: (id, bidderId, bidderName, amount, nowMs) => v47Plate.simRemoteBid(id, bidderId, bidderName, amount, nowMs),
    panel: () => ({ open: v47State.panels.plate, domOpen: !!(elV47PlatePanel && elV47PlatePanel.classList.contains('open')), note: elV47PlateNote ? elV47PlateNote.textContent : '', cards: elV47PlateBody ? elV47PlateBody.querySelectorAll('.v44-card').length : 0, buttons: elV47PlateBody ? elV47PlateBody.querySelectorAll('button').length : 0, text: elV47PlateBody ? elV47PlateBody.textContent.slice(0, 1400) : '', hasInput: !!(elV47PlateBody && elV47PlateBody.querySelector('#v47PlateCustomInput')) }),
    open: () => v47OpenPanel('plate'), close: () => v47ClosePanel('plate'),
    visual: () => ({ text: garage.plate, style: car && car.plateStyle ? car.plateStyle() : null, appliedKey: v47PlateAppliedKey, equipped: save.v47.plates.equipped, plateCanvas: !!(car && car.plateCanvas), texVersion: (car && car.plateMesh && car.plateMesh.material && car.plateMesh.material.map) ? car.plateMesh.material.map.version : null, meshInScene: !!(car && car.plateMesh), canvasDataUrl: (() => { try { return car.plateCanvas.toDataURL('image/png'); } catch (e) { return null; } })() }),
    save: () => JSON.parse(JSON.stringify(save.v47.plates)),
    constants: { ...PLATE_RULES },
  },
  event: {
    state: () => v47Guerrilla.snapshot(), active: () => v47Guerrilla.activeEvent(), trigger: (typeId) => v47EventTrigger(typeId || 'crate'), triggerNear: () => v47EventTriggerNear(), clear: () => { v47Guerrilla.clearTrigger(); v47State.ev.active = null; v47RemoveEventGroup(); return true; },
    canClaim: (ctx) => v47Guerrilla.canClaim(v47Guerrilla.activeEvent(), ctx || { s: state.s, lat: state.lat, kmh: Math.abs(state.speed) * 3.6 }),
    interact: () => v47EventInteract(),
    moveTo: () => { const ev = v47Guerrilla.activeEvent(); if (!ev) return false; state.s = ((ev.s % L) + L) % L; state.lat = Math.max(-5.5, Math.min(5.5, ev.lat)); state.latVel = 0; state.speed = 0; state.gear = 'P'; state.prevS = state.s; world.update(state.s, true); props.update(state.s); const tf = mainTrack.sample(state.s, {}); w30Recenter(tf.px + tf.rx * state.lat, tf.pz + tf.rz * state.lat); snapCamera(); return { s: Math.round(state.s), lat: +state.lat.toFixed(2) }; },
    world: () => { const g = v47State.ev.group; if (!g) return null; const names = {}; g.traverse((o) => { if (o.name) names[o.name] = (names[o.name] || 0) + 1; }); let meshes = 0; g.traverse((o) => { if (o.isMesh) meshes += 1; }); return { typeId: g.userData.typeId, pos: g.position.toArray().map((v) => +v.toFixed(2)), children: g.children.length, meshes, names, lightIntensity: g.userData.light ? +g.userData.light.intensity.toFixed(2) : null, beaconOpacity: g.userData.beaconMat ? +g.userData.beaconMat.opacity.toFixed(2) : null, painted: g.userData.painted || 0, inWorld: !!(g.parent) }; },
    hud: () => ({ open: !!(elV47EventHud && elV47EventHud.classList.contains('open')), name: elV47EventHudName ? elV47EventHudName.textContent : '', dist: elV47EventHudDist ? elV47EventHudDist.textContent : '', act: elV47EventHudAct ? elV47EventHudAct.textContent : '' }),
    panel: () => ({ open: v47State.panels.event, domOpen: !!(elV47EventPanel && elV47EventPanel.classList.contains('open')), note: elV47EventNote ? elV47EventNote.textContent : '', cards: elV47EventBody ? elV47EventBody.querySelectorAll('.v44-card').length : 0, buttons: elV47EventBody ? elV47EventBody.querySelectorAll('button').length : 0, text: elV47EventBody ? elV47EventBody.textContent.slice(0, 1400) : '' }),
    open: () => v47OpenPanel('event'), close: () => v47ClosePanel('event'),
    save: () => JSON.parse(JSON.stringify(save.v47.guerrilla)), slotEvent: (slot) => v47Guerrilla.slotEvent(slot), next: () => v47Guerrilla.nextSlotInfo(), constants: { ...GUERRILLA }, types: GUERRILLA_TYPES.map((t) => ({ ...t })),
  },
  party: {
    state: () => v47Party.snapshot(), open: () => v47PartyOpen(), close: () => v47PartyClose(), setMood: (id) => v47PartySetMood(id), setTv: (on, ch) => v47PartySetTv(on, ch), setBgm: (id) => v47PartySetBgm(id),
    kick: (id) => v47PartyKick(id), addGuest: (g) => v47Party.addGuest(g), removeGuest: (id) => v47Party.removeGuest(id), join: (code) => v47PartyJoin(code),
    applyServerState: (msg) => v47OnPartyState(msg), applyServerOpen: (msg) => v47Party.applyServerOpen(msg), applyServerClosed: (msg) => v47OnPartyClosed(msg),
    canHost: () => v47PartyCanHostHere(), invite: () => v47Party.inviteText(), label: () => v47Party.label(),
    panel: () => ({ open: v47State.panels.party, domOpen: !!(elV47PartyPanel && elV47PartyPanel.classList.contains('open')), note: elV47PartyNote ? elV47PartyNote.textContent : '', buttons: elV47PartyBody ? elV47PartyBody.querySelectorAll('button').length : 0, text: elV47PartyBody ? elV47PartyBody.textContent.slice(0, 1400) : '', hasJoinInput: !!(elV47PartyBody && elV47PartyBody.querySelector('#v47PartyJoinInput')) }),
    openPanel: () => v47OpenPanel('party'), closePanel: () => v47ClosePanel('party'),
    kit: () => { const k = v47State.party.kit; if (!k) return null; const names = {}; let meshes = 0; k.traverse((o) => { if (o.isMesh) meshes += 1; if (o.name) names[o.name] = (names[o.name] || 0) + 1; }); const info = interiorInfo(); const lt = info && info.lights ? { key: '#' + info.lights.key.color.getHexString(), fill: info.lights.fill ? '#' + info.lights.fill.color.getHexString() : null, cove: info.lights.cove ? '#' + info.lights.cove.color.getHexString() : null } : null; const pl = k.getObjectByName('v47PartyLight'); return { inGroup: !!k.parent, meshes, names, lightColor: pl ? '#' + pl.color.getHexString() : null, interiorLights: lt, appliedSig: v47State.party.appliedSig, tvOn: state.interior.tvOn, tvCh: state.interior.tvCh, radio: state.radio }; },
    hud: () => ({ open: !!(elV47PartyHud && elV47PartyHud.classList.contains('open')), text: elV47PartyHudTxt ? elV47PartyHudTxt.textContent : '' }),
    save: () => JSON.parse(JSON.stringify(save.v47.party)), constants: { ...PARTY_RULES }, moods: PARTY_MOODS.map((m) => ({ ...m })), bgms: PARTY_BGM.map((b) => ({ ...b })),
  },
};

// ------------------------------------------------------------------ boot
buildEnvUI();
updateMuteUI();
refreshWalletUI(); refreshStampsUI(); buildShopBody(); buildJobsUI();
applyQuality('HIGH');
resize();
if (garage.car && garage.car !== '911') await selectCar(garage.car, { initial: true, silent: true });
resetGame();
applyAll(true);
updateFxChip();
// V4.6: restore the saved salon dye + equipped outfit on the freshly loaded CC0 character, and re-apply real Korea time/weather if the toggle was ON
if (playerChar) { try { await v46ApplyCharacterLook(); } catch (e) { /* */ } }
if (save.v46 && save.v46.realtime && save.v46.realtime.on) { try { v46RealtimeApply(false); } catch (e) { /* */ } }
// V4.7: restore the equipped rare plate onto the car's 3D plateMesh + settle auctions that expired while closed
try { v47Boot(); } catch (e) { /* */ }
// V4.8: restore high-end asset visuals (limited serial badge/finish) · settle closed-time accrual & auction timers
try { v48Boot(); } catch (e) { /* */ }
// V4.9: restore brand logos/signs/decal · island mood · billboard ads · settle franchise accrual & billboard expiry
try { v49Boot(); } catch (e) { /* */ }
state.speed = 0;

const clock = new THREE.Clock();
let lastFps = 0, lastFrameMs = 0, frameMsAvg = 16.7;
let paused = false;
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta());
  if (paused) return;
  // V3.6: auto time-of-day cycle advances with real play time
  if (state.mode === 'playing' && state.timeOfDay === 'auto') state.autoTimePhase = (state.autoTimePhase + dt / AUTO_TIME_CYCLE) % 1;
  frameMsAvg = frameMsAvg * 0.9 + (dt * 1000) * 0.1;
  lastFrameMs = dt * 1000;
  lastFps = dt > 0 ? 1 / dt : 0;
  step(dt);
  if (mpUI) mpUI.update(dt);
  renderFrame();
}

// ------------------------------------------------------------------ V4.1.2 job mechanics (25 unique mechanics)
jobUI = createJobUI();
jobMech = createJobMechanics({
  scene: worldContent, camera, track, L, state, getCar: () => car, save, persist, refreshWalletUI, gainCoins,
  toast, fmtNum, fmtDist, wrapDelta, audio, ui: jobUI, keys,
  getTraffic: () => trafficPool, getProperties: () => props.list, setSiren, getSiren: () => sirenState,
  setSteer: (v) => { wheelSteer = clamp(v, -1, 1); },
  emit: (x, y, z, vx, vy, vz, life, size, r, g, b, grow = 2.4, fade = 1.4, peak = 1) => emitPS(spray, { x, y, z }, tmpV3.set(vx, vy, vz), life, size, r, g, b, grow, fade, peak, Math.random() * 6.28, 0),
  sparks: (x, y, z, n, k) => spawnSparks(x, y, z, n, k),
  captureCanvas: (light) => captureCanvasDataUrl(!!light),
  advance: (sec) => { const n = Math.max(1, Math.round(sec * 60)); for (let i = 0; i < n; i++) step(1 / 60); },
});

// ------------------------------------------------------------------ debug / capture API
window.__game = {
  state, garage, FX, FX_KEYS, applyFX, applyAll, toggleAll, startGame, step, renderFrame,
  QUALITY, applyQuality, getQuality: () => qualityName, assets, audio,
  camera, renderer, scene, track, world, post, shared, sun, hemi, skyMat, skyDome, envMaps, mats, mirrorRT, mirrorCam,
  get car() { return car; },
  selectCar, setTimeOfDay, setWeather, setRadio, setRadioVolume, carPhysics, CARS, CAR_CATS, findCar, TIME_VIS, WEATHER_VIS, RADIO_CHANNELS, CAR_META, PAINTS, TINTS,
  loadedGlb, carVisits: () => ({ ...carVisits }), getCarBuilds: () => carBuilds, carCache: carCacheState,
  CAR_CACHE_LIMIT, MAX_WHEEL_DEG, MAX_WHEEL_RAD, WHEEL_DEAD_DEG,
  buildCarRig(id, raw) { return buildCarRig(findCar(id), raw); },
  rainfall, snowfall,
  spawnTraffic, spawnSparks, resetTraffic, emitFlames,
  clearTraffic() { for (const t of trafficPool) { t.active = false; t.mesh.visible = false; } },
  trafficList() { return trafficPool.filter((t) => t.active).map((t) => ({ s: t.s, lat: t.lat, kind: t.kind, v: t.v, ds: wrapDelta(t.s, state.s) })); },
  setMode(m) { state.mode = m; },
  setPaused(v) { paused = !!v; },
  snapCamera,
  advance(sec) { const n = Math.max(1, Math.round(sec * 60)); for (let i = 0; i < n; i++) step(1 / 60); },
  hideUi(v) { $('hud').style.display = v ? 'none' : ''; },
  // V3 control hooks
  setAuto, setAutoProfile, setCamera, cycleCamera, setGear, exitCar, enterCar, canExit, setDestIdx,
  setSteer: (v) => { wheelSteer = clamp(v, -1, 1); },
  setGarageValue, setGarageAll, resetGarage, setPlate: (t) => setGarageValue('plate', t),
  trailMat, trailL, trailR, clearTrails, isTextEntry, applyCarLighting, LIGHT_ENV,
  warp(chunkFrac) { // teleport to s = chunkFrac * L
    state.s = ((chunkFrac % 1) + 1) % 1 * L; state.lat = 0; state.latVel = 0;
    v422ResetState(vd);
    state.prevS = state.s;
    if (!altWorld()) { world.update(state.s, true); props.update(state.s); const tf = track.sample(state.s, {}); w30Recenter(tf.px, tf.pz); }
    clearSkids();
    snapCamera();
  },
  teleportS(s) { state.s = ((s % L) + L) % L; state.lat = 0; state.latVel = 0; v422ResetState(vd); state.prevS = state.s; if (!altWorld()) { world.update(state.s, true); props.update(state.s); const tf = track.sample(state.s, {}); w30Recenter(tf.px, tf.pz); } clearSkids(); snapCamera(); },
  info() {
    const b = BIOMES[state.biome];
    const w = state.walk;
    return {
      time: +state.time.toFixed(2), mode: state.mode, appMode: state.appMode, auto: state.auto, autoProfile: state.autoProfile,
      autoLane: state.autoLane, cameraMode: state.cameraMode, gear: state.gear, gearIdx: state.gearIdx, gearMaxSeen: state.gearMaxSeen,
      rpm: +state.rpm.toFixed(3), kmh: Math.round(Math.abs(state.speed) * 3.6), speed: +state.speed.toFixed(2),
      s: Math.round(state.s), lat: +state.lat.toFixed(2), latVel: +state.latVel.toFixed(2), steerVis: +state.steerVis.toFixed(3),
      steerPivotAngle: +(car.steerPivot.quaternion.angleTo(new THREE.Quaternion())).toFixed(4),
      dist: Math.round(state.dist), biome: state.biome, biomeId: b.id, biomeName: b.name, tunnel: +state.tunnel.toFixed(2),
      destIdx: state.destIdx, destRemain: Math.round(remainToDest()), snowAmt: +state.snowAmt.toFixed(2),
      shiftCut: +state.shiftCut.toFixed(3), camKick: +state.camKick.toFixed(3), shiftsUp: state.shiftsUp, shiftsDown: state.shiftsDown,
      lastShift: state.lastShift, flamesEmitted: state.flamesEmitted,
      loadedChunks: [...world.chunks.keys()].sort((a, b2) => a - b2), builtChunks: world.stats.builds, disposedChunks: world.stats.disposes,
      walk: { s: Math.round(w.s), lat: +w.lat.toFixed(2), yaw: +w.yaw.toFixed(2), pitch: +w.pitch.toFixed(2), carDist: +w.carDist.toFixed(2), eyeY: +(camera.position.y).toFixed(2),
        moveSpeed: +(w.moveSpeed || 0).toFixed(2), camDist: +(w.camDist || 0).toFixed(2), walkCam: state.walkCam },
      character: playerChar ? { loaded: true, visible: playerChar.group.visible, mode: playerChar.state.mode, clips: { ...playerChar.state.clips }, clipNames: playerChar.state.clipNames,
        transitions: playerChar.state.transitions, pos: playerChar.group.position.toArray().map((x) => +x.toFixed(2)), rotY: +playerChar.group.rotation.y.toFixed(2),
        spec: playerChar.spec, panelOpen: !!(elCharPanel && elCharPanel.classList.contains('open')), assets: playerChar.assets() } : { loaded: false },
      L: Math.round(L), chunkLen: +world.chunkLen.toFixed(1), parkS0: Math.round(world.parkS0), parkS1: Math.round(world.parkS1),
      canExit: canExit(), exitBtnDisabled: elExitBtn.disabled, enterBtnDisabled: elEnterBtn.disabled,
      navOpen: elNav.classList.contains('open'), manualHidden: elDriveManual.classList.contains('hidden'),
      envKey, tunnelLights: tunnelLights.map((l) => +l.intensity.toFixed(1)),
      signalL: state.signalL, signalR: state.signalR, autoBlink: state.autoBlink, lastCollide: state.lastCollide,
      carId: state.carId, carName: state.carSpec ? state.carSpec.name : null, carCat: state.carSpec ? state.carSpec.cat : null,
      carPhysics: { ...carPhysics() }, carLen: state.carSpec ? state.carSpec.len : null,
      loadedCars: Object.keys(loadedGlb), carBuilds, carVisits: { ...carVisits },
      carCache: { limit: CAR_CACHE_LIMIT, size: Object.keys(loadedGlb).length, order: loadedGlbOrder.slice(), evictions: carCacheEvictions },
      steer: { wheelDeg: +(wheelAngle * 180 / Math.PI).toFixed(2), wheelSteer: +wheelSteer.toFixed(4), wheelVel: +wheelAngleVel.toFixed(3), dragging: wheelDragId !== null,
        maxWheelDeg: MAX_WHEEL_DEG, screenDeg: +((wheelDragId !== null ? wheelAngle * 180 / Math.PI : state.steerVis * MAX_WHEEL_DEG)).toFixed(2),
        cockpitDeg: +(state.steerVis * MAX_WHEEL_DEG).toFixed(2) },
      exit: { canExit: canExit(), disabled: elExitBtn.disabled, dim: elExitBtn.classList.contains('dim'), toast: elToast.textContent },
      timeOfDay: state.timeOfDay, weather: state.weather, wet: +shared.uWet.value.toFixed(2), rainAmt: +state.rainAmt.toFixed(2), weatherWind: +state.weatherWind.toFixed(2),
      rainVisible: rainfall.pts.visible, snowVisible: snowfall.pts.visible, radio: audio.radioState(),
      envSummary: elEnvSummary ? elEnvSummary.textContent : '', envPanelOpen: elEnvPanel ? elEnvPanel.classList.contains('open') : false,
      envBtnDisplay: elEnvBtn ? getComputedStyle(elEnvBtn).display : '',
      carRig: { cockpit: car.cameraRig.cockpit.toArray().map((x) => +x.toFixed(2)), hood: car.cameraRig.hood.toArray().map((x) => +x.toFixed(2)), mirrorPos: car.cameraRig.mirrorPos.toArray().map((x) => +x.toFixed(2)) },
      carHas911Extras: !!(car.spec && car.spec.is911),
      blinker: { left: !!(state.blinker && state.blinker.left), right: !!(state.blinker && state.blinker.right),
        leftOpacity: +car.blinkerMats.L.opacity.toFixed(2), rightOpacity: +car.blinkerMats.R.opacity.toFixed(2),
        leftEmissive: +car.blinkerMats.L.emissiveIntensity.toFixed(1), rightEmissive: +car.blinkerMats.R.emissiveIntensity.toFixed(1) },
      mirror: { mode: car.getMirrorMode(), hasMap: !!car.mirrorRTMat.map, rendered: mirrorRTState.rendered },
      clusterBoxes: car.clusterBoxes(),
      props: { colliders: world.colliders.length, lamps: world.lampCount, firMinParkDist: world.firMinParkDist == null ? null : +world.firMinParkDist.toFixed(1),
        city: world.cityStats, tunnel: world.tunnelStats },
      facade: mats.facadeStats,
      garage: { ...garage },
      // V3.5
      wallet: { coins: save.coins, diamonds: save.diamonds, ownedCars: save.ownedCars.slice(), ownedParts: Object.fromEntries(Object.keys(save.ownedParts).map((k) => [k, save.ownedParts[k].slice()])), stamps: { ...save.stamps }, jobsDone: { ...save.jobsDone }, stats: { ...save.stats } },
      shop: { open: elShopPanel.classList.contains('open'), tab: shopTab, carFilter: shopCarFilter, cards: elShopBody.querySelectorAll('.s-card').length, opts: elShopBody.querySelectorAll('.s-opt').length },
      job: jobCtx.active ? { id: jobCtx.active.id, leg: jobCtx.active.leg, legs: jobCtx.active.targets.length, timeLeft: +jobCtx.active.timeLeft.toFixed(1), target: Math.round(jobCtx.active.targets[jobCtx.active.leg] ? jobCtx.active.targets[jobCtx.active.leg].s : -1), targetLat: jobCtx.active.targets[jobCtx.active.leg] ? jobCtx.active.targets[jobCtx.active.leg].lat : 0, rented: jobCtx.active.rented, swapped: jobCtx.active.swapped, prevCar: jobCtx.active.prevCar } : null,
      jobHudOpen: elMissionHud.classList.contains('open'), missionText: `${elMTitle.textContent} | ${elMObj.textContent} | ${elMDist.textContent} | ${elMTime.textContent}`,
      jobMech: jobMech ? jobMech.state() : null, jobMechUI: jobUI ? jobUI.state() : null, jobLastResult,
      beacon: { visible: jobBeacon.group.visible, pos: jobBeacon.group.position.toArray().map((x) => +x.toFixed(1)) },
      photo: { on: PHOTO.on, filter: PHOTO.filter, yaw: +PHOTO.yaw.toFixed(2), pitch: +PHOTO.pitch.toFixed(2), dist: +PHOTO.dist.toFixed(2), canvasFilter: canvas.style.filter, hudHidden: getComputedStyle(elDriveHud).display === 'none' && getComputedStyle(elWallet).display === 'none', barOpen: elPhotoBar.classList.contains('open'), bodyClass: document.body.classList.contains('photo-mode'), camPos: camera.position.toArray().map((x) => +x.toFixed(2)) },
      wiper: { active: wiper.active, visible: wiper.group.visible, angle: +wiper.angle.toFixed(3), sweep: +wiper.sweep.toFixed(3), parentIsCamera: wiper.group.parent === camera },
      hazard: !!state.hazard, hazardBtnOn: elHazardBtn.classList.contains('on'),
      npc: { total: npcCrew.list.length, visible: npcCrew.list.filter((n) => n.group.visible).length, promptOpen: elNpcBox.classList.contains('open'), near: nearNpc ? nearNpc.role : null, nearName: nearNpc ? nearNpc.name : null, boxName: elNpcName.textContent, boxAction: elNpcAction.textContent },
      nearby: nearBuilding ? nearBuilding.id : null, nearbyOpen: elNearbyBtn.classList.contains('open'), nearbyText: elNearbyBtn.textContent,
      civic: { slots: world.civicSlots.map((c) => ({ id: c.id, ci: c.ci, s: Math.round(c.s), side: c.side, len: c.len, name: c.name, role: c.role, tpl: c.tpl, job: c.job, baseY: c.baseY != null ? +c.baseY.toFixed(2) : null, doorS: Math.round(buildingDoorPos(c).s), doorLat: +buildingDoorPos(c).lat.toFixed(1) })), stats: { ...world.civicStats }, buildingColliders: world.colliders.filter((c) => c.kind === 'building').length },
      bldgNear: nearBldg ? nearBldg.id : null, bldgBtnOpen: elBldgBtn ? elBldgBtn.classList.contains('open') : false, bldgBtnText: elBldgBtn ? elBldgBtn.textContent : '',
      buildingInterior: state.buildingInterior ? { slotId: state.interior.bldgId, template: state.buildingInterior.template, templateName: state.buildingInterior.templateName, items: state.buildingInterior.items, bounds: state.buildingInterior.bounds, interact: state.buildingInterior.interact, inScene: !!state.buildingInterior.group.parent } : null,
      interiorAct: state.interiorAct ? { id: state.interiorAct.id, label: state.interiorAct.label } : null, interiorActOpen: elInteriorAct ? elInteriorAct.classList.contains('open') : false, interiorActText: elInteriorAct ? elInteriorAct.textContent : '',
      jobFilter, jobPanelCats: document.querySelectorAll('#jobFilter .j-fchip').length, jobCards: elJobsBody.querySelectorAll('.j-card').length,
      fsd: { on: fsd.state.on, status: fsd.state.status, leadLabel: fsd.state.leadLabel, leadGap: fsd.state.leadGap, signals: fsd.state.signals, cameras: fsd.state.cameras, vehicles: fsd.state.vehicles, pedestrians: fsd.state.pedestrians, police: fsd.state.police,
        ribbonVisible: fsd.ribbon.visible, ribbonSegs: fsd.state.ribbonSegs, vectorOn: state.fsd.vectorOn, canvasOpen: elFsdCanvas ? elFsdCanvas.classList.contains('open') : false,
        hudOpen: elFsdHud ? elFsdHud.classList.contains('open') : false, hudState: elFsdState ? elFsdState.textContent : '', hudLead: elFsdLead ? elFsdLead.textContent : '',
        boxesVisible: fsd.boxes.filter((b) => b.visible).length, ringsVisible: fsd.rings.filter((r) => r.visible).length, marks: fsd.state.marks.length,
        signalHold: !!state.fsdSignalHold, signal: state.fsdSignal, curveK: +(state.fsdCurveK || 0).toFixed(3), ribbonY: +(fsd.ribbon.position.y || 0).toFixed(2) },
      garageLocks: { lockedCarChips: document.querySelectorAll('#carChips .car-chip.locked').length, lockedPartChips: document.querySelectorAll('#garageBody .g-chip.locked').length, plateDisabled: !!(document.getElementById('plateInput') && document.getElementById('plateInput').disabled) },
      premiumModalOpen: elPremiumModal.classList.contains('open'), premiumMsg: elPremiumMsg.textContent, toastText: elToast.textContent,
      car: { emblems: car.stats.emblems, tailLampBars: car.stats.tailLamps || car.stats.tailLampBars, steerCenter: car.stats.steerCenter, bodyY: +car.body.position.y.toFixed(3), glassOpacity: +car.M.glass.opacity.toFixed(3), paint: '#' + car.M.paint.color.getHexString(), caliper: '#' + car.M.caliper.color.getHexString(), rim: '#' + car.M.rim.color.getHexString(), tailEmissive: +car.M.tail.emissiveIntensity.toFixed(1), headEmissiveHex: '#' + car.M.head.emissive.getHexString(), wingVisible: car.wingGt3.visible, duckVisible: car.ducktailVisible ? car.ducktailVisible() : null, ambientHex: '#' + car.ambientLight.color.getHexString(), plate: garage.plate },
      // ---- V3.6
      starterCars: STARTER_CAR_IDS.slice(),
      wiperLayout: { rest: +wiper.rest.toFixed(2), sweepRange: +wiper.sweepRange.toFixed(2), z: wiper.z, pivots: wiper.pivots.map((p) => ({ x: +p.position.x.toFixed(3), y: +p.position.y.toFixed(3), z: +p.position.z.toFixed(3), rotZ: +p.rotation.z.toFixed(3) })), bladeCount: wiper.pivots.length },
      wanted: { stars: state.wanted, fine: state.wanted ? state.wanted * FINE_PER_STAR : 0, escape: +state.wantedEscape.toFixed(1), siren: !!state.sirenOn,
        police: policePool.filter((p) => p && p.active).map((p) => ({ s: Math.round(p.s), lat: +p.lat.toFixed(2), v: +p.v.toFixed(1), ds: Math.round(wrapDelta(p.s, state.s)), visible: p.group.visible })), lastCrime: state.lastCrime, uiOn: elWanted ? elWanted.classList.contains('on') : false, starsText: elWantedStars ? elWantedStars.querySelectorAll('svg.lit').length : 0, starsTotal: elWantedStars ? elWantedStars.querySelectorAll('svg').length : 0 },
      veh: { health: +state.health.toFixed(1), fuel: +state.fuel.toFixed(1), smoke: !!state.smoke, limping: !!state.limping, lowFuel: !!state.lowFuel, healthFill: elHealthFill ? elHealthFill.style.width : '', fuelFill: elFuelFill ? elFuelFill.style.width : '' },
      property: Object.assign({}, props.state(), { owned: save.ownedProperties.length, home: save.home, nearDoor: nearDoor ? nearDoor.id : null, homeBtnOpen: elHomeBtn.classList.contains('open'), homeBtnText: elHomeBtn.textContent,
        interior: (() => { const ii = interiorInfo(); return { active: state.appMode === 'interior', kind: state.interior.kind, propId: state.interior.propId, bldgId: state.interior.bldgId, x: +state.interior.x.toFixed(2), z: +state.interior.z.toFixed(2), yaw: +state.interior.yaw.toFixed(2), owned: !!state.interior.owned, uiOpen: elInteriorUI.classList.contains('open'), name: elInteriorName.textContent, restVisible: elInteriorRest.style.display !== 'none', camPos: camera.position.toArray().map((x) => +x.toFixed(2)), bodyClass: document.body.classList.contains('interior-mode'),
          multiroom: ii ? !!ii.multiroom : false, blockers: ii && ii.blockers ? ii.blockers.length : 0, rooms: ii && ii.rooms ? Object.keys(ii.rooms).length : 0, items: ii ? ii.items : 0, interactables: ii && ii.interactables ? ii.interactables.map((a) => ({ id: a.id, x: a.x, z: a.z, r: a.r })) : [],
          lightPreset: state.interior.lightPreset, tvOn: state.interior.tvOn, tvCh: state.interior.tvCh, sitting: state.interior.sitting, showerT: +state.interior.showerT.toFixed(2), curtainOpen: state.interior.curtainOpen, coffeeCd: +state.interior.coffeeCd.toFixed(2) }; })() }),
      phone: { open: state.phone.open, view: state.phone.view, panelOpen: elPhonePanel.classList.contains('open'), backupLen: (state.phone.backup || '').length, bodyRows: elPhoneBody ? elPhoneBody.children.length : 0, hasTextarea: !!(document.getElementById('backupCode')), apps: document.querySelectorAll('#phoneApps .p-app').length },
      propPanelOpen: elPropPanel.classList.contains('open'), propCards: elPropBody ? elPropBody.querySelectorAll('.pr-card').length : 0, propFilter, propOwnedCards: elPropBody ? elPropBody.querySelectorAll('.pr-card.owned').length : 0,
      radar: radarState(),
      signals: { count: world.trafficLights.length, states: world.trafficLights.slice(0, 8).map((t) => ({ s: Math.round(t.crossS), state: t.state })), lastViol: state.signalLast },
      tolls: { gates: world.tollGates.map((g) => ({ s: Math.round(g.s), fee: g.fee, name: g.name, open: +g.open.toFixed(2), armZ: +g.arm.rotation.z.toFixed(2) })), last: state.tollLast },
      cams: { list: world.speedCameras.map((c) => ({ s: Math.round(c.s), limit: c.limit, side: c.side })), last: state.camLast, best: { ...state.camBest }, topSpeed: +state.topSpeedKmh.toFixed(1) },
      lights: { headlightsOn: !!state.headlightsOn, ambient: +(car.ambientLight ? car.ambientLight.intensity : 0).toFixed(2), ambientK: +state.ambientK.toFixed(2), tunnel: +state.tunnel.toFixed(2), lightK: +state.lightK.toFixed(2) },
      skid: { emitted: state.skid.emitted, count: state.skid.count, cursor: state.skid.cursor, max: SKID_MAX, smoke: state.skid.smoke, drawCount: skidGeo.drawRange.count, sameGeo: skidMesh.geometry === skidGeo },
      autoTime: { phase: +state.autoTimePhase.toFixed(3), label: autoTimeLabel(state.autoTimePhase), weight: +(state.autoTimeW || 0).toFixed(2), mode: state.timeOfDay },
      radioOut: { outside: +audio.radio.outside.toFixed(2), distFactor: +audio.radio.distFactor.toFixed(2), lpFreq: audio.radioLP ? Math.round(audio.radioLP.frequency.value) : null, lpTarget: audio.radioLPFreqTarget != null ? Math.round(audio.radioLPFreqTarget) : null, steps: audio.walk.steps, wind: +audio.walk.wind.toFixed(3) },
      // ---- V4.1.5: virtual brand · group tuning · engine voice · credits modal
      carDisplayName: getBrandInfo(state.carId).fullName, carBrand: getBrandInfo(state.carId).brand,
      tuning: { group: getTuningProfile(state.carId).group, equipped: equippedTuning(state.carId), effective: { ...currentTuningStats().effective } },
      engineVoice: carVoice ? { profileId: carVoice.profileId, attached: audio.engineVoiceAttached, events: carVoice.log.length, lastEvents: carVoice.log.slice(-8).map((e) => e.e) } : null,
      engineGain: audio.nodes && audio.nodes.engine ? +audio.nodes.engine.gain.gain.value.toFixed(4) : null,
      creditsOpen: creditsModal.isOpen,
      w30: { L: Math.round(L), chunkLen: +world.chunkLen.toFixed(1), ox: state.w30.ox, oz: state.w30.oz, recenters: state.w30.recenters,
        rootX: +worldRoot.position.x.toFixed(2), rootZ: +worldRoot.position.z.toFixed(2), zone: inje.active ? 'inje' : ((v45 && v45.winding.active) ? 'winding' : zoneOfS(state.s).id),
        activeChunks: world.activeChunks ? world.activeChunks.slice() : [...world.chunks.keys()].sort((a, b2) => a - b2),
        landmarks: world.landmarkStats ? { ...world.landmarkStats } : null, fuel: world.fuelStats ? { ...world.fuelStats } : null,
        streamer: world.streaming ? world.streaming() : null },
      handling: v422Telemetry(),
    };
  },
  getStats() {
    return {
      fps: lastFps, frameMs: lastFrameMs, avgFrameMs: frameMsAvg,
      calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
      programs: renderer.info.programs ? renderer.info.programs.length : 0,
      geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures,
      size: [vw, vh], dpr: renderer.getPixelRatio(),
    };
  },
  // ---- V3.5 hooks ----------------------------------------------------------------
  save, billing, getSave: () => save, saveKey: SAVE_KEY, BILLING_PENDING_MESSAGE,
  // ---- V4.1.4 hooks: developer test mode + 60 s free trial
  testMode: { get: () => testMode, set: setTestMode, toggle: () => setTestMode(!testMode), key: TEST_MODE_KEY, snapshot: () => !!testSnapshot, overlayApplied: () => testSnapshot ? JSON.parse(JSON.stringify(testSnapshot.save)) : null },
  // ---- V4.1.5 hooks: engine voice · group tuning · virtual brands · credits modal
  engineVoice: () => (carVoice ? { profileId: carVoice.profileId, carId: carVoice.carId, params: carVoice.lastParams, log: carVoice.log.slice(-30), attached: audio.engineVoiceAttached, engineGain: audio.nodes && audio.nodes.engine ? +audio.nodes.engine.gain.gain.value.toFixed(4) : null } : null),
  engineVoiceFeed: (st, dt) => { if (!carVoice) return null; carVoice.update(st, dt); return carVoice.lastParams; },
  synthParams: (carId, st) => getEngineSynthParams(carId, st),
  audioProfile: (carId) => getAudioProfile(carId), audioSummary: (carId) => getProfileSummary(carId),
  tuning: {
    profile: (carId) => getTuningProfile(carId), parts: getAllTuningParts(), groups: TUNING_GROUPS.slice(), groupInfo: GROUP_INFO, slotNames: TUNING_SLOT_NAMES,
    stats: (carId, ids) => computeTuningStats(carId, ids), statsFor: (carId) => tuningStatsFor(carId).stats, currentStats: () => currentTuningStats(),
    owned: () => Object.keys(save.tuningOwned || {}).filter((k) => save.tuningOwned[k] === true), equipped: (carId) => equippedTuning(carId || state.carId),
    equip: (partId, carId) => equipTuningPart(partId, carId), buy: (partId, opts) => buyTuningPart(partId, opts), buyWithDiamonds: (partId, carId) => buyTuningPartWithDiamonds(partId, carId),
    price: (partId) => { const p = tuningPartById(partId); return p ? tuningPriceOfPart(p) : null; }, describe: (partId) => { const p = tuningPartById(partId); return p ? describeTuningPart(p) : ''; },
    validate: (carId, ids) => validateLoadout(carId, ids), physics: (carId, ids) => applyTuningToPhysics(findCar(carId).physics, computeTuningStats(carId, ids)),
  },
  brand: (carId) => getBrandInfo(carId), displayName: (carId) => getBrandInfo(carId).fullName,
  credits: { modal: creditsModal, open: () => creditsModal.open(), close: () => creditsModal.close(), isOpen: () => creditsModal.isOpen, setFilter: (f) => creditsModal.setFilter(f), toggleRow: (id, f) => creditsModal.toggleRow(id, f) },
  trial: { start: startCarTrial, end: endCarTrial, clear: clearCarTrialState, seconds: CAR_TRIAL_SECONDS,
    state: () => (carTrial ? { carId: carTrial.carId, prevCarId: carTrial.prevCarId, endsAt: +carTrial.endsAt.toFixed(2), left: +Math.max(0, carTrial.endsAt - state.time).toFixed(2) } : null) },
  cameraFov: () => +camera.fov.toFixed(2),
  ownsCar, ownsPart, debugGrantAll, resetSave, gainCoins, gainDiamonds, checkStamps, refreshWalletUI, refreshMuteUI: updateMuteUI, setMenuOpen,
  priceOfCar, priceOfPart, COIN_PRICES, PREMIUM_CARS, PART_PRICES, PART_DIAMONDS, PACKS, JOBS, STAMP_IDS, STAMP_REWARD, PHOTO_FILTERS, STARTER_CAR_IDS, FREE_DEFAULT,
  shop: {
    open: openShop, close: closeShop, setTab: setShopTab, rebuild: buildShopBody,
    buyCarWithCoins, buyCarWithDiamonds, buyPartWithCoins, buyPartWithDiamonds, equipCar, equipPart,
    setCarFilter: (c) => { shopCarFilter = c; buildShopBody(); },
  },
  jobs: {
    open: openJobs, close: closeJobs, start: startJob, abort: () => endJob(false),
    completeActive: () => { const a = jobCtx.active; return a ? completeJob(a) : null; },
    state: () => (jobCtx.active ? { ...jobCtx.active, targets: jobCtx.active.targets.map((t) => ({ ...t })) } : null),
    beacon: jobBeacon, lastResult: () => jobLastResult,
  },
  // V4.1.2 job mechanics API (same paths the HUD button / Q key use)
  jobMech: {
    meta: JOB_MECHANICS,
    action: () => jobMech.action(), hold: (on) => jobMech.hold(on), chip: (id) => jobMech.chip(id),
    keyDown: () => jobMech.keyDown(), keyUp: () => jobMech.keyUp(),
    state: () => jobMech.state(), result: () => jobMech.result(), stats: () => jobMech.stats(),
    autoSolve: () => jobMech.solve(),
    ui: () => jobUI.state(),
  },
  stamps: { open: openStamps, close: closeStamps, check: checkStamps, refresh: refreshStampsUI },
  photo: { toggle: togglePhoto, setFilter: setPhotoFilter, save: savePhoto, state: () => PHOTO, updateCamera: updatePhotoCamera },
  hazardToggle: toggleHazard,
  interactBuilding, interactNpc: (n) => interactNpc(n || nearNpc), nearNpc: () => nearNpc, nearBuilding: () => nearBuilding,
  npcCrew, wiper, jobBeacon,
  // ---- V3.6 hooks ----------------------------------------------------------------
  refreshModeUI,
  propDefs, PROP_TEMPLATES, TEMPLATE_IDS,
  addWanted, payFine, repairCar, refuelCar, damageCar, exportSaveCode, importSaveCode, summonCar, fastTravel,
  wanted: { add: addWanted, pay: payFine, clear: () => { state.wanted = 0; state.fine = 0; state.wantedEscape = 0; clearPolice(); updateWantedUI(); return true; } },
  veh: { damage: damageCar, set: (h, f) => { if (h != null) state.health = h; if (f != null) { state.fuel = f; v420SetFuelTankPct(f); } return { health: state.health, fuel: state.fuel }; }, repair: repairCar, refuel: refuelCar, repairCost, refuelCost },
  properties: { list: props.list, byId: props.byId, open: openProperties, close: closeProperties, rebuild: buildPropertiesBody, buy: buyProperty, enter: enterProperty, exit: exitInterior, rest: restAtHome,
    nearestDoor: (s, lat, d) => { const h = props.nearestDoor(s, lat, d); return h ? { id: h.prop.id, dist: h.dist } : null; }, info: () => props.info() },
  phone: { open: openPhone, close: closePhone, render: renderPhone, summon: summonCar, exportCode: exportSaveCode, importCode: importSaveCode, state: () => ({ open: state.phone.open, view: state.phone.view, backup: state.phone.backup }) },
  radar: { state: radarState, draw: drawRadar, toggle: () => { state.radar.expanded = !state.radar.expanded; elRadarWrap.classList.toggle('expanded', state.radar.expanded); drawRadar(); return state.radar.expanded; },
    setFilter: (f) => { state.radar.filter = f; elRadarFilters.querySelectorAll('.r-chip').forEach((x) => x.classList.toggle('on', x.dataset.f === f)); drawRadar(); return f; } },
  signals: { force: (st) => world.forceSignal(st, state.time), update: () => world.updateTrafficLights(state.time), list: () => world.trafficLights },
  setAutoTimePhase: (p) => { state.autoTimePhase = ((p % 1) + 1) % 1; return state.autoTimePhase; }, autoTimeLabel, AUTO_TIME_CYCLE, autoCycleVis,
  skidGeo, skidMesh, clearSkids, props, policePool: () => policePool,
  npcChoices: (n) => npcChoiceList(n || nearNpc).map((c) => ({ id: c.id, label: c.label })),
  npcChoiceRun: (id) => { const it = npcChoiceList(nearNpc).find((x) => x.id === id); return it ? it.run() : null; },
  coffeeBoost,
  // ---- V4.1 hooks ----------------------------------------------------------------
  fsd, walking: { toggleCam: toggleWalkCam, character: () => playerChar, setMode: (m) => playerChar && playerChar.setMode(m) },
  // ---- V4.1.1 character customisation hooks ----------------------------------------
  character: {
    getSpec: () => (playerChar ? playerChar.spec : { ...DEFAULT_SPEC }),
    setSpec: (patch) => applyCharacterSpec(patch),
    apply: () => applyCharacterSpec({}),
    reset: () => resetCharacterSpec(),
    options: CHARACTER_OPTIONS, defaultSpec: DEFAULT_SPEC, storageKey: CHAR_STORAGE_KEY, assets: () => (playerChar ? playerChar.assets() : { loaded: [], pending: [] }),
    openPanel: openCharPanel, closePanel: closeCharPanel, panelOpen: () => !!(elCharPanel && elCharPanel.classList.contains('open')),
    previewOn: () => charPreviewOn,
    npcSpec: NPC_CHAR_SPEC,
  },
  buildings: { list: () => world.civicSlots, enter: enterBuilding, exit: exitInterior, doorPos: buildingDoorPos, action: buildingActionFor, templates: BUILDING_TEMPLATES },
  interior: { info: interiorInfo, action: runInteriorAction, updateAction: updateInteriorAction, homeAction, applyLight: applyLightPreset, applyTv: applyTvState, applyCurtain, close: closeInterior },
  setJobFilter: (f) => { jobFilter = f; if (elJobsPanel.classList.contains('open')) buildJobsUI(); return jobFilter; },
  toggleFsdVector: () => { state.fsd.vectorOn = fsd.setVector(!state.fsd.vectorOn); return state.fsd.vectorOn; },
  // ---- V4.2.0 hooks: octane fuel & tyres · livery · wash & dyno · noncar props · Inje circuit
  v420,
  // ---- V4.2.1 hooks: 30 km floating origin world + Cloudflare multiplayer
  w30: {
    origin: () => w30Origin.stats, root: worldRoot, content: worldContent,
    zones: () => ZONES.map((z) => ({ ...z })), zoneOfS, zoneOfChunk,
    layout: () => ({ summary: worldLayout.summary, audit: { ok: worldLayout.audit.ok, buildings: worldLayout.audit.buildings, roadOverlaps: worldLayout.audit.roadOverlaps.length, buildingOverlaps: worldLayout.audit.buildingOverlaps.length, houseJobOverlaps: worldLayout.audit.houseJobOverlaps.length, minBuildingGap: +worldLayout.audit.minBuildingGap.gap.toFixed(2), minRoadClearance: +worldLayout.audit.minRoadClearance.value.toFixed(2) }, problems: worldLayout.problems }),
    streaming: () => world.streaming(),
    landmarks: () => world.landmarkBuilt.slice(), landmarkStats: () => { const byKind = {}; for (const l of world.landmarkBuilt) byKind[l.kind] = (byKind[l.kind] || 0) + 1; return { built: world.landmarkBuilt.length, total: world.landmarks.length, parts: world.landmarkStats.parts, byKind }; },
    // V4.3: grounding audit per built landmark (baseY · apron ground hi/lo · skirt depth · lighthouse tower gap)
    landmarkAudit: () => (world.landmarkAudit || []).slice(),
    landmarkSlots: () => world.landmarks.map((l) => ({ id: l.id, kind: l.kind, ci: l.ci, s: Math.round(l.s), side: l.side, latFront: l.latFront, len: l.len, depth: l.depth, h: l.h })),
    fuel: () => ({ built: world.fuelBuilt.slice(), stats: { ...world.fuelStats }, slots: world.fuelSlots.map((f) => ({ id: f.id, s: Math.round(f.s), side: f.side })) }),
    chunks: () => ({ current: world.current, active: world.activeChunks ? world.activeChunks.slice() : [], built: [...world.chunks.keys()].sort((a, b) => a - b), slots: world.pool ? world.pool.stats : null, lod: world.streamer ? world.streamer.lodHistogram() : null }),
    worldXZ: (s, lat) => { const f = mainTrack.sample(s, {}); return [f.px + f.rx * (lat || 0), f.pz + f.rz * (lat || 0)]; },
    rootOffset: () => [worldRoot.position.x, worldRoot.position.y, worldRoot.position.z],
    minimap: () => ({ base: !!mmBase, map: mmMap ? { sc: +mmMap.sc.toFixed(4), ox: +mmMap.ox.toFixed(1), oz: +mmMap.oz.toFixed(1) } : null, canvas: [elMinimap.width, elMinimap.height] }),
    cameraRenderPos: () => { camera.updateMatrixWorld(true); const v = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld); return [+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)]; },
  },
  mp: {
    open: () => mpUI && mpUI.open(), close: () => mpUI && mpUI.close(),
    connect: (url, room, name) => mpUI && mpUI.connect(url, room, name),
    disconnect: () => mpUI && mpUI.disconnect(),
    createRoom: () => mpUI && mpUI.createRoom(), joinRoom: (r) => mpUI && mpUI.joinRoom(r), quickJoin: () => mpUI && mpUI.quickJoin(),
    setServerUrl: (u) => mpUI && mpUI.setServerUrl(u),
    joinTandem: () => mpUI && mpUI.joinTandem(), leaveTandem: () => mpUI && mpUI.leaveTandem(), sendReady: (v) => mpUI && mpUI.sendReady(v),
    sendFinish: () => mpUI && mpUI.sendFinish(), sendRematch: () => mpUI && mpUI.sendRematch(),
    state: () => (mpUI ? mpUI.state() : null),
    tick: (dt) => { if (mpUI) mpUI.update(dt == null ? 0.016 : dt); },
    normalizeWsUrl: (u) => (mpUI ? mpUI.normalizeWsUrl(u) : null),
    characterToWire: (spec) => (mpUI ? mpUI.characterToWire(spec) : null),
    localState: () => mpLocalState(),   // V4.2.2: contract check (speed · latVel → driftAngle) in the active handling mode
  },
  // ---- V4.2.2 hooks: 2D bicycle handling physics + real ↔ arcade comparison toggle
  v422: {
    mode: () => (v422Real() ? 'real' : 'arcade'),
    setMode: (m) => v422SetMode(m), toggle: () => v422SetMode(v422Real() ? 'arcade' : 'real'),
    state: () => v422Telemetry(), params: () => ({ ...(v422LastParams || {}) }),
    reset: () => v422ResetState(vd),
    openPanel: v422OpenPanel, closePanel: v422ClosePanel, panelOpen: () => !!(elPhysPanel && elPhysPanel.classList.contains('open')),
    telemetry: (on) => v422SetTelemetry(on), setAssist: (a) => v422SetAssist(a),
    setHandbrake: (on) => { keys.handbrake = !!on; },
    input: (o = {}) => { if (o.steer != null) wheelSteer = clamp(o.steer, -1, 1); if (o.handbrake != null) keys.handbrake = !!o.handbrake; },
    constants: V422,
    stepLimit: (v) => v422SteerLimit(v, v422LastParams || v422CurParams || v422BuildParams({ spec: state.carSpec, ph: carPhysics(), gripRebased: 1, weightMul: 1 })),
  },
  // ---- V4.3 hooks: car meet · body panels · passenger · spectator drone · season leaderboard · BOV/anti-lag
  v43: {
    spots: () => V43_SPOTS.map((s) => ({ id: s.id, name: s.name, en: s.en, s: s.s, lat: s.lat, radius: s.radius, inje: !!s.inje, x: +v43Spot3D[s.id].x.toFixed(2), z: +v43Spot3D[s.id].z.toFixed(2), y: +v43Spot3D[s.id].y.toFixed(2) })),
    near: () => { const n = v43NearestSpot(); return n ? { id: n.spot.id, dist: +n.dist.toFixed(2) } : null; },
    meet: () => ({ active: state.meet.active, spotId: state.meet.spotId, near: state.meet.near, rev: state.meet.rev, revRpm: +state.meet.revRpm.toFixed(3), antilagT: +state.meet.antilagT.toFixed(2), entered: state.meet.entered,
      cars: v43MeetCars.length, lightOn: state.meet.active && v43Spot3D[state.meet.spotId] ? +v43Spot3D[state.meet.spotId].light.intensity.toFixed(1) : 0, remote: Object.keys(state.meet.remote),
      hudOpen: !!(elMeetHud && elMeetHud.classList.contains('open')), promptOpen: !!(elMeetPrompt && elMeetPrompt.classList.contains('open')), menuVal: elMeetMenuVal ? elMeetMenuVal.textContent : '',
      panelOpen: !!(elMeetPanel && elMeetPanel.classList.contains('open')), hudInfo: elMeetHudInfo ? elMeetHudInfo.textContent : '', panelText: elMeetBody ? elMeetBody.textContent.slice(0, 900) : '' }),
    enterMeet: (id) => v43EnterMeet(id), exitMeet: (r) => v43ExitMeet(r || ''), setRev: (on) => v43SetMeetRev(on), antilag: () => v43MeetAntilag(), openPanel: () => v43OpenMeet(), closePanel: () => v43CloseMeet(),
    panels: { toggle: (k) => v43TogglePanel(k), info: () => v43PanelInfo(), targets: () => ({ ...state.panels }), reset: () => { for (const k of ['hood', 'trunk', 'doorL', 'doorR']) state.panels[k] = 0; return true; } },
    passenger: {
      solo: () => v43PassengerSolo(), exit: () => v43PassengerExit(), request: (id) => v43PassengerRequest(id), accept: (id) => v43PassengerAccept(id), decline: (id) => v43PassengerDecline(id),
      state: () => ({ mode: state.passenger.mode, targetId: state.passenger.targetId, targetName: state.passenger.targetName, lookYaw: +state.passenger.lookYaw.toFixed(3), lookPitch: +state.passenger.lookPitch.toFixed(3), incoming: state.passenger.incoming.slice(), onboard: state.passenger.onboard.slice(), requests: state.passenger.requests, boardings: state.passenger.boardings, cameraMode: state.cameraMode, paxHudOpen: !!(elPaxHud && elPaxHud.classList.contains('open')), bodyClass: document.body.classList.contains('pax-mode'), tag: elPaxTag ? elPaxTag.textContent : '' }),
      look: (yaw, pitch) => { state.passenger.lookYaw = clamp(yaw, -2.1, 2.1); state.passenger.lookPitch = clamp(pitch, -0.7, 0.7); return [state.passenger.lookYaw, state.passenger.lookPitch]; },
      onMessage: (msg) => v43OnPassenger(msg), wire: (from, name, action) => v43OnPassenger({ from, name, action }),
    },
    drone: {
      enter: () => droneEnter(), exit: () => droneExit(), active: () => !!state.droneOn, info: () => v43Drone.info(), mode: (m) => v43Drone.setMode(m), cycleMode: () => v43Drone.cycleMode(),
      input: (o = {}) => { if (o.yaw != null) v43DroneDrag.dyaw += o.yaw; if (o.pitch != null) v43DroneDrag.dpitch += o.pitch; if (o.up != null) v43DroneKeys.up = !!o.up; if (o.down != null) v43DroneKeys.down = !!o.down; return true; },
      target: (k) => { v43Drone.setTarget(k, k === 'self' ? '내 차량' : k); return v43Drone.info().target; }, cycleTarget: () => v43DroneCycleTarget(),
      hud: () => ({ open: !!(elDroneHud && elDroneHud.classList.contains('open')), alt: elDhAlt ? elDhAlt.textContent : '', spd: elDhSpd ? elDhSpd.textContent : '', dist: elDhDist ? elDhDist.textContent : '', mode: elDhMode ? elDhMode.textContent : '', target: elDhTarget ? elDhTarget.textContent : '', hint: elDhHint ? elDhHint.textContent : '', btn: elDhModeBtn ? elDhModeBtn.textContent : '', menuVal: elDroneMenuVal ? elDroneMenuVal.textContent : '', bodyClass: document.body.classList.contains('drone-mode') }),
      keys: v43DroneKeys, constants: v43Drone.constants, cameraPos: () => camera.position.toArray().map((v) => +v.toFixed(2)),
    },
    board: {
      state: () => v43LB.state(), list: (id) => v43LB.list(id), submit: (id, v, meta) => v43LB.submit(id, v, meta || { ...v43CarLabel(), name: '내 기록' }),
      reset: (id) => v43LB.reset(id), open: () => v43OpenBoard(), close: () => v43CloseBoard(),
      openState: () => ({ open: v43BoardUI.open, board: v43BoardUI.board, tabs: elBoardTabs ? elBoardTabs.querySelectorAll('.lb-tab').length : 0, rows: elBoardBody ? elBoardBody.querySelectorAll('.lb-row').length : 0, note: elBoardNote ? elBoardNote.textContent : '', state: elBoardNote ? elBoardNote.dataset.state : '', foot: elBoardFoot ? elBoardFoot.textContent : '', bodyText: elBoardBody ? elBoardBody.textContent.slice(0, 600) : '', panelOpen: !!(elBoardPanel && elBoardPanel.classList.contains('open')) }),
      select: (id) => { v43BoardUI.board = id; v43RenderBoard(); return v43BoardUI.board; }, resetClick: () => v43BoardResetClick(), key: LB_STORAGE_KEY,
      onMessage: (msg) => v43OnLeaderboard(msg), onlineActive: () => v43LB.state().onlineActive, boards: LB_BOARDS, fmt: fmtLbValue,
    },
    bov: { stats: () => v43Bov.stats(), reset: () => v43Bov.reset(), fire: (cls, k) => v43Bov.playBov(cls || bovClassFor(getAudioProfile(state.carId).profileId), k == null ? 1 : k), burst: (n) => v43Bov.antilagBurst(n || 4), cls: () => bovClassFor(getAudioProfile(state.carId).profileId), constants: { BOV_LIFT_RPM }, tick: (dt, s) => v43Bov.update(dt, s), params: () => getAudioProfile(state.carId) },
    onCarMeet: (id, st) => v43OnCarMeet(id, st),
    mpSendMeet: (f) => v43MpSendMeet(f), mpSendPassenger: (a, t) => v43MpSendPassenger(a, t), mpSendLeaderboard: (b, v) => v43MpSendLeaderboard(b, v),
    mpOnline: () => !!(mpUI && mpUI.state().status === 'online'),
    resetTop: () => { v43Rt.topBest = 0; return true; },
  },
  // ---- V4.4 hooks: pursuit · used-car market · drive audio rhythm · dawn rest stop
  v44: v44DebugApi,
  // ---- V4.5 hooks: season/road · showroom · winding ghost · crew · camping + interior props
  v45: v45DebugApi,
  // ---- V4.5.1 hooks: CC0 character · decal/woofer/camp HUD layout
  v451: v451DebugApi,
  // ---- V4.6 hooks: self car wash bay · breakdown & tow · real Korea time/weather · hair salon · fashion
  v46: v46DebugApi,
  // ---- V4.7 hooks: rare plate auction · guerrilla event · home party
  v47: v47DebugApi,
  // ---- V4.8 hooks: commercial buildings · yacht · helicopter · limited serials · billionaire board
  v48: v48DebugApi,
  // ---- V4.9 hooks: private island villa · custom brand + tuning franchise · city LED billboards
  v49: v49DebugApi,
};

if (AUTORUN) startGame();
loop();
