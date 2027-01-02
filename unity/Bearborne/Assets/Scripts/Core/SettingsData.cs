using System;
using System.IO;
using UnityEngine;

namespace Bearborne
{
    [Serializable]
    public class ScreenCfg
    {
        public int width = 480;
        public int height = 272;
    }

    [Serializable]
    public class HealthCfg
    {
        public int max = 100;
    }

    [Serializable]
    public class LivesCfg
    {
        public int start = 3;
        public int max = 9;
        public float respawnInvincibleSeconds = 1.2f;
    }

    [Serializable]
    public class BoxCfg
    {
        public float width = 16f;
        public float height = 16f;
    }

    [Serializable]
    public class HurtCfg
    {
        public float knockbackX = 130f;
        public float knockbackY = -180f;
        public float invincibleSeconds = 1.2f;
        public float stunSeconds = 0.18f;
        public float poseSeconds = 0.4f;
        public float flashSeconds = 0.08f;
    }

    [Serializable]
    public class RollCfg
    {
        public float speed = 150f;
        public float durationSeconds = 0.5f;
        public float height = 12f;
    }

    [Serializable]
    public class PlayerCfg
    {
        public float runSpeed = 120f;
        public float groundAccel = 3600f;
        public float groundDecel = 4200f;
        public float iceAccel = 520f;
        public float iceDecel = 150f;
        public float airAccel = 2400f;
        public float airDecel = 650f;
        public float gravity = 820f;
        public float maxFallSpeed = 420f;
        public float jumpVelocity = -315f;
        public float jumpCutMultiplier = 0.42f;
        public float coyoteTime = 0.09f;
        public float jumpBufferTime = 0.11f;
        public float wallSlideSpeed = 55f;
        public float wallJumpVelocityX = 158f;
        public float wallJumpVelocityY = -298f;
        public float wallJumpLock = 0.13f;
        public float wallCoyoteTime = 0.1f;
        public float ladderSpeed = 84f;
        public float ladderTopHop = 70f;
        public float landHoldTime = 0.15f;
        public float dropThroughTime = 0.2f;
        public BoxCfg body = new BoxCfg();
        public BoxCfg feet = new BoxCfg();
        public HurtCfg hurt = new HurtCfg();
        public RollCfg roll = new RollCfg();
    }

    [Serializable]
    public class WeaponCosts
    {
        public int normal = 1;
        public int charge1 = 2;
        public int charge2 = 3;
    }

    [Serializable]
    public class WeaponDamage
    {
        public float normal = 10f;
        public float charge1 = 25f;
        public float charge2 = 40f;
    }

    [Serializable]
    public class WeaponChargeSeconds
    {
        public float level1 = 0.35f;
        public float level2 = 0.8f;
    }

    [Serializable]
    public class WeaponSpeeds
    {
        public float normal = 300f;
        public float charge1 = 320f;
        public float charge2 = 340f;
    }

    [Serializable]
    public class WeaponLifetimes
    {
        public float normal = 1f;
        public float charge1 = 1f;
        public float charge2 = 1.1f;
    }

    [Serializable]
    public class ShotBox
    {
        public float width = 14f;
        public float height = 6f;
    }

    [Serializable]
    public class WeaponHitboxes
    {
        public ShotBox normal = new ShotBox();
        public ShotBox charge1 = new ShotBox();
        public ShotBox charge2 = new ShotBox();
    }

    [Serializable]
    public class WeaponCfg
    {
        public string id = "spark-shot";
        public float energyMax = 20f;
        public int energySegments = 3;
        public int maxShots = 3;
        public WeaponCosts costs = new WeaponCosts();
        public WeaponDamage damage = new WeaponDamage();
        public WeaponChargeSeconds chargeSeconds = new WeaponChargeSeconds();
        public WeaponSpeeds speeds = new WeaponSpeeds();
        public WeaponLifetimes lifetimes = new WeaponLifetimes();
        public WeaponHitboxes hitboxes = new WeaponHitboxes();
        public float poseSeconds = 0.3f;
    }

    [Serializable]
    public class PickupsCfg
    {
        public float weaponEnergyAmount = 4f;
        public float healthAmount = 10f;
        public float largeHealthAmount = 40f;
        public float largeWeaponEnergyAmount = 10f;
        public float dropChance = 0.4f;
        public float bossDropChance = 0.1f;
        public float largeDropChance = 0.15f;
        public int bossPityHits = 3;
        public float lifeAmount = 1f;
        public float width = 10f;
        public float height = 14f;
        public float largeWidth = 16f;
        public float largeHeight = 20f;
        public float gemWidth = 16f;
        public float gemHeight = 22f;
    }

    [Serializable]
    public class StageCfg
    {
        public float checkpointWidth = 12f;
        public float checkpointHeight = 28f;
        public float checkpointTriggerPad = 8f;
        public float checkpointFlashSeconds = 0.35f;
        public float exitHintSeconds = 2.2f;
    }

    [Serializable]
    public class GemsCfg
    {
        public int total = 3;
    }

    [Serializable]
    public class BossCfg
    {
        public float hitFlashSeconds = 0.12f;
        public float tellFlashSeconds = 0.08f;
        public float doorOpenFlashSeconds = 0.45f;
    }

    [Serializable]
    public class SpriteCfg
    {
        public float cell = 64f;
        public float footLine = 62f;
        public float defaultAnchorX = 32f;
    }

    [Serializable]
    public class RoomSettingsCfg
    {
        public float fadeSeconds = 0.18f;
    }

    [Serializable]
    public class AudioCfg
    {
        public bool enabled = true;
        public float musicMaster = 0.4f;
        public float sfxMaster = 0.5f;
        public float musicVolume = 0.6f;
        public float sfxVolume = 0.8f;
    }

    [Serializable]
    public class ShieldCfg
    {
        public float durationSeconds = 6f;
        public float rechargeSeconds = 4f;
        public int maxHits = 3;
        public float breakLockoutSeconds = 2.5f;
        public float minActivateMeter = 0.25f;
        public float radius = 18f;
        public float blockFlashSeconds = 0.15f;
        public float breakFlashSeconds = 0.3f;
    }

    [Serializable]
    public class TestTargetCfg
    {
        public float maxHealth = 120f;
        public float width = 24f;
        public float height = 32f;
        public float hitFlashSeconds = 0.12f;
    }

    [Serializable]
    public class SettingsData
    {
        public ScreenCfg screen = new ScreenCfg();
        public HealthCfg health = new HealthCfg();
        public LivesCfg lives = new LivesCfg();
        public PlayerCfg player = new PlayerCfg();
        public WeaponCfg weapon = new WeaponCfg();
        public PickupsCfg pickups = new PickupsCfg();
        public SpriteCfg sprite = new SpriteCfg();
        public RoomSettingsCfg room = new RoomSettingsCfg();
        public StageCfg stage = new StageCfg();
        public BossCfg boss = new BossCfg();
        public GemsCfg gems = new GemsCfg();
        public ShieldCfg shield = new ShieldCfg();
        public AudioCfg audio = new AudioCfg();
        public FlowCfg flow = new FlowCfg();
        public CharactersCfg characters = new CharactersCfg();
        public TestTargetCfg testTarget = new TestTargetCfg();
    }

    [Serializable]
    public class FlowCfg
    {
        public float transitionOutSeconds = 0.22f;
        public float transitionInSeconds = 0.22f;
        public float creditsSpeed = 14f;
        public float creditsFastMultiplier = 4f;
    }

    [Serializable]
    public class CharactersCfg
    {
        public bool testUnlockAll = false;
        public string startingCharacter = "kanu";
    }

    [Serializable]
    public class SisterUnlockCfg
    {
        public string id = "";
        public string name = "";
    }

    [Serializable]
    public class CharacterColors
    {
        public string primary = "#39e6ff";
        public string light = "#d6fbff";
        public string dark = "#1b7f9e";
        public string core = "#ffffff";
        public string gold = "#ffe14a";
    }

    [Serializable]
    public class CharacterShieldEffect
    {
        public string type = "stun";
        public float shieldSeconds = 2.2f;
        public float tickSeconds = 0.6f;
        public float tickDamage = 2f;
        public bool canKill;
        public string size = "small";
        public float slowSeconds = 2f;
        public float slowFactor = 0.5f;
    }

    [Serializable]
    public class CharacterSounds
    {
        public string shoot = "shootLightning";
        public string charged = "chargeLightning";
        public string shieldOn = "shieldOnLightning";
        public string shieldBlock = "shieldBlockLightning";
        public string shieldTouch = "shieldTouchLightning";
        public string shieldBreak = "shieldBreakLightning";
        public string shieldOff = "shieldOff";
        public string shieldReady = "shieldReady";
        public string switchSound = "switchKanu";
        public string locked = "locked";
    }

    [Serializable]
    public class CharacterDef
    {
        public string id = "kanu";
        public string name = "KANU";
        public string role = "";
        public string power = "";
        public string powerKey = "";
        public string weaponId = "spark-shot";
        public string weaponName = "Spark Shot";
        public string shieldName = "Lightning Shield";
        public string shieldType = "lightning";
        public string unlockSister = "";
        public CharacterColors colors = new CharacterColors();
        public CharacterShieldEffect shieldEffect = new CharacterShieldEffect();
        public CharacterSounds sounds = new CharacterSounds();
    }

    [Serializable]
    public class CharacterMap
    {
        public CharacterDef kanu;
        public CharacterDef cinder;
        public CharacterDef lumi;
        public CharacterDef posey;
    }

    [Serializable]
    public class CharactersFile
    {
        public string[] order = new string[0];
        public string[] startUnlocked = new string[0];
        public string testFlag = "test-unlock-all-sisters";
        public CharacterMap characters;
    }

    [Serializable]
    public class WeaponEffectDef
    {
        public string type = "";
        public float seconds = 1f;
        public string size = "";
        public float slowSeconds;
        public float slowFactor = 0.5f;
        public float tickSeconds = 0.5f;
        public float tickDamage = 1f;
        public bool canKill = true;
    }

    [Serializable]
    public class WeaponEffectsDef
    {
        public WeaponEffectDef normal = new WeaponEffectDef();
        public WeaponEffectDef charge1 = new WeaponEffectDef();
        public WeaponEffectDef charge2 = new WeaponEffectDef();
    }

    [Serializable]
    public class FirePatchDef
    {
        public bool enabled;
        public float seconds = 1.1f;
        public float width = 20f;
        public float height = 8f;
        public float tickSeconds = 0.3f;
        public float damage = 4f;
    }

    [Serializable]
    public class VineBurstDef
    {
        public bool enabled;
        public float seconds = 0.45f;
        public float radius = 18f;
    }

    [Serializable]
    public class WeaponDef
    {
        public string id = "spark-shot";
        public string name = "Spark Shot";
        public string owner = "kanu";
        public string power = "";
        public string powerKey = "";
        public string shape = "bolt";
        public WeaponDamage damage = new WeaponDamage();
        public WeaponSpeeds speeds = new WeaponSpeeds();
        public WeaponLifetimes lifetimes = new WeaponLifetimes();
        public WeaponHitboxes hitboxes = new WeaponHitboxes();
        public WeaponEffectsDef effects = new WeaponEffectsDef();
        public FirePatchDef firePatch;
        public VineBurstDef vineBurst;
    }

    [Serializable]
    public class WeaponsFile
    {
        public WeaponDef[] weapons = new WeaponDef[0];
    }

    public static class ConfigLoader
    {
        public static T LoadJson<T>(string relativePath) where T : new()
        {
            string path = Path.Combine(Application.streamingAssetsPath, relativePath.Replace('/', Path.DirectorySeparatorChar));
            if (!File.Exists(path))
            {
                throw new FileNotFoundException("Missing Unity data file: " + path);
            }
            T data = JsonUtility.FromJson<T>(File.ReadAllText(path));
            if (data == null)
            {
                throw new InvalidDataException("Could not read Unity data file: " + path);
            }
            return data;
        }
    }
}
