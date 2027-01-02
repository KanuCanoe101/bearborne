using System;
using System.Collections.Generic;

namespace Bearborne
{
    [Serializable]
    public class SpawnDef
    {
        public float x = 44f;
        public float y = 188f;
        public int facing = 1;
    }

    [Serializable]
    public class RoomLinks
    {
        public string left;
        public string right;
        public string up;
        public string down;
    }

    [Serializable]
    public class RoomCfg
    {
        public string id = "r0";
        public string name = "Dune Gate";
        public int col;
        public int row;
        public RoomLinks links = new RoomLinks();
        public int tileSize = 16;
        public int cols = 30;
        public int rows = 17;
        public string[] tiles = new string[0];
        public float bottomY = 272f;
    }

    [Serializable]
    public class TargetDef
    {
        public string id = "target-a";
        public string room = "";
        public float x = 332f;
        public float feetY = 224f;
    }

    [Serializable]
    public class PickupDef
    {
        public string id = "pickup-weapon";
        public string room = "r0";
        public string kind = "weapon";
        public string gemId = "";
        public float x = 150f;
        public float feetY = 224f;
    }

    [Serializable]
    public class CheckpointDef
    {
        public string id = "cp-1-a";
        public string room = "r2";
        public float x = 144f;
        public float feetY = 224f;
        public float respawnX = 144f;
    }

    [Serializable]
    public class BarrierDef
    {
        public string id = "barrier-dunes";
        public string type = "vines";
        public string room = "u2";
        public float x;
        public float y = 160f;
        public float w = 16f;
        public float h = 64f;
    }

    [Serializable]
    public class ExitDef
    {
        public string id = "exit-w1-1";
        public string room = "u5";
        public float x = 384f;
        public float y = 176f;
        public float w = 24f;
        public float h = 48f;
    }

    [Serializable]
    public class EnemyDef
    {
        public string id = "";
        public string type = "";
        public string room = "r0";
        public float x;
        public float feetY;
        public string variant = "";
        public float pathW;
        public float pathH;
        public bool rangeSet;
        public float rangeMinX;
        public float rangeMaxX;
        public bool pathSet;
        public float pathMinX;
        public float pathMaxX;
        public float driftRange;
    }

    [Serializable]
    public class GroundEffectCfg
    {
        public float width = 16f;
        public float height = 6f;
        public float damage = 8f;
        public float seconds = 1f;
        public float gap = 0f;
    }

    [Serializable]
    public class EmberCfg
    {
        public float gap = 1.1f;
        public float vx = 34f;
        public float damage = 8f;
        public float width = 6f;
        public float height = 6f;
        public float lifetimeSeconds = 2.4f;
        public float gravity = 240f;
    }

    [Serializable]
    public class EnemyShotCfg
    {
        public float speed = 100f;
        public float damage = 8f;
        public float width = 8f;
        public float height = 8f;
        public float lifetimeSeconds = 3f;
        public float gravity = 0f;
        public float vy = 20f;
    }

    [Serializable]
    public class DustCfg
    {
        public int count = 4;
        public float spread = 40f;
        public float speed = 70f;
        public float damage = 8f;
        public float width = 6f;
        public float height = 6f;
        public float lifetimeSeconds = 2.4f;
        public float gravity = 70f;
        public GroundEffectCfg onLand;
    }

    [Serializable]
    public class SnowSplitCfg
    {
        public int count = 2;
        public float vx = 62f;
        public float vy = -125f;
        public float gravity = 260f;
        public float damage = 8f;
        public float width = 9f;
        public float height = 9f;
        public float lifetimeSeconds = 1.3f;
    }

    [Serializable]
    public class EnemySteamCfg
    {
        public int count = 2;
        public float speed = 150f;
        public float damage = 7f;
        public float width = 8f;
        public float height = 8f;
        public float lifetimeSeconds = 0.7f;
    }

    [Serializable]
    public class EnemyTypeCfg
    {
        public float width = 16f;
        public float height = 16f;
        public float maxHealth = 20f;
        public float contactDamage = 8f;
        public float restSeconds = 1.5f;
        public float tellSeconds = 0.4f;
        public float hopSpeed = 84f;
        public float hopVy = -150f;
        public float gravity = 420f;
        public float hideSeconds = 1.9f;
        public float riseSpeed = 70f;
        public float upSeconds = 1.1f;
        public float rangeX = 100f;
        public float rangeY = 200f;
        public float speed = 30f;
        public float chargeSpeed = 150f;
        public float chargeRangeX = 120f;
        public float lineY = 18f;
        public float chargeSeconds = 0.75f;
        public float firstDelaySeconds = 0.8f;
        public int needles = 3;
        public float spreadDegrees = 34f;
        public float closedSeconds = 1.6f;
        public float openSeconds = 1.1f;
        public int rocks = 1;
        public float rockGap = 0.3f;
        public float patrolSpeed = 36f;
        public float patrolWidth = 72f;
        public float swoopRangeX = 92f;
        public float swoopRangeY = 130f;
        public float swoopSpeed = 170f;
        public float climbSpeed = 70f;
        public float pathSpeed = 1.3f;
        public float pathW = 64f;
        public float pathH = 28f;
        public int shots = 1;
        public int lobs = 1;
        public float lobGap = 0.25f;
        public float lobVy = -170f;
        public float lobVx = 70f;
        public float pullRange = 90f;
        public float pullSpeed = 26f;
        public float orbitRadius = 26f;
        public float orbitSpeed = 1.6f;
        public int pops = 1;
        public float slideSpeed = 150f;
        public float slideRangeX = 150f;
        public float slideSeconds = 0.55f;
        public float downSeconds = 1.3f;
        public float stepSpeed = 26f;
        public float stepPause = 0.5f;
        public int shards = 2;
        public int drops = 1;
        public float dropGap = 0.24f;
        public int arcs = 3;
        public float arcGap = 0.26f;
        public float spreadVx = 54f;
        public float beamSeconds = 0.45f;
        public float beamRange = 118f;
        public float beamHeight = 14f;
        public float damage = 11f;
        public bool ceiling = false;
        public float ceilOffset = 34f;
        public float ceilHeight = 12f;
        public int feathers = 1;
        public int swoops = 2;
        public float gustSeconds = 0.9f;
        public float gustRange = 120f;
        public float gustSpeed = 46f;
        public float slowSeconds = 0f;
        public float slowFactor = 1f;
        public float driftSpeed = 26f;
        public float driftRange = 64f;
        public int lines = 1;
        public float lineGap = 46f;
        public int hailCount = 6;
        public float hailGapY = 26f;
        public float hailSpeed = 150f;
        public GroundEffectCfg patch;
        public GroundEffectCfg lava;
        public GroundEffectCfg trail;
        public EnemyShotCfg fireball;
        public EmberCfg ember;
        public EnemyShotCfg snowball = new EnemyShotCfg();
        public SnowSplitCfg split;
        public EnemyShotCfg shot = new EnemyShotCfg();
        public DustCfg dust = new DustCfg();
        // World 3 urban enemy tunables.
        public int count = 3;
        public float gap = 0.12f;
        public int trashCount = 1;
        public float trashGap = 0.24f;
        public float lungeSpeed = 150f;
        public float lungeRange = 76f;
        public float returnSpeed = 95f;
        public EnemySteamCfg steam;
        public GroundEffectCfg fire;
        public float fleeSpeed = 110f;
        public float fleeRangeX = 70f;
        public float rollSpeed = 86f;
        public float bouncePauseSeconds = 0.3f;
        public float yellowSeconds = 0.55f;
        public int burstCount = 3;
        public float burstGap = 0.18f;
        public bool bothSides;
        public int volleys = 4;
        public float boltGap = 0.16f;
        public float turnDegrees = 28f;
        public int pairs = 2;
        public int bombs = 1;
        public bool dive;
        public float diveSpeed = 170f;
        public float aimVx = 44f;
        public float patrolW = 56f;
        public bool trackY;
        public float trackRangeY = 44f;
        public float trackSpeed = 52f;
        public float shotGap = 0.22f;
        public bool canSplit;
        public float halfWidth = 16f;
        public float halfHeight = 13f;
        public float halfHealth = 18f;
        public float halfFloatSpeed = 32f;
        public float hopVx = 42f;
        public float hopGravity = 260f;
        public float hopSeconds = 0.55f;
        public float halfContactDamage = 8f;
        public float halfRestSeconds = 1.3f;
        public float halfTellSeconds = 0.32f;
        public float halfSpitGap = 0.24f;
        public int halfSpits = 2;
        public float floatSpeed = 22f;
        public float leashX = 72f;
        public float leashY = 44f;
    }

    [Serializable]
    public class EnemiesCfg
    {
        public float stunSeconds = 2.2f;
        public float stunRecoverSeconds = 0.6f;
        public float hitFlashSeconds = 0.1f;
        public float defeatFlashSeconds = 0.2f;
        public float tellFlashSeconds = 0.08f;
        public EnemyTypeCfg sandHopper = new EnemyTypeCfg();
        public EnemyTypeCfg duneCrawler = new EnemyTypeCfg();
        public EnemyTypeCfg sunBeetle = new EnemyTypeCfg();
        public EnemyTypeCfg cactoidTurret = new EnemyTypeCfg();
        public EnemyTypeCfg sandstoneSentry = new EnemyTypeCfg();
        public EnemyTypeCfg tarPot = new EnemyTypeCfg();
        public EnemyTypeCfg vultureDrone = new EnemyTypeCfg();
        public EnemyTypeCfg mirageWisp = new EnemyTypeCfg();
        public EnemyTypeCfg dustDevil = new EnemyTypeCfg();
        public EnemyTypeCfg cinderMoth = new EnemyTypeCfg();
        public EnemyTypeCfg sandHopperHard;
        public EnemyTypeCfg duneCrawlerHard;
        public EnemyTypeCfg sunBeetleHard;
        public EnemyTypeCfg cactoidTurretHard;
        public EnemyTypeCfg sandstoneSentryHard;
        public EnemyTypeCfg tarPotHard;
        public EnemyTypeCfg vultureDroneHard;
        public EnemyTypeCfg mirageWispHard;
        public EnemyTypeCfg dustDevilHard;
        public EnemyTypeCfg cinderMothHard;
        public EnemyTypeCfg snowRoller = new EnemyTypeCfg();
        public EnemyTypeCfg penguinSledder = new EnemyTypeCfg();
        public EnemyTypeCfg iceCrab = new EnemyTypeCfg();
        public EnemyTypeCfg icicleDropper = new EnemyTypeCfg();
        public EnemyTypeCfg snowmanTurret = new EnemyTypeCfg();
        public EnemyTypeCfg frozenSentinel = new EnemyTypeCfg();
        public EnemyTypeCfg snowOwl = new EnemyTypeCfg();
        public EnemyTypeCfg frozenBat = new EnemyTypeCfg();
        public EnemyTypeCfg chillWisp = new EnemyTypeCfg();
        public EnemyTypeCfg hailCloud = new EnemyTypeCfg();
        public EnemyTypeCfg snowRollerHard;
        public EnemyTypeCfg penguinSledderHard;
        public EnemyTypeCfg iceCrabHard;
        public EnemyTypeCfg icicleDropperHard;
        public EnemyTypeCfg snowmanTurretHard;
        public EnemyTypeCfg frozenSentinelHard;
        public EnemyTypeCfg snowOwlHard;
        public EnemyTypeCfg frozenBatHard;
        public EnemyTypeCfg chillWispHard;
        public EnemyTypeCfg hailCloudHard;
        public EnemyTypeCfg trashCanBot = new EnemyTypeCfg();
        public EnemyTypeCfg pipeSnake = new EnemyTypeCfg();
        public EnemyTypeCfg sewerRat = new EnemyTypeCfg();
        public EnemyTypeCfg rollerDrum = new EnemyTypeCfg();
        public EnemyTypeCfg trafficLightTurret = new EnemyTypeCfg();
        public EnemyTypeCfg neonSign = new EnemyTypeCfg();
        public EnemyTypeCfg steamValve = new EnemyTypeCfg();
        public EnemyTypeCfg scrapPigeon = new EnemyTypeCfg();
        public EnemyTypeCfg patrolDrone = new EnemyTypeCfg();
        public EnemyTypeCfg sludgeBlob = new EnemyTypeCfg();
        public EnemyTypeCfg trashCanBotHard;
        public EnemyTypeCfg pipeSnakeHard;
        public EnemyTypeCfg sewerRatHard;
        public EnemyTypeCfg rollerDrumHard;
        public EnemyTypeCfg trafficLightTurretHard;
        public EnemyTypeCfg neonSignHard;
        public EnemyTypeCfg steamValveHard;
        public EnemyTypeCfg scrapPigeonHard;
        public EnemyTypeCfg patrolDroneHard;
        public EnemyTypeCfg sludgeBlobHard;
    }

    [Serializable]
    public class HazardDef
    {
        public string id = "";
        public string type = "";
        public string room = "r0";
        public float x;
        public float y;
        public float w;
        public float h;
        public float cx;
        public float feetY;
        public float topY;
        public float floorY;
        public float phase;
        public float dir;
        public float periodSeconds;
        public float activeSeconds;
        public float warnSeconds;
        public float strength;
        public float fallSpeed;
        public float damage;
        public float triggerRangeX;
        public float impactSeconds;
        public float restSeconds;
        public float speed = 44f;
        public float length = 44f;
        public float thickness = 10f;
        public float tickSeconds = 0.5f;
    }

    [Serializable]
    public class GadgetDef
    {
        public string id = "";
        public string type = "";
        public string room = "r0";
        public float x;
        public float y;
        public float w;
        public float h;
        public string[] gates = new string[0];
        public string[] requires = new string[0];
    }

    [Serializable]
    public class PaletteCfg
    {
        public string skyTop;
        public string skyMid;
        public string skyLow;
        public string skyGlow;
        public string sun;
        public string sunRing;
        public string cloud;
        public string cloudShade;
        public string duneFar;
        public string duneFarShade;
        public string duneNear;
        public string duneNearShade;
        public string pineFar;
        public string pineFarShade;
        public string pineMid;
        public string pineMidShade;
        public string pineNear;
        public string pineNearShade;
        public string snow;
        public string snowShade;
        public string iceFar;
        public string iceFarShade;
        public string iceMid;
        public string iceMidShade;
        public string iceNear;
        public string iceNearShade;
        public string crystalA;
        public string crystalB;
        public string crystalC;
        public string snowCap;
        public string ledge;
        public string mountFar;
        public string mountFarShade;
        public string mountMid;
        public string mountMidShade;
        public string mountNear;
        public string mountNearShade;
        public string waterfall;
        public string waterfallLight;
        public string waterfallDark;
        public string auroraA;
        public string auroraB;
        public string auroraC;
        public string pillarBody;
        public string pillarLight;
        public string pillarDark;
        public string bossGold;
        public string bossGoldLight;
        public string bossCore;
        public string bossCoreLight;
        public string bossCoreDark;
        public string bossShot;
        public string bossShotDark;
        public string bossShotCore;
        public string bossHazard;
        public string bossHazardCore;
        public string bossHazardWarn;
        public string bossBanner;
        public string bossBannerDark;
        public string bossRiftOrange;
        public string bossRiftGreen;
        public string bossRiftIce;
        public string bossWall;
        public string bossWallDark;
        public string bossWallLight;
        public string ruin;
        public string ruinShade;
        public string ruinLight;
        public string cactus;
        public string cactusShade;
        public string tile;
        public string tileTop;
        public string tileLight;
        public string tileDark;
        public string tileDeep;
        public string speck;
        public string platformTop;
        public string platformBody;
        public string platformDark;
        public string ladderRail;
        public string ladderLight;
        public string chasm;
        public string chasmLight;
        public string chasmDark;
        public string targetBody;
        public string targetLight;
        public string targetDark;
        public string targetCore;
        public string targetStun;
        public string enemyShot;
        public string enemyShotCore;
        public string bossStone;
        public string bossStoneLight;
        public string bossStoneDark;
        public string testShot;
        public string testShotCore;
        public string pickupBody;
        public string pickupLight;
        public string pickupCore;
        public string healthBody;
        public string healthLight;
        public string healthCore;
        public string lifeBody;
        public string lifeLight;
        public string lifeCore;
        public string largeBody;
        public string largeLight;
        public string largeCore;
        public string gateBody;
        public string gateLight;
        public string gateDark;
        public string gateLock;
        public string checkpointOff;
        public string checkpointOn;
        public string checkpointLight;
        public string exitGold;
        public string exitDark;
        public string exitLight;
        public string spark;
        public string sparkGold;
        public string sparkCore;
    }

    [Serializable]
    public class AnimEntry
    {
        public string name;
        public int frames;
        public float fps;
        public bool loop;
        public float anchorX = 32f;
        public float anchorXWest = 32f;
    }

    [Serializable]
    public class GlyphDef
    {
        public string ch;
        public string[] rows;
    }

    [Serializable]
    public class FontCfg
    {
        public int glyphWidth = 5;
        public int glyphHeight = 7;
        public GlyphDef[] glyphs = new GlyphDef[0];
    }

    [Serializable]
    public class BossPatternDef
    {
        public string name = "";
        public string type = "";
        public float tellSeconds = 0.5f;
        public float recoverSeconds = 0.55f;
        public float speed = 100f;
        public float maxSeconds = 1.2f;
        public float returnSpeed = 360f;
        public float contactDamage = 0f;
        public int projectileCount = 3;
        public float spreadDegrees = 60f;
        public float damage = 10f;
        public float lifetimeSeconds = 3f;
        public float width = 8f;
        public float height = 8f;
        public int count = 3;
        public float spacing = 56f;
        public float warnSeconds = 0.4f;
        public float activeSeconds = 0.8f;
        public float breathSeconds = 0.8f;
        public float rangeX = 200f;
        public float slowSeconds = 2f;
        public float slowFactor = 0.55f;
        public int wallCount = 0;
        public float wallWidth = 16f;
        public float wallHeight = 48f;
        public float wallSeconds = 6f;
        public float wallInset = 86f;
        public float topY = 28f;
        public float fallSpeed = 240f;
        public string style = "";
        public string kind = "";
        public float lifeSeconds = 5f;
        public float push = 90f;
        public float size = 20f;
        public int bounces = 0;
        public BossPatternDef Clone() { return (BossPatternDef)MemberwiseClone(); }
    }

    [Serializable]
    public class BossPhaseDef
    {
        public string name = "";
        public int segments = 12;
        public int hitsPerSegment = 5;
        public float tempo = 1f;
        public string[] attackOrder = new string[0];
    }

    [Serializable]
    public class BossFrameDef
    {
        public string name = "";
        public string[] rows = new string[0];
    }

    [Serializable]
    public class BossArtDef
    {
        public float scale = 2f;
        public float offsetX = 0f;
        public float offsetY = 0f;
        public string[] paletteChars = new string[0];
        public string[] paletteColors = new string[0];
        public BossFrameDef[] frames = new BossFrameDef[0];
    }

    [Serializable]
    public class BossWeaknessDef
    {
        public string weaponId = "";
        public string weaponName = "";
        public int bonusHits = 1;
    }

    [Serializable]
    public class BossRoomDef
    {
        public string bossId = "";
        public string name = "";
        public string subtitle = "";
        public string arenaRoom = "";
        public float arenaLeft = 0f;
        public float arenaRight = 0f;
        public float arenaFloorY = 224f;
        public float arenaEntryX = 0f;
        public float bossHomeX = 0f;
        public float width = 48f;
        public float height = 44f;
        public int segments = 9;
        public int hitsPerSegment = 5;
        public float contactDamage = 10f;
        public string entryRoom = "";
        public float entryDoorX = 0f;
        public float entryDoorY = 0f;
        public float entryDoorW = 16f;
        public float entryDoorH = 48f;
        public float entryPadX = 8f;
        public float entryPadY = 4f;
        public float doorX = 0f;
        public float doorY = 0f;
        public float doorW = 16f;
        public float doorH = 208f;
        public float returnX = 0f;
        public float returnY = 0f;
        public float introNameSeconds = 1.6f;
        public float introReadySeconds = 1f;
        public float firstAttackDelaySeconds = 0.5f;
        public float patternGapSeconds = 0.45f;
        public float defeatSeconds = 1.8f;
        public float phaseShiftSeconds = 1.1f;
        public string theme = "";
        public string unlockSister = "";
        public BossWeaknessDef weakness = null;
        public string[] attackOrder = new string[0];
        public BossPhaseDef[] phases = new BossPhaseDef[0];
        public float gemEaseRequired = 0f;
        public float gemEaseSegments = 0f;
        public float gemEaseSecondTempo = 0f;
        public BossPatternDef[] patterns = new BossPatternDef[0];
        public BossArtDef art = null;
    }

    [Serializable]
    public class SliceData
    {
        public string levelId = "w1-1";
        public string levelName = "";
        public string backdrop = "dunes";
        public string music = "stage-w1-1";
        public RoomCfg[] rooms = new RoomCfg[0];
        public string startRoom = "r0";
        public SpawnDef spawn = new SpawnDef();
        public PaletteCfg palette = new PaletteCfg();
        public TargetDef[] targets = new TargetDef[0];
        public PickupDef[] pickups = new PickupDef[0];
        public CheckpointDef[] checkpoints = new CheckpointDef[0];
        public BarrierDef[] barriers = new BarrierDef[0];
        public ExitDef exit = new ExitDef();
        public BossRoomDef boss = null;
        public EnemyDef[] enemies = new EnemyDef[0];
        public HazardDef[] hazards = new HazardDef[0];
        public GadgetDef[] gadgets = new GadgetDef[0];
        public EnemiesCfg enemyConfig = new EnemiesCfg();
        public AnimEntry[] animations = new AnimEntry[0];
        public float walkToRunSpeed = 78f;
        public FontCfg font = new FontCfg();
    }

    [Serializable]
    public class WorldLevelDef
    {
        public string id = "";
        public string name = "";
        public string label = "";
        public string desc = "";
        public string levelData = "";
        public string bossId = "";
    }

    [Serializable]
    public class WorldColors
    {
        public string sky = "";
        public string mid = "";
        public string ground = "";
        public string accent = "";
    }

    [Serializable]
    public class WorldDef
    {
        public string id = "";
        public int number;
        public string name = "";
        public string theme = "";
        public string sister = "";
        public string bossId = "";
        public string bossName = "";
        public string gemId = "";
        public string gemName = "";
        public WorldColors colors = new WorldColors();
        public string[] iconChars = new string[0];
        public string[] iconColors = new string[0];
        public string[] iconRows = new string[0];
        public WorldLevelDef[] levels = new WorldLevelDef[0];
    }

    [Serializable]
    public class FinalBossDef
    {
        public string id = "";
        public string name = "";
        public string subtitle = "";
        public string gemId = "";
        public string[] sealedBy = new string[0];
        public WorldColors colors = new WorldColors();
        public string[] iconChars = new string[0];
        public string[] iconColors = new string[0];
        public string[] iconRows = new string[0];
        public WorldLevelDef level = null;
    }

    [Serializable]
    public class WorldsFile
    {
        public WorldDef[] worlds = new WorldDef[0];
        public FinalBossDef finalBoss = null;
    }

    public class AnimationBank
    {
        private readonly Dictionary<string, AnimEntry> actions = new Dictionary<string, AnimEntry>();
        public float walkToRunSpeed;

        public AnimationBank(SliceData data)
        {
            walkToRunSpeed = data.walkToRunSpeed;
            if (data.animations == null) return;
            foreach (AnimEntry entry in data.animations)
            {
                if (entry != null && !string.IsNullOrEmpty(entry.name)) actions[entry.name] = entry;
            }
        }

        public AnimEntry Get(string name)
        {
            if (string.IsNullOrEmpty(name)) return null;
            AnimEntry entry;
            return actions.TryGetValue(name, out entry) ? entry : null;
        }
    }
}
