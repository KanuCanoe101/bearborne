using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using UnityEngine;

namespace Bearborne
{
    // Runtime WAV bank for the Unity port. Every SFX and music clip is cached
    // at load time. Music uses pooled AudioSources so tracks can crossfade,
    // queue after a fade-out, and layer the final boss phase 2 track in sync.
    public class AudioBank
    {
        [Serializable]
        public class MusicPlayerConfig
        {
            public float crossfadeSeconds = 0.45f;
            public float fadeInSeconds = 0.35f;
            public float fadeOutSeconds = 0.6f;
            public float bossDefeatFadeSeconds = 0.7f;
            public float stageClearFadeOutSeconds = 0.5f;
            public float gameoverFadeOutSeconds = 0.7f;
            public float endingFadeOutSeconds = 0.8f;
            public float layerFadeSeconds = 0.25f;
        }

        [Serializable]
        public class MusicConfigFile
        {
            public MusicPlayerConfig player = new MusicPlayerConfig();
        }

        private class MusicVoice
        {
            public string id;
            public AudioClip clip;
            public AudioSource source;
            public float level = 1f;
            public float gain = 1f;
            public float fadeInLeft;
            public float fadeInTotal;
            public float fadeOutLeft;
            public float fadeOutTotal;
            public float fadeFrom;
            public float age;
            public bool loop;
        }

        private const string RiftBase = "boss-rift-warden";
        private const string RiftLayer = "boss-rift-warden-p2";

        private readonly SettingsData settings;
        private readonly Dictionary<string, AudioClip> clips = new Dictionary<string, AudioClip>();
        private readonly Dictionary<string, float> lastPlayed = new Dictionary<string, float>();
        private readonly List<AudioSource> voices = new List<AudioSource>();
        private readonly List<AudioSource> musicSources = new List<AudioSource>();
        private readonly List<MusicVoice> outgoing = new List<MusicVoice>();
        private MusicPlayerConfig playerConfig = new MusicPlayerConfig();
        private MusicVoice mainVoice;
        private MusicVoice layerVoice;
        private string musicName;
        private string layerName;
        private string pendingId;
        private float pendingAt;
        private float pendingFadeIn;
        private float musicClock;
        private float sfxGain;
        private float musicGain;
        private int nextVoice;
        public int LoadedSfx { get; private set; }
        public int LoadedMusic { get; private set; }
        public string CurrentMusic { get { return !string.IsNullOrEmpty(layerName) ? layerName : musicName; } }
        public string CurrentBaseMusic { get { return musicName; } }
        public string CurrentLayer { get { return layerName; } }
        public string PendingMusic { get { return pendingId; } }
        public bool HasMainVoice { get { return mainVoice != null; } }
        public bool HasLayerVoice { get { return layerVoice != null; } }
        public int OutgoingVoiceCount { get { return outgoing.Count; } }
        public float MainVoiceGain { get { return mainVoice != null ? mainVoice.gain : 0f; } }
        public string MainVoiceId { get { return mainVoice != null ? mainVoice.id : null; } }
        public string PendingMusicId { get { return pendingId; } }
        public float MusicClock { get { return musicClock; } }
        public float MusicGain { get { return musicGain; } }
        public float SfxGain { get { return sfxGain; } }

        private static readonly HashSet<string> MusicNames = new HashSet<string>
        {
            "title", "select", "gameover", "stage-clear", "ending", "credits"
        };

        public static bool IsMusicName(string id)
        {
            if (string.IsNullOrEmpty(id)) return false;
            return MusicNames.Contains(id) || id.StartsWith("stage-") || id.StartsWith("boss-");
        }

        public AudioBank(SettingsData settings)
        {
            this.settings = settings;
            ApplyVolumes(settings != null && settings.audio != null ? settings.audio.musicVolume : 0.6f,
                settings != null && settings.audio != null ? settings.audio.sfxVolume : 0.8f);
        }

        public void ApplyVolumes(float musicVolume, float sfxVolume)
        {
            AudioCfg cfg = settings != null && settings.audio != null ? settings.audio : new AudioCfg();
            bool enabled = cfg.enabled;
            musicGain = enabled ? Mathf.Clamp01(cfg.musicMaster * musicVolume) : 0f;
            sfxGain = enabled ? Mathf.Clamp01(cfg.sfxMaster * sfxVolume) : 0f;
            RefreshMusicVolumes();
            if (musicGain > 0f)
            {
                if (mainVoice != null && mainVoice.source != null && !mainVoice.source.isPlaying) mainVoice.source.Play();
                if (layerVoice != null && layerVoice.source != null && !layerVoice.source.isPlaying) layerVoice.source.Play();
            }
        }

        private void RefreshMusicVolumes()
        {
            ApplyVoiceVolume(mainVoice);
            ApplyVoiceVolume(layerVoice);
            for (int i = 0; i < outgoing.Count; i++) ApplyVoiceVolume(outgoing[i]);
        }

        private void ApplyVoiceVolume(MusicVoice v)
        {
            if (v == null || v.source == null) return;
            v.source.volume = Mathf.Clamp01(musicGain * v.gain * v.level);
        }

        public void Load()
        {
            if (musicSources.Count > 0) return;
            GameObject audioGo = new GameObject("Audio Bank");
            for (int i = 0; i < 8; i++)
            {
                AudioSource source = audioGo.AddComponent<AudioSource>();
                source.playOnAwake = false;
                source.spatialBlend = 0f;
                voices.Add(source);
            }
            for (int i = 0; i < 6; i++)
            {
                AudioSource source = audioGo.AddComponent<AudioSource>();
                source.playOnAwake = false;
                source.spatialBlend = 0f;
                source.loop = true;
                source.volume = 0f;
                musicSources.Add(source);
            }
            LoadPlayerConfig();

            string audioDir = Path.Combine(Application.streamingAssetsPath, "audio");
            if (!Directory.Exists(audioDir)) return;
            string[] files = Directory.GetFiles(audioDir, "*.wav");
            Array.Sort(files, StringComparer.Ordinal);
            for (int i = 0; i < files.Length; i++)
            {
                string id = Path.GetFileNameWithoutExtension(files[i]);
                AudioClip clip = LoadClip("audio/" + id + ".wav");
                if (clip == null) continue;
                // On Windows gameOver.wav can keep its old case in an incremental
                // build output; normalize it to the music id gameover.
                string key = string.Equals(id, "gameover", StringComparison.OrdinalIgnoreCase) ? "gameover" : id;
                clips[key] = clip;
                if (IsMusicName(key)) LoadedMusic++;
                else LoadedSfx++;
            }
        }

        private void LoadPlayerConfig()
        {
            try
            {
                string path = Path.Combine(Application.streamingAssetsPath, "data/music.json");
                if (!File.Exists(path)) return;
                MusicConfigFile cfg = JsonUtility.FromJson<MusicConfigFile>(File.ReadAllText(path));
                if (cfg != null && cfg.player != null) playerConfig = cfg.player;
            }
            catch (Exception)
            {
                // Keep defaults when the music config cannot be read.
            }
        }

        public void Play(string id)
        {
            if (string.IsNullOrEmpty(id) || sfxGain <= 0f || voices.Count == 0) return;
            AudioClip clip;
            if (!clips.TryGetValue(id, out clip) || clip == null)
            {
                if (!clips.TryGetValue("sfx-" + id, out clip) || clip == null) return;
            }
            float now = Time.unscaledTime;
            float last;
            if (lastPlayed.TryGetValue(id, out last) && now - last < 0.04f) return;
            lastPlayed[id] = now;
            AudioSource source = voices[nextVoice % voices.Count];
            nextVoice++;
            source.volume = sfxGain;
            source.PlayOneShot(clip, 1f);
        }

        public bool PlayMusic(string id)
        {
            return PlayMusic(id, -1f, -1f, false);
        }

        // Normal track change: crossfade out the old track and fade in the new
        // one. fadeSeconds/fadeInSeconds < 0 use the music.json player defaults.
        public bool PlayMusic(string id, float fadeSeconds, float fadeInSeconds = -1f, bool restart = false)
        {
            if (musicSources.Count == 0 || string.IsNullOrEmpty(id)) return false;
            if (IsLayerTrack(id))
            {
                string baseId = BaseTrackForLayer(id);
                if (musicName != baseId || (mainVoice == null && pendingId != baseId))
                {
                    if (!PlayMusic(baseId, fadeSeconds, fadeInSeconds, restart)) return false;
                }
                return SetLayer(id, fadeSeconds, fadeInSeconds);
            }

            AudioClip clip;
            if (!clips.TryGetValue(id, out clip) || clip == null) return false;
            if (!restart && musicName == id && (mainVoice != null || pendingId == id))
            {
                ClearLayer(-1f);
                if (mainVoice != null && mainVoice.source != null && !mainVoice.source.isPlaying) mainVoice.source.Play();
                return true;
            }

            float fade = fadeSeconds >= 0f ? fadeSeconds : playerConfig.crossfadeSeconds;
            float fadeIn = fadeInSeconds >= 0f ? fadeInSeconds : fade;
            if (pendingId != null)
            {
                pendingId = null;
                pendingFadeIn = 0f;
            }
            if (layerVoice != null)
            {
                float layerFade = fade > 0f ? Mathf.Min(Mathf.Max(fade, 0.25f), 0.4f) : 0f;
                BeginFadeOut(layerVoice, layerFade);
                layerVoice = null;
            }
            layerName = null;
            if (mainVoice != null)
            {
                BeginFadeOut(mainVoice, fade);
                mainVoice = null;
            }
            musicName = id;
            if (StartMainVoice(id, clip, fadeIn, 0, id != "stage-clear") == null) return false;
            return true;
        }

        public void SetMusic(string id)
        {
            if (musicSources.Count > 0) PlayMusic(id);
        }

        // Queue a track to start after the current one has faded out for
        // afterFadeSeconds (used by stage clear, game over and ending screens).
        public bool PlayMusicAfterFade(string id, float afterFadeSeconds, float fadeInSeconds = -1f)
        {
            if (musicSources.Count == 0 || string.IsNullOrEmpty(id)) return false;
            if (IsLayerTrack(id)) return PlayMusic(id, -1f, fadeInSeconds);
            AudioClip clip;
            if (!clips.TryGetValue(id, out clip) || clip == null) return false;
            float after = Mathf.Max(0f, afterFadeSeconds);
            float fadeIn = fadeInSeconds >= 0f ? fadeInSeconds : playerConfig.fadeInSeconds;
            if (after <= 0f) return PlayMusic(id, 0f, fadeIn, true);

            if (pendingId != null)
            {
                pendingId = null;
                pendingFadeIn = 0f;
            }
            if (layerVoice != null)
            {
                BeginFadeOut(layerVoice, Mathf.Min(after, 0.4f));
                layerVoice = null;
            }
            layerName = null;
            bool hasOutgoing = outgoing.Count > 0;
            if (mainVoice != null)
            {
                BeginFadeOut(mainVoice, after);
                mainVoice = null;
                hasOutgoing = true;
            }
            if (!hasOutgoing)
            {
                musicName = id;
                if (StartMainVoice(id, clip, fadeIn, 0, id != "stage-clear") == null) return false;
                return true;
            }
            pendingId = id;
            pendingFadeIn = fadeIn;
            pendingAt = musicClock + after;
            musicName = id;
            return true;
        }

        // Fade the current track (and any layer) out to silence.
        public bool FadeOut(float seconds = -1f)
        {
            float fade = seconds >= 0f ? seconds : playerConfig.fadeOutSeconds;
            bool changed = false;
            if (pendingId != null)
            {
                pendingId = null;
                pendingFadeIn = 0f;
                changed = true;
            }
            if (layerVoice != null)
            {
                BeginFadeOut(layerVoice, fade);
                layerVoice = null;
                changed = true;
            }
            if (layerName != null)
            {
                layerName = null;
                changed = true;
            }
            if (mainVoice != null)
            {
                BeginFadeOut(mainVoice, fade);
                mainVoice = null;
                changed = true;
            }
            if (!string.IsNullOrEmpty(musicName))
            {
                musicName = null;
                changed = true;
            }
            return changed;
        }

        public void Stop()
        {
            ReleaseVoice(mainVoice);
            ReleaseVoice(layerVoice);
            mainVoice = null;
            layerVoice = null;
            for (int i = 0; i < outgoing.Count; i++) ReleaseVoice(outgoing[i]);
            outgoing.Clear();
            pendingId = null;
            pendingFadeIn = 0f;
            musicName = null;
            layerName = null;
        }

        // Phase 2 layer: start boss-rift-warden-p2 at the current sample of
        // the main boss-rift-warden loop so both stay in sync.
        public bool SetLayer(string id, float fadeSeconds = -1f, float fadeInSeconds = -1f)
        {
            if (musicSources.Count == 0 || string.IsNullOrEmpty(id)) return false;
            if (!IsLayerTrack(id)) return false;
            string baseId = BaseTrackForLayer(id);
            if (musicName != baseId || mainVoice == null) return false;
            AudioClip clip;
            if (!clips.TryGetValue(id, out clip) || clip == null) return false;
            if (layerName == id && layerVoice != null) return true;
            float outFade = fadeSeconds >= 0f ? fadeSeconds : playerConfig.layerFadeSeconds;
            float inFade = fadeInSeconds >= 0f ? fadeInSeconds : outFade;
            if (layerVoice != null)
            {
                BeginFadeOut(layerVoice, outFade);
                layerVoice = null;
            }
            int offset = SyncSampleOffset(mainVoice.source, mainVoice.clip, clip);
            layerVoice = StartVoice(id, clip, 1f, inFade, offset, true);
            layerName = layerVoice != null ? id : null;
            return layerVoice != null;
        }

        public bool ClearLayer(float fadeSeconds = -1f)
        {
            if (layerName == null && layerVoice == null) return false;
            float fade = fadeSeconds >= 0f ? fadeSeconds : playerConfig.layerFadeSeconds;
            if (layerVoice != null)
            {
                BeginFadeOut(layerVoice, fade);
                layerVoice = null;
            }
            layerName = null;
            return true;
        }

        private static bool IsLayerTrack(string id)
        {
            return id == RiftLayer;
        }

        private static string BaseTrackForLayer(string id)
        {
            return id == RiftLayer ? RiftBase : null;
        }

        private MusicVoice StartMainVoice(string id, AudioClip clip, float fadeIn, int offsetSamples, bool loop)
        {
            MusicVoice voice = StartVoice(id, clip, 1f, fadeIn, offsetSamples, loop);
            if (voice != null) mainVoice = voice;
            return voice;
        }

        private MusicVoice StartVoice(string id, AudioClip clip, float level, float fadeIn, int offsetSamples, bool loop)
        {
            AudioSource source = AcquireMusicSource();
            if (source == null) return null;
            MusicVoice v = new MusicVoice
            {
                id = id,
                clip = clip,
                source = source,
                level = level,
                loop = loop,
                gain = fadeIn > 0f ? 0f : 1f,
                fadeInLeft = Mathf.Max(0f, fadeIn),
                fadeInTotal = Mathf.Max(0f, fadeIn)
            };
            source.Stop();
            source.clip = clip;
            source.loop = loop;
            source.volume = 0f;
            source.Play();
            if (offsetSamples > 0 && clip != null && clip.samples > 0)
            {
                try
                {
                    source.timeSamples = ((offsetSamples % clip.samples) + clip.samples) % clip.samples;
                }
                catch (Exception)
                {
                    // Keep playing from the start if the device rejects a seek.
                }
            }
            ApplyVoiceVolume(v);
            return v;
        }

        private AudioSource AcquireMusicSource()
        {
            for (int i = 0; i < musicSources.Count; i++)
            {
                AudioSource source = musicSources[i];
                if (!IsMusicSourceInUse(source)) return source;
            }
            if (outgoing.Count > 0)
            {
                MusicVoice old = outgoing[0];
                outgoing.RemoveAt(0);
                AudioSource source = old.source;
                ReleaseVoice(old);
                return source;
            }
            return null;
        }

        private bool IsMusicSourceInUse(AudioSource source)
        {
            if (source == null) return true;
            if (mainVoice != null && mainVoice.source == source) return true;
            if (layerVoice != null && layerVoice.source == source) return true;
            for (int i = 0; i < outgoing.Count; i++)
            {
                if (outgoing[i].source == source) return true;
            }
            return false;
        }

        private void BeginFadeOut(MusicVoice v, float fade)
        {
            if (v == null) return;
            if (fade <= 0f)
            {
                ReleaseVoice(v);
                return;
            }
            v.fadeOutTotal = fade;
            v.fadeOutLeft = fade;
            v.fadeFrom = v.gain;
            if (!outgoing.Contains(v)) outgoing.Add(v);
        }

        private void ReleaseVoice(MusicVoice v)
        {
            if (v == null) return;
            if (v.source != null)
            {
                v.source.Stop();
                v.source.clip = null;
                v.source.loop = true;
                v.source.volume = 0f;
            }
            v.source = null;
        }

        private static int SyncSampleOffset(AudioSource mainSource, AudioClip mainClip, AudioClip layerClip)
        {
            if (layerClip == null || layerClip.samples <= 0 || layerClip.frequency <= 0) return 0;
            double seconds = 0.0;
            try
            {
                if (mainSource != null && mainClip != null && mainClip.frequency > 0 && mainClip.samples > 0)
                {
                    int mainSamples = mainSource.timeSamples;
                    if (mainSamples > 0) seconds = mainSamples / (double)mainClip.frequency;
                }
            }
            catch (Exception)
            {
                seconds = 0.0;
            }
            long samples = (long)Math.Round(seconds * layerClip.frequency);
            int wrapped = (int)(samples % layerClip.samples);
            if (wrapped < 0) wrapped += layerClip.samples;
            return wrapped;
        }

        // Advance fades, queued starts and the non-looping stage clear jingle.
        // Call from Game.Update with Time.unscaledDeltaTime.
        public void Update(float dt)
        {
            float step = Mathf.Max(0f, dt);
            musicClock += step;

            if (pendingId != null && musicClock >= pendingAt)
            {
                string id = pendingId;
                float fadeIn = pendingFadeIn;
                pendingId = null;
                pendingFadeIn = 0f;
                AudioClip clip;
                if (clips.TryGetValue(id, out clip) && clip != null)
                {
                    musicName = id;
                    StartMainVoice(id, clip, fadeIn, 0, id != "stage-clear");
                }
            }

            for (int i = outgoing.Count - 1; i >= 0; i--)
            {
                MusicVoice v = outgoing[i];
                v.fadeOutLeft = Mathf.Max(0f, v.fadeOutLeft - step);
                if (v.fadeOutLeft <= 0f)
                {
                    ReleaseVoice(v);
                    outgoing.RemoveAt(i);
                    continue;
                }
                v.gain = v.fadeOutTotal > 0f ? v.fadeFrom * (v.fadeOutLeft / v.fadeOutTotal) : 0f;
                ApplyVoiceVolume(v);
            }

            UpdateActiveVoice(mainVoice, step);
            UpdateActiveVoice(layerVoice, step);
        }

        private void UpdateActiveVoice(MusicVoice v, float step)
        {
            if (v == null) return;
            if (v.fadeInLeft > 0f)
            {
                v.fadeInLeft = Mathf.Max(0f, v.fadeInLeft - step);
                v.gain = v.fadeInTotal > 0f ? 1f - (v.fadeInLeft / v.fadeInTotal) : 1f;
            }
            else
            {
                v.gain = 1f;
            }
            v.age += step;
            if (!v.loop && v.clip != null && v.age >= v.clip.length)
            {
                bool wasMain = v == mainVoice;
                bool wasLayer = v == layerVoice;
                ReleaseVoice(v);
                if (wasMain)
                {
                    mainVoice = null;
                    if (musicName == v.id) musicName = null;
                }
                if (wasLayer)
                {
                    layerVoice = null;
                    if (layerName == v.id) layerName = null;
                }
                return;
            }
            ApplyVoiceVolume(v);
        }

        private static AudioClip LoadClip(string relativePath)
        {
            string path = Path.Combine(Application.streamingAssetsPath, relativePath.Replace('/', Path.DirectorySeparatorChar));
            if (!File.Exists(path)) return null;
            byte[] bytes;
            try { bytes = File.ReadAllBytes(path); }
            catch (Exception) { return null; }
            int channels, sampleRate, bits, dataOffset, dataLength;
            if (!ParseWav(bytes, out channels, out sampleRate, out bits, out dataOffset, out dataLength)) return null;
            int bytesPerSample = bits / 8;
            if (bytesPerSample <= 0 || channels <= 0) return null;
            int frames = dataLength / (bytesPerSample * channels);
            if (frames <= 0) return null;
            float[] samples = new float[frames * channels];
            int count = frames * channels;
            if (bits == 16)
            {
                for (int i = 0; i < count; i++)
                {
                    int p = dataOffset + i * 2;
                    samples[i] = (short)(bytes[p] | (bytes[p + 1] << 8)) / 32768f;
                }
            }
            else
            {
                for (int i = 0; i < count; i++)
                {
                    samples[i] = (bytes[dataOffset + i] - 128) / 128f;
                }
            }
            AudioClip clip = AudioClip.Create(Path.GetFileNameWithoutExtension(path), frames, channels, sampleRate, false);
            clip.SetData(samples, 0);
            return clip;
        }

        private static bool ParseWav(byte[] bytes, out int channels, out int sampleRate, out int bits, out int dataOffset, out int dataLength)
        {
            channels = 0; sampleRate = 0; bits = 0; dataOffset = 0; dataLength = 0;
            if (bytes == null || bytes.Length < 44) return false;
            if (Encoding.ASCII.GetString(bytes, 0, 4) != "RIFF" || Encoding.ASCII.GetString(bytes, 8, 4) != "WAVE") return false;
            int pos = 12;
            bool gotFmt = false;
            while (pos + 8 <= bytes.Length)
            {
                string id = Encoding.ASCII.GetString(bytes, pos, 4);
                int size = BitConverter.ToInt32(bytes, pos + 4);
                int body = pos + 8;
                if (size < 0 || body + size > bytes.Length) break;
                if (id == "fmt " && size >= 16)
                {
                    int format = BitConverter.ToInt16(bytes, body);
                    if (format != 1) return false;
                    channels = BitConverter.ToInt16(bytes, body + 2);
                    sampleRate = BitConverter.ToInt32(bytes, body + 4);
                    bits = BitConverter.ToInt16(bytes, body + 14);
                    gotFmt = true;
                }
                else if (id == "data" && gotFmt)
                {
                    dataOffset = body;
                    dataLength = size;
                    return channels > 0 && sampleRate > 0 && (bits == 16 || bits == 8);
                }
                pos = body + size + (size & 1);
            }
            return false;
        }

        public void Dispose()
        {
            Stop();
            foreach (AudioClip clip in clips.Values)
            {
                if (clip != null) UnityEngine.Object.Destroy(clip);
            }
            clips.Clear();
            LoadedSfx = 0;
            LoadedMusic = 0;
            for (int i = 0; i < musicSources.Count; i++)
            {
                if (musicSources[i] != null) UnityEngine.Object.Destroy(musicSources[i]);
            }
            musicSources.Clear();
            for (int i = 0; i < voices.Count; i++)
            {
                if (voices[i] != null) UnityEngine.Object.Destroy(voices[i]);
            }
            voices.Clear();
        }
    }
}
