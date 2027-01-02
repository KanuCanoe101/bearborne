using System;
using System.Collections.Generic;

namespace Bearborne
{
    // Pure simulation for the linked-room slice. BearborneGame and the
    // self-test both step this same class. Room changes follow the browser
    // camera: switch the logical room at the doorway, fade out over the old
    // room, cut to the new room at full black, then fade in. Kanu keeps
    // moving during the fade, and is hidden while the view shows the old room.
    public class SliceSimulation
    {
        public const float StepDt = 1f / 120f;
        public const float WrongPowerHintSeconds = 1.8f;

        public readonly SettingsData Settings;
        public readonly SliceData Data;
        public readonly CharacterDef Kanu;
        public CharacterDef ActiveCharacter { get; private set; }
        private readonly Dictionary<string, CharacterDef> characters = new Dictionary<string, CharacterDef>();
        private readonly Dictionary<string, WeaponDef> weaponDefs = new Dictionary<string, WeaponDef>();
        public readonly AnimationBank Animations;
        public readonly Dictionary<string, RoomCfg> RoomById = new Dictionary<string, RoomCfg>();
        public readonly Dictionary<string, LevelGrid> GridById = new Dictionary<string, LevelGrid>();
        public readonly PlayerState Player;
        public readonly WeaponState Weapon;
        private readonly Dictionary<string, ShieldState> shieldBank = new Dictionary<string, ShieldState>();
        private string activeShieldId = "kanu";
        public ShieldState Shield
        {
            get
            {
                ShieldState state;
                if (activeShieldId != null && shieldBank.TryGetValue(activeShieldId, out state)) return state;
                if (shieldBank.TryGetValue("kanu", out state)) return state;
                return null;
            }
        }
        public readonly PickupState Pickup;
        public readonly List<PickupState> Pickups = new List<PickupState>();
        public readonly List<CheckpointState> Checkpoints = new List<CheckpointState>();
        public readonly List<BarrierState> Barriers = new List<BarrierState>();
        public readonly ExitState Exit;
        public readonly TargetState Target;
        public readonly EnemySystem EnemySystem;
        public readonly HazardSystem Hazards;
        public readonly GadgetSystem Gadgets;
        public readonly BossSystem Boss;
        // Test helper: turn enemies off to isolate stage-object checks.
        public bool EnemiesEnabled = true;
        public readonly string StartRoomId;
        public readonly float FadeDuration;
        private readonly List<TargetState> activeTargets = new List<TargetState>(1);
        private readonly List<Aabb> blockerScratch = new List<Aabb>();
        private readonly HashSet<string> collectedGems = new HashSet<string>();
        public readonly List<string> Sounds = new List<string>();
        private readonly Random dropRng = new Random(20270101);
        public Func<float> DropRandom;
        private int nextDropId = 1;
        public int BossDropSide;
        public int BossSupplyPhase = -1;
        public int BossWeaponPity;

        public float Time;
        public int Tick;

        // CurrentRoomId is the logical room. ViewRoomId is the room drawn now.
        public string CurrentRoomId { get; private set; }
        public string ViewRoomId { get; private set; }
        public bool FadeActive { get; private set; }
        public string FadePhase { get; private set; }
        public float FadeRemaining { get; private set; }
        public float FadeAlpha { get; private set; }
        public string FadeTargetRoomId { get; private set; }
        public int RoomChanges { get; private set; }
        public string LastTransitionFrom { get; private set; }
        public string LastTransitionTo { get; private set; }
        public string LastTransitionSide { get; private set; }
        public float CaptionTimer { get; private set; }
        public string CaptionName { get; private set; }

        public string ActiveCheckpointId { get; private set; }
        // World gems already held in the save before this stage started.
        public readonly int SavedGems;
        public int GemsCollected { get; private set; }
        public IEnumerable<string> CollectedGemIds { get { return collectedGems; } }
        public readonly List<string> VisitedRoomNames = new List<string>();
        public readonly HashSet<string> VisitedRoomIds = new HashSet<string>();
        public bool StageCleared { get; private set; }
        public bool GameOver { get; private set; }
        public float WrongPowerHintTimer { get; private set; }
        public float ExitHintTimer { get; private set; }
        public bool ExitOpen { get { return !Boss.HasRoom || Boss.Defeated; } }

        public RoomCfg CurrentRoom { get { return RoomById[CurrentRoomId]; } }
        public RoomCfg ViewRoom { get { return RoomById[ViewRoomId]; } }
        public LevelGrid Grid { get { return GridById[CurrentRoomId]; } }
        public LevelGrid ViewGrid { get { return GridById[ViewRoomId]; } }
        public int RoomCount { get { return RoomById.Count; } }

        public CheckpointState ActiveCheckpoint
        {
            get
            {
                if (string.IsNullOrEmpty(ActiveCheckpointId)) return null;
                for (int i = 0; i < Checkpoints.Count; i++)
                {
                    if (Checkpoints[i].Id == ActiveCheckpointId) return Checkpoints[i];
                }
                return null;
            }
        }

        public SliceSimulation(SettingsData settings, SliceData data, CharacterDef kanu,
            CharacterDef[] roster = null, WeaponDef[] weapons = null, int savedGems = 0)
        {
            Settings = settings;
            SavedGems = Math.Max(0, savedGems);
            DropRandom = () => (float)dropRng.NextDouble();
            Data = data;
            Kanu = kanu ?? new CharacterDef();
            ActiveCharacter = Kanu;
            if (!string.IsNullOrEmpty(Kanu.id)) characters[Kanu.id] = Kanu;
            if (roster != null)
            {
                foreach (CharacterDef def in roster)
                {
                    if (def != null && !string.IsNullOrEmpty(def.id)) characters[def.id] = def;
                }
            }
            if (weapons != null)
            {
                foreach (WeaponDef def in weapons)
                {
                    if (def != null && !string.IsNullOrEmpty(def.id)) weaponDefs[def.id] = def;
                }
            }
            Animations = new AnimationBank(data);

            if (data.rooms == null || data.rooms.Length == 0)
            {
                throw new ArgumentException("Slice needs at least one room.");
            }
            foreach (RoomCfg room in data.rooms)
            {
                if (room == null || string.IsNullOrEmpty(room.id))
                {
                    throw new ArgumentException("Room needs an id.");
                }
                if (RoomById.ContainsKey(room.id))
                {
                    throw new ArgumentException("Duplicate room id: " + room.id);
                }
                RoomById[room.id] = room;
            }

            StartRoomId = string.IsNullOrEmpty(data.startRoom) ? data.rooms[0].id : data.startRoom;
            if (!RoomById.ContainsKey(StartRoomId))
            {
                throw new ArgumentException("Start room is missing: " + StartRoomId);
            }
            CurrentRoomId = StartRoomId;
            ViewRoomId = StartRoomId;

            foreach (KeyValuePair<string, RoomCfg> pair in RoomById)
            {
                ValidateLinks(pair.Value);
                GridById[pair.Key] = new LevelGrid(pair.Value);
            }

            FadeDuration = Math.Max(0f, settings.room != null ? settings.room.fadeSeconds : 0.18f);

            SpawnDef spawn = data.spawn ?? new SpawnDef();
            Player = new PlayerState(settings, spawn, Animations, GridById[StartRoomId]);
            Player.SetCharacter(kanu.id);
            WeaponDef startWeapon = null;
            weaponDefs.TryGetValue(ActiveCharacter.weaponId ?? "", out startWeapon);
            Weapon = new WeaponState(settings, GridById[StartRoomId], ActiveCharacter.weaponId, startWeapon);
            EnsureShield(Kanu);
            foreach (CharacterDef rosterDef in characters.Values) EnsureShield(rosterDef);
            ApplyCharacter(ActiveCharacter, false);

            PickupDef[] pickupDefs = data.pickups ?? new PickupDef[0];
            foreach (PickupDef def in pickupDefs)
            {
                if (def == null) continue;
                PickupState state = new PickupState(def, settings.pickups);
                Pickups.Add(state);
                if (Pickup == null && (def.id == "pickup-weapon" || state.kind == "weapon"))
                {
                    Pickup = state;
                }
            }
            if (Pickup == null)
            {
                if (Pickups.Count > 0) Pickup = Pickups[0];
                else
                {
                    Pickup = new PickupState(new PickupDef(), settings.pickups);
                    Pickups.Add(Pickup);
                }
            }

            CheckpointDef[] checkpointDefs = data.checkpoints ?? new CheckpointDef[0];
            for (int i = 0; i < checkpointDefs.Length; i++)
            {
                if (checkpointDefs[i] != null) Checkpoints.Add(new CheckpointState(checkpointDefs[i], i, settings.stage));
            }

            BarrierDef[] barrierDefs = data.barriers ?? new BarrierDef[0];
            foreach (BarrierDef def in barrierDefs)
            {
                if (def != null) Barriers.Add(new BarrierState(def));
            }

            if (data.exit != null && data.exit.w > 0f && data.exit.h > 0f)
            {
                Exit = new ExitState(data.exit);
            }

            TargetDef targetDef = data.targets != null && data.targets.Length > 0 ? data.targets[0] : new TargetDef();
            Target = new TargetState(targetDef, settings.testTarget);
            EnemySystem = new EnemySystem(data, settings);
            EnemySystem.OnEnemyDefeated = OnEnemyDefeated;
            Hazards = new HazardSystem(data);
            Gadgets = new GadgetSystem(data);
            Boss = new BossSystem(data, settings);
            Reset();
        }

        private void ValidateLinks(RoomCfg room)
        {
            if (room.links == null) room.links = new RoomLinks();
            string[] destinations = { room.links.left, room.links.right, room.links.up, room.links.down };
            for (int i = 0; i < destinations.Length; i++)
            {
                string id = destinations[i];
                if (!string.IsNullOrEmpty(id) && !RoomById.ContainsKey(id))
                {
                    throw new ArgumentException("Room " + room.id + " links to unknown room: " + id);
                }
            }
        }

        private void RefreshActiveTargets()
        {
            activeTargets.Clear();
            if (CurrentRoomId == Target.roomId) activeTargets.Add(Target);
        }

        public bool HasCharacter(string id)
        {
            return !string.IsNullOrEmpty(id) && characters.ContainsKey(id);
        }

        public bool SelectCharacter(string id)
        {
            if (string.IsNullOrEmpty(id)) return false;
            if (ActiveCharacter != null && ActiveCharacter.id == id) return true;
            CharacterDef def;
            if (!characters.TryGetValue(id, out def)) return false;
            ApplyCharacter(def, true);
            return true;
        }

        private ShieldState EnsureShield(CharacterDef def)
        {
            if (def == null || string.IsNullOrEmpty(def.id)) return null;
            ShieldState state;
            if (shieldBank.TryGetValue(def.id, out state)) return state;
            state = new ShieldState(Settings.shield, def);
            shieldBank[def.id] = state;
            return state;
        }

        private void ApplyCharacter(CharacterDef def, bool announce)
        {
            if (def == null) return;
            ActiveCharacter = def;
            Player.SetCharacter(def.id);
            WeaponDef wd = null;
            if (!string.IsNullOrEmpty(def.weaponId)) weaponDefs.TryGetValue(def.weaponId, out wd);
            Weapon.SetWeapon(def.weaponId, wd);
            CharacterSounds sounds = def.sounds;
            Weapon.shootSound = sounds != null && !string.IsNullOrEmpty(sounds.shoot) ? sounds.shoot : "shootLightning";
            // Shield bank switch: each bear keeps a shield state, and switching
            // deactivates all shields and clears their queued events.
            foreach (ShieldState state in shieldBank.Values) state.Close();
            ShieldState next = EnsureShield(def);
            if (next != null)
            {
                next.SetCharacter(def, false);
                activeShieldId = def.id;
            }
            else
            {
                activeShieldId = "kanu";
            }
            Player.shielded = false;
            if (announce)
            {
                string switchId = sounds != null && !string.IsNullOrEmpty(sounds.switchSound) ? sounds.switchSound : "switchKanu";
                AddSound(switchId);
            }
        }

        public void Reset()
        {
            VisitedRoomNames.Clear();
            VisitedRoomIds.Clear();
            Time = 0f;
            Tick = 0;
            RoomChanges = 0;
            LastTransitionFrom = null;
            LastTransitionTo = null;
            LastTransitionSide = null;
            CurrentRoomId = StartRoomId;
            ViewRoomId = StartRoomId;
            FadeActive = false;
            FadePhase = null;
            FadeRemaining = 0f;
            FadeAlpha = 0f;
            FadeTargetRoomId = null;

            ActiveCheckpointId = null;
            GemsCollected = 0;
            collectedGems.Clear();
            StageCleared = false;
            GameOver = false;
            WrongPowerHintTimer = 0f;
            ExitHintTimer = 0f;

            ActiveCharacter = Kanu;
            foreach (ShieldState state in shieldBank.Values) state.Reset();
            activeShieldId = string.IsNullOrEmpty(Kanu.id) ? "kanu" : Kanu.id;
            ApplyCharacter(Kanu, false);
            Player.SetGrid(GridById[CurrentRoomId]);
            Player.Reset();
            Weapon.SetGrid(GridById[CurrentRoomId]);
            Weapon.Reset();
            Pickups.RemoveAll(p => p.transient);
            foreach (PickupState pickup in Pickups) pickup.Reset();
            ResetBossSupplyState();
            foreach (CheckpointState checkpoint in Checkpoints) checkpoint.Reset();
            foreach (BarrierState barrier in Barriers) barrier.Reset();
            Target.Reset();
            EnemySystem.Reset();
            Hazards.Reset();
            Gadgets.Reset();
            Boss.Reset();
            ShowCaption(CurrentRoom.name);
        }

        // Test helper: place Kanu in a room at a given feet height without
        // touching lives, checkpoints, pickups, or collected gems.
        public void Teleport(string roomId, float x, float feetY)
        {
            if (string.IsNullOrEmpty(roomId) || !RoomById.ContainsKey(roomId))
            {
                throw new ArgumentException("Unknown room: " + roomId);
            }
            RoomCfg room = RoomById[roomId];
            CurrentRoomId = roomId;
            ViewRoomId = roomId;
            FadeActive = false;
            FadePhase = null;
            FadeRemaining = 0f;
            FadeAlpha = 0f;
            FadeTargetRoomId = null;

            Player.SetGrid(GridById[roomId]);
            Player.x = x;
            Player.y = feetY - Player.standH;
            Player.vx = 0f;
            Player.vy = 0f;
            Player.w = Player.cfg.body.width;
            Player.h = Player.standH;
            Player.dropThroughTimer = 0f;
            Player.facing = 1;
            Player.onGround = false;
            Player.supportType = null;
            Player.onLadder = false;
            Player.ladderCol = 0;
            Player.ladderX = 0f;
            Player.coyote = 0f;
            Player.jumpBuffer = 0f;
            Player.jumpCutAvailable = false;
            Player.landTimer = 0f;
            Player.invincibleTimer = 0f;
            Player.hurtTimer = 0f;
            Player.hurtStunTimer = 0f;
            Player.envIce = false;
            Player.envSlow = 1f;
            Player.slowTimer = 0f;
            Player.slowFactor = 1f;
            Player.shootPoseTimer = 0f;
            Player.shootPoseSuffix = null;
            Player.rolling = false;
            Player.rollDir = 1;
            Player.rollTimer = 0f;
            Player.wallSliding = false;
            Player.wallSlideDir = 0;
            Player.wallCoyoteTimer = 0f;
            Player.wallCoyoteDir = 0;
            Player.wallJumpLock = 0f;
            Player.anim = "idle-front";
            Player.animTime = 0f;

            Weapon.SetGrid(GridById[roomId]);
            Weapon.ClearShotsForRoomChange();
            Weapon.charging = false;
            Weapon.chargeTime = 0f;
            Weapon.chargeLevel = 0;
            Shield.Reset();
            WrongPowerHintTimer = 0f;
            EnemySystem.Reset();
            Hazards.Reset();
            Gadgets.Reset();
            ShowCaption(room.name);
        }

        public void Step(InputState input)
        {
            if (input.resetPressed) Reset();
            if (StageCleared || GameOver) return;

            Boss.TryEnter(this, input);
            CollectBlockers(CurrentRoom, true);
            bool wasOnGround = Player.onGround;
            bool wasRolling = Player.rolling;
            bool wasWallSliding = Player.wallSliding;
            float healthBefore = Player.health;
            Shield.Update(StepDt, input, Player);
            DrainShieldEvents();
            Player.extraPlatforms = Gadgets.PlatformBoxesForRoom(CurrentRoomId);
            Hazards.ApplyEnvironment(Player, CurrentRoomId, StepDt);
            Player.Update(StepDt, input, blockerScratch);
            if (!wasRolling && Player.rolling) AddSound("roll");
            if (wasOnGround && !Player.onGround && Player.vy < 0f) AddSound("jump");
            if (!wasOnGround && Player.onGround) AddSound("land");
            if (!wasWallSliding && Player.wallSliding) AddSound("wallSlide");
            if (wasWallSliding && !Player.wallSliding && Player.vy < 0f) AddSound("wallJump");
            CheckRoomChange();

            // Falling into a floor gap costs a life and respawns at the
            // active checkpoint (or the stage start).
            float roomH = CurrentRoom.rows * CurrentRoom.tileSize;
            if (Player.y > roomH + 64f)
            {
                HandlePitFall();
                Time += StepDt;
                Tick++;
                return;
            }

            RefreshActiveTargets();
            Weapon.Update(StepDt, input, Player, activeTargets, EnemySystem.Enemies, CurrentRoomId);
            DrainEvents(Weapon.Events);
            CheckBarrierShots();
            Gadgets.Update(StepDt, Player, Weapon, Shield, CurrentRoomId);
            if (Boss.HasRoom) Boss.Update(StepDt, this);
            UpdateBossSupplyPhase();
            UpdatePickups();
            if (CurrentRoomId == Target.roomId) Target.Update(StepDt);
            if (EnemiesEnabled)
            {
                CollectBlockers(CurrentRoom, true);
                EnemySystem.Update(StepDt, CurrentRoomId, Player, Grid, blockerScratch, Shield);
                Player.shielded = Shield.active;
                DrainEvents(EnemySystem.Events);
                DrainShieldEvents();
                if (Player.health < healthBefore) AddSound("hurt");
                healthBefore = Player.health;
            }
            Hazards.Update(StepDt, Player, CurrentRoomId);
            if (Player.health < healthBefore) AddSound("hurt");
            healthBefore = Player.health;
            UpdateCheckpoints();
            UpdateExit();

            // Enemy contact or shots can empty Kanu's health: lose a life
            // and respawn at the active checkpoint, as in the browser.
            if (Player.health <= 0f)
            {
                HandlePitFall();
                Time += StepDt;
                Tick++;
                return;
            }

            AdvanceFade(StepDt);
            if (CaptionTimer > 0f) CaptionTimer = Math.Max(0f, CaptionTimer - StepDt);
            if (WrongPowerHintTimer > 0f) WrongPowerHintTimer = Math.Max(0f, WrongPowerHintTimer - StepDt);
            if (ExitHintTimer > 0f) ExitHintTimer = Math.Max(0f, ExitHintTimer - StepDt);
            foreach (CheckpointState checkpoint in Checkpoints)
            {
                if (checkpoint.FlashTimer > 0f) checkpoint.FlashTimer = Math.Max(0f, checkpoint.FlashTimer - StepDt);
            }
            foreach (BarrierState barrier in Barriers)
            {
                if (barrier.FlashTimer > 0f) barrier.FlashTimer = Math.Max(0f, barrier.FlashTimer - StepDt);
            }

            Time += StepDt;
            Tick++;
        }

        public Aabb BarrierBox(BarrierState barrier, RoomCfg inRoom)
        {
            RoomCfg owner = RoomById[barrier.RoomId];
            float ownerW = owner.cols * owner.tileSize;
            float ownerH = owner.rows * owner.tileSize;
            float roomW = inRoom.cols * inRoom.tileSize;
            float roomH = inRoom.rows * inRoom.tileSize;
            float ownerOriginX = owner.col * ownerW;
            float ownerOriginY = -owner.row * ownerH;
            float roomOriginX = inRoom.col * roomW;
            float roomOriginY = -inRoom.row * roomH;
            return new Aabb
            {
                x = ownerOriginX + barrier.X - roomOriginX,
                y = ownerOriginY + barrier.Y - roomOriginY,
                w = barrier.W,
                h = barrier.H
            };
        }

        private void CollectBlockers(RoomCfg room, bool blockingOnly)
        {
            blockerScratch.Clear();
            float roomW = room.cols * room.tileSize;
            float roomH = room.rows * room.tileSize;
            foreach (BarrierState barrier in Barriers)
            {
                if (blockingOnly && !barrier.Blocks) continue;
                Aabb box = BarrierBox(barrier, room);
                if (box.x + box.w <= -32f || box.x >= roomW + 32f ||
                    box.y + box.h <= -32f || box.y >= roomH + 32f) continue;
                blockerScratch.Add(box);
            }
            if (blockingOnly && Gadgets != null) Gadgets.AddBlockers(room.id, blockerScratch);
            if (blockingOnly && Boss.HasRoom) Boss.AddBlockers(room.id, blockerScratch);
        }

        private void CheckBarrierShots()
        {
            if (Weapon.shots.Count == 0 || Barriers.Count == 0) return;
            for (int i = Weapon.shots.Count - 1; i >= 0; i--)
            {
                Shot shot = Weapon.shots[i];
                bool blocked = false;
                for (int b = 0; b < Barriers.Count; b++)
                {
                    BarrierState barrier = Barriers[b];
                    if (!barrier.Blocks) continue;
                    Aabb box = BarrierBox(barrier, CurrentRoom);
                    if (!Aabb.Overlaps(shot.x, shot.y, shot.w, shot.h, box.x, box.y, box.w, box.h)) continue;
                    blocked = true;
                    break;
                }
                if (!blocked) continue;
                // Kanu's Spark Shot cannot open these barriers, so the barrier
                // stays closed and the browser wrong-power hint appears.
                WrongPowerHintTimer = WrongPowerHintSeconds;
                AddSound("wrongPower");
                Weapon.shots.RemoveAt(i);
            }
        }

        private void UpdatePickups()
        {
            for (int i = 0; i < Pickups.Count; i++)
            {
                PickupState pickup = Pickups[i];
                if (pickup.roomId != CurrentRoomId) continue;
                bool got = pickup.Update(Player, Weapon);
                if (got)
                {
                    if (pickup.kind == "gem") AddSound("gem");
                    else if (pickup.kind == "weapon") AddSound("pickupWeapon");
                    else if (pickup.kind == "life") AddSound("pickupLife");
                    else if (pickup.kind == "large")
                    {
                        AddSound("pickupHealth");
                        AddSound("pickupWeapon");
                    }
                    else AddSound("pickupHealth");
                }
                if (got && pickup.kind == "gem")
                {
                    if (!string.IsNullOrEmpty(pickup.gemId)) collectedGems.Add(pickup.gemId);
                    GemsCollected = collectedGems.Count;
                }
            }
        }

        private void OnEnemyDefeated(EnemyState enemy)
        {
            if (enemy == null) return;
            RollDrop(enemy.CenterX, enemy.Y + enemy.H, null);
        }

        // Place a chosen pickup kind below a point, on the first floor or
        // one-way platform. Used by random rolls and guaranteed boss drops.
        public PickupState PlaceDrop(string kind, float cx, float bottomY, string roomId)
        {
            PickupsCfg cfg = Settings.pickups;
            string rid = string.IsNullOrEmpty(roomId) ? CurrentRoomId : roomId;
            RoomCfg room;
            LevelGrid grid;
            if (cfg == null || !RoomById.TryGetValue(rid, out room) || !GridById.TryGetValue(rid, out grid)) return null;
            float w = kind == "large" ? cfg.largeWidth : cfg.width;
            float h = kind == "large" ? cfg.largeHeight : cfg.height;
            float T = grid.TileSize;
            float pixelWidth = room.cols * T;
            float clampedX = Math.Max(w / 2f + 2f, Math.Min(pixelWidth - w / 2f - 2f, cx));
            int col = Math.Max(0, Math.Min(grid.Cols - 1, (int)Math.Floor(clampedX / T)));
            int startRow = Math.Max(0, (int)Math.Floor((bottomY - 0.01f) / T));
            float feetY = float.NaN;
            for (int r = startRow; r < grid.Rows; r++)
            {
                char tile = grid.TileChar(col, r);
                if (tile == '#' || tile == '=')
                {
                    feetY = r * T;
                    break;
                }
            }
            if (float.IsNaN(feetY)) return null;
            float x = Math.Max(2f, Math.Min(pixelWidth - w - 2f, clampedX - w / 2f));
            PickupState drop = new PickupState("drop-" + (nextDropId++), rid, kind, string.Empty,
                x, feetY, w, h, true, cfg);
            Pickups.Add(drop);
            return drop;
        }

        public PickupState RollDrop(float cx, float bottomY, float? chanceOverride)
        {
            PickupsCfg cfg = Settings.pickups;
            if (cfg == null) return null;
            float dropChance = chanceOverride.HasValue ? chanceOverride.Value : cfg.dropChance;
            if (!(dropChance > 0f) || NextDropRandom() >= dropChance) return null;
            float largeChance = cfg.largeDropChance;
            string kind = NextDropRandom() < largeChance ? "large" : (NextDropRandom() < 0.5f ? "health" : "weapon");
            return PlaceDrop(kind, cx, bottomY, null);
        }

        private float NextDropRandom()
        {
            if (DropRandom != null) return DropRandom();
            return (float)dropRng.NextDouble();
        }

        public void ResetBossSupplyState()
        {
            BossSupplyPhase = -1;
            BossWeaponPity = 0;
            BossDropSide = 0;
        }

        private void UpdateBossSupplyPhase()
        {
            if (Boss == null || !Boss.HasRoom || Boss.Phase != "fight" || Boss.Defeated) return;
            if (BossSupplyPhase == Boss.PhaseIndex) return;
            BossSupplyPhase = Boss.PhaseIndex;
            BossWeaponPity = 0;
            DropBossSupply("large");
        }

        private PickupState DropBossSupply(string kind)
        {
            if (Boss == null || !Boss.HasRoom) return null;
            float inset = 56f;
            float cx = BossDropSide % 2 == 0
                ? Boss.Def.arenaLeft + inset
                : Boss.Def.arenaRight - inset;
            BossDropSide++;
            return PlaceDrop(kind, cx, Boss.Def.arenaFloorY, Boss.Def.arenaRoom);
        }

        public void HandleBossHitDrop()
        {
            if (Boss == null || !Boss.HasRoom) return;
            PickupsCfg cfg = Settings.pickups;
            if (cfg == null) return;
            PickupState drop = RollDrop(Boss.CenterX, Boss.Def.arenaFloorY, cfg.bossDropChance);
            if (drop != null && (drop.kind == "weapon" || drop.kind == "large"))
            {
                BossWeaponPity = 0;
                return;
            }
            BossWeaponPity++;
            int limit = Math.Max(1, cfg.bossPityHits);
            if (BossWeaponPity < limit) return;
            BossWeaponPity = 0;
            DropBossSupply("weapon");
        }

        private void UpdateCheckpoints()
        {
            Aabb body = Player.BodyBox();
            for (int i = 0; i < Checkpoints.Count; i++)
            {
                CheckpointState cp = Checkpoints[i];
                if (cp.RoomId != CurrentRoomId || cp.Active) continue;
                CheckpointState active = ActiveCheckpoint;
                if (active != null && cp.Index < active.Index) continue;
                if (!Aabb.Overlaps(body, cp.Trigger)) continue;

                foreach (CheckpointState other in Checkpoints) other.Active = false;
                cp.Activate(Settings.stage.checkpointFlashSeconds);
                ActiveCheckpointId = cp.Id;
                AddSound("checkpoint");
            }
        }

        private void UpdateExit()
        {
            if (Exit == null || CurrentRoomId != Exit.RoomId) return;
            if (!Aabb.Overlaps(Player.BodyBox(), Exit.Box)) return;
            if (!ExitOpen)
            {
                ExitHintTimer = Settings.stage.exitHintSeconds;
                return;
            }
            StageCleared = true;
            AddSound("stageClear");
            Player.vx = 0f;
            Player.vy = 0f;
        }

        private void HandlePitFall()
        {
            AddSound("loseLife");
            Player.lives = Math.Max(0, Player.lives - 1);
            if (Player.lives <= 0)
            {
                GameOver = true;
                Player.vx = 0f;
                Player.vy = 0f;
                return;
            }
            RespawnAtCheckpoint();
        }

        private void RespawnAtCheckpoint()
        {
            CheckpointState cp = ActiveCheckpoint;
            string roomId = cp != null ? cp.RoomId : StartRoomId;
            RoomCfg room = RoomById[roomId];
            float px = cp != null ? cp.RespawnX : (Data.spawn ?? new SpawnDef()).x;
            float py = cp != null ? cp.FeetY - Player.standH : (Data.spawn ?? new SpawnDef()).y;

            CurrentRoomId = roomId;
            ViewRoomId = roomId;
            FadeActive = false;
            FadePhase = null;
            FadeRemaining = 0f;
            FadeAlpha = 0f;
            FadeTargetRoomId = null;

            Player.SetGrid(GridById[roomId]);
            Player.ReviveAt(px, py, 1, Settings.lives.respawnInvincibleSeconds);
            Weapon.SetGrid(GridById[roomId]);
            Weapon.Reset();
            foreach (ShieldState state in shieldBank.Values) state.Reset();
            Player.extraPlatforms = null;
            Target.Reset();
            EnemySystem.Reset();
            Hazards.Reset();
            Gadgets.Reset();

            // Stage pickups come back on respawn, but collected gems stay taken
            // and transient enemy drops are removed.
            Pickups.RemoveAll(p => p.transient);
            foreach (PickupState pickup in Pickups) pickup.Reset();
            ResetBossSupplyState();
            foreach (string gemId in collectedGems)
            {
                foreach (PickupState pickup in Pickups)
                {
                    if (pickup.kind == "gem" && pickup.gemId == gemId) pickup.active = false;
                }
            }
            foreach (BarrierState barrier in Barriers) barrier.Reset();
            foreach (CheckpointState checkpoint in Checkpoints) checkpoint.FlashTimer = 0f;
            WrongPowerHintTimer = 0f;
            ExitHintTimer = 0f;
            Boss.AbortFight();
            ShowCaption(room.name);
        }

        private static string LinkFor(RoomCfg room, string side)
        {
            if (room.links == null) return null;
            switch (side)
            {
                case "left": return room.links.left;
                case "right": return room.links.right;
                case "up": return room.links.up;
                case "down": return room.links.down;
                default: return null;
            }
        }

        private void CheckRoomChange()
        {
            RoomCfg room = CurrentRoom;
            float roomW = room.cols * room.tileSize;
            float roomH = room.rows * room.tileSize;

            string side = null;
            if (Player.x + Player.w <= 0f) side = "left";
            else if (Player.x >= roomW) side = "right";
            else if (Player.y + Player.h <= 0f) side = "up";
            else if (Player.y >= roomH) side = "down";
            if (side == null) return;

            string targetId = LinkFor(room, side);
            if (!string.IsNullOrEmpty(targetId) && RoomById.ContainsKey(targetId))
            {
                if (side == "left")
                {
                    Player.x = roomW - Player.w;
                    Player.y = Clamp(Player.y, 0f, roomH - Player.h);
                }
                else if (side == "right")
                {
                    Player.x = 0f;
                    Player.y = Clamp(Player.y, 0f, roomH - Player.h);
                }
                else if (side == "up")
                {
                    Player.y = roomH - Player.h;
                    Player.x = Clamp(Player.x, 0f, roomW - Player.w);
                }
                else
                {
                    Player.y = 0f;
                    Player.x = Clamp(Player.x, 0f, roomW - Player.w);
                }

                string fromId = CurrentRoomId;
                CurrentRoomId = targetId;
                Player.SetGrid(GridById[targetId]);
                Weapon.SetGrid(GridById[targetId]);
                Weapon.ClearShotsForRoomChange();
                EnemySystem.Reset();

                RoomChanges++;
                LastTransitionFrom = fromId;
                LastTransitionTo = targetId;
                LastTransitionSide = side;
                BeginFade(targetId);
                ShowCaption(RoomById[targetId].name);
                return;
            }

            // No link on this edge: keep Kanu inside the room.
            if (side == "left")
            {
                Player.x = 0f;
                if (Player.vx < 0f) Player.vx = 0f;
            }
            else if (side == "right")
            {
                Player.x = roomW - Player.w;
                if (Player.vx > 0f) Player.vx = 0f;
            }
            else if (side == "up")
            {
                Player.y = 0f;
                if (Player.vy < 0f) Player.vy = 0f;
            }
        }

        private void BeginFade(string targetId)
        {
            if (FadeDuration <= 0f)
            {
                ViewRoomId = targetId;
                FadeActive = false;
                FadePhase = null;
                FadeRemaining = 0f;
                FadeAlpha = 0f;
                FadeTargetRoomId = null;
                return;
            }
            FadeActive = true;
            FadePhase = "out";
            FadeRemaining = FadeDuration * 0.5f;
            FadeAlpha = 0f;
            FadeTargetRoomId = targetId;
        }

        private void AdvanceFade(float dt)
        {
            if (!FadeActive) return;
            float half = FadeDuration * 0.5f;
            if (half <= 0f)
            {
                ViewRoomId = string.IsNullOrEmpty(FadeTargetRoomId) ? CurrentRoomId : FadeTargetRoomId;
                FadeActive = false;
                FadePhase = null;
                FadeRemaining = 0f;
                FadeAlpha = 0f;
                FadeTargetRoomId = null;
                return;
            }

            if (FadePhase == "out")
            {
                FadeRemaining -= dt;
                if (FadeRemaining <= 1e-9f)
                {
                    string target = FadeTargetRoomId;
                    if (string.IsNullOrEmpty(target) || !GridById.ContainsKey(target))
                    {
                        FadeActive = false;
                        FadePhase = null;
                        FadeRemaining = 0f;
                        FadeAlpha = 0f;
                        FadeTargetRoomId = null;
                        return;
                    }
                    ViewRoomId = target;
                    FadePhase = "in";
                    FadeRemaining = half;
                    FadeAlpha = 1f;
                }
                else
                {
                    FadeAlpha = Clamp01(1f - FadeRemaining / half);
                }
                return;
            }

            FadeRemaining -= dt;
            if (FadeRemaining <= 1e-9f)
            {
                FadeActive = false;
                FadePhase = null;
                FadeRemaining = 0f;
                FadeAlpha = 0f;
                FadeTargetRoomId = null;
            }
            else
            {
                FadeAlpha = Clamp01(FadeRemaining / half);
            }
        }

        private void ShowCaption(string roomName)
        {
            CaptionName = roomName ?? string.Empty;
            CaptionTimer = 2.4f;
            if (!string.IsNullOrEmpty(CaptionName) && !VisitedRoomNames.Contains(CaptionName)) VisitedRoomNames.Add(CaptionName);
            if (!string.IsNullOrEmpty(CurrentRoomId)) VisitedRoomIds.Add(CurrentRoomId);
        }

        private static float Clamp(float value, float min, float max)
        {
            return value < min ? min : (value > max ? max : value);
        }

        private static float Clamp01(float value)
        {
            return value < 0f ? 0f : (value > 1f ? 1f : value);
        }

        private void AddSound(string id)
        {
            if (string.IsNullOrEmpty(id) || Sounds.Count >= 4096) return;
            Sounds.Add(id);
        }

        private void DrainEvents(List<string> events)
        {
            for (int i = 0; i < events.Count; i++) AddSound(events[i]);
            events.Clear();
        }

        private void DrainShieldEvents()
        {
            CharacterSounds cs = ActiveCharacter != null ? ActiveCharacter.sounds : null;
            for (int i = 0; i < Shield.Events.Count; i++)
            {
                switch (Shield.Events[i])
                {
                    case "on": AddSound(PickSound(cs, cs != null ? cs.shieldOn : null, "shieldOnLightning")); break;
                    case "off": AddSound(PickSound(cs, cs != null ? cs.shieldOff : null, "shieldOff")); break;
                    case "block": AddSound(PickSound(cs, cs != null ? cs.shieldBlock : null, "shieldBlockLightning")); break;
                    case "break": AddSound(PickSound(cs, cs != null ? cs.shieldBreak : null, "shieldBreakLightning")); break;
                    case "ready": AddSound(PickSound(cs, cs != null ? cs.shieldReady : null, "shieldReady")); break;
                    case "touch": AddSound(PickSound(cs, cs != null ? cs.shieldTouch : null, "shieldTouchLightning")); break;
                }
            }
            Shield.Events.Clear();
        }

        private static string PickSound(CharacterSounds sounds, string value, string fallback)
        {
            return !string.IsNullOrEmpty(value) ? value : fallback;
        }
    }
}
