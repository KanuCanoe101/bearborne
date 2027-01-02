using System;
using System.Collections.Generic;

namespace Bearborne
{
    public class EnemyProjectile
    {
        public int id;
        public string ownerId;
        public string enemyType;
        public float x;
        public float y;
        public float w;
        public float h;
        public float vx;
        public float vy;
        public float damage;
        public float gravity;
        public float age;
        public float life;
        public string style = "shot";
        public bool patch;
        public GroundEffectCfg onLand;
        public SnowSplitCfg split;
    }

    // One Sunbaked Dunes enemy, ported from src/entities/world-enemies.js.
    // It reads its tunables from slice-data enemyConfig and its placement
    // from the level enemy list. It spawns only while its room is current.
    public class EnemyState
    {
        public readonly EnemyDef def;
        private readonly EnemiesCfg global;
        private readonly EnemyTypeCfg c;
        private readonly float tellFlashSeconds;

        public readonly string Id;
        public readonly string Type;
        public readonly bool IsHard;
        public readonly string RoomId;
        public readonly float W;
        public readonly float H;
        public readonly float MaxHealth;
        public readonly float ContactDamage;
        public readonly float SpawnX;
        public readonly float SpawnY;

        public float X;
        public float Y;
        public float Health;
        public bool Spawned;
        public bool Defeated;
        public float HitFlashTimer;
        public float DefeatFlash;
        public float TellTimer;
        public int Facing = 1;
        public string Mode = "idle";

        // Per-type state.
        public float Timer;
        public float Vy;
        public float Vx;
        public int Dir = 1;
        public float RangeMin;
        public float RangeMax;
        public float BaseX;
        public float BaseY;
        public float TargetY;
        public float T;
        public float OrbitAngle;
        public float PathW;
        public float PathH;
        public float HideY;
        public float TargetX;
        public float Cooldown;
        public float StunTimer;
        public float FrozenTimer;
        public float HoldTimer;
        public float SlowTimer;
        public float SlowFactor = 1f;
        public float BurnTimer;
        public float BurnTickTimer;
        public float BurnTickSeconds = 0.5f;
        public float BurnTickDamage;
        public bool BurnCanKill = true;
        public float ShieldGraceTimer;
        public string LastStatus = "";
        public float ChargeLeft;
        public float PathMinX;
        public float PathMaxX;
        public float OpenTimer;
        public float ShotTimer;
        public int ShotsLeft;
        public int PopsLeft;
        public float TrailAcc;
        public bool Dropped;
        public float EmberTimer;
        public int EmberDir = 1;
        public bool Child;
        public int VolleysLeft;
        public float BoltTimer;
        public int VolleyIndex;
        public float BaseAngle;
        public float BombTimer;
        public int BombsLeft;
        public float DiveTimer;
        public float SpitTimer;
        public int SpitsLeft;
        public float HopTimer;
        public float HopVx;
        public float HopVy;
        public float StepLeft;
        public float PauseTimer;
        public int SwoopsLeft;

        public EnemyState(EnemyDef def, EnemiesCfg cfg, bool child = false)
        {
            this.def = def;
            global = cfg;
            tellFlashSeconds = Math.Max(0.01f, cfg.tellFlashSeconds);
            Id = def.id;
            Type = def.type;
            IsHard = def.variant == "hard";
            RoomId = string.IsNullOrEmpty(def.room) ? "r0" : def.room;
            c = TypeConfig(Type, IsHard);
            Child = child;
            W = child ? c.halfWidth : c.width;
            H = child ? c.halfHeight : c.height;
            MaxHealth = child ? c.halfHealth : c.maxHealth;
            ContactDamage = child ? c.halfContactDamage : c.contactDamage;
            SpawnX = def.x;
            SpawnY = def.feetY - H;
            ResetForRespawn();
        }

        public EnemySystem System;
        public float HalfWidth { get { return c.halfWidth; } }
        public float HalfHeight { get { return c.halfHeight; } }

        private EnemyTypeCfg TypeConfig(string type, bool hard)
        {
            EnemyTypeCfg baseCfg;
            EnemyTypeCfg hardCfg;
            switch (type)
            {
                case "sand-hopper": baseCfg = global.sandHopper; hardCfg = global.sandHopperHard; break;
                case "dune-crawler": baseCfg = global.duneCrawler; hardCfg = global.duneCrawlerHard; break;
                case "sun-beetle": baseCfg = global.sunBeetle; hardCfg = global.sunBeetleHard; break;
                case "cactoid-turret": baseCfg = global.cactoidTurret; hardCfg = global.cactoidTurretHard; break;
                case "sandstone-sentry": baseCfg = global.sandstoneSentry; hardCfg = global.sandstoneSentryHard; break;
                case "tar-pot": baseCfg = global.tarPot; hardCfg = global.tarPotHard; break;
                case "vulture-drone": baseCfg = global.vultureDrone; hardCfg = global.vultureDroneHard; break;
                case "mirage-wisp": baseCfg = global.mirageWisp; hardCfg = global.mirageWispHard; break;
                case "dust-devil": baseCfg = global.dustDevil; hardCfg = global.dustDevilHard; break;
                case "cinder-moth": baseCfg = global.cinderMoth; hardCfg = global.cinderMothHard; break;
                case "snow-roller": baseCfg = global.snowRoller; hardCfg = global.snowRollerHard; break;
                case "penguin-sledder": baseCfg = global.penguinSledder; hardCfg = global.penguinSledderHard; break;
                case "ice-crab": baseCfg = global.iceCrab; hardCfg = global.iceCrabHard; break;
                case "icicle-dropper": baseCfg = global.icicleDropper; hardCfg = global.icicleDropperHard; break;
                case "snowman-turret": baseCfg = global.snowmanTurret; hardCfg = global.snowmanTurretHard; break;
                case "frozen-sentinel": baseCfg = global.frozenSentinel; hardCfg = global.frozenSentinelHard; break;
                case "snow-owl": baseCfg = global.snowOwl; hardCfg = global.snowOwlHard; break;
                case "frozen-bat": baseCfg = global.frozenBat; hardCfg = global.frozenBatHard; break;
                case "chill-wisp": baseCfg = global.chillWisp; hardCfg = global.chillWispHard; break;
                case "hail-cloud": baseCfg = global.hailCloud; hardCfg = global.hailCloudHard; break;
                case "trash-can-bot": baseCfg = global.trashCanBot; hardCfg = global.trashCanBotHard; break;
                case "pipe-snake": baseCfg = global.pipeSnake; hardCfg = global.pipeSnakeHard; break;
                case "sewer-rat": baseCfg = global.sewerRat; hardCfg = global.sewerRatHard; break;
                case "roller-drum": baseCfg = global.rollerDrum; hardCfg = global.rollerDrumHard; break;
                case "traffic-light-turret": baseCfg = global.trafficLightTurret; hardCfg = global.trafficLightTurretHard; break;
                case "neon-sign": baseCfg = global.neonSign; hardCfg = global.neonSignHard; break;
                case "steam-valve": baseCfg = global.steamValve; hardCfg = global.steamValveHard; break;
                case "scrap-pigeon": baseCfg = global.scrapPigeon; hardCfg = global.scrapPigeonHard; break;
                case "patrol-drone": baseCfg = global.patrolDrone; hardCfg = global.patrolDroneHard; break;
                case "sludge-blob": baseCfg = global.sludgeBlob; hardCfg = global.sludgeBlobHard; break;
                default: baseCfg = global.sandHopper; hardCfg = global.sandHopperHard; break;
            }
            return hard && hardCfg != null ? hardCfg : baseCfg;
        }

        public bool Active { get { return Spawned && !Defeated; } }
        public bool Incapacitated { get { return StunTimer > 0f || FrozenTimer > 0f || HoldTimer > 0f; } }
        public float CenterX { get { return X + W / 2f; } }
        public float CenterY { get { return Y + H / 2f; } }
        public EnemyTypeCfg Config { get { return c; } }
        public float PullRange { get { return c.pullRange; } }
        public float PullSpeed { get { return c.pullSpeed; } }
        public bool IsFlyer
        {
            get
            {
                return Type == "vulture-drone" || Type == "mirage-wisp" || Type == "dust-devil" || Type == "cinder-moth" ||
                       Type == "snow-owl" || Type == "frozen-bat" || Type == "chill-wisp" || Type == "hail-cloud" ||
                       Type == "scrap-pigeon" || Type == "patrol-drone" || Type == "sludge-blob";
            }
        }
        public bool Underground { get { return Mode == "hidden" || Mode == "tell"; } }

        public Aabb Box()
        {
            return new Aabb { x = X, y = Y, w = W, h = H };
        }

        // Slightly taller hurtbox for shots, so low enemies can be hit by
        // flat spark shots. Contact still uses Box().
        public Aabb HurtBox()
        {
            Aabb b = Box();
            const float minH = 26f;
            if (b.h >= minH) return b;
            float pad = minH - b.h;
            return new Aabb { x = b.x, y = b.y - pad, w = b.w, h = b.h + pad };
        }

        public bool IsTelling()
        {
            if (TellTimer <= 0f) return false;
            return (int)Math.Floor(TellTimer / tellFlashSeconds) % 2 == 0;
        }

        public void ResetForRespawn()
        {
            Spawned = false;
            Defeated = false;
            Health = MaxHealth;
            HitFlashTimer = 0f;
            DefeatFlash = 0f;
            TellTimer = 0f;
            StunTimer = 0f;
            ResetStatusFields();
            Facing = 1;
            Mode = "idle";
            Setup();
        }

        public void Spawn()
        {
            Spawned = true;
            Defeated = false;
            Health = MaxHealth;
            HitFlashTimer = 0f;
            DefeatFlash = 0f;
            TellTimer = 0f;
            StunTimer = 0f;
            ResetStatusFields();
            Facing = 1;
            Mode = "idle";
            Setup();
        }

        public void ResetStatusFields()
        {
            FrozenTimer = 0f;
            HoldTimer = 0f;
            SlowTimer = 0f;
            SlowFactor = 1f;
            BurnTimer = 0f;
            BurnTickTimer = 0f;
            BurnTickSeconds = 0.5f;
            BurnTickDamage = 0f;
            BurnCanKill = true;
            ShieldGraceTimer = 0f;
            LastStatus = "";
        }

        private string IdleModeFor(string type)
        {
            switch (type)
            {
                case "sand-hopper": return "wait";
                case "dune-crawler": return "hidden";
                case "sun-beetle": return "patrol";
                case "cactoid-turret": return "idle";
                case "sandstone-sentry": return "closed";
                case "tar-pot": return "idle";
                case "vulture-drone": return "patrol";
                case "mirage-wisp": return "float";
                case "dust-devil": return "idle";
                case "cinder-moth": return "orbit";
                case "snow-roller": return "idle";
                case "penguin-sledder": return "patrol";
                case "ice-crab": return "patrol";
                case "icicle-dropper": return "idle";
                case "snowman-turret": return "idle";
                case "frozen-sentinel": return "idle";
                case "snow-owl": return "fly";
                case "frozen-bat": return "hang";
                case "chill-wisp": return "float";
                case "hail-cloud": return "drift";
                case "trash-can-bot": return "hidden";
                case "pipe-snake": return "hidden";
                case "sewer-rat": return "run";
                case "roller-drum": return "rest";
                case "traffic-light-turret": return "idle";
                case "neon-sign": return "idle";
                case "steam-valve": return "idle";
                case "scrap-pigeon": return "fly";
                case "patrol-drone": return "fly";
                case "sludge-blob": return "float";
                default: return "idle";
            }
        }

        private void Setup()
        {
            switch (Type)
            {
                case "sand-hopper":
                    Mode = "wait";
                    Timer = c.restSeconds;
                    TellTimer = 0f;
                    Vy = 0f;
                    Vx = 0f;
                    Dir = 1;
                    RangeMin = def.rangeSet ? def.rangeMinX : SpawnX - 80f;
                    RangeMax = def.rangeSet ? def.rangeMaxX : SpawnX + 80f;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = 1;
                    break;
                case "dune-crawler":
                    BaseY = SpawnY;
                    HideY = SpawnY + H + 28f;
                    Mode = "hidden";
                    Timer = c.hideSeconds;
                    TellTimer = 0f;
                    PopsLeft = IsHard ? (c.pops > 0 ? c.pops : 2) : 1;
                    TargetX = SpawnX;
                    X = SpawnX;
                    Y = HideY;
                    Facing = 1;
                    break;
                case "sun-beetle":
                    Mode = "patrol";
                    TellTimer = 0f;
                    Cooldown = 0f;
                    ChargeLeft = 0f;
                    TrailAcc = 0f;
                    PathMinX = def.pathSet ? def.pathMinX : SpawnX - 48f;
                    PathMaxX = def.pathSet ? def.pathMaxX : SpawnX + 48f;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = 1;
                    break;
                case "cactoid-turret":
                    Mode = "idle";
                    TellTimer = 0f;
                    Timer = c.firstDelaySeconds;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = -1;
                    break;
                case "sandstone-sentry":
                    Mode = "closed";
                    TellTimer = 0f;
                    Timer = c.firstDelaySeconds;
                    OpenTimer = 0f;
                    ShotsLeft = 0;
                    ShotTimer = 0f;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = -1;
                    break;
                case "tar-pot":
                    BaseX = SpawnX;
                    Mode = "idle";
                    TellTimer = 0f;
                    Timer = c.firstDelaySeconds;
                    ShotsLeft = 0;
                    ShotTimer = 0f;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = -1;
                    break;
                case "vulture-drone":
                    BaseX = SpawnX;
                    BaseY = SpawnY;
                    PathW = def.pathW > 0f ? def.pathW : c.patrolWidth;
                    Mode = "patrol";
                    T = 0f;
                    Dir = 1;
                    TellTimer = 0f;
                    Cooldown = 0f;
                    TargetX = SpawnX;
                    TargetY = SpawnY;
                    ShotsLeft = 0;
                    Dropped = false;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = 1;
                    break;
                case "mirage-wisp":
                    BaseX = SpawnX;
                    BaseY = SpawnY;
                    PathW = def.pathW > 0f ? def.pathW : c.pathW;
                    PathH = def.pathH > 0f ? def.pathH : c.pathH;
                    Mode = "float";
                    T = 0f;
                    TellTimer = 0f;
                    Timer = c.firstDelaySeconds;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = 1;
                    break;
                case "dust-devil":
                    BaseX = SpawnX;
                    BaseY = SpawnY;
                    Mode = "idle";
                    T = 0f;
                    TellTimer = 0f;
                    Timer = c.firstDelaySeconds;
                    EmberTimer = c.firstDelaySeconds + 0.6f;
                    EmberDir = 1;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = -1;
                    break;
                case "cinder-moth":
                    BaseX = SpawnX;
                    BaseY = SpawnY;
                    Mode = "orbit";
                    OrbitAngle = 0f;
                    TellTimer = 0f;
                    Timer = c.firstDelaySeconds;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = 1;
                    break;
                case "snow-roller":
                    Mode = "idle";
                    TellTimer = 0f;
                    Timer = c.firstDelaySeconds;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = -1;
                    break;
                case "penguin-sledder":
                    Mode = "patrol";
                    Timer = 0f;
                    TellTimer = 0f;
                    Dir = 1;
                    Cooldown = 0.6f;
                    ChargeLeft = 0f;
                    PathMinX = def.pathSet ? def.pathMinX : SpawnX - 48f;
                    PathMaxX = def.pathSet ? def.pathMaxX : SpawnX + 48f;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = 1;
                    break;
                case "ice-crab":
                    Mode = "patrol";
                    TellTimer = 0f;
                    Timer = c.firstDelaySeconds;
                    Dir = 1;
                    StepLeft = 14f;
                    PauseTimer = 0f;
                    PathMinX = def.pathSet ? def.pathMinX : SpawnX - 40f;
                    PathMaxX = def.pathSet ? def.pathMaxX : SpawnX + 40f;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = -1;
                    break;
                case "icicle-dropper":
                    Mode = "idle";
                    TellTimer = 0f;
                    Timer = c.firstDelaySeconds;
                    ShotsLeft = 0;
                    ShotTimer = 0f;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = -1;
                    break;
                case "snowman-turret":
                    Mode = "idle";
                    TellTimer = 0f;
                    Timer = c.firstDelaySeconds;
                    ShotsLeft = 0;
                    ShotTimer = 0f;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = -1;
                    break;
                case "frozen-sentinel":
                    Mode = "idle";
                    TellTimer = 0f;
                    Timer = c.firstDelaySeconds;
                    ChargeLeft = 0f;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = -1;
                    break;
                case "snow-owl":
                    BaseX = SpawnX;
                    BaseY = SpawnY;
                    PathW = def.pathW > 0f ? def.pathW : c.pathW;
                    PathH = def.pathH > 0f ? def.pathH : c.pathH;
                    T = 0f;
                    Mode = "fly";
                    TellTimer = 0f;
                    Timer = c.firstDelaySeconds;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = 1;
                    break;
                case "frozen-bat":
                    BaseX = SpawnX;
                    BaseY = SpawnY;
                    T = 0f;
                    Mode = "hang";
                    TellTimer = 0f;
                    Cooldown = 0f;
                    SwoopsLeft = 0;
                    TargetX = SpawnX;
                    TargetY = SpawnY;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = -1;
                    break;
                case "chill-wisp":
                    BaseX = SpawnX;
                    BaseY = SpawnY;
                    PathW = def.pathW > 0f ? def.pathW : c.pathW;
                    PathH = def.pathH > 0f ? def.pathH : c.pathH;
                    T = 0f;
                    Mode = "float";
                    TellTimer = 0f;
                    Timer = c.firstDelaySeconds;
                    ChargeLeft = 0f;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = 1;
                    break;
                case "hail-cloud":
                    BaseX = SpawnX;
                    BaseY = SpawnY;
                    PathW = def.driftRange > 0f ? def.driftRange : c.driftRange;
                    Dir = 1;
                    T = 0f;
                    Mode = "drift";
                    TellTimer = 0f;
                    Timer = c.firstDelaySeconds;
                    ShotsLeft = 0;
                    ShotTimer = 0f;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = 1;
                    break;
                case "trash-can-bot":
                    Mode = "hidden";
                    TellTimer = 0f;
                    Timer = c.firstDelaySeconds;
                    ShotsLeft = 0;
                    ShotTimer = 0f;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = -1;
                    break;
                case "pipe-snake":
                    BaseY = SpawnY;
                    HideY = SpawnY + H + 6f;
                    Mode = "hidden";
                    TellTimer = 0f;
                    Timer = c.firstDelaySeconds;
                    PathMinX = def.pathSet ? def.pathMinX : SpawnX - (c.lungeRange + 8f);
                    PathMaxX = def.pathSet ? def.pathMaxX : SpawnX + (c.lungeRange + 8f);
                    TargetX = SpawnX;
                    X = SpawnX;
                    Y = HideY;
                    Facing = 1;
                    break;
                case "sewer-rat":
                    Mode = "run";
                    Dir = 1;
                    PathMinX = def.pathSet ? def.pathMinX : SpawnX - 48f;
                    PathMaxX = def.pathSet ? def.pathMaxX : SpawnX + 48f;
                    TrailAcc = 0f;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = 1;
                    break;
                case "roller-drum":
                    Mode = "rest";
                    Timer = c.firstDelaySeconds;
                    Dir = 1;
                    PathMinX = def.pathSet ? def.pathMinX : SpawnX - 64f;
                    PathMaxX = def.pathSet ? def.pathMaxX : SpawnX + 64f;
                    TrailAcc = 0f;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = 1;
                    break;
                case "traffic-light-turret":
                    Mode = "idle";
                    TellTimer = 0f;
                    Timer = c.firstDelaySeconds;
                    ShotsLeft = 0;
                    ShotTimer = 0f;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = -1;
                    break;
                case "neon-sign":
                    Mode = "idle";
                    Timer = c.firstDelaySeconds;
                    TellTimer = 0f;
                    VolleysLeft = 0;
                    BoltTimer = 0f;
                    VolleyIndex = 0;
                    BaseAngle = 0f;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = -1;
                    break;
                case "steam-valve":
                    Mode = "idle";
                    Timer = c.firstDelaySeconds;
                    TellTimer = 0f;
                    ShotsLeft = 0;
                    ShotTimer = 0f;
                    VolleyIndex = 0;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = -1;
                    break;
                case "scrap-pigeon":
                    BaseX = SpawnX;
                    BaseY = SpawnY;
                    PathW = def.pathW > 0f ? def.pathW : c.patrolW;
                    Mode = "fly";
                    Dir = 1;
                    T = 0f;
                    TellTimer = 0f;
                    Cooldown = 0f;
                    BombsLeft = 0;
                    BombTimer = 0f;
                    TargetX = SpawnX;
                    TargetY = SpawnY;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = 1;
                    break;
                case "patrol-drone":
                    BaseX = SpawnX;
                    BaseY = SpawnY;
                    PathW = def.pathW > 0f ? def.pathW : c.patrolW;
                    Mode = "fly";
                    Dir = 1;
                    T = 0f;
                    TellTimer = 0f;
                    Timer = c.firstDelaySeconds;
                    ShotsLeft = 0;
                    ShotTimer = 0f;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = 1;
                    break;
                case "sludge-blob":
                    BaseX = SpawnX;
                    BaseY = SpawnY;
                    Mode = "float";
                    T = (SpawnX * 0.013f) % 6f;
                    TellTimer = 0f;
                    Timer = Child ? c.halfRestSeconds : c.firstDelaySeconds;
                    ShotsLeft = 0;
                    SpitTimer = 0f;
                    HopTimer = 0f;
                    HopVy = 0f;
                    HopVx = 0f;
                    X = SpawnX;
                    Y = SpawnY;
                    Facing = -1;
                    break;
            }
        }

        public bool TakeDamage(float amount)
        {
            if (!Active) return false;
            // The sentry's stone shield soaks shots while it is closed.
            if (Type == "sandstone-sentry" && Mode == "closed") return true;
            if (Type == "sludge-blob" && !Child && c.canSplit && Health - Math.Max(0f, amount) <= 0f && System != null)
            {
                Health = 1f;
                System.SplitSludgeBlob(this);
                Health = 0f;
                Defeat(false);
                return true;
            }
            Health = Math.Max(0f, Health - Math.Max(0f, amount));
            HitFlashTimer = global.hitFlashSeconds;
            if (Health <= 0f) Defeat();
            return true;
        }

        // Ground fire / burn ticks. Shield burn (canKill=false) stops at 1 health.
        public bool TakeBurnDamage(float amount, bool canKill)
        {
            if (!Active) return false;
            if (!canKill && Health <= 1f) return false;
            Health = Math.Max(canKill ? 0f : 1f, Health - Math.Max(0f, amount));
            HitFlashTimer = Math.Max(HitFlashTimer, 0.06f);
            if (Health <= 0f) Defeat();
            return true;
        }

        public bool Stun(float seconds)
        {
            if (!Active || seconds <= 0f) return false;
            StunTimer = Math.Max(StunTimer, seconds);
            OnStun();
            return true;
        }

        private void OnStun()
        {
            if (Mode == "tell")
            {
                Mode = IdleModeFor(Type);
                if (Type == "dune-crawler" || Type == "pipe-snake") Y = HideY;
            }
            TellTimer = 0f;
        }

        private void OnDisabled()
        {
            TellTimer = 0f;
            Mode = IdleModeFor(Type);
            if (Type == "dune-crawler" || Type == "pipe-snake") Y = HideY;
        }

        // Ported from src/combat/status-effects.js. World enemies are small.
        public bool ApplyStatusEffect(WeaponEffectDef effect, string source)
        {
            if (!Active || effect == null || string.IsNullOrEmpty(effect.type)) return false;
            string src = source ?? "weapon";
            switch (effect.type)
            {
                case "stun":
                {
                    float seconds = Math.Max(0f, effect.seconds);
                    if (seconds <= 0f) return false;
                    Stun(seconds);
                    LastStatus = "stun";
                    return true;
                }
                case "freeze":
                {
                    bool wantsAll = string.IsNullOrEmpty(effect.size) || effect.size == "all";
                    if (wantsAll || effect.size == "small")
                    {
                        float seconds = Math.Max(0f, effect.seconds);
                        if (seconds <= 0f) return false;
                        FrozenTimer = Math.Max(FrozenTimer, seconds);
                        TellTimer = 0f;
                        OnDisabled();
                        LastStatus = "freeze";
                        return true;
                    }
                    float slowSeconds = effect.slowSeconds;
                    if (slowSeconds > 0f)
                    {
                        SlowTimer = Math.Max(SlowTimer, slowSeconds);
                        SlowFactor = Math.Min(SlowFactor, effect.slowFactor > 0f ? effect.slowFactor : 0.5f);
                        LastStatus = "slow";
                        return true;
                    }
                    return false;
                }
                case "slow":
                {
                    float seconds = Math.Max(0f, effect.seconds);
                    if (seconds <= 0f) return false;
                    SlowTimer = Math.Max(SlowTimer, seconds);
                    SlowFactor = Math.Min(SlowFactor, effect.slowFactor > 0f ? effect.slowFactor : 0.5f);
                    LastStatus = "slow";
                    return true;
                }
                case "hold":
                {
                    bool allowed = string.IsNullOrEmpty(effect.size) || effect.size == "all" || effect.size == "small";
                    if (!allowed) return false;
                    float seconds = Math.Max(0f, effect.seconds);
                    if (seconds <= 0f) return false;
                    HoldTimer = Math.Max(HoldTimer, seconds);
                    TellTimer = 0f;
                    OnDisabled();
                    LastStatus = "hold";
                    return true;
                }
                case "burn":
                {
                    float seconds = Math.Max(0f, effect.seconds);
                    if (seconds <= 0f) return false;
                    float tickSeconds = Math.Max(0.05f, effect.tickSeconds);
                    BurnTimer = Math.Max(BurnTimer, seconds);
                    BurnTickSeconds = tickSeconds;
                    BurnTickTimer = BurnTickTimer > 0f ? Math.Min(BurnTickTimer, tickSeconds) : tickSeconds;
                    BurnTickDamage = Math.Max(0f, effect.tickDamage);
                    BurnCanKill = src != "shield" && effect.canKill;
                    LastStatus = "burn";
                    return true;
                }
                default:
                    return false;
            }
        }

        private void TickStatusTimers(float dt)
        {
            ShieldGraceTimer = Math.Max(0f, ShieldGraceTimer - dt);
            FrozenTimer = Math.Max(0f, FrozenTimer - dt);
            HoldTimer = Math.Max(0f, HoldTimer - dt);
            if (SlowTimer > 0f)
            {
                SlowTimer = Math.Max(0f, SlowTimer - dt);
                if (SlowTimer <= 0f)
                {
                    SlowTimer = 0f;
                    SlowFactor = 1f;
                }
            }
        }

        private void TickBurn(float dt)
        {
            if (BurnTimer <= 0f) return;
            BurnTimer = Math.Max(0f, BurnTimer - dt);
            BurnTickTimer -= dt;
            int guard = 0;
            while (BurnTimer > 0f && BurnTickTimer <= 0f && guard < 4)
            {
                BurnTickTimer += BurnTickSeconds > 0f ? BurnTickSeconds : 0.5f;
                guard++;
                if (BurnTickDamage > 0f)
                {
                    TakeBurnDamage(BurnTickDamage, BurnCanKill);
                    if (!Active) break;
                }
            }
            if (BurnTimer <= 0f) BurnTickTimer = 0f;
        }

        private void Defeat(bool drop = true)
        {
            if (Defeated) return;
            Defeated = true;
            DefeatFlash = global.defeatFlashSeconds;
            HitFlashTimer = 0f;
            StunTimer = 0f;
            TellTimer = 0f;
            FrozenTimer = 0f;
            HoldTimer = 0f;
            SlowTimer = 0f;
            SlowFactor = 1f;
            BurnTimer = 0f;
            Mode = "dead";
            if (drop && System != null) System.NotifyEnemyDefeated(this);
        }

        public void Update(float dt, PlayerState player, EnemySystem system)
        {
            HitFlashTimer = Math.Max(0f, HitFlashTimer - dt);
            DefeatFlash = Math.Max(0f, DefeatFlash - dt);
            if (!Active) return;
            TickBurn(dt);
            if (!Active) return;
            TickStatusTimers(dt);
            if (StunTimer > 0f)
            {
                StunTimer = Math.Max(0f, StunTimer - dt);
                return;
            }
            if (FrozenTimer > 0f || HoldTimer > 0f) return;
            float behaveDt = SlowTimer > 0f ? dt * SlowFactor : dt;
            bool alive = player != null && player.health > 0f;
            switch (Type)
            {
                case "sand-hopper": BehaveHopper(behaveDt, player, alive, system); break;
                case "dune-crawler": BehaveCrawler(behaveDt, player, alive, system); break;
                case "sun-beetle": BehaveBeetle(behaveDt, player, alive, system); break;
                case "cactoid-turret": BehaveTurret(behaveDt, player, alive, system); break;
                case "sandstone-sentry": BehaveSentry(behaveDt, player, alive, system); break;
                case "tar-pot": BehaveTarPot(behaveDt, player, alive, system); break;
                case "vulture-drone": BehaveVulture(behaveDt, player, alive, system); break;
                case "mirage-wisp": BehaveWisp(behaveDt, player, alive, system); break;
                case "dust-devil": BehaveDustDevil(behaveDt, player, alive, system); break;
                case "cinder-moth": BehaveCinderMoth(behaveDt, player, alive, system); break;
                case "snow-roller": BehaveSnowRoller(behaveDt, player, alive, system); break;
                case "penguin-sledder": BehavePenguinSledder(behaveDt, player, alive, system); break;
                case "ice-crab": BehaveIceCrab(behaveDt, player, alive, system); break;
                case "icicle-dropper": BehaveIcicleDropper(behaveDt, player, alive, system); break;
                case "snowman-turret": BehaveSnowmanTurret(behaveDt, player, alive, system); break;
                case "frozen-sentinel": BehaveFrozenSentinel(behaveDt, player, alive, system); break;
                case "snow-owl": BehaveSnowOwl(behaveDt, player, alive, system); break;
                case "frozen-bat": BehaveFrozenBat(behaveDt, player, alive, system); break;
                case "chill-wisp": BehaveChillWisp(behaveDt, player, alive, system); break;
                case "hail-cloud": BehaveHailCloud(behaveDt, player, alive, system); break;
                case "trash-can-bot": BehaveTrashCanBot(behaveDt, player, alive, system); break;
                case "pipe-snake": BehavePipeSnake(behaveDt, player, alive, system); break;
                case "sewer-rat": BehaveSewerRat(behaveDt, player, alive, system); break;
                case "roller-drum": BehaveRollerDrum(behaveDt, player, alive, system); break;
                case "traffic-light-turret": BehaveTrafficLight(behaveDt, player, alive, system); break;
                case "neon-sign": BehaveNeonSign(behaveDt, player, alive, system); break;
                case "steam-valve": BehaveSteamValve(behaveDt, player, alive, system); break;
                case "scrap-pigeon": BehaveScrapPigeon(behaveDt, player, alive, system); break;
                case "patrol-drone": BehavePatrolDrone(behaveDt, player, alive, system); break;
                case "sludge-blob": BehaveSludgeBlob(behaveDt, player, alive, system); break;
            }
        }

        private void BehaveHopper(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            if (Mode == "wait")
            {
                Timer -= dt;
                if (Timer <= 0f && alive)
                {
                    Mode = "tell";
                    TellTimer = c.tellSeconds;
                    Dir = p.CenterX >= CenterX ? 1 : -1;
                    Facing = Dir;
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    Mode = "hop";
                    Vy = c.hopVy;
                    Vx = Dir * c.hopSpeed;
                }
                return;
            }
            if (Mode == "hop")
            {
                X += Vx * dt;
                Vy += c.gravity * dt;
                Y += Vy * dt;
                if (Y >= SpawnY && Vy > 0f)
                {
                    Y = SpawnY;
                    Vy = 0f;
                    Vx = 0f;
                    X = Math.Max(RangeMin, Math.Min(RangeMax, X));
                    if (IsHard && c.patch != null)
                    {
                        system.SpawnPatch(this, CenterX, Y + H, c.patch, "fire");
                    }
                    Mode = "wait";
                    Timer = c.restSeconds;
                }
            }
        }

        private void BehaveCrawler(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            if (Mode == "hidden")
            {
                Y = HideY;
                Timer -= dt;
                if (Timer <= 0f && alive)
                {
                    float min = def.rangeSet ? def.rangeMinX : 16f;
                    float max = def.rangeSet ? def.rangeMaxX : 4000f;
                    float chosen = Math.Max(min, Math.Min(max, p.CenterX - W / 2f));
                    TargetX = Math.Max(SpawnX - c.rangeX, Math.Min(SpawnX + c.rangeX, chosen));
                    X = TargetX;
                    Mode = "tell";
                    TellTimer = c.tellSeconds;
                }
                return;
            }
            if (Mode == "tell")
            {
                Y = HideY;
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f) Mode = "rise";
                return;
            }
            if (Mode == "rise")
            {
                Y -= c.riseSpeed * dt;
                if (Y <= BaseY)
                {
                    Y = BaseY;
                    Mode = "up";
                    Timer = c.upSeconds;
                    if (IsHard && c.lava != null)
                    {
                        system.SpawnPatch(this, CenterX, BaseY + H, c.lava, "lava");
                    }
                }
                return;
            }
            if (Mode == "up")
            {
                Timer -= dt;
                if (Timer <= 0f)
                {
                    PopsLeft -= 1;
                    if (PopsLeft > 0 && alive)
                    {
                        float min = def.rangeSet ? def.rangeMinX : 16f;
                        float max = def.rangeSet ? def.rangeMaxX : 4000f;
                        float chosen = Math.Max(min, Math.Min(max, p.CenterX - W / 2f));
                        TargetX = Math.Max(SpawnX - c.rangeX, Math.Min(SpawnX + c.rangeX, chosen));
                        X = TargetX;
                        Y = HideY;
                        Mode = "tell";
                        TellTimer = c.tellSeconds;
                    }
                    else
                    {
                        X = SpawnX;
                        Y = HideY;
                        Mode = "hidden";
                        Timer = c.hideSeconds;
                    }
                }
            }
        }

        private void BehaveBeetle(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            Cooldown = Math.Max(0f, Cooldown - dt);
            if (Mode == "patrol")
            {
                X += Facing * c.speed * dt;
                if (X <= PathMinX) { X = PathMinX; Facing = 1; }
                else if (X >= PathMaxX) { X = PathMaxX; Facing = -1; }
                if (alive && Cooldown <= 0f)
                {
                    float dx = p.CenterX - CenterX;
                    float dy = p.CenterY - CenterY;
                    if (Math.Abs(dx) <= c.chargeRangeX && Math.Abs(dy) <= c.lineY)
                    {
                        Mode = "tell";
                        TellTimer = c.tellSeconds;
                        Facing = dx >= 0f ? 1 : -1;
                    }
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    Mode = "charge";
                    ChargeLeft = c.chargeSeconds;
                    TrailAcc = 0f;
                }
                return;
            }
            if (Mode == "charge")
            {
                float step = c.chargeSpeed * dt;
                X += Facing * step;
                ChargeLeft -= dt;
                if (IsHard && c.trail != null)
                {
                    TrailAcc += step;
                    if (TrailAcc >= c.trail.gap)
                    {
                        TrailAcc = 0f;
                        system.SpawnPatch(this, CenterX, Y + H, c.trail, "fire");
                    }
                }
                bool hitEdge = (Facing > 0 && X >= PathMaxX) || (Facing < 0 && X <= PathMinX);
                if (hitEdge || ChargeLeft <= 0f)
                {
                    if (hitEdge) X = Facing > 0 ? PathMaxX : PathMinX;
                    Mode = "patrol";
                    Cooldown = c.restSeconds;
                }
            }
        }

        private void BehaveTurret(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            bool inRange = alive &&
                Math.Abs(p.CenterX - CenterX) <= c.rangeX &&
                Math.Abs(p.CenterY - CenterY) <= c.rangeY;
            if (Mode == "idle")
            {
                if (!inRange) return;
                Timer -= dt;
                if (Timer <= 0f)
                {
                    Mode = "tell";
                    TellTimer = c.tellSeconds;
                    Facing = p.CenterX >= CenterX ? 1 : -1;
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    if (alive)
                    {
                        int n = Math.Max(1, c.needles);
                        float baseAngle = (float)Math.Atan2(p.CenterY - CenterY, p.CenterX - CenterX);
                        float spread = c.spreadDegrees * (float)Math.PI / 180f;
                        for (int i = 0; i < n; i++)
                        {
                            float a = baseAngle + (n == 1 ? 0f : (i / (float)(n - 1) - 0.5f) * spread);
                            system.SpawnShotDir(this, CenterX, CenterY, (float)Math.Cos(a), (float)Math.Sin(a), c.shot, "needle");
                        }
                    }
                    Mode = "idle";
                    Timer = c.restSeconds;
                }
            }
        }

        private void BehaveTarPot(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            bool inRange = alive &&
                Math.Abs(p.CenterX - CenterX) <= c.rangeX &&
                Math.Abs(p.CenterY - CenterY) <= c.rangeY;
            if (Mode == "idle")
            {
                if (!inRange) return;
                Timer -= dt;
                if (Timer <= 0f)
                {
                    Mode = "tell";
                    TellTimer = c.tellSeconds;
                    Facing = p.CenterX >= CenterX ? 1 : -1;
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    Mode = "lob";
                    ShotsLeft = Math.Max(1, c.lobs);
                    ShotTimer = 0f;
                }
                return;
            }
            if (Mode == "lob")
            {
                ShotTimer -= dt;
                if (ShotTimer <= 0f && ShotsLeft > 0 && alive)
                {
                    ShotsLeft--;
                    ShotTimer = c.lobGap;
                    float dx = p.CenterX - CenterX;
                    float vx = Math.Max(-c.lobVx * 1.8f, Math.Min(c.lobVx * 1.8f, dx / 0.9f));
                    float extra = ShotsLeft > 0 ? (ShotsLeft % 2 == 0 ? -14f : 14f) : 0f;
                    system.SpawnShotVel(this, CenterX, CenterY, vx + extra, c.lobVy, c.shot, c.gravity, IsHard ? "fireball" : "tar");
                }
                if (ShotsLeft <= 0 && ShotTimer <= 0f)
                {
                    Mode = "idle";
                    Timer = c.restSeconds;
                }
            }
        }

        private void BehaveVulture(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            Cooldown = Math.Max(0f, Cooldown - dt);
            if (Mode == "patrol")
            {
                X += Dir * c.patrolSpeed * dt;
                if (X <= BaseX) { X = BaseX; Dir = 1; }
                else if (X >= BaseX + PathW) { X = BaseX + PathW; Dir = -1; }
                Facing = Dir;
                T += dt;
                Y = BaseY + (float)Math.Round(Math.Sin(T * 3f) * 2f);
                if (alive && Cooldown <= 0f)
                {
                    float dx = p.CenterX - CenterX;
                    float below = p.CenterY - CenterY;
                    if (Math.Abs(dx) <= c.swoopRangeX && below > 6f && below <= c.swoopRangeY)
                    {
                        TargetX = Math.Max(BaseX - 48f, Math.Min(BaseX + PathW + 48f, p.CenterX - W / 2f));
                        TargetY = p.y - 4f;
                        Mode = "tell";
                        TellTimer = c.tellSeconds;
                        Facing = dx >= 0f ? 1 : -1;
                    }
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    Mode = "swoop";
                    Dropped = false;
                }
                return;
            }
            if (Mode == "swoop")
            {
                float dx = TargetX - X;
                float dy = TargetY - Y;
                float dist = (float)Math.Sqrt(dx * dx + dy * dy);
                float step = c.swoopSpeed * dt;
                if (dist <= step || dist < 2f)
                {
                    X = TargetX;
                    Y = TargetY;
                    Mode = "climb";
                }
                else
                {
                    X += dx / dist * step;
                    Y += dy / dist * step;
                    Facing = dx >= 0f ? 1 : -1;
                }
                return;
            }
            if (Mode == "climb")
            {
                if (IsHard && c.fireball != null && !Dropped && alive)
                {
                    Dropped = true;
                    float vx = Math.Max(-50f, Math.Min(50f, (p.CenterX - CenterX) * 0.6f));
                    system.SpawnShotVel(this, CenterX, Y + H, vx, 30f, c.fireball, c.fireball.gravity, "fireball");
                }
                float tx = BaseX + PathW / 2f;
                float ty = BaseY;
                float dx = tx - X;
                float dy = ty - Y;
                float dist = (float)Math.Sqrt(dx * dx + dy * dy);
                float step = c.climbSpeed * dt;
                if (dist <= step || dist < 2f)
                {
                    X = tx;
                    Y = ty;
                    Mode = "patrol";
                    Cooldown = c.restSeconds;
                }
                else
                {
                    X += dx / dist * step;
                    Y += dy / dist * step;
                }
            }
        }

        private void BehaveWisp(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            T += dt;
            float a = T * c.pathSpeed;
            X = BaseX + (PathW / 2f) * (1f - (float)Math.Cos(a));
            Y = BaseY + (PathH / 2f) * (float)Math.Sin(a * 2f);
            Facing = Math.Cos(a) >= 0.0 ? 1 : -1;
            bool inRange = alive &&
                Math.Abs(p.CenterX - CenterX) <= c.rangeX &&
                Math.Abs(p.CenterY - CenterY) <= c.rangeY;
            if (Mode == "float")
            {
                if (!inRange) return;
                Timer -= dt;
                if (Timer <= 0f)
                {
                    Mode = "tell";
                    TellTimer = c.tellSeconds;
                    Facing = p.CenterX >= CenterX ? 1 : -1;
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    if (alive)
                    {
                        int n = Math.Max(1, c.shots);
                        float baseAngle = (float)Math.Atan2(p.CenterY - CenterY, p.CenterX - CenterX);
                        float spread = c.spreadDegrees * (float)Math.PI / 180f;
                        for (int i = 0; i < n; i++)
                        {
                            float ang = baseAngle + (n == 1 ? 0f : (i / (float)(n - 1) - 0.5f) * spread);
                            system.SpawnShotDir(this, CenterX, CenterY, (float)Math.Cos(ang), (float)Math.Sin(ang), c.shot, "glow");
                        }
                    }
                    Mode = "float";
                    Timer = c.restSeconds;
                }
            }
        }

        private void BehaveDustDevil(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            T += dt;
            Y = BaseY + (float)Math.Sin(T * 2.6f) * 3f;
            bool inRange = alive &&
                Math.Abs(p.CenterX - CenterX) <= c.rangeX &&
                Math.Abs(p.CenterY - CenterY) <= c.rangeY;
            if (Mode == "idle")
            {
                if (inRange)
                {
                    Timer -= dt;
                    if (Timer <= 0f)
                    {
                        Mode = "tell";
                        TellTimer = c.tellSeconds;
                        Facing = p.CenterX >= CenterX ? 1 : -1;
                    }
                }
            }
            else if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    if (alive)
                    {
                        system.SpawnShotDir(this, CenterX, CenterY, p.CenterX - CenterX, p.CenterY - CenterY, c.shot, "sand");
                    }
                    Mode = "idle";
                    Timer = c.restSeconds;
                }
            }
            if (IsHard && c.ember != null && alive)
            {
                EmberTimer -= dt;
                if (EmberTimer <= 0f)
                {
                    EmberTimer = c.ember.gap;
                    EnemyShotCfg spec = new EnemyShotCfg
                    {
                        speed = 0f,
                        damage = c.ember.damage,
                        width = c.ember.width,
                        height = c.ember.height,
                        lifetimeSeconds = c.ember.lifetimeSeconds,
                        gravity = c.ember.gravity
                    };
                    system.SpawnShotVel(this, CenterX, Y + H, EmberDir * c.ember.vx, 26f, spec, c.ember.gravity, "ember");
                    EmberDir = -EmberDir;
                }
            }
        }

        private void BehaveCinderMoth(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            OrbitAngle += c.orbitSpeed * dt;
            X = BaseX + (float)Math.Cos(OrbitAngle) * c.orbitRadius - W / 2f;
            Y = BaseY + (float)Math.Sin(OrbitAngle * 1.3f) * c.orbitRadius * 0.55f - H / 2f;
            Facing = Math.Cos(OrbitAngle) >= 0.0 ? 1 : -1;
            bool inRange = alive &&
                Math.Abs(p.CenterX - CenterX) <= c.rangeX &&
                Math.Abs(p.CenterY - CenterY) <= c.rangeY;
            if (Mode == "orbit")
            {
                if (!inRange) return;
                Timer -= dt;
                if (Timer <= 0f)
                {
                    Mode = "tell";
                    TellTimer = c.tellSeconds;
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    DustCfg d = c.dust ?? new DustCfg();
                    int n = Math.Max(1, d.count);
                    float spread = d.spread * (float)Math.PI / 180f;
                    EnemyShotCfg spec = new EnemyShotCfg
                    {
                        speed = d.speed,
                        damage = d.damage,
                        width = d.width,
                        height = d.height,
                        lifetimeSeconds = d.lifetimeSeconds,
                        gravity = d.gravity
                    };
                    GroundEffectCfg onLand = IsHard ? d.onLand : null;
                    for (int i = 0; i < n; i++)
                    {
                        float a = n == 1 ? 0f : (i / (float)(n - 1) - 0.5f) * spread;
                        system.SpawnShotVel(this, CenterX, CenterY + 4f,
                            (float)Math.Sin(a) * d.speed, (float)Math.Cos(a) * d.speed * 0.45f,
                            spec, d.gravity, "dust", onLand);
                    }
                    Mode = "orbit";
                    Timer = c.restSeconds;
                }
            }
        }

        // ---------- World 2 winter enemies (src/entities/winter-enemies.js) ----------

        private void BehaveSnowRoller(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            bool inRange = alive &&
                Math.Abs(p.CenterX - CenterX) <= c.rangeX &&
                Math.Abs(p.CenterY - CenterY) <= c.lineY;
            if (Mode == "idle")
            {
                if (!inRange) return;
                Timer -= dt;
                if (Timer <= 0f)
                {
                    Mode = "tell";
                    TellTimer = c.tellSeconds;
                    Facing = p.CenterX >= CenterX ? 1 : -1;
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    if (alive)
                    {
                        EnemyShotCfg ball = c.snowball ?? new EnemyShotCfg();
                        float sx = CenterX + Facing * (W / 2f + 2f);
                        float sy = Y + H - ball.height / 2f - 1f;
                        system.SpawnShotVel(this, sx, sy, Facing * ball.speed, 0f, ball, 0f, "snowball",
                            null, IsHard ? c.split : null);
                    }
                    Mode = "idle";
                    Timer = c.restSeconds;
                }
            }
        }

        private void BehavePenguinSledder(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            if (Mode == "patrol")
            {
                X += Dir * c.speed * dt;
                if (X <= PathMinX) Dir = 1;
                else if (X >= PathMaxX) Dir = -1;
                Facing = Dir;
                Cooldown = Math.Max(0f, Cooldown - dt);
                if (alive && Cooldown <= 0f)
                {
                    float dx = p.CenterX - CenterX;
                    float dy = p.CenterY - CenterY;
                    if (Math.Abs(dx) <= c.slideRangeX && Math.Abs(dy) <= c.lineY)
                    {
                        Mode = "tell";
                        TellTimer = c.tellSeconds;
                        Facing = dx >= 0f ? 1 : -1;
                    }
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    Mode = "slide";
                    ChargeLeft = c.slideSeconds;
                }
                return;
            }
            if (Mode == "slide")
            {
                X += Facing * c.slideSpeed * dt;
                ChargeLeft -= dt;
                if (X < 4f) { X = 4f; ChargeLeft = 0f; }
                if (ChargeLeft <= 0f)
                {
                    Mode = "down";
                    Timer = c.downSeconds;
                }
                return;
            }
            if (Mode == "down")
            {
                Timer -= dt;
                if (Timer <= 0f)
                {
                    Mode = "patrol";
                    Dir = Facing;
                    Cooldown = c.restSeconds;
                }
            }
        }

        private void BehaveIceCrab(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            bool inRange = alive &&
                Math.Abs(p.CenterX - CenterX) <= c.rangeX &&
                Math.Abs(p.CenterY - CenterY) <= c.rangeY;
            if (Mode == "patrol")
            {
                if (alive) Facing = p.CenterX >= CenterX ? 1 : -1;
                if (PauseTimer > 0f)
                {
                    PauseTimer -= dt;
                }
                else
                {
                    float step = c.stepSpeed * 2.2f * dt;
                    X += Dir * step;
                    StepLeft -= step;
                    if (StepLeft <= 0f)
                    {
                        StepLeft = 14f;
                        Dir = -Dir;
                        PauseTimer = c.stepPause;
                    }
                    if (X <= PathMinX) { X = PathMinX; Dir = 1; StepLeft = 14f; }
                    else if (X >= PathMaxX) { X = PathMaxX; Dir = -1; StepLeft = 14f; }
                }
                if (inRange)
                {
                    Timer -= dt;
                    if (Timer <= 0f)
                    {
                        Mode = "tell";
                        TellTimer = c.tellSeconds;
                    }
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    if (alive)
                    {
                        int n = Math.Max(1, c.shards);
                        float baseAngle = (float)Math.Atan2(p.CenterY - CenterY, p.CenterX - CenterX);
                        float spread = (n == 1 ? 0f : c.spreadDegrees) * (float)Math.PI / 180f;
                        for (int i = 0; i < n; i++)
                        {
                            float a = baseAngle + (n == 1 ? 0f : (i / (float)(n - 1) - 0.5f) * spread);
                            system.SpawnShotDir(this, CenterX, CenterY, (float)Math.Cos(a), (float)Math.Sin(a), c.shot, "shard");
                        }
                    }
                    Mode = "patrol";
                    Timer = c.restSeconds;
                }
            }
        }

        private void BehaveIcicleDropper(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            float below = alive ? p.CenterY - CenterY : 0f;
            bool inRange = alive &&
                Math.Abs(p.CenterX - CenterX) <= c.rangeX &&
                below > 0f;
            if (Mode == "idle")
            {
                if (!inRange) return;
                Timer -= dt;
                if (Timer <= 0f)
                {
                    Mode = "tell";
                    TellTimer = c.tellSeconds;
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    Mode = "drop";
                    ShotsLeft = Math.Max(1, c.drops);
                    ShotTimer = 0f;
                }
                return;
            }
            if (Mode == "drop")
            {
                ShotTimer -= dt;
                if (ShotTimer <= 0f && ShotsLeft > 0)
                {
                    ShotsLeft--;
                    ShotTimer = c.dropGap;
                    if (alive)
                    {
                        system.SpawnShotVel(this, CenterX, Y + H, 0f, c.shot.speed, c.shot, c.shot.gravity, "icicle");
                    }
                    if (ShotsLeft <= 0)
                    {
                        Mode = "idle";
                        Timer = c.restSeconds;
                    }
                }
            }
        }

        private void BehaveSnowmanTurret(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            bool inRange = alive &&
                Math.Abs(p.CenterX - CenterX) <= c.rangeX &&
                Math.Abs(p.CenterY - CenterY) <= c.rangeY;
            if (Mode == "idle")
            {
                if (!inRange) return;
                Timer -= dt;
                if (Timer <= 0f)
                {
                    Mode = "tell";
                    TellTimer = c.tellSeconds;
                    Facing = p.CenterX >= CenterX ? 1 : -1;
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    Mode = "throw";
                    ShotsLeft = Math.Max(1, c.arcs);
                    ShotTimer = 0f;
                }
                return;
            }
            if (Mode == "throw")
            {
                ShotTimer -= dt;
                if (ShotTimer <= 0f && ShotsLeft > 0)
                {
                    int total = Math.Max(1, c.arcs);
                    int index = total - ShotsLeft;
                    float t = total > 1 ? (index / (float)(total - 1) - 0.5f) * 2f : 0f;
                    ShotsLeft--;
                    ShotTimer = c.arcGap;
                    if (alive)
                    {
                        float dx = p.CenterX - CenterX;
                        float vx = Math.Max(-70f, Math.Min(70f, dx * 0.45f)) + t * c.spreadVx;
                        float vy = c.lobVy - Math.Abs(t) * 8f;
                        system.SpawnShotVel(this, CenterX, Y + 6f, vx, vy, c.shot, c.gravity, "snowball");
                    }
                    if (ShotsLeft <= 0)
                    {
                        Mode = "idle";
                        Timer = c.restSeconds;
                    }
                }
            }
        }

        // Live horizontal ice beam boxes for damage and drawing. Hard sentinels
        // add a ceiling beam that the player must roll under.
        public bool TryGetBeamBox(bool ceilingBeam, out Aabb box, out string slot)
        {
            float range = c.beamRange > 0f ? c.beamRange : 118f;
            float height = c.beamHeight > 0f ? c.beamHeight : 14f;
            if (!ceilingBeam)
            {
                box = new Aabb { x = CenterX - range, y = Y + H - height, w = range * 2f, h = height };
                slot = "floor";
                return true;
            }
            box = new Aabb();
            slot = "ceiling";
            if (!IsHard || !c.ceiling) return false;
            float ch = c.ceilHeight > 0f ? c.ceilHeight : 12f;
            box = new Aabb { x = CenterX - range, y = Y + H - c.ceilOffset - ch, w = range * 2f, h = ch };
            return true;
        }

        private void BehaveFrozenSentinel(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            bool inRange = alive &&
                Math.Abs(p.CenterX - CenterX) <= c.rangeX &&
                Math.Abs(p.CenterY - CenterY) <= c.rangeY;
            if (Mode == "idle")
            {
                if (!inRange) return;
                Timer -= dt;
                if (Timer <= 0f)
                {
                    Mode = "tell";
                    TellTimer = c.tellSeconds;
                    Facing = p.CenterX >= CenterX ? 1 : -1;
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    Mode = "beam";
                    ChargeLeft = c.beamSeconds;
                }
                return;
            }
            if (Mode == "beam")
            {
                ChargeLeft = Math.Max(0f, ChargeLeft - dt);
                if (alive)
                {
                    Aabb body = p.BodyBox();
                    Aabb beam;
                    string slot;
                    bool hit = TryGetBeamBox(false, out beam, out slot) && Aabb.Overlaps(body, beam);
                    if (!hit && TryGetBeamBox(true, out beam, out slot))
                    {
                        hit = Aabb.Overlaps(body, beam);
                    }
                    if (hit) p.TakeHit(c.damage, CenterX);
                }
                if (ChargeLeft <= 0f)
                {
                    Mode = "idle";
                    Timer = c.restSeconds;
                }
            }
        }

        private void BehaveSnowOwl(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            T += dt;
            float a = T * c.pathSpeed;
            X = BaseX + (PathW / 2f) * (1f - (float)Math.Cos(a));
            Y = BaseY + (PathH / 2f) * (float)Math.Sin(a * 1.7f);
            Facing = Math.Cos(a) >= 0.0 ? 1 : -1;
            bool inRange = alive &&
                Math.Abs(p.CenterX - CenterX) <= c.rangeX &&
                Math.Abs(p.CenterY - CenterY) <= c.rangeY;
            if (Mode == "fly")
            {
                if (!inRange) return;
                Timer -= dt;
                if (Timer <= 0f)
                {
                    Mode = "tell";
                    TellTimer = c.tellSeconds;
                    Facing = p.CenterX >= CenterX ? 1 : -1;
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    if (alive)
                    {
                        int n = Math.Max(1, c.feathers);
                        float baseAngle = (float)Math.Atan2(Math.Max(40f, p.CenterY - CenterY), p.CenterX - CenterX);
                        float spread = c.spreadDegrees * (float)Math.PI / 180f;
                        float speed = c.shot.speed;
                        for (int i = 0; i < n; i++)
                        {
                            float ang = baseAngle + (n == 1 ? 0f : (i / (float)(n - 1) - 0.5f) * spread);
                            system.SpawnShotVel(this, CenterX, CenterY + 4f,
                                (float)Math.Cos(ang) * speed, (float)Math.Sin(ang) * speed,
                                c.shot, c.shot.gravity, "feather");
                        }
                    }
                    Mode = "fly";
                    Timer = c.restSeconds;
                }
            }
        }

        private void RetargetBat(PlayerState p)
        {
            if (p == null) return;
            TargetX = Math.Max(BaseX - 110f, Math.Min(BaseX + 110f, p.x));
            TargetY = p.y + 6f;
            Facing = p.CenterX >= CenterX ? 1 : -1;
        }

        private void BehaveFrozenBat(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            Cooldown = Math.Max(0f, Cooldown - dt);
            if (Mode == "hang")
            {
                T += dt;
                Y = BaseY + (float)Math.Sin(T * 4f) * 2f;
                if (alive && Cooldown <= 0f)
                {
                    float dx = p.CenterX - CenterX;
                    float dy = p.CenterY - CenterY;
                    if (Math.Abs(dx) <= c.swoopRangeX && Math.Abs(dy) <= c.swoopRangeY)
                    {
                        Mode = "tell";
                        TellTimer = c.tellSeconds;
                        Facing = dx >= 0f ? 1 : -1;
                        SwoopsLeft = (IsHard ? Math.Max(1, c.swoops) : 1) - 1;
                    }
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    RetargetBat(p);
                    Mode = "swoop";
                }
                return;
            }
            if (Mode == "swoop")
            {
                float dx = TargetX - X;
                float dy = TargetY - Y;
                float dist = (float)Math.Sqrt(dx * dx + dy * dy);
                float step = c.swoopSpeed * dt;
                if (dist <= step || dist < 2f)
                {
                    X = TargetX;
                    Y = TargetY;
                    if (SwoopsLeft > 0 && alive)
                    {
                        SwoopsLeft--;
                        RetargetBat(p);
                    }
                    else
                    {
                        Mode = "climb";
                    }
                }
                else
                {
                    X += dx / dist * step;
                    Y += dy / dist * step;
                    Facing = dx >= 0f ? 1 : -1;
                }
                return;
            }
            if (Mode == "climb")
            {
                float dx = BaseX - X;
                float dy = BaseY - Y;
                float dist = (float)Math.Sqrt(dx * dx + dy * dy);
                float step = c.climbSpeed * dt;
                if (dist <= step || dist < 2f)
                {
                    X = BaseX;
                    Y = BaseY;
                    Mode = "hang";
                    Cooldown = c.restSeconds;
                }
                else
                {
                    X += dx / dist * step;
                    Y += dy / dist * step;
                }
            }
        }

        private void BehaveChillWisp(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            T += dt;
            float a = T * c.pathSpeed;
            X = BaseX + (PathW / 2f) * (1f - (float)Math.Cos(a));
            Y = BaseY + (PathH / 2f) * (float)Math.Sin(a * 1.6f);
            Facing = Math.Cos(a) >= 0.0 ? 1 : -1;
            bool inRange = alive &&
                Math.Abs(p.CenterX - CenterX) <= c.rangeX &&
                Math.Abs(p.CenterY - CenterY) <= c.rangeY;
            if (Mode == "float")
            {
                if (!inRange) return;
                Timer -= dt;
                if (Timer <= 0f)
                {
                    Mode = "tell";
                    TellTimer = c.tellSeconds;
                    Facing = p.CenterX >= CenterX ? 1 : -1;
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    Mode = "gust";
                    ChargeLeft = c.gustSeconds;
                }
                return;
            }
            if (Mode == "gust")
            {
                ChargeLeft -= dt;
                if (alive)
                {
                    float dx = p.CenterX - CenterX;
                    if (Math.Abs(dx) <= c.gustRange)
                    {
                        int dir = dx == 0f ? Facing : Math.Sign(dx);
                        p.NudgeX(dir * c.gustSpeed * dt);
                        if (IsHard && c.slowSeconds > 0f)
                        {
                            p.slowTimer = Math.Max(p.slowTimer, c.slowSeconds);
                            p.slowFactor = Math.Min(p.slowFactor, c.slowFactor);
                        }
                    }
                }
                if (ChargeLeft <= 0f)
                {
                    Mode = "float";
                    Timer = c.restSeconds;
                }
            }
        }

        private void BehaveHailCloud(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            T += dt;
            X += Dir * c.driftSpeed * dt;
            if (X <= BaseX) { X = BaseX; Dir = 1; }
            else if (X >= BaseX + PathW) { X = BaseX + PathW; Dir = -1; }
            Y = BaseY + (float)Math.Sin(T * 2.2f) * 2f;
            Facing = Dir;
            bool inRange = alive &&
                Math.Abs(p.CenterX - CenterX) <= c.rangeX &&
                Math.Abs(p.CenterY - CenterY) <= c.rangeY;
            if (Mode == "drift")
            {
                if (!inRange) return;
                Timer -= dt;
                if (Timer <= 0f)
                {
                    Mode = "tell";
                    TellTimer = c.tellSeconds;
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    float px = p != null ? p.CenterX : CenterX;
                    TargetX = px;
                    TargetY = px + (Dir >= 0 ? c.lineGap : -c.lineGap);
                    Mode = "hail";
                    ShotsLeft = 1;
                    ShotTimer = 0f;
                }
                return;
            }
            if (Mode == "hail")
            {
                ShotTimer -= dt;
                if (ShotsLeft > 0 && ShotTimer <= 0f)
                {
                    ShotsLeft--;
                    ShotTimer = 0.28f;
                    if (alive)
                    {
                        int n = Math.Max(1, c.hailCount);
                        int lines = Math.Max(1, c.lines);
                        for (int line = 0; line < lines; line++)
                        {
                            float lx = line == 0 ? TargetX : TargetY;
                            for (int i = 0; i < n; i++)
                            {
                                system.SpawnShotVel(this, lx, Y + 6f + i * c.hailGapY, 0f, c.hailSpeed,
                                    c.shot, c.shot.gravity, "hail");
                            }
                        }
                    }
                }
                if (ShotsLeft <= 0 && ShotTimer <= 0f)
                {
                    Mode = "drift";
                    Timer = c.restSeconds;
                }
            }
        }

        private void BehaveSentry(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            bool inRange = alive &&
                Math.Abs(p.CenterX - CenterX) <= c.rangeX &&
                Math.Abs(p.CenterY - CenterY) <= c.rangeY;
            if (Mode == "closed")
            {
                if (!inRange) return;
                Timer -= dt;
                if (Timer <= 0f)
                {
                    Mode = "tell";
                    TellTimer = c.tellSeconds;
                    Facing = p.CenterX >= CenterX ? 1 : -1;
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    Mode = "open";
                    OpenTimer = c.openSeconds;
                    ShotsLeft = Math.Max(1, c.rocks);
                    ShotTimer = 0f;
                }
                return;
            }
            if (Mode == "open")
            {
                OpenTimer -= dt;
                if (ShotsLeft > 0 && alive)
                {
                    ShotTimer -= dt;
                    if (ShotTimer <= 0f)
                    {
                        ShotsLeft--;
                        ShotTimer = c.rockGap;
                        Facing = p.CenterX >= CenterX ? 1 : -1;
                        system.SpawnShotDir(this, CenterX, CenterY, p.CenterX - CenterX, p.CenterY - CenterY, c.shot, "rock");
                    }
                }
                if (OpenTimer <= 0f)
                {
                    Mode = "closed";
                    Timer = c.closedSeconds;
                }
            }
        }

        // ---------- World 3 urban enemies ----------

        private void BehaveTrashCanBot(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            bool inRange = alive && Math.Abs(p.CenterX - CenterX) <= c.rangeX &&
                Math.Abs(p.CenterY - CenterY) <= c.lineY;
            if (Mode == "hidden")
            {
                if (!inRange) return;
                Timer -= dt;
                if (Timer <= 0f)
                {
                    Mode = "tell";
                    TellTimer = c.tellSeconds;
                    Facing = p.CenterX >= CenterX ? 1 : -1;
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    Mode = "throw";
                    ShotsLeft = Math.Max(1, c.trashCount);
                    ShotTimer = 0f;
                }
                return;
            }
            if (Mode == "throw")
            {
                ShotTimer -= dt;
                if (ShotTimer <= 0f && ShotsLeft > 0)
                {
                    int total = Math.Max(1, c.trashCount);
                    int idx = total - ShotsLeft;
                    ShotsLeft--;
                    ShotTimer = c.trashGap > 0f ? c.trashGap : 0.24f;
                    if (alive)
                    {
                        float dx = p.CenterX - CenterX;
                        float baseVx = Math.Max(-74f, Math.Min(74f, dx * 0.55f));
                        float fan = total > 1 ? (idx - (total - 1) / 2f) * 24f : 0f;
                        system.SpawnShotVel(this, CenterX, Y + 6f, baseVx + fan, c.lobVy,
                            c.shot, c.gravity > 0f ? c.gravity : 300f, "trash");
                    }
                    if (ShotsLeft <= 0)
                    {
                        Mode = "hidden";
                        Timer = c.restSeconds;
                    }
                }
            }
        }

        private void BehavePipeSnake(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            bool inRange = alive && Math.Abs(p.CenterX - SpawnX - W / 2f) <= c.rangeX &&
                Math.Abs(p.CenterY - (BaseY + H / 2f)) <= c.lineY;
            if (Mode == "hidden")
            {
                Y = HideY;
                X = SpawnX;
                if (!inRange) return;
                Timer -= dt;
                if (Timer <= 0f)
                {
                    Mode = "tell";
                    TellTimer = c.tellSeconds;
                    Facing = p.CenterX >= SpawnX + W / 2f ? 1 : -1;
                }
                return;
            }
            if (Mode == "tell")
            {
                Y = HideY;
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    TargetX = Math.Max(PathMinX, Math.Min(PathMaxX, SpawnX + Facing * c.lungeRange));
                    Y = BaseY;
                    Mode = "out";
                }
                return;
            }
            if (Mode == "out")
            {
                float dx = TargetX - X;
                float step = c.lungeSpeed * dt;
                if (Math.Abs(dx) <= step || Math.Abs(dx) < 1f)
                {
                    X = TargetX;
                    if (IsHard && c.steam != null && alive)
                    {
                        int n = Math.Max(1, c.steam.count);
                        for (int i = 0; i < n; i++)
                        {
                            float off = (i - (n - 1) / 2f) * 10f;
                            EnemyShotCfg steamShot = new EnemyShotCfg
                            {
                                speed = c.steam.speed, damage = c.steam.damage, width = c.steam.width,
                                height = c.steam.height, lifetimeSeconds = c.steam.lifetimeSeconds, gravity = 40f
                            };
                            system.SpawnShotVel(this, CenterX + off, Y + 2f, off * 0.6f, -c.steam.speed, steamShot, 40f, "steam");
                        }
                    }
                    if (IsHard && c.fire != null) system.SpawnPatch(this, CenterX, Y + H, c.fire, "fire");
                    Mode = "back";
                }
                else
                {
                    X += Math.Sign(dx) * step;
                }
                return;
            }
            if (Mode == "back")
            {
                float dx = SpawnX - X;
                float step = (c.returnSpeed > 0f ? c.returnSpeed : 95f) * dt;
                if (Math.Abs(dx) <= step || Math.Abs(dx) < 1f)
                {
                    X = SpawnX;
                    Y = HideY;
                    Mode = "hidden";
                    Timer = c.restSeconds;
                }
                else
                {
                    X += Math.Sign(dx) * step;
                }
            }
        }

        private void BehaveSewerRat(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            float speed = c.speed;
            if (alive && Math.Abs(p.CenterX - CenterX) <= c.fleeRangeX && Math.Abs(p.CenterY - CenterY) <= c.lineY)
            {
                speed = c.fleeSpeed > 0f ? c.fleeSpeed : c.speed;
            }
            float step = speed * dt;
            X += Dir * step;
            Facing = Dir;
            if (X <= PathMinX) { X = PathMinX; Dir = 1; }
            else if (X >= PathMaxX) { X = PathMaxX; Dir = -1; }
            if (IsHard && c.trail != null)
            {
                TrailAcc += step;
                float gap = c.trail.gap > 0f ? c.trail.gap : 26f;
                if (TrailAcc >= gap)
                {
                    TrailAcc = 0f;
                    system.SpawnPatch(this, CenterX, Y + H, c.trail, "sludge");
                }
            }
        }

        private void BehaveRollerDrum(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            if (Mode == "rest")
            {
                Timer -= dt;
                if (Timer <= 0f)
                {
                    Mode = "roll";
                    TrailAcc = 0f;
                }
                return;
            }
            float step = c.rollSpeed * dt;
            X += Dir * step;
            Facing = Dir;
            if (IsHard && c.trail != null)
            {
                TrailAcc += step;
                float gap = c.trail.gap > 0f ? c.trail.gap : 30f;
                if (TrailAcc >= gap)
                {
                    TrailAcc = 0f;
                    system.SpawnPatch(this, CenterX, Y + H, c.trail, "sludge");
                }
            }
            bool hit = false;
            if (X <= PathMinX) { X = PathMinX; hit = true; }
            else if (X >= PathMaxX) { X = PathMaxX; hit = true; }
            if (hit)
            {
                Dir = -Dir;
                Mode = "rest";
                Timer = c.bouncePauseSeconds > 0f ? c.bouncePauseSeconds : 0.3f;
            }
        }

        private void BehaveTrafficLight(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            bool inRange = alive && Math.Abs(p.CenterX - CenterX) <= c.rangeX &&
                Math.Abs(p.CenterY - CenterY) <= c.rangeY;
            if (Mode == "idle")
            {
                if (!inRange) return;
                Timer -= dt;
                if (Timer <= 0f)
                {
                    Mode = "yellow";
                    TellTimer = c.yellowSeconds > 0f ? c.yellowSeconds : 0.55f;
                    Facing = p.CenterX >= CenterX ? 1 : -1;
                }
                return;
            }
            if (Mode == "yellow")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    Mode = "burst";
                    ShotsLeft = Math.Max(1, c.burstCount);
                    ShotTimer = 0f;
                }
                return;
            }
            if (Mode != "burst") return;
            ShotTimer -= dt;
            if (ShotTimer <= 0f && ShotsLeft > 0)
            {
                ShotsLeft--;
                ShotTimer = c.burstGap > 0f ? c.burstGap : 0.18f;
                if (alive)
                {
                    Facing = p.CenterX >= CenterX ? 1 : -1;
                    float dx = p.CenterX - CenterX;
                    float dy = p.CenterY - CenterY;
                    system.SpawnShotDir(this, CenterX, CenterY - 6f, dx, dy, c.shot, "light");
                    if (IsHard && c.bothSides) system.SpawnShotDir(this, CenterX, CenterY - 6f, -dx, -dy, c.shot, "light");
                }
                if (ShotsLeft <= 0)
                {
                    Mode = "idle";
                    Timer = c.restSeconds;
                }
            }
        }

        private void BehaveNeonSign(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            bool inRange = alive && Math.Abs(p.CenterX - CenterX) <= c.rangeX &&
                Math.Abs(p.CenterY - CenterY) <= c.rangeY;
            if (Mode == "idle")
            {
                if (!inRange) return;
                Timer -= dt;
                if (Timer <= 0f)
                {
                    Mode = "tell";
                    TellTimer = c.tellSeconds;
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    if (alive) BaseAngle = (float)Math.Atan2(p.CenterY - CenterY, p.CenterX - CenterX);
                    Mode = "fire";
                    VolleysLeft = Math.Max(1, c.volleys);
                    VolleyIndex = 0;
                    BoltTimer = 0f;
                }
                return;
            }
            if (Mode != "fire") return;
            BoltTimer -= dt;
            if (BoltTimer <= 0f && VolleysLeft > 0)
            {
                VolleysLeft--;
                BoltTimer = c.boltGap > 0f ? c.boltGap : 0.15f;
                float turn = (c.turnDegrees > 0f ? c.turnDegrees : 28f) * (float)Math.PI / 180f;
                float ang = BaseAngle + VolleyIndex * turn;
                VolleyIndex++;
                int pairs = IsHard ? Math.Max(1, c.pairs) : 1;
                if (alive)
                {
                    for (int k = 0; k < pairs; k++)
                    {
                        float a = ang + k * (float)Math.PI;
                        system.SpawnShotDir(this, CenterX, CenterY, (float)Math.Cos(a), (float)Math.Sin(a), c.shot, "neon");
                    }
                }
                if (VolleysLeft <= 0)
                {
                    Mode = "idle";
                    Timer = c.restSeconds;
                }
            }
        }

        private void BehaveSteamValve(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            bool inRange = alive && Math.Abs(p.CenterX - CenterX) <= c.rangeX &&
                Math.Abs(p.CenterY - CenterY) <= c.rangeY;
            if (Mode == "idle")
            {
                if (!inRange) return;
                Timer -= dt;
                if (Timer <= 0f)
                {
                    Mode = "tell";
                    TellTimer = c.tellSeconds;
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    Mode = "burst";
                    ShotsLeft = Math.Max(1, c.count);
                    VolleyIndex = 0;
                    ShotTimer = 0f;
                }
                return;
            }
            if (Mode != "burst") return;
            ShotTimer -= dt;
            if (ShotTimer <= 0f && ShotsLeft > 0)
            {
                int total = Math.Max(1, c.count);
                ShotsLeft--;
                ShotTimer = c.gap > 0f ? c.gap : 0.12f;
                if (alive)
                {
                    float speed = c.shot.speed > 0f ? c.shot.speed : 95f;
                    float spread = (c.spreadDegrees > 0f ? c.spreadDegrees : 0f) * (float)Math.PI / 180f;
                    float t = total > 1 ? (VolleyIndex / (float)(total - 1) - 0.5f) : 0f;
                    VolleyIndex++;
                    float a = t * spread;
                    float vx = (float)Math.Sin(a) * speed;
                    float vy = -(float)Math.Cos(a) * speed;
                    system.SpawnShotVel(this, CenterX, Y + 4f, vx, vy, c.shot,
                        c.shot.gravity != 0f ? c.shot.gravity : 60f, IsHard ? "gas" : "steam");
                }
                if (ShotsLeft <= 0)
                {
                    Mode = "idle";
                    Timer = c.restSeconds;
                }
            }
        }

        private void DropPigeonCan(EnemySystem system, PlayerState p)
        {
            float dx = p != null ? p.CenterX - CenterX : 0f;
            float vx = IsHard ? Math.Max(-c.aimVx, Math.Min(c.aimVx, dx * 0.35f)) : 0f;
            system.SpawnShotVel(this, CenterX, Y + H, vx, c.shot.vy, c.shot,
                c.shot.gravity != 0f ? c.shot.gravity : 230f, "can");
        }

        private void BehaveScrapPigeon(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            Cooldown = Math.Max(0f, Cooldown - dt);
            if (Mode == "fly")
            {
                X += Dir * c.patrolSpeed * dt;
                if (X <= BaseX) { X = BaseX; Dir = 1; }
                else if (X >= BaseX + PathW) { X = BaseX + PathW; Dir = -1; }
                Facing = Dir;
                T += dt;
                Y = BaseY + (float)Math.Round(Math.Sin(T * 3.2f) * 2f);
                if (alive && Cooldown <= 0f)
                {
                    float dx = p.CenterX - CenterX;
                    float below = p.CenterY - CenterY;
                    if (Math.Abs(dx) <= c.rangeX && below > 4f && below <= c.rangeY)
                    {
                        Mode = "tell";
                        TellTimer = c.tellSeconds;
                        Facing = dx >= 0f ? 1 : -1;
                    }
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    BombsLeft = Math.Max(1, c.bombs);
                    BombTimer = 0f;
                    if (IsHard && c.dive)
                    {
                        Mode = "dive";
                        DiveTimer = 0.6f;
                        float px = alive ? p.CenterX - W / 2f : X;
                        float py = alive ? p.y - 12f : Y + 30f;
                        TargetX = Math.Max(BaseX - 40f, Math.Min(BaseX + PathW + 40f, px));
                        TargetY = Math.Max(48f, Math.Min(BaseY + 120f, py));
                        BombsLeft--;
                        DropPigeonCan(system, p);
                        BombTimer = c.dropGap > 0f ? c.dropGap : 0.2f;
                    }
                    else
                    {
                        Mode = "drop";
                    }
                }
                return;
            }
            if (Mode == "drop")
            {
                BombTimer -= dt;
                if (BombTimer <= 0f && BombsLeft > 0)
                {
                    BombsLeft--;
                    BombTimer = c.dropGap > 0f ? c.dropGap : 0.2f;
                    if (alive) DropPigeonCan(system, p);
                    if (BombsLeft <= 0)
                    {
                        Mode = "fly";
                        Cooldown = c.restSeconds;
                    }
                }
                return;
            }
            if (Mode == "dive")
            {
                DiveTimer -= dt;
                BombTimer -= dt;
                if (BombsLeft > 0 && BombTimer <= 0f && alive)
                {
                    BombsLeft--;
                    BombTimer = c.dropGap > 0f ? c.dropGap : 0.2f;
                    DropPigeonCan(system, p);
                }
                float dx = TargetX - X;
                float dy = TargetY - Y;
                float dist = (float)Math.Sqrt(dx * dx + dy * dy);
                float step = c.diveSpeed * dt;
                if (dist > step && dist >= 2f && DiveTimer > 0f)
                {
                    X += dx / dist * step;
                    Y += dy / dist * step;
                    Facing = dx >= 0f ? 1 : -1;
                }
                else
                {
                    if (BombsLeft > 0 && alive) { BombsLeft = 0; DropPigeonCan(system, p); }
                    Mode = "climb";
                }
                return;
            }
            if (Mode == "climb")
            {
                float tx = BaseX + PathW / 2f;
                float ty = BaseY;
                float dx = tx - X;
                float dy = ty - Y;
                float dist = (float)Math.Sqrt(dx * dx + dy * dy);
                float step = (c.climbSpeed > 0f ? c.climbSpeed : 90f) * dt;
                if (dist <= step || dist < 2f)
                {
                    X = tx;
                    Y = ty;
                    Mode = "fly";
                    Cooldown = c.restSeconds;
                }
                else
                {
                    X += dx / dist * step;
                    Y += dy / dist * step;
                    Facing = dx >= 0f ? 1 : -1;
                }
            }
        }

        private void BehavePatrolDrone(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            if (Mode == "fly")
            {
                X += Dir * c.patrolSpeed * dt;
                if (X <= BaseX) { X = BaseX; Dir = 1; }
                else if (X >= BaseX + PathW) { X = BaseX + PathW; Dir = -1; }
                Facing = Dir;
                T += dt;
                if (IsHard && c.trackY && alive)
                {
                    float rangeY = c.trackRangeY > 0f ? c.trackRangeY : 44f;
                    float want = p.y + p.h / 2f - H / 2f;
                    float yTarget = Math.Max(BaseY - rangeY, Math.Min(BaseY + rangeY, want));
                    float maxStep = (c.trackSpeed > 0f ? c.trackSpeed : 52f) * dt;
                    Y += Math.Max(-maxStep, Math.Min(maxStep, yTarget - Y));
                }
                else
                {
                    Y = BaseY + (float)Math.Sin(T * 2.6f) * 2f;
                }
                bool inRange = alive && Math.Abs(p.CenterX - CenterX) <= c.rangeX &&
                    Math.Abs(p.CenterY - CenterY) <= c.rangeY;
                if (inRange)
                {
                    Timer -= dt;
                    if (Timer <= 0f)
                    {
                        Mode = "tell";
                        TellTimer = c.tellSeconds;
                        Facing = p.CenterX >= CenterX ? 1 : -1;
                    }
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    Mode = "burst";
                    ShotsLeft = Math.Max(1, c.shots);
                    ShotTimer = 0f;
                }
                return;
            }
            if (Mode != "burst") return;
            ShotTimer -= dt;
            if (ShotTimer <= 0f && ShotsLeft > 0)
            {
                ShotsLeft--;
                ShotTimer = c.shotGap > 0f ? c.shotGap : 0.22f;
                if (alive)
                {
                    Facing = p.CenterX >= CenterX ? 1 : -1;
                    system.SpawnShotDir(this, CenterX, CenterY, p.CenterX - CenterX, p.CenterY - CenterY, c.shot, "drone");
                }
                if (ShotsLeft <= 0)
                {
                    Mode = "fly";
                    Timer = c.restSeconds;
                }
            }
        }

        private void BehaveSludgeBlob(float dt, PlayerState p, bool alive, EnemySystem system)
        {
            T += dt;
            if (HopTimer > 0f)
            {
                HopTimer -= dt;
                HopVy += (c.hopGravity > 0f ? c.hopGravity : 260f) * dt;
                X += HopVx * dt;
                Y += HopVy * dt;
                if (HopTimer <= 0f)
                {
                    HopTimer = 0f;
                    X = BaseX;
                    Y = BaseY;
                }
            }
            else if (alive)
            {
                float floatSpeed = Child ? c.halfFloatSpeed : c.floatSpeed;
                float dx = p.CenterX - CenterX;
                float dy = p.CenterY - CenterY;
                float dist = (float)Math.Sqrt(dx * dx + dy * dy);
                if (dist < 0.001f) dist = 1f;
                float step = Math.Min(floatSpeed * dt, dist);
                X += dx / dist * step;
                Y += dy / dist * step;
                X = Math.Max(BaseX - c.leashX, Math.Min(BaseX + c.leashX, X));
                Y = Math.Max(BaseY - c.leashY, Math.Min(BaseY + c.leashY, Y));
                if (Math.Abs(dx) > 2f) Facing = dx >= 0f ? 1 : -1;
            }
            if (!Child || !IsHard || c.halfSpits <= 0) return;
            bool inRange = alive && Math.Abs(p.CenterX - CenterX) <= c.rangeX &&
                Math.Abs(p.CenterY - CenterY) <= c.rangeY;
            if (Mode == "float")
            {
                if (!inRange) return;
                Timer -= dt;
                if (Timer <= 0f)
                {
                    Mode = "tell";
                    TellTimer = c.halfTellSeconds;
                }
                return;
            }
            if (Mode == "tell")
            {
                TellTimer = Math.Max(0f, TellTimer - dt);
                if (TellTimer <= 0f)
                {
                    Mode = "spit";
                    ShotsLeft = Math.Max(1, c.halfSpits);
                    SpitTimer = 0f;
                }
                return;
            }
            if (Mode != "spit") return;
            SpitTimer -= dt;
            if (SpitTimer <= 0f && ShotsLeft > 0)
            {
                ShotsLeft--;
                SpitTimer = c.halfSpitGap > 0f ? c.halfSpitGap : 0.25f;
                if (alive) system.SpawnShotDir(this, CenterX, CenterY, p.CenterX - CenterX, p.CenterY - CenterY, c.shot, "sludge");
                if (ShotsLeft <= 0)
                {
                    Mode = "float";
                    Timer = c.halfRestSeconds;
                }
            }
        }
    }

    // Owns every Sunbaked Dunes enemy and its projectiles, matching
    // src/world/enemy-system.js: enemies exist only while their room is on
    // screen, and leaving the room resets them.
    public class EnemySystem
    {
        public readonly List<EnemyState> Enemies = new List<EnemyState>();
        public readonly List<EnemyProjectile> Projectiles = new List<EnemyProjectile>();
        public readonly List<string> Events = new List<string>();
        private readonly float screenW;
        private readonly float screenH;
        private int nextProjectileId = 1;

        private readonly EnemiesCfg enemyCfg;
        public Action<EnemyState> OnEnemyDefeated;

        public void NotifyEnemyDefeated(EnemyState enemy)
        {
            if (OnEnemyDefeated != null) OnEnemyDefeated(enemy);
        }

        public EnemySystem(SliceData data, SettingsData settings)
        {
            enemyCfg = data.enemyConfig ?? new EnemiesCfg();
            screenW = settings.screen.width;
            screenH = settings.screen.height;
            EnemyDef[] defs = data.enemies ?? new EnemyDef[0];
            foreach (EnemyDef def in defs)
            {
                if (def == null || string.IsNullOrEmpty(def.id)) continue;
                Enemies.Add(new EnemyState(def, enemyCfg));
            }
        }

        public void SplitSludgeBlob(EnemyState parent)
        {
            if (parent == null) return;
            float cw = parent.HalfWidth;
            float feetY = (float)Math.Round(parent.Y + parent.H);
            for (int i = 0; i < 2; i++)
            {
                float side = i == 0 ? -1f : 1f;
                EnemyDef def = new EnemyDef
                {
                    id = parent.Id + "-half-" + (i + 1),
                    type = "sludge-blob",
                    room = parent.RoomId,
                    x = (float)Math.Round(parent.CenterX - cw / 2f + side * (cw * 0.6f)),
                    feetY = feetY,
                    variant = parent.IsHard ? "hard" : ""
                };
                EnemyState child = new EnemyState(def, enemyCfg, true);
                Enemies.Add(child);
                child.Spawn();
                child.System = this;
                child.X = Math.Max(2f, Math.Min(parent.CenterX - cw / 2f + side * (cw * 0.6f), parent.CenterX - cw / 2f + side * 26f));
                child.Y = parent.Y + parent.H - child.H;
                child.BaseX = child.X;
                child.BaseY = child.Y;
                child.HopTimer = parent.Config.hopSeconds > 0f ? parent.Config.hopSeconds : 0.55f;
                child.HopVx = side * (parent.Config.hopVx != 0f ? parent.Config.hopVx : 42f);
                child.HopVy = -85f;
            }
        }

        public EnemyState Find(string id)
        {
            for (int i = 0; i < Enemies.Count; i++)
            {
                if (Enemies[i].Id == id) return Enemies[i];
            }
            return null;
        }

        public void Reset()
        {
            for (int i = Enemies.Count - 1; i >= 0; i--)
            {
                if (Enemies[i].Child) Enemies.RemoveAt(i);
                else Enemies[i].ResetForRespawn();
            }
            Projectiles.Clear();
            Events.Clear();
            nextProjectileId = 1;
        }

        public void Update(float dt, string roomId, PlayerState player, LevelGrid grid, List<Aabb> blockers, ShieldState shield = null)
        {
            Aabb body = player.BodyBox();
            for (int i = Enemies.Count - 1; i >= 0; i--)
            {
                if (Enemies[i].Child && Enemies[i].RoomId != roomId) Enemies.RemoveAt(i);
            }
            for (int i = 0; i < Enemies.Count; i++)
            {
                EnemyState enemy = Enemies[i];
                if (enemy.RoomId != roomId)
                {
                    if (enemy.Spawned || enemy.Defeated) enemy.ResetForRespawn();
                    continue;
                }
                if (!enemy.Spawned) enemy.Spawn();
                enemy.System = this;
                string prevMode = enemy.Mode;
                enemy.Update(dt, player, this);
                if (prevMode != "tell" && enemy.Mode == "tell")
                {
                    bool chargeTell = enemy.Type == "sand-hopper" || enemy.Type == "dune-crawler" || enemy.Type == "sun-beetle" ||
                        enemy.Type == "snow-roller" || enemy.Type == "penguin-sledder" || enemy.Type == "ice-crab";
                    bool diveTell = enemy.Type == "vulture-drone" || enemy.Type == "snow-owl" || enemy.Type == "frozen-bat";
                    Events.Add(chargeTell ? "enemyTellCharge" : (diveTell ? "enemyTellDive" : "enemyTellShot"));
                }
                if (!enemy.Active) continue;
                if (enemy.Type == "dust-devil" && enemy.Active && !enemy.Incapacitated && player.health > 0f)
                {
                    float pullDx = enemy.CenterX - player.CenterX;
                    float pullDist = Math.Abs(pullDx);
                    if (pullDist < enemy.PullRange && pullDist > 2f)
                    {
                        player.NudgeX(Math.Sign(pullDx) * Math.Min(enemy.PullSpeed * dt, pullDist));
                    }
                }
                // Shield body contact applies the active character's power and
                // uses one shield hit. Incapacitated enemies do not hurt the
                // player on contact.
                if (shield != null && shield.active)
                {
                    Aabb shieldBox = shield.Box(player);
                    if (enemy.ShieldGraceTimer <= 0f && !enemy.Incapacitated &&
                        Aabb.Overlaps(shieldBox.x, shieldBox.y, shieldBox.w, shieldBox.h, enemy.X, enemy.Y, enemy.W, enemy.H))
                    {
                        if (shield.ApplyTouchEffect(enemy)) shield.AbsorbHit();
                    }
                }
                else if (!enemy.Incapacitated &&
                         Aabb.Overlaps(body.x, body.y, body.w, body.h, enemy.X, enemy.Y, enemy.W, enemy.H))
                {
                    player.TakeHit(enemy.ContactDamage, enemy.CenterX);
                }
            }
            UpdateProjectiles(dt, player, grid, blockers, shield);
        }

        public EnemyProjectile SpawnShotVel(EnemyState owner, float sx, float sy, float vx, float vy, EnemyShotCfg spec, float gravity, string style, GroundEffectCfg onLand = null, SnowSplitCfg split = null)
        {
            float w = spec.width;
            float h = spec.height;
            EnemyProjectile shot = new EnemyProjectile
            {
                id = nextProjectileId++,
                ownerId = owner != null ? owner.Id : "world",
                enemyType = owner != null ? owner.Type : style,
                x = sx - w / 2f,
                y = sy - h / 2f,
                w = w,
                h = h,
                vx = vx,
                vy = vy,
                damage = spec.damage,
                gravity = gravity,
                age = 0f,
                life = spec.lifetimeSeconds,
                style = string.IsNullOrEmpty(style) ? "shot" : style,
                onLand = onLand,
                split = split
            };
            Projectiles.Add(shot);
            Events.Add(style == "fireball" || style == "tar" || style == "ember" || style == "blast" ? "enemyShotFire" : "enemyShot");
            return shot;
        }

        public EnemyProjectile SpawnShotDir(EnemyState owner, float sx, float sy, float dx, float dy, EnemyShotCfg spec, string style)
        {
            float len = (float)Math.Sqrt(dx * dx + dy * dy);
            if (len < 0.0001f) len = 1f;
            float w = spec.width;
            float h = spec.height;
            EnemyProjectile shot = new EnemyProjectile
            {
                id = nextProjectileId++,
                ownerId = owner != null ? owner.Id : "world",
                enemyType = owner != null ? owner.Type : style,
                x = sx - w / 2f,
                y = sy - h / 2f,
                w = w,
                h = h,
                vx = (dx / len) * spec.speed,
                vy = (dy / len) * spec.speed,
                damage = spec.damage,
                gravity = spec.gravity,
                age = 0f,
                life = spec.lifetimeSeconds,
                style = string.IsNullOrEmpty(style) ? "shot" : style
            };
            Projectiles.Add(shot);
            Events.Add(style == "fireball" || style == "tar" || style == "ember" || style == "blast" ? "enemyShotFire" : "enemyShot");
            return shot;
        }

        public EnemyProjectile SpawnPatch(EnemyState owner, float cx, float feetY, GroundEffectCfg spec, string style)
        {
            return AddPatch(owner != null ? owner.Id : "world", owner != null ? owner.Type : style,
                cx, feetY, spec, style);
        }

        private EnemyProjectile AddPatch(string ownerId, string enemyType, float cx, float feetY, GroundEffectCfg spec, string style)
        {
            float w = spec.width;
            float h = spec.height;
            EnemyProjectile patch = new EnemyProjectile
            {
                id = nextProjectileId++,
                ownerId = ownerId,
                enemyType = enemyType,
                x = cx - w / 2f,
                y = feetY - h,
                w = w,
                h = h,
                vx = 0f,
                vy = 0f,
                damage = spec.damage,
                gravity = 0f,
                age = 0f,
                life = spec.seconds,
                style = string.IsNullOrEmpty(style) ? "fire" : style,
                patch = true
            };
            Projectiles.Add(patch);
            return patch;
        }

        private void UpdateProjectiles(float dt, PlayerState player, LevelGrid grid, List<Aabb> blockers, ShieldState shield)
        {
            Aabb body = player.BodyBox();
            for (int i = Projectiles.Count - 1; i >= 0; i--)
            {
                EnemyProjectile shot = Projectiles[i];
                shot.age += dt;
                if (shot.gravity != 0f) shot.vy += shot.gravity * dt;
                shot.x += shot.vx * dt;
                shot.y += shot.vy * dt;

                bool landed = false;
                bool remove = shot.age >= shot.life ||
                    shot.x + shot.w < -24f || shot.x > screenW + 24f ||
                    shot.y + shot.h < -24f || shot.y > screenH + 24f;
                if (!remove && !shot.patch)
                {
                    if (HitsSolid(grid, shot))
                    {
                        remove = true;
                        landed = true;
                    }
                    else if (blockers != null && blockers.Count > 0)
                    {
                        for (int b = 0; b < blockers.Count; b++)
                        {
                            Aabb box = blockers[b];
                            if (!Aabb.Overlaps(shot.x, shot.y, shot.w, shot.h, box.x, box.y, box.w, box.h)) continue;
                            remove = true;
                            break;
                        }
                    }
                }
                if (!remove && !shot.patch && shield != null && shield.active)
                {
                    Aabb sb = shield.Box(player);
                    if (Aabb.Overlaps(shot.x, shot.y, shot.w, shot.h, sb.x, sb.y, sb.w, sb.h))
                    {
                        shield.AbsorbHit();
                        remove = true;
                    }
                }
                if (!remove && Aabb.Overlaps(shot.x, shot.y, shot.w, shot.h, body.x, body.y, body.w, body.h))
                {
                    if (player.TakeHit(shot.damage, shot.x + shot.w / 2f) && !shot.patch) remove = true;
                }
                if (remove)
                {
                    if (landed && shot.split != null)
                    {
                        SpawnSnowSplit(shot);
                    }
                    else if (landed && shot.onLand != null)
                    {
                        AddPatch(shot.ownerId, shot.enemyType, shot.x + shot.w / 2f, shot.y + shot.h, shot.onLand, "fire");
                    }
                    Projectiles.RemoveAt(i);
                }
            }
        }

        // Hard Snow Roller: a snowball that hits a wall splits into two hopping balls.
        private void SpawnSnowSplit(EnemyProjectile shot)
        {
            SnowSplitCfg ol = shot.split;
            int n = Math.Max(1, ol.count);
            float cw = ol.width > 0f ? ol.width : shot.w;
            float ch = ol.height > 0f ? ol.height : shot.h;
            EnemyShotCfg spec = new EnemyShotCfg
            {
                speed = 0f,
                damage = ol.damage,
                width = cw,
                height = ch,
                lifetimeSeconds = ol.lifetimeSeconds,
                gravity = 0f
            };
            for (int k = 0; k < n; k++)
            {
                float t = n == 1 ? 1f : (k / (float)(n - 1) - 0.5f) * 2f;
                float bx = shot.vx >= 0f ? shot.x - 10f : shot.x + shot.w - cw + 10f;
                EnemyProjectile child = SpawnShotVel(null, bx + cw / 2f, shot.y + ch / 2f,
                    t * ol.vx, ol.vy, spec, ol.gravity, "snowball");
                child.ownerId = shot.ownerId;
                child.enemyType = shot.enemyType;
            }
        }

        private static bool HitsSolid(LevelGrid grid, EnemyProjectile shot)
        {
            float T = grid.TileSize;
            int c1 = (int)Math.Floor(shot.x / T);
            int c2 = (int)Math.Floor((shot.x + shot.w - 0.001f) / T);
            int r1 = (int)Math.Floor(shot.y / T);
            int r2 = (int)Math.Floor((shot.y + shot.h - 0.001f) / T);
            for (int r = r1; r <= r2; r++)
            {
                for (int c = c1; c <= c2; c++)
                {
                    if (grid.IsSolid(c, r)) return true;
                }
            }
            return false;
        }
    }
}
