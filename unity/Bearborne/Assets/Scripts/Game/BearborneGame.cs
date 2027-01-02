using System;
using System.Collections.Generic;
using System.IO;
using UnityEngine;

namespace Bearborne
{
    // Scene entry point. It runs the full menu flow, save files, options,
    // sister switching, World 1-3 and the final Rift Warden stage at 120 Hz,
    // and uploads the 480x272 pixel buffer to a Unity sprite.
    public partial class BearborneGame : MonoBehaviour
    {
        public const float StepDt = SliceSimulation.StepDt;

        private enum UiMode
        {
            Title, Intro, Files, WorldSelect, StageList, Options, HowTo,
            Playing, Paused, Sisters, Controls, GameOver, StageClear, Ending, Credits
        }

        private SettingsData settings;
        private SliceData[] levels = new SliceData[13];
        private SliceData slice;
        private CharactersFile characterData;
        private WeaponsFile weaponData;
        private WorldsFile worldData;
        private CharacterDef[] roster = new CharacterDef[0];
        private WeaponDef[] weapons = new WeaponDef[0];
        private CharacterDef kanu;
        private SliceSimulation sim;
        private SliceRenderer renderer;
        private ArtBank art;
        private AudioBank audio;
        private SaveSystem saves;
        private PixelCanvas canvas;
        private Texture2D displayTexture;
        private Sprite displaySprite;
        private Camera displayCamera;

        private UiMode mode = UiMode.Title;
        private int currentLevelIndex;
        private int worldSelection;
        private int stageSelection;
        private int fileSelection;
        private int optionSelection;
        private int pauseSelection;
        private int sisterSelection;
        private int introSlide;
        private int endingSlide;
        private int howtoPage;
        private string pauseMessage;
        private string stageSelectMessage = "";
        private float stageSelectMessageTimer;
        private bool filesSaveMode;
        private bool filesReturnWorldSelect;
        private string filesMessage = "";
        private int filesNoteKind;
        private int filesPendingOverwrite = -1;
        private string titleMessage = "";
        private float titleMessageTimer;
        private int titleNoteKind = 1;
        private float displayScale = 1f;
        private int lastDisplayWidth;
        private int lastDisplayHeight;
        private string lastDisplaySetting;
        private DisplayFitResult lastDisplayFit;
        private bool optionsFromWorldSelect;
        private bool showHitboxes;
        private float creditsScroll;
        private bool filesForNew;
        private bool saveEnabled;
        private bool previewUnlockAll;
        private string lastMusic;

        private float accumulator;
        private bool jumpLatch;
        private bool shootLatch;
        private bool rollLatch;
        private bool shieldLatch;
        private bool resetLatch;
        private bool upLatch;
        private bool pauseLatch;
        private bool switchLatch;
        private bool optionsLatch;
        private bool hitboxLatch;
        private bool prevStickLeft;
        private bool prevStickRight;
        private bool prevStickUp;
        private bool prevStickDown;

        private bool selfTest;
        private string selfTestPath;
        private string screenshotDir;
        private string verifyDisplayPath;
        private bool verifyResize;
        private int verifyFrames;
        private int verifyQuitAtFrame = -1;
        private int startStage;
        private bool startPaused;
        private bool startControls;
        private bool startStageSelect;
        private bool startBoss;
        private bool startOptions;
        private bool startHowTo;
        private bool startFiles;
        private bool startSisters;
        private string loadError;

        private static readonly string[] LevelIds =
        {
            "w1-1", "w1-2", "w1-3", "w1-4",
            "w2-1", "w2-2", "w2-3", "w2-4",
            "w3-1", "w3-2", "w3-3", "w3-4",
            "w4-final"
        };

        private static readonly string[][] IntroSlides =
        {
            new[]
            {
                "THE SISTERS ARE SEALED", "sisters",
                "THREE SISTER BEARS - LUMI, CINDER, AND POSEY -",
                "ARE TRAPPED IN THEIR OWN WORLDS.",
                "EACH WORLD HAS TURNED AGAINST ITS BEAR."
            },
            new[]
            {
                "KANU TAKES THE CALL", "kanu",
                "KANU, THE LIGHTNING BEAR, SETS OUT TO FREE THEM.",
                "BEAT THE BOSS AT THE END OF EACH WORLD",
                "TO FREE ITS SISTER AND GAIN HER POWER."
            },
            new[]
            {
                "GEMS AND THE FINAL BOSS", "gems",
                "EACH WORLD HIDES ONE RAINBOW GEM.",
                "FREE ALL THREE SISTERS TO OPEN THE FINAL PATH.",
                "ALL THREE GEMS MAKE THE FINAL BOSS EASIER."
            }
        };

        private static readonly string[][] EndingSlides =
        {
            new[]
            {
                "THE RIFT CLOSES", "heroes",
                "THE RIFT WARDEN FALLS.",
                "THE THREE WORLDS FALL QUIET AT LAST."
            },
            new[]
            {
                "THE SISTERS ARE FREE", "sisters",
                "LUMI, CINDER, AND POSEY STAND TOGETHER AGAIN.",
                "THEIR POWERS LIGHT THE ROAD HOME."
            },
            new[]
            {
                "THE RAINBOW GEMS SHINE", "gems",
                "EVERY WORLD IS AT PEACE.",
                "KANU AND HIS SISTERS WATCH THE DAWN AND GO OFF TO",
                "FIND THE REST OF THE FAMILY TOGETHER. THANK YOU FOR PLAYING."
            }
        };

        private static readonly string[][] HowToPages =
        {
            new[]
            {
                "CONTROLS",
                "MOVE: WASD OR D-PAD. JUMP: SPACE OR A.",
                "DROP THROUGH: S + SPACE. CLIMB: W OR S.",
                "SHOOT: J OR X. HOLD TO CHARGE, THEN RELEASE.",
                "SHOOT UP: W + J OR D-PAD UP + X.",
                "ROLL: K OR B. ROLL UNDER LOW GAPS.",
                "SHIELD: L OR Y. IT BLOCKS ENEMY SHOTS.",
                "PAUSE AND SWITCH BEAR: I OR START. OPTIONS: O OR BACK."
            },
            new[]
            {
                "BEARS AND POWERS",
                "KANU: LIGHTNING. CINDER: FIRE. LUMI: ICE. POSEY: PLANTS.",
                "A BARRIER OPENS WITH ITS MATCHING POWER.",
                "USE A POWER SHOT OR TOUCH IT WITH THAT SHIELD.",
                "WRONG POWER? A HINT TELLS YOU WHICH POWER TO USE.",
                "BEAT A WORLD BOSS TO FREE ITS SISTER BEAR.",
                "FREE ALL THREE SISTERS TO OPEN THE FINAL BOSS.",
                "ALL THREE RAINBOW GEMS WEAKEN THE RIFT WARDEN."
            },
            new[]
            {
                "ROOMS AND TIPS",
                "ONE SCREEN IS ONE ROOM. WALK TO AN EDGE TO GO ON.",
                "PRESS W AT THE STONE DOOR TO ENTER A BOSS ROOM.",
                "CHECKPOINTS SAVE THE ROOM YOU STAND IN.",
                "EACH WORLD HIDES ONE RAINBOW GEM IN A SECRET ROOM.",
                "THE PAUSE SCREEN SHOWS ROOMS YOU HAVE VISITED.",
                "THE MAZE MAP OPTION TURNS ROOM NAMES ON OR OFF.",
                "SHOTS USE WEAPON ENERGY. SHIELDS REFILL IN 4 SECONDS."
            }
        };

        private static readonly CreditLineView[] CreditViews =
        {
            new CreditLineView { style = "title", text = "BEARBORNE" },
            new CreditLineView { style = "line", text = "LIGHTNING QUEST" },
            new CreditLineView { style = "line", text = "CREATED BY KANU CANOE" },
            new CreditLineView { style = "line", text = "DIRECTED BY KANU CANOE" },
            new CreditLineView { style = "gap", text = "" },
            new CreditLineView { style = "head", text = "GAME DESIGN AND CODE" },
            new CreditLineView { style = "line", text = "THE BEARBORNE PROJECT" },
            new CreditLineView { style = "gap", text = "" },
            new CreditLineView { style = "head", text = "CHARACTER SPRITES AND ANIMATIONS" },
            new CreditLineView { style = "line", text = "CREATING A MAGICAL BEAR FAMILY" },
            new CreditLineView { style = "line", text = "KANU - CINDER - LUMI - POSEY" },
            new CreditLineView { style = "gap", text = "" },
            new CreditLineView { style = "head", text = "POWER WEAPONS AND SHIELDS" },
            new CreditLineView { style = "line", text = "SPARK SHOT - FROST CRYSTAL" },
            new CreditLineView { style = "line", text = "EMBER BURST - SEED BURST" },
            new CreditLineView { style = "gap", text = "" },
            new CreditLineView { style = "head", text = "MUSIC AND SOUND" },
            new CreditLineView { style = "line", text = "ORIGINAL PLACEHOLDER CHIPTUNE" },
            new CreditLineView { style = "gap", text = "" },
            new CreditLineView { style = "head", text = "SPECIAL THANKS" },
            new CreditLineView { style = "line", text = "EVERY PLAYER WHO TESTED EACH STEP" },
            new CreditLineView { style = "gap", text = "" },
            new CreditLineView { style = "title", text = "THANK YOU" }
        };

        private void Awake()
        {
            ParseArgs();

            if (!selfTest)
            {
                Screen.SetResolution(960, 544, FullScreenMode.Windowed);
                Application.runInBackground = true;
            }

            if (!string.IsNullOrEmpty(verifyDisplayPath))
            {
                try
                {
                    if (File.Exists(verifyDisplayPath)) File.Delete(verifyDisplayPath);
                }
                catch (Exception)
                {
                    // A stale screenshot is not fatal; capture will overwrite it.
                }
            }

            try
            {
                settings = ConfigLoader.LoadJson<SettingsData>("data/settings.json");
                characterData = ConfigLoader.LoadJson<CharactersFile>("data/characters.json");
                weaponData = ConfigLoader.LoadJson<WeaponsFile>("data/weapons.json");
                worldData = ConfigLoader.LoadJson<WorldsFile>("data/worlds.json");

                for (int i = 0; i < LevelIds.Length; i++)
                {
                    levels[i] = ConfigLoader.LoadJson<SliceData>("data/levels/" + LevelIds[i] + ".json");
                }
                slice = levels[0];
                if (characterData.characters == null || characterData.characters.kanu == null)
                {
                    throw new InvalidDataException("Kanu is missing from data/characters.json.");
                }
                kanu = characterData.characters.kanu;
                BuildRoster();

                sim = new SliceSimulation(settings, slice, kanu, roster, weapons);
                art = new ArtBank();
                string[] order = CharacterOrder();
                foreach (string id in order)
                {
                    if (GetCharacter(id) != null)
                    {
                        art.LoadCharacter(id, slice.animations, settings.sprite.cell, id == "kanu");
                    }
                }
                art.UseCharacter("kanu");
                renderer = new SliceRenderer(settings, slice, kanu, sim.Animations, art);
                canvas = new PixelCanvas(settings.screen.width, settings.screen.height);
                SetupDisplay();

                if (!selfTest)
                {
                    if (playtestMode && !playtestContinue && !string.IsNullOrEmpty(playtestRoot))
                    {
                        try
                        {
                            string cleanSaves = Path.Combine(playtestRoot, "saves");
                            if (Directory.Exists(cleanSaves)) Directory.Delete(cleanSaves, true);
                        }
                        catch (Exception) { /* A fresh save dir is best effort. */ }
                    }
                    saves = CreateSaveSystem();
                    audio = new AudioBank(settings);
                    audio.Load();
                    audio.ApplyVolumes(saves.Options.musicVolume, saves.Options.sfxVolume);
                    ApplyOptions();
                    Debug.Log("AUDIO loaded sfx clips: " + audio.LoadedSfx + " music clips: " + audio.LoadedMusic);
                }

                if (!selfTest && startStage > 0 && startStage <= levels.Length)
                {
                    LoadLevel(startStage - 1, false);
                    previewUnlockAll = true;
                    if (startBoss)
                    {
                        if (sim.Boss.HasRoom)
                        {
                            sim.Teleport(sim.Boss.Def.entryRoom, sim.Boss.Def.entryDoorX - 8f, 224f);
                            sim.Step(new InputState { upPressed = true });
                            for (int i = 0; i < 360; i++) sim.Step(new InputState());
                        }
                    }
                    if (startPaused) { mode = UiMode.Paused; pauseSelection = 0; pauseMessage = null; sisterSelection = PauseIndexForActive(); }
                    else if (startControls) mode = UiMode.Controls;
                }
                else if (!selfTest && startBoss)
                {
                    LoadLevel(levels.Length - 1, false);
                    previewUnlockAll = true;
                    if (sim.Boss.HasRoom)
                    {
                        sim.Teleport(sim.Boss.Def.entryRoom, sim.Boss.Def.entryDoorX - 8f, 224f);
                        sim.Step(new InputState { upPressed = true });
                        for (int i = 0; i < 360; i++) sim.Step(new InputState());
                    }
                    if (startPaused) { mode = UiMode.Paused; pauseSelection = 0; pauseMessage = null; sisterSelection = PauseIndexForActive(); }
                }
                else if (!selfTest && startStageSelect)
                {
                    mode = UiMode.WorldSelect;
                    worldSelection = 0;
                    saveEnabled = false;
                }
                else if (!selfTest && startOptions)
                {
                    mode = UiMode.Options;
                    optionSelection = 0;
                    saveEnabled = false;
                }
                else if (!selfTest && startHowTo)
                {
                    mode = UiMode.HowTo;
                    howtoPage = 0;
                    saveEnabled = false;
                }
                else if (!selfTest && startFiles)
                {
                    mode = UiMode.Files;
                    filesForNew = false;
                    fileSelection = 0;
                    saveEnabled = false;
                }
                else if (!selfTest && startSisters)
                {
                    LoadLevel(0, false);
                    previewUnlockAll = true;
                    mode = UiMode.Sisters;
                    sisterSelection = 0;
                    pauseMessage = null;
                }
                else if (!selfTest && (startPaused || startControls))
                {
                    LoadLevel(0, false);
                    mode = startPaused ? UiMode.Paused : UiMode.Controls;
                    pauseSelection = 0;
                    pauseMessage = null;
                    sisterSelection = PauseIndexForActive();
                }
                else if (!selfTest)
                {
                    saveEnabled = true;
                    mode = UiMode.Title;
                    worldSelection = 0;
                    if (saves != null && !saves.HasAnySave()) stageSelection = 1;
                }

                UpdateMusic();
                RenderNow();
            }
            catch (Exception ex)
            {
                loadError = ex.ToString();
                Debug.LogException(ex);
            }
        }

        private SaveSystem CreateSaveSystem()
        {
            string root = playtestMode && !string.IsNullOrEmpty(playtestRoot)
                ? Path.Combine(playtestRoot, "saves")
                : Path.Combine(Application.persistentDataPath, "bearborne-saves");
            List<string> gems = new List<string> { "w1", "w2", "w3" };
            if (worldData != null && worldData.finalBoss != null && !string.IsNullOrEmpty(worldData.finalBoss.gemId))
            {
                gems.Add(worldData.finalBoss.gemId);
            }
            List<string> sisters = new List<string>();
            Dictionary<string, string> bossSisters = new Dictionary<string, string>();
            if (worldData != null && worldData.worlds != null)
            {
                foreach (WorldDef w in worldData.worlds)
                {
                    if (w == null) continue;
                    if (!string.IsNullOrEmpty(w.sister)) sisters.Add(w.sister);
                    if (!string.IsNullOrEmpty(w.bossId) && !string.IsNullOrEmpty(w.sister)) bossSisters[w.bossId] = w.sister;
                }
            }
            if (sisters.Count == 0) sisters.AddRange(new[] { "cinder", "lumi", "posey" });
            return new SaveSystem(root, settings, gems, sisters, bossSisters);
        }

        private void BuildRoster()
        {
            string[] order = CharacterOrder();
            List<CharacterDef> list = new List<CharacterDef>();
            List<WeaponDef> wlist = new List<WeaponDef>();
            foreach (string id in order)
            {
                CharacterDef def = GetCharacter(id);
                if (def != null) list.Add(def);
            }
            if (weaponData != null && weaponData.weapons != null)
            {
                foreach (WeaponDef w in weaponData.weapons)
                {
                    if (w != null) wlist.Add(w);
                }
            }
            roster = list.ToArray();
            weapons = wlist.ToArray();
        }

        private string[] CharacterOrder()
        {
            if (characterData != null && characterData.order != null && characterData.order.Length > 0)
            {
                return characterData.order;
            }
            return new[] { "kanu", "cinder", "lumi", "posey" };
        }

        private CharacterDef GetCharacter(string id)
        {
            if (characterData == null || characterData.characters == null) return null;
            switch (id)
            {
                case "kanu": return characterData.characters.kanu;
                case "cinder": return characterData.characters.cinder;
                case "lumi": return characterData.characters.lumi;
                case "posey": return characterData.characters.posey;
                default: return null;
            }
        }

        private int FindLevelIndex(string id)
        {
            for (int i = 0; i < LevelIds.Length; i++)
            {
                if (LevelIds[i] == id) return i;
            }
            return -1;
        }

        private void ParseArgs()
        {
            string[] args = Environment.GetCommandLineArgs();
            for (int i = 0; i < args.Length; i++)
            {
                string arg = args[i] ?? string.Empty;
                if (arg == "-selfTest")
                {
                    selfTest = true;
                    if (i + 1 < args.Length && !args[i + 1].StartsWith("-")) selfTestPath = args[++i];
                }
                else if (arg == "-screenshotDir" && i + 1 < args.Length)
                {
                    screenshotDir = args[++i];
                }
                else if (arg == "-verifyDisplay" && i + 1 < args.Length)
                {
                    verifyDisplayPath = args[++i];
                }
                else if (arg == "-verifyResize")
                {
                    verifyResize = true;
                }
                else if (arg == "-stage" && i + 1 < args.Length)
                {
                    int.TryParse(args[++i], out startStage);
                }
                else if (arg == "-startPaused")
                {
                    startPaused = true;
                }
                else if (arg == "-startControls")
                {
                    startControls = true;
                }
                else if (arg == "-startStageSelect")
                {
                    startStageSelect = true;
                }
                else if (arg == "-startBoss")
                {
                    startBoss = true;
                }
                else if (arg == "-startOptions")
                {
                    startOptions = true;
                }
                else if (arg == "-startHowTo")
                {
                    startHowTo = true;
                }
                else if (arg == "-startFiles")
                {
                    startFiles = true;
                }
                else if (arg == "-startSisters")
                {
                    startSisters = true;
                }
                else if (arg == "-playtest" && i + 1 < args.Length)
                {
                    playtestMode = true;
                    playtestRoot = args[++i];
                }
                else if (arg == "-continue")
                {
                    playtestContinue = true;
                }
            }
        }

        private void SetupDisplay()
        {
            int w = settings.screen.width;
            int h = settings.screen.height;

            displayTexture = new Texture2D(w, h, TextureFormat.RGBA32, false);
            displayTexture.filterMode = FilterMode.Point;
            displayTexture.wrapMode = TextureWrapMode.Clamp;
            displaySprite = Sprite.Create(displayTexture, new Rect(0f, 0f, w, h), new Vector2(0f, 0f), 1f, 0, SpriteMeshType.FullRect);
            displaySprite.name = "Bearborne Pixel Screen";

            GameObject displayGo = new GameObject("Pixel Display");
            SpriteRenderer spriteRenderer = displayGo.AddComponent<SpriteRenderer>();
            spriteRenderer.sprite = displaySprite;
            spriteRenderer.sortingOrder = 0;
            displayGo.transform.position = Vector3.zero;

            GameObject cameraGo = new GameObject("Main Camera");
            cameraGo.tag = "MainCamera";
            displayCamera = cameraGo.AddComponent<Camera>();
            displayCamera.orthographic = true;
            displayCamera.orthographicSize = h / 2f;
            displayCamera.transform.position = new Vector3(w / 2f, h / 2f, -10f);
            displayCamera.transform.rotation = Quaternion.identity;
            displayCamera.clearFlags = CameraClearFlags.SolidColor;
            displayCamera.backgroundColor = Color.black;
            displayCamera.nearClipPlane = 0.1f;
            displayCamera.farClipPlane = 100f;
            displayCamera.allowHDR = false;
            displayCamera.allowMSAA = false;
            cameraGo.AddComponent<AudioListener>();
            ApplyDisplayFit();
        }

        private string DesiredPixelScale()
        {
            if (saves != null && saves.Options != null) return saves.Options.pixelScale;
            return "auto";
        }

        private void ApplyDisplayFit()
        {
            if (displayCamera == null || settings == null || settings.screen == null) return;
            int availW = Screen.width;
            int availH = Screen.height;
            if (availW <= 0 || availH <= 0) return;
            string fixedScale = DesiredPixelScale();
            lastDisplayFit = DisplayFit.Compute(settings.screen.width, settings.screen.height, availW, availH, fixedScale);
            ApplyDisplayFitResult(availH, lastDisplayFit);
            lastDisplayWidth = availW;
            lastDisplayHeight = availH;
            lastDisplaySetting = fixedScale;
            displayScale = lastDisplayFit.scale;
        }

        // Same camera math with an explicit viewport size, used by window-resize tests.
        private void ApplyDisplayFitForSize(int availW, int availH, string fixedScale)
        {
            if (displayCamera == null || settings == null || settings.screen == null) return;
            lastDisplayFit = DisplayFit.Compute(settings.screen.width, settings.screen.height, availW, availH, fixedScale);
            ApplyDisplayFitResult(availH, lastDisplayFit);
            displayScale = lastDisplayFit.scale;
        }

        private void ApplyDisplayFitResult(int availH, DisplayFitResult fit)
        {
            if (displayCamera == null || settings == null || settings.screen == null) return;
            displayCamera.orthographicSize = availH / (2f * Mathf.Max(0.01f, fit.scale));
            displayCamera.transform.position = new Vector3(settings.screen.width / 2f, settings.screen.height / 2f, -10f);
        }

        private void UpdateDisplayFitIfNeeded()
        {
            if (displayCamera == null) return;
            if (Screen.width != lastDisplayWidth || Screen.height != lastDisplayHeight ||
                DesiredPixelScale() != lastDisplaySetting)
            {
                ApplyDisplayFit();
            }
        }

        private void Start()
        {
            if (!string.IsNullOrEmpty(loadError))
            {
                Debug.LogError("Bearborne failed to load: " + loadError);
                if (playtestMode) PlaytestWriteLoadError(loadError);
                if (selfTest && !string.IsNullOrEmpty(selfTestPath))
                {
                    try
                    {
                        string dir = Path.GetDirectoryName(selfTestPath);
                        if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
                        File.WriteAllText(selfTestPath, "{\n  \"passed\": false,\n  \"summary\": \"load error\"\n}\n");
                    }
                    catch (Exception)
                    {
                        // The log already has the load error.
                    }
                }
                Application.Quit(2);
                return;
            }

            if (selfTest)
            {
                int code = SelfTest.Run(sim, renderer, canvas, settings, kanu, selfTestPath, screenshotDir);
                Application.Quit(code);
            }
            else if (playtestMode)
            {
                int code = PlaytestRun();
                Application.Quit(code);
            }
        }

        private void Update()
        {
            if (selfTest || playtestMode || !string.IsNullOrEmpty(loadError)) return;

            float dt = Mathf.Min(Time.unscaledDeltaTime, 0.1f);
            AdvanceCredits(dt);
            if (stageSelectMessageTimer > 0f)
            {
                stageSelectMessageTimer -= dt;
                if (stageSelectMessageTimer <= 0f) stageSelectMessage = "";
            }
            if (titleMessageTimer > 0f)
            {
                titleMessageTimer -= dt;
                if (titleMessageTimer <= 0f) titleMessage = "";
            }
            HandleNormalFrame();
            UpdateMusic();
            if (audio != null) audio.Update(dt);
            UpdateDisplayFitIfNeeded();
            HandleVerifyDisplay();
        }

        private void AdvanceCredits(float dt)
        {
            if (mode != UiMode.Credits) return;
            float speed = settings.flow != null ? settings.flow.creditsSpeed : 14f;
            float boost = 1f;
            if (!selfTest && !playtestMode &&
                (Input.GetKey(KeyCode.J) || Input.GetKey(KeyCode.Space) || Input.GetKey(KeyCode.JoystickButton2)))
            {
                boost = settings.flow != null ? Mathf.Max(1f, settings.flow.creditsFastMultiplier) : 4f;
            }
            creditsScroll += Mathf.Max(0f, dt) * Mathf.Max(4f, speed) * boost;
            float total = CreditViews.Length * 13f + 300f;
            if (creditsScroll >= total)
            {
                creditsScroll = 0f;
                SetTitleMessage("THANK YOU FOR PLAYING", 2.6f, 2);
                EnterMode(UiMode.Title);
            }
        }

        private void HandleNormalFrame()
        {
            if (mode != UiMode.Playing)
            {
                HandleMenuFrame();
                RenderNow();
                return;
            }

            CollectLatches();
            if (hitboxLatch)
            {
                hitboxLatch = false;
                ToggleHitboxes();
            }
            if (switchLatch || pauseLatch)
            {
                switchLatch = false;
                pauseLatch = false;
                OpenPause();
                RenderNow();
                return;
            }
            optionsLatch = false;

            bool left = Input.GetKey(KeyCode.A) || Input.GetKey(KeyCode.LeftArrow) ||
                        Input.GetKey(KeyCode.JoystickButton14) || Axis("Horizontal") < -0.4f;
            bool right = Input.GetKey(KeyCode.D) || Input.GetKey(KeyCode.RightArrow) ||
                         Input.GetKey(KeyCode.JoystickButton15) || Axis("Horizontal") > 0.4f;
            bool up = Input.GetKey(KeyCode.W) || Input.GetKey(KeyCode.UpArrow) ||
                      Input.GetKey(KeyCode.JoystickButton12) || Axis("Vertical") > 0.55f;
            bool down = Input.GetKey(KeyCode.S) || Input.GetKey(KeyCode.DownArrow) ||
                        Input.GetKey(KeyCode.JoystickButton13) || Axis("Vertical") < -0.55f;
            bool jumpHeld = Input.GetKey(KeyCode.Space) || Input.GetKey(KeyCode.JoystickButton0);
            bool shootHeld = Input.GetKey(KeyCode.J) || Input.GetKey(KeyCode.JoystickButton2) ||
                             Input.GetKey(KeyCode.JoystickButton6) || Input.GetKey(KeyCode.JoystickButton7);

            accumulator += Mathf.Min(Time.unscaledDeltaTime, 0.1f);
            int steps = 0;
            while (accumulator >= StepDt && steps < 16)
            {
                InputState input = InputMap.Compose(left, right, up, down, jumpHeld, shootHeld,
                    jumpLatch, shootLatch, rollLatch, shieldLatch, resetLatch, false, upLatch);
                jumpLatch = false;
                shootLatch = false;
                rollLatch = false;
                shieldLatch = false;
                resetLatch = false;
                upLatch = false;

                sim.Step(input);
                FlushSounds();
                accumulator -= StepDt;
                steps++;
            }
            if (steps >= 16) accumulator = 0f;

            if (art != null && sim.ActiveCharacter != null) art.UseCharacter(sim.ActiveCharacter.id);
            if (sim.StageCleared)
            {
                EnterStageClear();
            }
            else if (sim.GameOver)
            {
                EnterGameOver();
            }
            RenderNow();
        }

        private void CollectLatches()
        {
            for (int i = 0; i < InputMap.WatchedKeys.Length; i++)
            {
                KeyCode key = InputMap.WatchedKeys[i];
                if (!Input.GetKeyDown(key)) continue;
                ApplyPress(InputMap.ActionForKeyDown(key));
            }
            for (int b = 0; b < 16; b++)
            {
                if (!Input.GetKeyDown((KeyCode)((int)KeyCode.JoystickButton0 + b))) continue;
                ApplyPress(InputMap.ActionForPadButton(b));
            }
        }

        private void ApplyPress(GameAction action)
        {
            switch (action)
            {
                case GameAction.Jump: jumpLatch = true; break;
                case GameAction.Shoot: shootLatch = true; break;
                case GameAction.Roll: rollLatch = true; break;
                case GameAction.Shield: shieldLatch = true; break;
                case GameAction.Reset: resetLatch = true; break;
                case GameAction.Up: upLatch = true; break;
                case GameAction.Pause: pauseLatch = true; break;
                case GameAction.Switch: switchLatch = true; break;
                case GameAction.Options: optionsLatch = true; break;
                case GameAction.Hitboxes: hitboxLatch = true; break;
            }
        }

        private void ToggleHitboxes()
        {
            showHitboxes = !showHitboxes;
            if (renderer != null) renderer.ShowHitboxes = showHitboxes;
            PlaySound("menuMove");
        }

        private void HandleMenuFrame()
        {
            bool up = false, down = false, left = false, right = false, confirm = false, cancel = false;
            bool switchKey = false, optionsKey = false, hitboxKey = false, resetKey = false;
            for (int i = 0; i < InputMap.WatchedKeys.Length; i++)
            {
                KeyCode key = InputMap.WatchedKeys[i];
                if (!Input.GetKeyDown(key)) continue;
                GameAction a = InputMap.ActionForKeyDown(key);
                if (a == GameAction.Up) up = true;
                else if (a == GameAction.Down) down = true;
                else if (a == GameAction.Left) left = true;
                else if (a == GameAction.Right) right = true;
                else if (a == GameAction.Jump || a == GameAction.Confirm || a == GameAction.Shoot) confirm = true;
                else if (a == GameAction.Roll || a == GameAction.Cancel) cancel = true;
                else if (a == GameAction.Reset) resetKey = true;
                else if (a == GameAction.Switch) switchKey = true;
                else if (a == GameAction.Options) optionsKey = true;
                else if (a == GameAction.Hitboxes) hitboxKey = true;
            }
            for (int b = 0; b < 16; b++)
            {
                if (!Input.GetKeyDown((KeyCode)((int)KeyCode.JoystickButton0 + b))) continue;
                GameAction a = InputMap.ActionForPadButton(b);
                if (a == GameAction.Up) up = true;
                else if (a == GameAction.Down) down = true;
                else if (a == GameAction.Left) left = true;
                else if (a == GameAction.Right) right = true;
                else if (a == GameAction.Jump || a == GameAction.Confirm || a == GameAction.Shoot) confirm = true;
                else if (a == GameAction.Roll || a == GameAction.Cancel || a == GameAction.Pause) cancel = true;
                else if (a == GameAction.Switch) switchKey = true;
                else if (a == GameAction.Options) optionsKey = true;
                else if (a == GameAction.Hitboxes) hitboxKey = true;
            }
            if (hitboxKey && (mode == UiMode.Paused || mode == UiMode.Sisters ||
                mode == UiMode.GameOver || mode == UiMode.StageClear || mode == UiMode.Controls))
            {
                ToggleHitboxes();
            }
            if (optionsKey && mode == UiMode.WorldSelect)
            {
                optionSelection = 0;
                optionsFromWorldSelect = true;
                stageSelectMessage = "";
                stageSelectMessageTimer = 0f;
                PlaySound("menuConfirm");
                EnterMode(UiMode.Options);
                return;
            }
            if (optionsKey && mode == UiMode.Options) cancel = true;
            bool anyNavKey = Input.GetKey(KeyCode.A) || Input.GetKey(KeyCode.D) || Input.GetKey(KeyCode.W) ||
                             Input.GetKey(KeyCode.S) || Input.GetKey(KeyCode.LeftArrow) ||
                             Input.GetKey(KeyCode.RightArrow) || Input.GetKey(KeyCode.UpArrow) ||
                             Input.GetKey(KeyCode.DownArrow);
            if (!anyNavKey)
            {
                bool stickLeft = Axis("Horizontal") < -0.4f;
                bool stickRight = Axis("Horizontal") > 0.4f;
                bool stickUp = Axis("Vertical") > 0.55f;
                bool stickDown = Axis("Vertical") < -0.55f;
                if (stickLeft && !prevStickLeft) left = true;
                if (stickRight && !prevStickRight) right = true;
                if (stickUp && !prevStickUp) up = true;
                if (stickDown && !prevStickDown) down = true;
                prevStickLeft = stickLeft;
                prevStickRight = stickRight;
                prevStickUp = stickUp;
                prevStickDown = stickDown;
            }

            switch (mode)
            {
                case UiMode.Title: HandleTitle(up, down, confirm); break;
                case UiMode.Intro: HandleIntro(confirm, cancel); break;
                case UiMode.Files: HandleFiles(up, down, confirm, cancel); break;
                case UiMode.WorldSelect: HandleWorldSelect(up, down, left, right, confirm, cancel, switchKey); break;
                case UiMode.StageList: HandleStageList(up, down, left, right, confirm, cancel); break;
                case UiMode.Options: HandleOptions(up, down, left, right, confirm, cancel); break;
                case UiMode.HowTo: HandleHowTo(confirm, cancel, left, right); break;
                case UiMode.Paused:
                case UiMode.Sisters: HandlePaused(up, down, confirm, cancel, switchKey); break;
                case UiMode.Controls: HandleControls(confirm, cancel); break;
                case UiMode.GameOver: HandleGameOver(up, down, confirm, cancel, resetKey); break;
                case UiMode.StageClear: HandleStageClear(up, down, confirm, cancel, resetKey); break;
                case UiMode.Ending: HandleEnding(confirm, cancel); break;
                case UiMode.Credits:
                    if (confirm || cancel)
                    {
                        creditsScroll = 0f;
                        EnterMode(UiMode.Title);
                    }
                    break;
            }
        }

        private bool[] TitleEnabled()
        {
            bool hasSave = saves != null && saves.HasAnySave();
            return new[] { hasSave, true, hasSave, true, true };
        }

        private void SetTitleMessage(string text, float seconds = 2.4f, int kind = 1)
        {
            titleMessage = text ?? "";
            titleMessageTimer = string.IsNullOrEmpty(titleMessage) ? 0f : seconds;
            titleNoteKind = kind;
        }

        private void HandleTitle(bool up, bool down, bool confirm)
        {
            const int count = 5;
            if (up || down)
            {
                worldSelection = 0;
                int cur = Mathf.Clamp(stageSelection, 0, count - 1);
                stageSelection = (cur + (down ? 1 : count - 1)) % count;
                PlaySound("menuMove");
            }
            if (!confirm) return;
            int sel = Mathf.Clamp(stageSelection, 0, count - 1);
            bool[] enabled = TitleEnabled();
            if (!enabled[sel])
            {
                PlaySound("locked");
                SetTitleMessage(sel == 0 ? "NO SAVE FILE - START A NEW GAME" : "NO SAVE FILE TO LOAD", 2.4f, 1);
                return;
            }
            SetTitleMessage("", 0f, 0);
            PlaySound("menuConfirm");
            if (sel == 0)
            {
                int slot = saves != null ? saves.LastUsedSlot : -1;
                if (slot < 0) { PlaySound("locked"); return; }
                saves.SetCurrentSlot(slot);
                SaveProgress prog = saves.GetSlot(slot);
                if (prog != null && prog.settings != null) saves.AdoptSettings(prog.settings);
                ApplyOptions();
                EnterWorldSelect();
            }
            else if (sel == 1)
            {
                OpenFiles(true, false, false);
            }
            else if (sel == 2)
            {
                OpenFiles(false, false, false);
            }
            else if (sel == 3)
            {
                optionSelection = 0;
                optionsFromWorldSelect = false;
                EnterMode(UiMode.Options);
            }
            else if (sel == 4)
            {
                howtoPage = 0;
                EnterMode(UiMode.HowTo);
            }
        }

        private void HandleIntro(bool confirm, bool cancel)
        {
            if (cancel)
            {
                PlaySound("menuCancel");
                EnterWorldSelect();
                return;
            }
            if (!confirm) return;
            PlaySound("menuConfirm");
            introSlide++;
            if (introSlide >= IntroSlides.Length)
            {
                introSlide = 0;
                EnterWorldSelect();
            }
        }

        private void OpenFiles(bool forNew, bool saveMode, bool returnToWorldSelect)
        {
            filesForNew = forNew;
            filesSaveMode = saveMode;
            filesReturnWorldSelect = returnToWorldSelect;
            filesMessage = "";
            filesNoteKind = 0;
            filesPendingOverwrite = -1;
            fileSelection = saveMode && saves != null && saves.CurrentSlot >= 0
                ? Mathf.Clamp(saves.CurrentSlot, 0, 2)
                : 0;
            EnterMode(UiMode.Files);
        }

        private void CloseFilesToReturn()
        {
            PlaySound("menuCancel");
            filesMessage = "";
            filesNoteKind = 0;
            filesPendingOverwrite = -1;
            bool toWorldSelect = filesReturnWorldSelect;
            filesForNew = false;
            filesSaveMode = false;
            filesReturnWorldSelect = false;
            if (toWorldSelect) EnterWorldSelect();
            else EnterMode(UiMode.Title);
        }

        private void HandleFiles(bool up, bool down, bool confirm, bool cancel)
        {
            const int count = 3;
            if (up || down)
            {
                fileSelection = (fileSelection + (down ? 1 : count - 1)) % count;
                filesMessage = "";
                filesNoteKind = 0;
                filesPendingOverwrite = -1;
                PlaySound("menuMove");
            }
            if (cancel)
            {
                CloseFilesToReturn();
                return;
            }
            if (!confirm) return;
            int slot = Mathf.Clamp(fileSelection, 0, count - 1);
            if (filesSaveMode)
            {
                SaveProgress active = saves != null ? saves.CurrentProgress() : null;
                if (active == null)
                {
                    PlaySound("locked");
                    filesMessage = "NO ACTIVE GAME TO SAVE - START A NEW GAME";
                    filesNoteKind = 1;
                    return;
                }
                bool isCurrent = saves.CurrentSlot == slot;
                SaveProgress existing = saves.GetSlot(slot);
                if (existing != null && !isCurrent && filesPendingOverwrite != slot)
                {
                    filesPendingOverwrite = slot;
                    filesMessage = "PRESS J AGAIN TO OVERWRITE FILE " + (slot + 1);
                    filesNoteKind = 1;
                    PlaySound("locked");
                    return;
                }
                filesPendingOverwrite = -1;
                saves.WriteSlot(slot, active);
                PlaySound("save");
                filesMessage = "SAVED TO FILE " + (slot + 1);
                filesNoteKind = 2;
                return;
            }
            if (filesForNew)
            {
                SaveProgress existing = saves.GetSlot(slot);
                if (existing != null && filesPendingOverwrite != slot)
                {
                    filesPendingOverwrite = slot;
                    filesMessage = "PRESS J AGAIN TO OVERWRITE FILE " + (slot + 1);
                    filesNoteKind = 1;
                    PlaySound("locked");
                    return;
                }
                filesPendingOverwrite = -1;
                filesMessage = "";
                filesNoteKind = 0;
                SaveProgress prog = saves.NewProgress();
                saves.WriteSlot(slot, prog);
                saves.SetCurrentSlot(slot);
                ApplyOptions();
                PlaySound("menuConfirm");
                introSlide = 0;
                EnterMode(UiMode.Intro);
            }
            else
            {
                SaveProgress prog = saves.GetSlot(slot);
                if (prog == null)
                {
                    PlaySound("locked");
                    return;
                }
                saves.SetCurrentSlot(slot);
                if (prog.settings != null) saves.AdoptSettings(prog.settings);
                ApplyOptions();
                PlaySound("menuConfirm");
                EnterWorldSelect();
            }
        }

        private void HandleWorldSelect(bool up, bool down, bool left, bool right, bool confirm, bool cancel,
            bool switchKey = false)
        {
            if (switchKey)
            {
                PlaySound("menuConfirm");
                stageSelectMessage = "";
                stageSelectMessageTimer = 0f;
                OpenFiles(false, true, true);
                return;
            }
            if (left || right || up || down)
            {
                int col = worldSelection % 2;
                int row = worldSelection / 2;
                bool moved = false;
                if (left && col > 0) { col -= 1; moved = true; }
                if (right && col < 1) { col += 1; moved = true; }
                if (up && row > 0) { row -= 1; moved = true; }
                if (down && row < 1) { row += 1; moved = true; }
                if (moved)
                {
                    worldSelection = row * 2 + col;
                    stageSelectMessage = "";
                    stageSelectMessageTimer = 0f;
                    PlaySound("menuMove");
                }
            }
            if (cancel)
            {
                PlaySound("menuCancel");
                stageSelectMessage = "";
                stageSelectMessageTimer = 0f;
                EnterMode(UiMode.Title);
                return;
            }
            if (!confirm) return;
            if (worldSelection < worldCount)
            {
                PlaySound("menuConfirm");
                stageSelectMessage = "";
                stageSelectMessageTimer = 0f;
                stageSelection = FirstOpenStage(worldData.worlds[worldSelection]);
                EnterMode(UiMode.StageList);
            }
            else
            {
                if (!CanSelectFinal())
                {
                    PlaySound("locked");
                    stageSelectMessage = "LOCKED - FREE ALL 3 SISTERS";
                    stageSelectMessageTimer = 2.6f;
                    return;
                }
                PlaySound("menuConfirm");
                LoadLevel(finalLevelIndex(), saveEnabled);
            }
        }

        private int worldCount
        {
            get { return worldData != null && worldData.worlds != null ? Math.Min(worldData.worlds.Length, 3) : 0; }
        }

        private int finalLevelIndex()
        {
            if (worldData != null && worldData.finalBoss != null && worldData.finalBoss.level != null)
            {
                int idx = FindLevelIndex(worldData.finalBoss.level.id);
                if (idx >= 0) return idx;
            }
            return Mathf.Max(0, levels.Length - 1);
        }

        private bool CanSelectFinal()
        {
            if (previewUnlockAll) return true;
            if (saves == null) return false;
            if (worldData == null || worldData.finalBoss == null) return true;
            return saves.FinalUnlocked(worldData.finalBoss.sealedBy);
        }

        private int FirstOpenStage(WorldDef world)
        {
            if (world == null || world.levels == null) return 0;
            for (int i = 0; i < world.levels.Length; i++)
            {
                WorldLevelDef lv = world.levels[i];
                if (lv == null) continue;
                bool cleared = saves != null && saves.HasClearedLevel(lv.id);
                if (!cleared) return i;
            }
            return 0;
        }

        private void HandleStageList(bool up, bool down, bool left, bool right, bool confirm, bool cancel)
        {
            if (cancel)
            {
                PlaySound("menuCancel");
                EnterMode(UiMode.WorldSelect);
                return;
            }
            if (worldSelection >= worldCount) return;
            WorldDef world = worldData.worlds[worldSelection];
            int count = world.levels != null ? Math.Min(world.levels.Length, 4) : 0;
            if (count <= 0) return;
            if (up) { stageSelection = (stageSelection + count - 1) % count; PlaySound("menuMove"); }
            if (down) { stageSelection = (stageSelection + 1) % count; PlaySound("menuMove"); }
            if (!confirm) return;
            int idx = FindLevelIndex(world.levels[Mathf.Clamp(stageSelection, 0, count - 1)].id);
            if (idx < 0) { PlaySound("locked"); return; }
            PlaySound("menuConfirm");
            LoadLevel(idx, saveEnabled);
        }

        private void HandleOptions(bool up, bool down, bool left, bool right, bool confirm, bool cancel)
        {
            if (up || down)
            {
                optionSelection = (optionSelection + (down ? 1 : 3)) % 4;
                PlaySound("menuMove");
            }
            if (left || right)
            {
                int dir = right ? 1 : -1;
                bool changed = false;
                if (optionSelection == 0) changed = saves.StepVolume("music", dir);
                else if (optionSelection == 1) changed = saves.StepVolume("sfx", dir);
                else if (optionSelection == 2) changed = saves.CycleScale(dir);
                else if (optionSelection == 3) changed = saves.ToggleMazeMap();
                if (changed)
                {
                    ApplyOptions();
                    PlaySound(optionSelection == 1 || optionSelection == 3 ? "menuMove" : "menuConfirm");
                }
                else
                {
                    PlaySound("locked");
                }
            }
            // Confirm (J/Space/Enter) does nothing on option rows; K/Esc/O closes.
            if (cancel) CloseOptions();
        }

        private void CloseOptions()
        {
            PlaySound("menuCancel");
            optionSelection = 0;
            if (optionsFromWorldSelect)
            {
                optionsFromWorldSelect = false;
                EnterMode(UiMode.WorldSelect);
            }
            else
            {
                EnterMode(UiMode.Title);
            }
        }

        // Web how-to flow: A/D turn the page, J/Space/Enter goes on or closes,
        // and K/Escape closes.
        private void HandleHowTo(bool confirm, bool cancel, bool left, bool right)
        {
            if (cancel)
            {
                PlaySound("menuCancel");
                howtoPage = 0;
                EnterMode(UiMode.Title);
                return;
            }
            if (confirm)
            {
                if (howtoPage >= HowToPages.Length - 1)
                {
                    PlaySound("menuCancel");
                    howtoPage = 0;
                    EnterMode(UiMode.Title);
                }
                else
                {
                    howtoPage++;
                    PlaySound("menuConfirm");
                }
                return;
            }
            if (left && howtoPage > 0)
            {
                howtoPage--;
                PlaySound("menuMove");
            }
            else if (right && howtoPage < HowToPages.Length - 1)
            {
                howtoPage++;
                PlaySound("menuMove");
            }
        }

        private int PauseIndexForActive()
        {
            if (roster == null || roster.Length == 0) return 0;
            string activeId = sim != null && sim.ActiveCharacter != null ? sim.ActiveCharacter.id : "kanu";
            for (int i = 0; i < roster.Length; i++)
            {
                if (roster[i] != null && roster[i].id == activeId) return i;
            }
            return 0;
        }

        private void OpenPause()
        {
            if (sim == null) return;
            pauseSelection = 0;
            pauseMessage = null;
            sisterSelection = Mathf.Clamp(PauseIndexForActive(), 0, Mathf.Max(0, roster.Length - 1));
            mode = UiMode.Paused;
            PlaySound("pause");
        }

        private void ResumeFromPause()
        {
            pauseMessage = null;
            mode = UiMode.Playing;
            accumulator = 0f;
            PlaySound("pauseClose");
        }

        // Web pause screen: W/S moves the bear cursor, J/Space/Enter switches
        // and resumes, I/Start resumes, K/Esc leaves to Stage Select.
        private void HandlePaused(bool up, bool down, bool confirm, bool cancel, bool switchClose = false)
        {
            if (switchClose)
            {
                ResumeFromPause();
                return;
            }
            if (cancel)
            {
                PlaySound("menuCancel");
                pauseMessage = null;
                StartWorldSelectOrPreview();
                return;
            }
            int count = roster != null ? roster.Length : 0;
            if (count <= 0)
            {
                if (confirm) ResumeFromPause();
                return;
            }
            if (up || down)
            {
                sisterSelection = (sisterSelection + (down ? 1 : count - 1)) % count;
                pauseMessage = null;
                PlaySound("menuMove");
            }
            if (!confirm) return;
            CharacterDef def = roster[Mathf.Clamp(sisterSelection, 0, count - 1)];
            if (def == null) return;
            if (!IsSisterUnlocked(def.id))
            {
                pauseMessage = def.name + " IS LOCKED";
                PlaySound("locked");
                return;
            }
            bool same = sim != null && sim.ActiveCharacter != null && sim.ActiveCharacter.id == def.id;
            if (!same && sim != null)
            {
                bool changed = sim.SelectCharacter(def.id);
                if (changed)
                {
                    if (art != null) art.UseCharacter(def.id);
                    FlushSounds();
                }
            }
            PlaySound(same ? "pauseClose" : "menuConfirm");
            pauseMessage = null;
            mode = UiMode.Playing;
            accumulator = 0f;
        }

        private bool IsSisterUnlocked(string id)
        {
            if (id == "kanu") return true;
            if (previewUnlockAll) return true;
            return saves != null && saves.IsSisterUnlocked(id);
        }

        private void HandleSisters(bool up, bool down, bool confirm, bool cancel)
        {
            HandlePaused(up, down, confirm, cancel, false);
        }

        private void HandleControls(bool confirm, bool cancel)
        {
            if (confirm || cancel)
            {
                PlaySound("menuCancel");
                pauseMessage = null;
                sisterSelection = PauseIndexForActive();
                EnterMode(UiMode.Paused);
            }
        }

        private void HandleGameOver(bool up, bool down, bool confirm, bool cancel, bool retry = false)
        {
            if (retry)
            {
                LoadLevel(currentLevelIndex, saveEnabled);
                return;
            }
            if (up || down)
            {
                gameOverSelection = (gameOverSelection + (down ? 1 : 1)) % 2;
                PlaySound("menuMove");
            }
            if (cancel)
            {
                PlaySound("menuCancel");
                EnterWorldSelect();
                return;
            }
            if (!confirm) return;
            PlaySound("menuConfirm");
            if (gameOverSelection == 0) LoadLevel(currentLevelIndex, saveEnabled);
            else EnterWorldSelect();
        }
        private int gameOverSelection;

        private void HandleStageClear(bool up, bool down, bool confirm, bool cancel, bool retry = false)
        {
            if (retry)
            {
                LoadLevel(currentLevelIndex, saveEnabled);
                return;
            }
            if (cancel)
            {
                PlaySound("menuCancel");
                StartWorldSelectOrPreview();
                return;
            }
            if (!confirm) return;
            PlaySound("menuConfirm");
            if (currentLevelIndex == levels.Length - 1)
            {
                endingSlide = 0;
                EnterMode(UiMode.Ending);
            }
            else
            {
                StartWorldSelectOrPreview();
            }
        }
        private int stageClearSelection;

        private void HandleEnding(bool confirm, bool cancel)
        {
            if (cancel)
            {
                PlaySound("menuCancel");
                creditsScroll = 0f;
                EnterMode(UiMode.Credits);
                return;
            }
            if (!confirm) return;
            PlaySound("menuConfirm");
            endingSlide++;
            if (endingSlide >= EndingSlides.Length)
            {
                endingSlide = 0;
                creditsScroll = 0f;
                EnterMode(UiMode.Credits);
            }
        }

        private void EnterWorldSelect()
        {
            if (saves != null)
            {
                if (saves.CurrentSlot < 0 && saves.LastUsedSlot >= 0) saves.SetCurrentSlot(saves.LastUsedSlot);
            }
            stageSelectMessage = "";
            stageSelectMessageTimer = 0f;
            worldSelection = Mathf.Clamp(worldSelection, 0, 3);
            EnterMode(UiMode.WorldSelect);
        }

        private void StartWorldSelectOrPreview()
        {
            if (!saveEnabled) { previewUnlockAll = true; }
            stageSelectMessage = "";
            stageSelectMessageTimer = 0f;
            worldSelection = currentLevelIndex >= levels.Length - 1 ? 3 : Mathf.Clamp(currentLevelIndex / 4, 0, 2);
            if (worldSelection >= worldCount && worldCount > 0) worldSelection = worldCount - 1;
            EnterMode(UiMode.WorldSelect);
        }

        private void EnterStageClear()
        {
            stageClearSelection = 0;
            mode = UiMode.StageClear;
            RecordStageClear();
            PlaySound("stageClear");
            UpdateMusic();
        }

        private void EnterGameOver()
        {
            gameOverSelection = 0;
            mode = UiMode.GameOver;
            UpdateMusic();
        }

        private void RecordStageClear()
        {
            if (!saveEnabled || saves == null) return;
            SaveProgress prog = saves.CurrentProgress();
            if (prog == null)
            {
                int slot = saves.LastUsedSlot;
                if (slot < 0) return;
                saves.SetCurrentSlot(slot);
                prog = saves.CurrentProgress();
            }
            if (prog == null) return;
            saves.AddClearedLevel(prog, slice.levelId);
            if (sim.Boss.HasRoom && sim.Boss.Defeated)
            {
                saves.AddBeatenBoss(prog, sim.Boss.Def.bossId, sim.Boss.UnlockedSister, slice.levelId);
            }
            foreach (string gem in sim.CollectedGemIds)
            {
                saves.SetGem(prog, gem, true);
            }
            if (sim.Boss.HasRoom && sim.Boss.Defeated && slice.levelId == "w4-final")
            {
                saves.MarkComplete(prog);
            }
            saves.WriteSlot(saves.CurrentSlot, prog);
        }

        private void EnterMode(UiMode next)
        {
            mode = next;
            if (next != UiMode.Playing && next != UiMode.Sisters && next != UiMode.Controls) accumulator = 0f;
            UpdateMusic();
        }

        private void LoadLevel(int index, bool recordSave)
        {
            if (index < 0 || index >= levels.Length || levels[index] == null) return;
            currentLevelIndex = index;
            slice = levels[index];
            int savedGems = SavedWorldGemCount(recordSave);
            sim = new SliceSimulation(settings, slice, kanu, roster, weapons, savedGems);
            renderer = new SliceRenderer(settings, slice, kanu, sim.Animations, art);
            renderer.ShowFlowOverlays = false;
            renderer.ShowHitboxes = showHitboxes;
            saveEnabled = recordSave;
            if (saves != null) renderer.ShowRoomCaptions = saves.Options.mazeMap;
            if (art != null) art.UseCharacter(sim.ActiveCharacter != null ? sim.ActiveCharacter.id : "kanu");
            mode = UiMode.Playing;
            accumulator = 0f;
            pauseMessage = null;
            jumpLatch = shootLatch = rollLatch = shieldLatch = resetLatch = upLatch = pauseLatch = false;
            switchLatch = optionsLatch = hitboxLatch = false;
            prevStickLeft = prevStickRight = prevStickUp = prevStickDown = false;
            UpdateMusic();
            Debug.Log("STAGE " + slice.levelId + " " + slice.levelName);
        }

        private int SavedWorldGemCount(bool recordSave)
        {
            if (!recordSave || saves == null || worldData == null || worldData.worlds == null) return 0;
            SaveProgress prog = saves.CurrentProgress();
            if (prog == null || prog.gems == null) return 0;
            int count = 0;
            foreach (WorldDef w in worldData.worlds)
            {
                if (w != null && !string.IsNullOrEmpty(w.gemId) && prog.gems.Contains(w.gemId)) count++;
            }
            return count;
        }

        private void ApplyOptions()
        {
            if (saves != null)
            {
                SaveOptions opts = saves.Options;
                if (audio != null) audio.ApplyVolumes(opts.musicVolume, opts.sfxVolume);
                if (renderer != null) renderer.ShowRoomCaptions = opts.mazeMap;
            }
            ApplyDisplayFit();
        }

        // Music cues follow src/game.js updateStageMusic and screen music:
        // normal tracks crossfade, screen cues use the web after-fade delays,
        // the final boss adds its phase-2 layer in sync, and a fallen boss room
        // fades to silence instead of restarting the stage track.
        private void UpdateMusic()
        {
            if (audio == null) return;
            switch (mode)
            {
                case UiMode.Title:
                case UiMode.Intro:
                    PlayTrack("title");
                    break;
                case UiMode.Files:
                case UiMode.WorldSelect:
                case UiMode.StageList:
                case UiMode.Options:
                case UiMode.HowTo:
                    PlayTrack("select");
                    break;
                case UiMode.Playing:
                case UiMode.Paused:
                case UiMode.Sisters:
                case UiMode.Controls:
                    UpdateStageMusic();
                    break;
                case UiMode.GameOver:
                    QueueTrack("gameover", 0.7f, -1f);
                    break;
                case UiMode.StageClear:
                    QueueTrack("stage-clear", 0.5f, 0.15f);
                    break;
                case UiMode.Ending:
                    QueueTrack("ending", 0.8f, -1f);
                    break;
                case UiMode.Credits:
                    PlayTrack("credits");
                    break;
            }
        }

        private string BossTrackId(string bossId)
        {
            switch (bossId)
            {
                case "scorch-sphinx": return "boss-scorch-sphinx";
                case "glacier-mammoth": return "boss-glacier-mammoth";
                case "miasma-mecha": return "boss-miasma-mecha";
                case "final-boss": return "boss-rift-warden";
                default: return null;
            }
        }

        private string StageMusic()
        {
            if (sim != null && sim.Boss != null && sim.Boss.HasRoom && sim.Boss.InRoom && !sim.Boss.Defeated)
            {
                if (sim.Boss.Def.bossId == "final-boss" && sim.Boss.PhaseIndex > 0) return "boss-rift-warden-p2";
                string id = BossTrackId(sim.Boss.Def.bossId);
                if (!string.IsNullOrEmpty(id)) return id;
            }
            return slice != null && !string.IsNullOrEmpty(slice.music) ? slice.music : "stage-w1-1";
        }

        private void UpdateStageMusic()
        {
            BossSystem boss = sim != null ? sim.Boss : null;
            if (boss != null && boss.HasRoom && boss.InRoom)
            {
                if (boss.Phase == "name" || boss.Phase == "ready" || boss.Phase == "fight")
                {
                    string baseId = BossTrackId(boss.Def.bossId);
                    if (!string.IsNullOrEmpty(baseId))
                    {
                        bool useLayer = boss.Def.bossId == "final-boss" && boss.PhaseIndex > 0;
                        if (useLayer)
                        {
                            string key = baseId + "|p2";
                            if (lastMusic != key)
                            {
                                if (audio.CurrentBaseMusic == baseId && audio.HasMainVoice)
                                {
                                    audio.SetLayer("boss-rift-warden-p2");
                                    if (audio.CurrentLayer == "boss-rift-warden-p2") lastMusic = key;
                                }
                                else if (audio.PlayMusic("boss-rift-warden-p2"))
                                {
                                    lastMusic = key;
                                }
                            }
                            return;
                        }
                        if (audio.CurrentBaseMusic == baseId && audio.HasMainVoice)
                        {
                            if (audio.CurrentLayer != null) audio.ClearLayer();
                            lastMusic = baseId;
                            return;
                        }
                        if (lastMusic != baseId && audio.PlayMusic(baseId)) lastMusic = baseId;
                        return;
                    }
                }
                if (boss.Defeated || boss.Phase == "defeat" || boss.Phase == "cleared")
                {
                    if (lastMusic != "boss-quiet")
                    {
                        audio.FadeOut(0.7f);
                        lastMusic = "boss-quiet";
                    }
                    return;
                }
            }
            string track = slice != null && !string.IsNullOrEmpty(slice.music) ? slice.music : "stage-w1-1";
            PlayTrack(track);
        }

        private void QueueTrack(string id, float afterFadeSeconds, float fadeInSeconds)
        {
            if (audio == null || string.IsNullOrEmpty(id) || id == lastMusic) return;
            if (audio.PlayMusicAfterFade(id, afterFadeSeconds, fadeInSeconds)) lastMusic = id;
        }

        private void PlayTrack(string id)
        {
            if (audio == null || string.IsNullOrEmpty(id) || id == lastMusic) return;
            if (audio.PlayMusic(id))
            {
                lastMusic = id;
                return;
            }
            if (id == "boss-rift-warden-p2" && audio.PlayMusic("boss-rift-warden"))
            {
                lastMusic = "boss-rift-warden";
            }
        }

        private bool axesChecked;
        private bool axesOk;

        private float Axis(string name)
        {
            if (!axesChecked)
            {
                axesChecked = true;
                try
                {
                    Input.GetAxisRaw("Horizontal");
                    Input.GetAxisRaw("Vertical");
                    axesOk = true;
                }
                catch (Exception)
                {
                    axesOk = false;
                }
            }
            return axesOk ? Input.GetAxisRaw(name) : 0f;
        }

        private void HandleVerifyDisplay()
        {
            if (string.IsNullOrEmpty(verifyDisplayPath)) return;
            verifyFrames++;
            if (verifyResize && verifyFrames == 70)
            {
                int targetW = Math.Min(1600, Mathf.Max(480, Screen.currentResolution.width));
                int targetH = Math.Min(900, Mathf.Max(272, Screen.currentResolution.height));
                LogDisplayFit("before");
                Screen.SetResolution(targetW, targetH, FullScreenMode.Windowed);
            }
            if (verifyResize && verifyFrames == 130)
            {
                DisplayFitResult expected = DisplayFit.Compute(settings.screen.width, settings.screen.height,
                    Math.Max(1, Screen.width), Math.Max(1, Screen.height), DesiredPixelScale());
                float expectedOrtho = Screen.height / (2f * Mathf.Max(0.01f, expected.scale));
                bool fitOk = Math.Abs(displayScale - expected.scale) < 0.001f &&
                             Math.Abs(displayCamera.orthographicSize - expectedOrtho) < 0.01f;
                LogDisplayFit("after");
                Debug.Log("DISPLAY_VERIFY fit_ok=" + fitOk + " expected_scale=" + expected.scale.ToString("0.###") +
                    " expected_ortho=" + expectedOrtho.ToString("0.###"));
            }
            // Wait about 3 seconds so Unity's startup splash has fully faded.
            if (verifyFrames == 180)
            {
                string dir = Path.GetDirectoryName(verifyDisplayPath);
                if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
                ScreenCapture.CaptureScreenshot(verifyDisplayPath);
                verifyQuitAtFrame = Time.frameCount + 20;
            }
            else if (verifyQuitAtFrame >= 0 && Time.frameCount >= verifyQuitAtFrame)
            {
                Application.Quit(0);
            }
        }

        private void LogDisplayFit(string label)
        {
            Debug.Log("DISPLAY_VERIFY " + label + " screen=" + Screen.width + "x" + Screen.height +
                " scale=" + displayScale.ToString("0.###") + " integer=" + lastDisplayFit.integerFit +
                " ortho=" + (displayCamera != null ? displayCamera.orthographicSize.ToString("0.###") : "-"));
        }

        private void PlaySound(string id)
        {
            if (playtestMode) lastUiSound = id ?? "";
            if (audio != null) audio.Play(id);
        }

        private void FlushSounds()
        {
            if (audio == null || sim == null || sim.Sounds.Count == 0) return;
            for (int i = 0; i < sim.Sounds.Count; i++) audio.Play(sim.Sounds[i]);
            sim.Sounds.Clear();
        }

        private string TitleHeading()
        {
            return "BEARBORNE - LIGHTNING QUEST";
        }

        private StageWorldCardView[] StageWorldCards()
        {
            int count = worldCount;
            StageWorldCardView[] cards = new StageWorldCardView[count];
            for (int i = 0; i < count; i++)
            {
                WorldDef w = worldData.worlds[i];
                StageWorldCardView v = new StageWorldCardView();
                if (w != null)
                {
                    v.id = w.id;
                    v.number = w.number;
                    v.name = w.name;
                    v.theme = w.theme;
                    v.sister = w.sister;
                    v.bossName = w.bossName;
                    v.cleared = saves != null && saves.HasBeatenBoss(w.bossId);
                    v.sisterFree = saves != null && saves.IsSisterUnlocked(w.sister);
                    v.gemCollected = GemCollectedUi(w.gemId);
                    v.hasLevels = w.levels != null && w.levels.Length > 0;
                    int playable = 0;
                    if (w.levels != null)
                    {
                        for (int l = 0; l < w.levels.Length; l++)
                        {
                            if (w.levels[l] != null) playable++;
                        }
                        WorldLevelDef first = w.levels[0];
                        if (first != null)
                        {
                            v.firstStageLabel = string.IsNullOrEmpty(first.label) ? "STAGE 1" : first.label;
                            v.firstStageName = first.name;
                        }
                    }
                    v.playableStages = playable;
                    v.iconChars = w.iconChars;
                    v.iconColors = w.iconColors;
                    v.iconRows = w.iconRows;
                    if (w.colors != null)
                    {
                        v.sky = w.colors.sky;
                        v.mid = w.colors.mid;
                        v.ground = w.colors.ground;
                        v.accent = w.colors.accent;
                    }
                }
                cards[i] = v;
            }
            return cards;
        }

        private StageFinalCardView StageFinalCard()
        {
            FinalBossDef fb = worldData != null ? worldData.finalBoss : null;
            StageFinalCardView v = new StageFinalCardView();
            v.name = fb != null ? fb.name : "FINAL BOSS";
            v.subtitle = fb != null ? fb.subtitle : "";
            v.sistersFreed = SistersFreedCount();
            v.sistersNeeded = fb != null && fb.sealedBy != null && fb.sealedBy.Length > 0 ? fb.sealedBy.Length : 3;
            v.unlocked = CanSelectFinal();
            v.cleared = FinalCleared();
            if (fb != null)
            {
                v.iconChars = fb.iconChars;
                v.iconColors = fb.iconColors;
                v.iconRows = fb.iconRows;
                if (fb.colors != null)
                {
                    v.sky = fb.colors.sky;
                    v.mid = fb.colors.mid;
                    v.ground = fb.colors.ground;
                    v.accent = fb.colors.accent;
                }
            }
            return v;
        }

        private bool[] StageSisterFlags()
        {
            string[] ids = { "kanu", "cinder", "lumi", "posey" };
            bool[] flags = new bool[ids.Length];
            for (int i = 0; i < ids.Length; i++)
            {
                flags[i] = ids[i] == "kanu" || (saves != null && saves.IsSisterUnlocked(ids[i]));
            }
            return flags;
        }

        private bool[] StageGemFlags()
        {
            bool[] flags = new bool[3];
            for (int i = 0; i < 3; i++)
            {
                WorldDef w = worldData != null && worldData.worlds != null && i < worldData.worlds.Length ? worldData.worlds[i] : null;
                flags[i] = w != null && GemCollectedUi(w.gemId);
            }
            return flags;
        }

        private string[] TitleOptions()
        {
            return new[] { "CONTINUE", "NEW GAME", "LOAD FILE", "OPTIONS", "HOW TO PLAY" };
        }

        private string[] FileOptions()
        {
            string[] lines = new string[3];
            for (int i = 0; i < 3; i++)
            {
                SaveProgress slot = saves != null ? saves.GetSlot(i) : null;
                if (slot == null) lines[i] = "FILE " + (i + 1) + " - EMPTY";
                else
                {
                    int bosses = slot.beatenBosses != null ? slot.beatenBosses.Count : 0;
                    int gems = slot.gems != null ? slot.gems.Count : 0;
                    lines[i] = "FILE " + (i + 1) + "  BOSSES " + bosses + "  GEMS " + gems +
                        (slot.completed ? "  DONE" : "");
                }
            }
            return lines;
        }

        private FileSlotView[] FileSlots()
        {
            FileSlotView[] views = new FileSlotView[3];
            for (int i = 0; i < 3; i++)
            {
                SaveProgress slot = saves != null ? saves.GetSlot(i) : null;
                FileSlotView v = new FileSlotView();
                if (slot != null)
                {
                    v.exists = true;
                    v.completed = slot.completed;
                    v.current = saves.CurrentSlot == i;
                    v.gems = slot.gems != null ? slot.gems.Count : 0;
                    v.bosses = slot.beatenBosses != null ? slot.beatenBosses.Count : 0;
                    v.levelsCleared = slot.clearedLevels != null ? slot.clearedLevels.Count : 0;
                    v.sisters = slot.unlockedSisters != null ? string.Join(" ", slot.unlockedSisters.ToArray()) : "";
                    v.updatedAt = slot.updatedAt;
                    if (worldData != null && worldData.worlds != null && slot.beatenBosses != null)
                    {
                        int worlds = 0;
                        for (int w = 0; w < worldData.worlds.Length; w++)
                        {
                            WorldDef world = worldData.worlds[w];
                            if (world != null && slot.beatenBosses.Contains(world.bossId)) worlds++;
                        }
                        v.worldsCleared = worlds;
                    }
                }
                views[i] = v;
            }
            return views;
        }

        private LevelRowView[] StageRows(WorldDef world)
        {
            if (world == null || world.levels == null) return new LevelRowView[0];
            LevelRowView[] rows = new LevelRowView[world.levels.Length];
            for (int i = 0; i < world.levels.Length; i++)
            {
                WorldLevelDef lv = world.levels[i];
                LevelRowView row = new LevelRowView();
                if (lv != null)
                {
                    row.label = string.IsNullOrEmpty(lv.label) ? "STAGE " + (i + 1) : lv.label.ToUpperInvariant();
                    row.name = string.IsNullOrEmpty(lv.name) ? (lv.id ?? "").ToUpperInvariant() : lv.name.ToUpperInvariant();
                    row.desc = (lv.desc ?? "").ToUpperInvariant();
                    row.isTest = false;
                    row.cleared = saves != null && saves.HasClearedLevel(lv.id);
                }
                rows[i] = row;
            }
            return rows;
        }

        private int SistersFreedCount()
        {
            if (saves == null || worldData == null || worldData.worlds == null) return 0;
            int freed = 0;
            for (int i = 0; i < worldData.worlds.Length; i++)
            {
                WorldDef w = worldData.worlds[i];
                if (w != null && saves.IsSisterUnlocked(w.sister)) freed++;
            }
            return freed;
        }

        private string[][] WorldCards()
        {
            string[][] cards = new string[4][];
            for (int i = 0; i < 3; i++)
            {
                WorldDef w = i < worldCount ? worldData.worlds[i] : null;
                if (w == null)
                {
                    cards[i] = new[] { "WORLD " + (i + 1), "EMPTY", "", "" };
                    continue;
                }
                bool gem = saves != null && saves.IsGemCollected(w.gemId);
                bool boss = saves != null && saves.HasBeatenBoss(w.bossId);
                bool sister = saves != null && saves.IsSisterUnlocked(w.sister);
                cards[i] = new[]
                {
                    "WORLD " + w.number + "  " + w.name,
                    "BOSS " + w.bossName + (boss ? " *" : ""),
                    "GEM " + w.gemName + (gem ? " FOUND" : " MISSING"),
                    "SISTER " + w.sister.ToUpperInvariant() + (sister ? " FREE" : " SEALED")
                };
            }
            FinalBossDef fb = worldData != null ? worldData.finalBoss : null;
            bool open = CanSelectFinal();
            bool finalCleared = FinalCleared();
            cards[3] = new[]
            {
                fb != null && !string.IsNullOrEmpty(fb.name) ? fb.name : "RIFT WARDEN",
                open ? "OPEN - ALL SISTERS FREE" : "LOCKED",
                open ? (finalCleared ? "CLEARED" : "FINAL BATTLE") : "FREE ALL 3 SISTERS",
                open ? (finalCleared ? "FINAL BOSS DEFEATED" : "ENTER THE HEART OF THE RIFT") : "SEALED BY THREE SISTERS"
            };
            return cards;
        }

        private string[] StageOptions()
        {
            WorldDef world = worldSelection < worldCount ? worldData.worlds[worldSelection] : null;
            if (world == null || world.levels == null) return new[] { "NO STAGES" };
            List<string> lines = new List<string>();
            for (int i = 0; i < world.levels.Length; i++)
            {
                WorldLevelDef lv = world.levels[i];
                bool cleared = saves != null && saves.HasClearedLevel(lv.id);
                lines.Add((i + 1) + " " + lv.name.ToUpperInvariant() + (cleared ? " *" : ""));
            }
            return lines.ToArray();
        }

        private string[] OptionLines()
        {
            SaveOptions o = saves != null ? saves.Options : new SaveOptions();
            return new[]
            {
                "MUSIC VOLUME  " + Mathf.RoundToInt(o.musicVolume * 100f) + "%",
                "SOUND VOLUME  " + Mathf.RoundToInt(o.sfxVolume * 100f) + "%",
                "PIXEL SCALE  " + (string.Equals(o.pixelScale ?? "auto", "auto", StringComparison.OrdinalIgnoreCase) ? "AUTO" : (o.pixelScale ?? "auto").ToUpperInvariant() + "X"),
                "MAZE MAP  " + (o.mazeMap ? "ON" : "OFF")
            };
        }

        private bool GemCollectedUi(string gemId)
        {
            if (string.IsNullOrEmpty(gemId)) return false;
            if (saves != null && saves.IsGemCollected(gemId)) return true;
            if (sim != null)
            {
                foreach (string id in sim.CollectedGemIds)
                {
                    if (id == gemId) return true;
                }
            }
            return false;
        }

        private bool[] WorldGemFlags()
        {
            bool[] flags = new bool[worldCount];
            for (int i = 0; i < worldCount; i++)
            {
                WorldDef w = worldData.worlds[i];
                flags[i] = w != null && GemCollectedUi(w.gemId);
            }
            return flags;
        }

        private bool[] WorldClearedFlags()
        {
            bool[] flags = new bool[4];
            for (int i = 0; i < 3; i++)
            {
                WorldDef w = i < worldCount ? worldData.worlds[i] : null;
                flags[i] = w != null && saves != null && saves.HasBeatenBoss(w.bossId);
            }
            flags[3] = FinalCleared();
            return flags;
        }

        private bool FinalCleared()
        {
            FinalBossDef fb = worldData != null ? worldData.finalBoss : null;
            return fb != null && saves != null && saves.HasBeatenBoss(fb.id);
        }

        private string StageSelectFooter()
        {
            if (worldSelection == 3 && CanSelectFinal())
            {
                return FinalCleared() ? "J: REMATCH THE FINAL BOSS" : "J: ENTER THE FINAL BATTLE";
            }
            return "WASD MOVE  J OPEN  I SAVE FILES  O OPTIONS  K TITLE";
        }

        private bool[] SisterFlags()
        {
            bool[] flags = new bool[roster.Length];
            for (int i = 0; i < roster.Length; i++)
            {
                CharacterDef def = roster[i];
                flags[i] = def != null && (def.id == "kanu" || IsSisterUnlocked(def.id));
            }
            return flags;
        }

        private int WorldsClearedCount()
        {
            int count = 0;
            for (int i = 0; i < worldCount; i++)
            {
                WorldDef w = worldData.worlds[i];
                if (w != null && saves != null && saves.HasBeatenBoss(w.bossId)) count++;
            }
            return count;
        }

        private static int CountTrue(bool[] flags)
        {
            int count = 0;
            if (flags != null) for (int i = 0; i < flags.Length; i++) if (flags[i]) count++;
            return count;
        }

        private string FileLabel()
        {
            if (saves == null || saves.CurrentSlot < 0) return "NO FILE";
            return "FILE " + (saves.CurrentSlot + 1);
        }

        private string[] SisterOptions()
        {
            List<string> lines = new List<string>();
            foreach (CharacterDef def in roster)
            {
                if (def == null) continue;
                bool active = sim != null && sim.ActiveCharacter != null && sim.ActiveCharacter.id == def.id;
                bool unlocked = IsSisterUnlocked(def.id);
                lines.Add(def.name + " - " + (active ? "ACTIVE" : (unlocked ? "READY" : "LOCKED")));
            }
            lines.Add("BACK");
            return lines.ToArray();
        }

        private void RenderNow()
        {
            if (renderer == null || canvas == null) return;
            if (saves != null)
            {
                renderer.ShowRoomCaptions = saves.Options.mazeMap;
                renderer.ShowFlowOverlays = false;
            }
            if (mode == UiMode.Title || mode == UiMode.Files || mode == UiMode.WorldSelect ||
                mode == UiMode.StageList || mode == UiMode.Options || mode == UiMode.HowTo)
            {
                // Pure menu screens cover the previous screen fully. Transparent
                // overlays here would leave faint text from Ending/Credits behind.
                canvas.FillRect(0, 0, settings.screen.width, settings.screen.height, PixelCanvas.Rgba(10, 7, 24, 255));
            }
            if (mode == UiMode.Playing || mode == UiMode.Paused || mode == UiMode.Sisters ||
                mode == UiMode.Controls || mode == UiMode.GameOver || mode == UiMode.StageClear)
            {
                if (sim != null) renderer.Render(canvas, sim);
            }
            switch (mode)
            {
                case UiMode.Title:
                    renderer.RenderTitle(canvas, TitleOptions(), TitleEnabled(), stageSelection, titleMessage, titleNoteKind);
                    break;
                case UiMode.Intro:
                {
                    int idx = Mathf.Clamp(introSlide, 0, IntroSlides.Length - 1);
                    string[] slide = IntroSlides[idx];
                    string[] lines = { slide[2], slide[3], slide[4] };
                    renderer.RenderIntro(canvas, slide[0], lines, slide[1], idx, IntroSlides.Length);
                    break;
                }
                case UiMode.Files:
                {
                    int fileMode = filesForNew ? 2 : (filesSaveMode ? 1 : 0);
                    renderer.RenderFiles(canvas, FileSlots(), fileSelection, fileMode, filesPendingOverwrite,
                        3, 3, filesMessage, filesNoteKind);
                    break;
                }
                case UiMode.WorldSelect:
                {
                    bool[] gems = WorldGemFlags();
                    renderer.RenderStageSelect(canvas, "STAGE SELECT", FileLabel(), WorldsClearedCount(),
                        CountTrue(gems), 3, StageGemFlags(), StageWorldCards(), StageFinalCard(),
                        StageSisterFlags(), worldSelection, StageSelectFooter(), stageSelectMessage);
                    break;
                }
                case UiMode.StageList:
                {
                    WorldDef world = worldSelection < worldCount ? worldData.worlds[worldSelection] : null;
                    LevelRowView[] rows = StageRows(world);
                    int cleared = 0;
                    int playable = 0;
                    for (int i = 0; i < rows.Length; i++)
                    {
                        if (rows[i].isTest) continue;
                        playable++;
                        if (rows[i].cleared) cleared++;
                    }
                    string accent = world != null && world.colors != null && !string.IsNullOrEmpty(world.colors.accent)
                        ? world.colors.accent : "#ffd45e";
                    renderer.RenderStageList(canvas, world != null ? world.name : "LEVEL SELECT", accent,
                        FileLabel(), CountTrue(WorldGemFlags()), 3, cleared, playable, rows, stageSelection,
                        world != null && GemCollectedUi(world.gemId), stageSelectMessage,
                        string.IsNullOrEmpty(stageSelectMessage) ? 0 : 1);
                    break;
                }
                case UiMode.Options:
                {
                    SaveOptions opt = saves != null ? saves.Options : new SaveOptions();
                    bool hasProgress = saves != null && saves.CurrentProgress() != null;
                    int slot = saves != null ? saves.CurrentSlot : 0;
                    renderer.RenderOptions(canvas, opt, optionSelection, hasProgress, slot);
                    break;
                }
                case UiMode.HowTo:
                {
                    int idx = Mathf.Clamp(howtoPage, 0, HowToPages.Length - 1);
                    string[] page = HowToPages[idx];
                    string[] lines = new string[page.Length - 1];
                    Array.Copy(page, 1, lines, 0, lines.Length);
                    renderer.RenderHowTo(canvas, page[0], lines, idx, HowToPages.Length);
                    break;
                }
                case UiMode.Paused:
                case UiMode.Sisters:
                {
                    bool[] worldGems = WorldGemFlags();
                    bool[] unlocked = SisterFlags();
                    bool showMap = saves != null && saves.Options.mazeMap && sim != null;
                    RoomMapCell[] mapRooms = null;
                    if (showMap)
                    {
                        List<RoomMapCell> cells = new List<RoomMapCell>(sim.RoomById.Count);
                        foreach (RoomCfg cfg in sim.RoomById.Values)
                        {
                            cells.Add(new RoomMapCell
                            {
                                name = cfg.name,
                                col = cfg.col,
                                row = cfg.row,
                                visited = sim.VisitedRoomIds.Contains(cfg.id),
                                current = cfg.id == sim.CurrentRoomId
                            });
                        }
                        mapRooms = cells.ToArray();
                    }
                    renderer.RenderSwitchScreen(canvas, roster, sim != null && sim.ActiveCharacter != null ? sim.ActiveCharacter.id : "kanu",
                        sisterSelection, unlocked, pauseMessage, mapRooms,
                        showMap, CountTrue(worldGems), worldGems.Length);
                    break;
                }
                case UiMode.Controls:
                    renderer.RenderMenu(canvas, "CONTROLS", new[]
                    {
                        "A/D OR ARROWS: MOVE",
                        "SPACE OR PAD A: JUMP",
                        "J OR PAD X: SHOOT",
                        "K OR PAD B: ROLL",
                        "L OR PAD Y: SHIELD",
                        "I OR PAD START: PAUSE AND SWITCH BEAR",
                        "O OR PAD BACK: OPTIONS",
                        "H: SHOW HITBOXES"
                    }, -1, "SPACE OR K: BACK");
                    break;
                case UiMode.GameOver:
                    renderer.RenderGameOver(canvas, new[] { "CONTINUE", "STAGE SELECT" }, gameOverSelection,
                        CountTrue(WorldGemFlags()), 3, WorldsClearedCount());
                    break;
                case UiMode.StageClear:
                    renderer.RenderStageClear(canvas, CountTrue(WorldGemFlags()), 3, SistersFreedCount(), 3);
                    break;
                case UiMode.Ending:
                {
                    int idx = Mathf.Clamp(endingSlide, 0, EndingSlides.Length - 1);
                    string[] slide = EndingSlides[idx];
                    string[] lines = new string[slide.Length - 2];
                    Array.Copy(slide, 2, lines, 0, lines.Length);
                    renderer.RenderEnding(canvas, slide[0], lines, slide[1], idx, EndingSlides.Length);
                    break;
                }
                case UiMode.Credits:
                    renderer.RenderCredits(canvas, CreditViews, creditsScroll);
                    break;
            }
            if (displayTexture != null)
            {
                canvas.ToTexture(displayTexture);
            }
        }

        private void OnDestroy()
        {
            if (audio != null) audio.Dispose();
            if (displaySprite != null) Destroy(displaySprite);
            if (displayTexture != null) Destroy(displayTexture);
        }
    }
}
