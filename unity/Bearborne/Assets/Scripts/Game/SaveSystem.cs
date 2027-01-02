using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using UnityEngine;

namespace Bearborne
{
    // Player options stored globally and as a snapshot inside each save file.
    [Serializable]
    public class SaveOptions
    {
        public float musicVolume = 0.6f;
        public float sfxVolume = 0.8f;
        public string pixelScale = "auto";
        public bool mazeMap = true;

        public SaveOptions Clone()
        {
            return new SaveOptions
            {
                musicVolume = musicVolume,
                sfxVolume = sfxVolume,
                pixelScale = pixelScale,
                mazeMap = mazeMap
            };
        }
    }

    // One save slot: cleared stages, beaten bosses, unlocked sisters, gems and
    // an options snapshot, matching src/save/save-system.js.
    [Serializable]
    public class SaveProgress
    {
        public int version = 1;
        public long createdAt;
        public long updatedAt;
        public List<string> clearedLevels = new List<string>();
        public List<string> beatenBosses = new List<string>();
        public List<string> unlockedSisters = new List<string>();
        public List<string> gems = new List<string>();
        public bool completed;
        public long completedAt;
        public SaveOptions settings = new SaveOptions();
    }

    [Serializable]
    public class SaveStateData
    {
        public int currentSlot = -1;
    }

    // Three save files plus global options, stored as JSON under one directory.
    public class SaveSystem
    {
        public const string StartingSister = "kanu";
        private const string OptionsFileName = "options.json";
        private const string StateFileName = "state.json";

        private static readonly string[] DefaultScales = { "auto", "1", "2", "3", "4", "5", "6" };
        private static readonly string[] DefaultGems = { "w1", "w2", "w3" };
        private static readonly string[] DefaultSisters = { "cinder", "lumi", "posey" };
        private static readonly KeyValuePair<string, string>[] DefaultBossSisters =
        {
            new KeyValuePair<string, string>("scorch-sphinx", "lumi"),
            new KeyValuePair<string, string>("glacier-mammoth", "cinder"),
            new KeyValuePair<string, string>("miasma-mecha", "posey")
        };

        private readonly string rootDir;
        private readonly int version;
        private readonly string[] scales;
        private readonly float volumeStep;
        private readonly List<string> gemIds;
        private readonly List<string> sisterIds;
        private readonly Dictionary<string, string> bossSisters;
        private readonly SaveProgress[] slots;
        private readonly SaveOptions defaultOptions;
        private SaveStateData state = new SaveStateData();

        public SaveOptions Options { get; private set; }
        public int CurrentSlot { get; private set; } = -1;
        public int LastUsedSlot { get { return FindLastUsed(); } }
        public int SlotCount { get { return slots.Length; } }
        public IReadOnlyList<SaveProgress> Slots { get { return slots; } }

        public SaveSystem(string rootDir, SettingsData settings)
            : this(rootDir, settings, null, null, null)
        {
        }

        public SaveSystem(string rootDir, SettingsData settings, IEnumerable<string> gemIds,
            IEnumerable<string> sisterIds, IDictionary<string, string> bossSisters)
        {
            if (string.IsNullOrEmpty(rootDir)) throw new ArgumentException("Save root directory is required.", "rootDir");
            this.rootDir = rootDir;
            version = 1;
            scales = (string[])DefaultScales.Clone();
            volumeStep = 0.05f;
            this.gemIds = CopyIds(gemIds, DefaultGems);
            this.sisterIds = CopyIds(sisterIds, DefaultSisters);
            this.bossSisters = CopyBossSisters(bossSisters);
            slots = new SaveProgress[3];
            defaultOptions = DefaultOptions(settings);
            defaultOptions.pixelScale = "auto";
            Options = defaultOptions.Clone();
            try { Directory.CreateDirectory(this.rootDir); }
            catch (Exception) { /* Loading and writing handle IO failures. */ }
            Load();
        }

        private static SaveOptions DefaultOptions(SettingsData settings)
        {
            AudioCfg audio = settings != null ? settings.audio : null;
            SaveOptions options = new SaveOptions();
            if (audio != null)
            {
                options.musicVolume = Clamp01(audio.musicVolume);
                options.sfxVolume = Clamp01(audio.sfxVolume);
            }
            return options;
        }

        private static List<string> CopyIds(IEnumerable<string> source, string[] fallback)
        {
            List<string> result = new List<string>();
            if (source != null)
            {
                foreach (string id in source)
                {
                    if (!string.IsNullOrEmpty(id) && !result.Contains(id)) result.Add(id);
                }
            }
            if (result.Count == 0) result.AddRange(fallback);
            return result;
        }

        private static Dictionary<string, string> CopyBossSisters(IDictionary<string, string> source)
        {
            Dictionary<string, string> result = new Dictionary<string, string>();
            if (source != null)
            {
                foreach (KeyValuePair<string, string> pair in source)
                {
                    if (!string.IsNullOrEmpty(pair.Key) && !string.IsNullOrEmpty(pair.Value)) result[pair.Key] = pair.Value;
                }
            }
            if (result.Count == 0)
            {
                for (int i = 0; i < DefaultBossSisters.Length; i++)
                {
                    result[DefaultBossSisters[i].Key] = DefaultBossSisters[i].Value;
                }
            }
            return result;
        }

        // ---------- Files ----------

        private string SlotPath(int index)
        {
            return Path.Combine(rootDir, "slot-" + (index + 1) + ".json");
        }

        public void Reload()
        {
            Load();
        }

        public void Load()
        {
            Options = defaultOptions.Clone();
            for (int i = 0; i < slots.Length; i++)
            {
                SaveProgress raw = ReadJson<SaveProgress>(SlotPath(i));
                slots[i] = NormalizeSlot(raw);
            }
            SaveOptions rawOptions = ReadJson<SaveOptions>(Path.Combine(rootDir, OptionsFileName));
            if (rawOptions != null) ApplyRawOptions(rawOptions);
            if (!IsValidScale(Options.pixelScale)) Options.pixelScale = "auto";
            SaveStateData rawState = ReadJson<SaveStateData>(Path.Combine(rootDir, StateFileName));
            state = rawState ?? new SaveStateData();
            if (state.currentSlot >= 0 && state.currentSlot < slots.Length && slots[state.currentSlot] != null)
            {
                CurrentSlot = state.currentSlot;
            }
            else
            {
                CurrentSlot = FindLastUsed();
            }
        }

        public bool SaveOptions()
        {
            return WriteJson(Path.Combine(rootDir, OptionsFileName), Options);
        }

        public void LoadOptions()
        {
            Options = defaultOptions.Clone();
            SaveOptions raw = ReadJson<SaveOptions>(Path.Combine(rootDir, OptionsFileName));
            if (raw != null) ApplyRawOptions(raw);
            if (!IsValidScale(Options.pixelScale)) Options.pixelScale = "auto";
        }

        private void SaveState()
        {
            state.currentSlot = CurrentSlot;
            WriteJson(Path.Combine(rootDir, StateFileName), state);
        }

        private static string BackupPath(string path)
        {
            return path + ".bak";
        }

        private static string TempPath(string path)
        {
            return path + ".tmp";
        }

        private static void TryDeleteFile(string path)
        {
            try
            {
                if (File.Exists(path)) File.Delete(path);
            }
            catch (Exception) { }
        }

        private static void DeleteJsonFileSet(string path)
        {
            TryDeleteFile(path);
            TryDeleteFile(BackupPath(path));
            TryDeleteFile(TempPath(path));
            TryDeleteFile(TempPath(BackupPath(path)));
        }

        private static void WriteTextFile(string path, string text)
        {
            byte[] bytes = new UTF8Encoding(false).GetBytes(text);
            using (FileStream stream = new FileStream(path, FileMode.Create, FileAccess.Write, FileShare.None))
            {
                stream.Write(bytes, 0, bytes.Length);
                stream.Flush(true);
            }
        }

        private static void AtomicReplace(string tempPath, string targetPath)
        {
            if (File.Exists(targetPath)) File.Replace(tempPath, targetPath, null);
            else File.Move(tempPath, targetPath);
        }

        private static bool TryReadJsonFile<T>(string path, out T value) where T : class, new()
        {
            value = null;
            try
            {
                if (!File.Exists(path)) return false;
                string text = File.ReadAllText(path);
                if (string.IsNullOrWhiteSpace(text)) return false;
                value = JsonUtility.FromJson<T>(text);
                return value != null;
            }
            catch (Exception)
            {
                value = null;
                return false;
            }
        }

        private static void RestoreFromBackup<T>(string path, T value) where T : class, new()
        {
            string tempPath = TempPath(path);
            try
            {
                WriteTextFile(tempPath, JsonUtility.ToJson(value, true));
                AtomicReplace(tempPath, path);
            }
            catch (Exception) { }
            finally
            {
                TryDeleteFile(tempPath);
            }
        }

        private static T ReadJson<T>(string path) where T : class, new()
        {
            // A crash before replace can leave a stale temp file. The old main
            // file is still the last good copy, so discard leftover temp files.
            TryDeleteFile(TempPath(path));
            TryDeleteFile(TempPath(BackupPath(path)));
            T value;
            if (TryReadJsonFile<T>(path, out value)) return value;
            T backup;
            if (TryReadJsonFile<T>(BackupPath(path), out backup))
            {
                RestoreFromBackup(path, backup);
                return backup;
            }
            return null;
        }

        private static bool WriteJson<T>(string path, T value) where T : class, new()
        {
            string tempPath = TempPath(path);
            string backupPath = BackupPath(path);
            string backupTempPath = TempPath(backupPath);
            try
            {
                string dir = Path.GetDirectoryName(path);
                if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
                string json = JsonUtility.ToJson(value, true);
                WriteTextFile(tempPath, json);
                // Only replace the backup with a main file that parses as a
                // valid save. A corrupt main never overwrites the last good copy.
                T existing;
                if (TryReadJsonFile<T>(path, out existing))
                {
                    string previous = File.ReadAllText(path);
                    WriteTextFile(backupTempPath, previous);
                    AtomicReplace(backupTempPath, backupPath);
                }
                AtomicReplace(tempPath, path);
                return true;
            }
            catch (Exception)
            {
                return false;
            }
            finally
            {
                TryDeleteFile(tempPath);
                TryDeleteFile(backupTempPath);
            }
        }

        // ---------- Slots ----------

        public bool HasAnySave()
        {
            for (int i = 0; i < slots.Length; i++)
            {
                if (slots[i] != null) return true;
            }
            return false;
        }

        public SaveProgress GetSlot(int index)
        {
            if (index < 0 || index >= slots.Length) return null;
            return slots[index];
        }

        public int FindLastUsed()
        {
            int best = -1;
            long bestTime = -1;
            for (int i = 0; i < slots.Length; i++)
            {
                SaveProgress slot = slots[i];
                if (slot != null && slot.updatedAt > bestTime)
                {
                    best = i;
                    bestTime = slot.updatedAt;
                }
            }
            return best;
        }

        public bool SetCurrentSlot(int index)
        {
            if (index < 0 || index >= slots.Length) return false;
            CurrentSlot = index;
            SaveState();
            return true;
        }

        public SaveProgress CurrentProgress()
        {
            return CurrentSlot >= 0 && CurrentSlot < slots.Length ? slots[CurrentSlot] : null;
        }

        public SaveProgress NewProgress()
        {
            long now = NowMs();
            SaveProgress progress = new SaveProgress
            {
                version = version,
                createdAt = now,
                updatedAt = now,
                clearedLevels = new List<string>(),
                beatenBosses = new List<string>(),
                unlockedSisters = new List<string> { StartingSister },
                gems = new List<string>(),
                completed = false,
                completedAt = 0,
                settings = Options.Clone()
            };
            return progress;
        }

        public SaveProgress WriteSlot(int index, SaveProgress progress, bool touch = true)
        {
            if (index < 0 || index >= slots.Length || progress == null) return null;
            if (touch) progress.updatedAt = NowMs();
            progress.version = version;
            progress.settings = Options.Clone();
            SaveProgress clean = NormalizeSlot(progress);
            slots[index] = clean;
            CurrentSlot = index;
            WriteJson(SlotPath(index), clean);
            SaveState();
            return clean;
        }

        public bool DeleteSlot(int index)
        {
            if (index < 0 || index >= slots.Length) return false;
            slots[index] = null;
            DeleteJsonFileSet(SlotPath(index));
            if (CurrentSlot == index) CurrentSlot = FindLastUsed();
            SaveState();
            return true;
        }

        public void EraseAll()
        {
            for (int i = 0; i < slots.Length; i++)
            {
                slots[i] = null;
                DeleteJsonFileSet(SlotPath(i));
            }
            CurrentSlot = -1;
            SaveState();
        }

        // ---------- Progress rules ----------

        private SaveProgress NormalizeSlot(SaveProgress raw)
        {
            if (raw == null) return null;
            long now = NowMs();
            SaveProgress slot = new SaveProgress
            {
                version = version,
                createdAt = raw.createdAt > 0 ? raw.createdAt : now,
                updatedAt = raw.updatedAt > 0 ? raw.updatedAt : now,
                clearedLevels = UniqueList(raw.clearedLevels, null, -1),
                beatenBosses = UniqueList(raw.beatenBosses, null, -1),
                unlockedSisters = UniqueList(raw.unlockedSisters, null, -1),
                gems = UniqueList(raw.gems, gemIds, gemIds.Count),
                completed = raw.completed,
                completedAt = raw.completedAt > 0 ? raw.completedAt : 0,
                settings = raw.settings != null ? raw.settings.Clone() : Options.Clone()
            };
            ApplyRawOptionsTo(slot.settings);
            return ApplyRules(slot);
        }

        private SaveProgress ApplyRules(SaveProgress slot)
        {
            if (slot == null) return null;
            if (slot.clearedLevels == null) slot.clearedLevels = new List<string>();
            if (slot.beatenBosses == null) slot.beatenBosses = new List<string>();
            if (slot.unlockedSisters == null) slot.unlockedSisters = new List<string>();
            if (slot.gems == null) slot.gems = new List<string>();
            HashSet<string> unlocked = new HashSet<string> { StartingSister };
            for (int i = 0; i < slot.unlockedSisters.Count; i++)
            {
                string id = slot.unlockedSisters[i];
                if (id == StartingSister || sisterIds.Contains(id)) unlocked.Add(id);
            }
            for (int i = 0; i < slot.beatenBosses.Count; i++)
            {
                string sister;
                if (bossSisters.TryGetValue(slot.beatenBosses[i], out sister)) unlocked.Add(sister);
            }
            slot.unlockedSisters.Clear();
            slot.unlockedSisters.Add(StartingSister);
            for (int i = 0; i < sisterIds.Count; i++)
            {
                if (unlocked.Contains(sisterIds[i])) slot.unlockedSisters.Add(sisterIds[i]);
            }
            return slot;
        }

        private static List<string> UniqueList(List<string> source, List<string> allowed, int maxCount)
        {
            List<string> result = new List<string>();
            if (source == null) return result;
            for (int i = 0; i < source.Count; i++)
            {
                string item = source[i];
                if (string.IsNullOrEmpty(item) || result.Contains(item)) continue;
                if (allowed != null && !allowed.Contains(item)) continue;
                result.Add(item);
                if (maxCount >= 0 && result.Count >= maxCount) break;
            }
            return result;
        }

        private void ApplyRawOptions(SaveOptions raw)
        {
            if (raw == null) return;
            Options.musicVolume = Clamp01(raw.musicVolume);
            Options.sfxVolume = Clamp01(raw.sfxVolume);
            if (IsValidScale(raw.pixelScale)) Options.pixelScale = raw.pixelScale;
            Options.mazeMap = raw.mazeMap;
        }

        private void ApplyRawOptionsTo(SaveOptions options)
        {
            if (options == null) return;
            options.musicVolume = Clamp01(options.musicVolume);
            options.sfxVolume = Clamp01(options.sfxVolume);
            if (!IsValidScale(options.pixelScale)) options.pixelScale = "auto";
        }

        public bool AddClearedLevel(SaveProgress progress, string levelId)
        {
            if (progress == null || string.IsNullOrEmpty(levelId)) return false;
            EnsureLists(progress);
            if (progress.clearedLevels.Contains(levelId)) return false;
            progress.clearedLevels.Add(levelId);
            return true;
        }

        public bool AddClearedLevel(string levelId)
        {
            SaveProgress progress = CurrentProgress();
            if (!AddClearedLevel(progress, levelId)) return false;
            WriteSlot(CurrentSlot, progress);
            return true;
        }

        public bool AddBeatenBoss(SaveProgress progress, string bossId, string sister = null, string levelId = null)
        {
            if (progress == null || string.IsNullOrEmpty(bossId)) return false;
            EnsureLists(progress);
            bool changed = false;
            if (!progress.beatenBosses.Contains(bossId))
            {
                progress.beatenBosses.Add(bossId);
                changed = true;
            }
            string freed = sister;
            if (string.IsNullOrEmpty(freed)) bossSisters.TryGetValue(bossId, out freed);
            if (!string.IsNullOrEmpty(freed) && !progress.unlockedSisters.Contains(freed))
            {
                if (freed == StartingSister || sisterIds.Contains(freed))
                {
                    progress.unlockedSisters.Add(freed);
                    changed = true;
                }
            }
            if (!string.IsNullOrEmpty(levelId) && AddClearedLevel(progress, levelId)) changed = true;
            ApplyRules(progress);
            return changed;
        }

        public bool AddBeatenBoss(string bossId, string sister = null, string levelId = null)
        {
            SaveProgress progress = CurrentProgress();
            if (!AddBeatenBoss(progress, bossId, sister, levelId)) return false;
            WriteSlot(CurrentSlot, progress);
            return true;
        }

        public bool SetGem(SaveProgress progress, string gemId, bool have = true)
        {
            if (progress == null || string.IsNullOrEmpty(gemId) || !gemIds.Contains(gemId)) return false;
            EnsureLists(progress);
            int at = progress.gems.IndexOf(gemId);
            if (have && at < 0)
            {
                progress.gems.Add(gemId);
                return true;
            }
            if (!have && at >= 0)
            {
                progress.gems.RemoveAt(at);
                return true;
            }
            return false;
        }

        public bool SetGem(string gemId, bool have = true)
        {
            SaveProgress progress = CurrentProgress();
            if (!SetGem(progress, gemId, have)) return false;
            WriteSlot(CurrentSlot, progress);
            return true;
        }

        public bool MarkComplete(SaveProgress progress)
        {
            if (progress == null) return false;
            bool changed = !progress.completed;
            progress.completed = true;
            if (progress.completedAt <= 0) progress.completedAt = NowMs();
            return changed;
        }

        public bool MarkComplete()
        {
            SaveProgress progress = CurrentProgress();
            if (!MarkComplete(progress)) return false;
            WriteSlot(CurrentSlot, progress);
            return true;
        }

        public bool UnlockSister(SaveProgress progress, string sisterId)
        {
            if (progress == null || string.IsNullOrEmpty(sisterId)) return false;
            if (sisterId != StartingSister && !sisterIds.Contains(sisterId)) return false;
            EnsureLists(progress);
            if (progress.unlockedSisters.Contains(sisterId)) return false;
            progress.unlockedSisters.Add(sisterId);
            ApplyRules(progress);
            return true;
        }

        public bool UnlockSister(string sisterId)
        {
            SaveProgress progress = CurrentProgress();
            if (!UnlockSister(progress, sisterId)) return false;
            WriteSlot(CurrentSlot, progress);
            return true;
        }

        public bool HasClearedLevel(string levelId)
        {
            SaveProgress progress = CurrentProgress();
            return progress != null && progress.clearedLevels != null && progress.clearedLevels.Contains(levelId);
        }

        public bool HasBeatenBoss(string bossId)
        {
            SaveProgress progress = CurrentProgress();
            return progress != null && progress.beatenBosses != null && progress.beatenBosses.Contains(bossId);
        }

        public bool IsSisterUnlocked(string sisterId)
        {
            if (sisterId == StartingSister) return true;
            SaveProgress progress = CurrentProgress();
            return progress != null && progress.unlockedSisters != null && progress.unlockedSisters.Contains(sisterId);
        }

        public bool IsGemCollected(string gemId)
        {
            SaveProgress progress = CurrentProgress();
            return progress != null && progress.gems != null && progress.gems.Contains(gemId);
        }

        public bool WorldCleared(WorldDef world)
        {
            return world != null && HasBeatenBoss(world.bossId);
        }

        public bool WorldCleared(SaveProgress progress, WorldDef world)
        {
            return progress != null && world != null && !string.IsNullOrEmpty(world.bossId) &&
                   progress.beatenBosses != null && progress.beatenBosses.Contains(world.bossId);
        }

        // True when every sister named by the final boss sealedBy list is free.
        public bool FinalUnlocked(IEnumerable<string> sealedBy)
        {
            if (sealedBy == null) return false;
            int count = 0;
            foreach (string sister in sealedBy)
            {
                if (string.IsNullOrEmpty(sister)) continue;
                count++;
                if (!IsSisterUnlocked(sister)) return false;
            }
            return count > 0;
        }

        public bool FinalUnlocked(params string[] sealedBy)
        {
            return FinalUnlocked((IEnumerable<string>)sealedBy);
        }

        public bool FinalUnlocked(SaveProgress progress, IEnumerable<string> sealedBy)
        {
            if (progress == null || sealedBy == null) return false;
            int count = 0;
            foreach (string sister in sealedBy)
            {
                if (string.IsNullOrEmpty(sister)) continue;
                count++;
                if (sister != StartingSister &&
                    (progress.unlockedSisters == null || !progress.unlockedSisters.Contains(sister))) return false;
            }
            return count > 0;
        }

        private static void EnsureLists(SaveProgress progress)
        {
            if (progress.clearedLevels == null) progress.clearedLevels = new List<string>();
            if (progress.beatenBosses == null) progress.beatenBosses = new List<string>();
            if (progress.unlockedSisters == null) progress.unlockedSisters = new List<string>();
            if (progress.gems == null) progress.gems = new List<string>();
        }

        // ---------- Options ----------

        private bool IsValidScale(string value)
        {
            for (int i = 0; i < scales.Length; i++)
            {
                if (scales[i] == value) return true;
            }
            return false;
        }

        public bool SetOption(string key, object value)
        {
            if (key == "musicVolume" || key == "sfxVolume")
            {
                float next = RoundHundred(Clamp01(Convert.ToSingle(value)));
                if (key == "musicVolume")
                {
                    if (Math.Abs(Options.musicVolume - next) < 0.0001f) return false;
                    Options.musicVolume = next;
                }
                else
                {
                    if (Math.Abs(Options.sfxVolume - next) < 0.0001f) return false;
                    Options.sfxVolume = next;
                }
            }
            else if (key == "pixelScale")
            {
                string next = value != null ? value.ToString() : "";
                if (!IsValidScale(next) || Options.pixelScale == next) return false;
                Options.pixelScale = next;
            }
            else if (key == "mazeMap")
            {
                bool next = Convert.ToBoolean(value);
                if (Options.mazeMap == next) return false;
                Options.mazeMap = next;
            }
            else
            {
                return false;
            }
            SaveOptions();
            SaveProgress current = CurrentProgress();
            if (current != null)
            {
                current.settings = Options.Clone();
                WriteSlot(CurrentSlot, current, false);
            }
            return true;
        }

        public bool AdoptSettings(SaveOptions snapshot)
        {
            if (snapshot == null) return false;
            bool changed = false;
            float music = RoundHundred(Clamp01(snapshot.musicVolume));
            float sfx = RoundHundred(Clamp01(snapshot.sfxVolume));
            if (Math.Abs(Options.musicVolume - music) > 0.0001f) { Options.musicVolume = music; changed = true; }
            if (Math.Abs(Options.sfxVolume - sfx) > 0.0001f) { Options.sfxVolume = sfx; changed = true; }
            if (IsValidScale(snapshot.pixelScale) && Options.pixelScale != snapshot.pixelScale)
            {
                Options.pixelScale = snapshot.pixelScale;
                changed = true;
            }
            if (Options.mazeMap != snapshot.mazeMap)
            {
                Options.mazeMap = snapshot.mazeMap;
                changed = true;
            }
            if (changed) SaveOptions();
            return changed;
        }

        public bool StepVolume(string row, int dir)
        {
            string key;
            if (row == "music" || row == "musicVolume") key = "musicVolume";
            else if (row == "sfx" || row == "sfxVolume") key = "sfxVolume";
            else return false;
            float current = key == "musicVolume" ? Options.musicVolume : Options.sfxVolume;
            float next = Clamp01(current + dir * volumeStep);
            return SetOption(key, RoundHundred(next));
        }

        public bool CycleScale(int dir)
        {
            int at = 0;
            for (int i = 0; i < scales.Length; i++)
            {
                if (scales[i] == Options.pixelScale) { at = i; break; }
            }
            int n = scales.Length;
            int next = ((at + dir) % n + n) % n;
            return SetOption("pixelScale", scales[next]);
        }

        public bool ToggleMazeMap()
        {
            return SetOption("mazeMap", !Options.mazeMap);
        }

        private static float Clamp01(float value)
        {
            if (float.IsNaN(value)) return 0f;
            return Math.Max(0f, Math.Min(1f, value));
        }

        private static float RoundHundred(float value)
        {
            return (float)Math.Round(value * 100f) / 100f;
        }

        private static long NowMs()
        {
            return (long)(DateTime.UtcNow - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalMilliseconds;
        }
    }
}
