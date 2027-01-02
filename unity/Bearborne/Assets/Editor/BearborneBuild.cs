using System;
using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace Bearborne.EditorTools
{
    public static class BearborneBuild
    {
        private const string ScenePath = "Assets/Scenes/Main.unity";

        public static void SetupScene()
        {
            Directory.CreateDirectory("Assets/Scenes");
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            var root = new GameObject("Bearborne Game");
            root.AddComponent<BearborneGame>();
            EditorSceneManager.SaveScene(scene, ScenePath);
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };

            PlayerSettings.productName = "Bearborne";
            PlayerSettings.companyName = "KanuCanoe";
            PlayerSettings.defaultScreenWidth = 960;
            PlayerSettings.defaultScreenHeight = 544;
            PlayerSettings.fullScreenMode = FullScreenMode.Windowed;
            PlayerSettings.resizableWindow = true;
            PlayerSettings.runInBackground = true;
            AssetDatabase.SaveAssets();
            Debug.Log("SETUP_OK " + ScenePath);
        }

        public static void VerifyStreamingAssets()
        {
            string repoRoot = RepoRoot();
            SyncStreamingAssets(repoRoot);
        }

        public static void BuildWindows()
        {
            string repoRoot = RepoRoot();
            SyncStreamingAssets(repoRoot);
            SetupScene();
            string projectRoot = Path.Combine(repoRoot, "unity", "Bearborne");
            string outputDir = Path.Combine(projectRoot, "Build", "Windows");
            Directory.CreateDirectory(outputDir);
            string exePath = Path.Combine(outputDir, "BearborneSlice.exe");

            BuildPlayerOptions options = new BuildPlayerOptions
            {
                scenes = new[] { ScenePath },
                locationPathName = exePath,
                target = BuildTarget.StandaloneWindows64,
                options = BuildOptions.None
            };

            BuildReport report = BuildPipeline.BuildPlayer(options);
            if (report.summary.result != BuildResult.Succeeded)
            {
                throw new Exception("Unity build failed: " + report.summary.result + ", errors=" + report.summary.totalErrors);
            }
            Debug.Log("BUILD_OK " + exePath + " size=" + report.summary.totalSize + " time=" + report.summary.totalTime);
        }

        private static string RepoRoot()
        {
            // Application.dataPath is <repo>/unity/Bearborne/Assets.
            return Path.GetFullPath(Path.Combine(Application.dataPath, "..", "..", ".."));
        }

        private static void SyncStreamingAssets(string repoRoot)
        {
            string scriptPath = Path.Combine(repoRoot, "unity", "tools", "export-slice-data.js");
            if (!File.Exists(scriptPath))
            {
                throw new Exception("Unity data export script is missing: " + scriptPath);
            }

            string bun = FindBun();
            if (!string.IsNullOrEmpty(bun))
            {
                RunExport(bun, scriptPath, repoRoot);
                Debug.Log("UNITY_ASSETS_SYNCED " + scriptPath);
                return;
            }

            string streaming = Path.Combine(repoRoot, "unity", "Bearborne", "Assets", "StreamingAssets");
            string problem = ValidateStreamingAssets(repoRoot, streaming);
            if (!string.IsNullOrEmpty(problem))
            {
                throw new Exception("Unity StreamingAssets are missing or stale (" + problem +
                    "). Install Bun and run from the repo root: bun unity/tools/export-slice-data.js");
            }
            Debug.LogWarning("Bun was not found. Using existing Unity StreamingAssets without re-export. " +
                "Run from the repo root to refresh them: bun unity/tools/export-slice-data.js");
        }

        private static string FindBun()
        {
            string pathEnv = Environment.GetEnvironmentVariable("PATH") ?? "";
            string[] names = { "bun.exe", "bun" };
            foreach (string dir in pathEnv.Split(Path.PathSeparator))
            {
                if (string.IsNullOrWhiteSpace(dir)) continue;
                foreach (string name in names)
                {
                    string candidate = Path.Combine(dir.Trim().Trim('"'), name);
                    if (File.Exists(candidate)) return candidate;
                }
            }
            string user = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string[] fallbacks =
            {
                Path.Combine(user, ".bun", "bin", "bun.exe"),
                Path.Combine(local, "Programs", "bun", "bin", "bun.exe")
            };
            foreach (string candidate in fallbacks)
            {
                if (!string.IsNullOrEmpty(candidate) && File.Exists(candidate)) return candidate;
            }
            return null;
        }

        private static void RunExport(string bun, string scriptPath, string repoRoot)
        {
            System.Diagnostics.ProcessStartInfo start = new System.Diagnostics.ProcessStartInfo
            {
                FileName = bun,
                Arguments = "\"" + scriptPath + "\"",
                WorkingDirectory = repoRoot,
                UseShellExecute = false,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                CreateNoWindow = true
            };
            using (System.Diagnostics.Process process = System.Diagnostics.Process.Start(start))
            {
                if (process == null) throw new Exception("Could not start Bun to export Unity StreamingAssets.");
                System.Threading.Tasks.Task<string> errorTask = process.StandardError.ReadToEndAsync();
                string output = process.StandardOutput.ReadToEnd();
                string error = errorTask.Result;
                process.WaitForExit();
                if (!string.IsNullOrEmpty(output)) Debug.Log(output.TrimEnd());
                if (!string.IsNullOrEmpty(error)) Debug.LogWarning(error.TrimEnd());
                if (process.ExitCode != 0)
                {
                    throw new Exception("Unity StreamingAssets export failed (exit " + process.ExitCode + "): " + error.Trim());
                }
            }
        }

        private static string ValidateStreamingAssets(string repoRoot, string streaming)
        {
            string data = Path.Combine(streaming, "data");
            string levels = Path.Combine(data, "levels");
            string audio = Path.Combine(streaming, "audio");
            string bears = Path.Combine(streaming, "Bears");
            if (!Directory.Exists(data) || !Directory.Exists(levels) || !Directory.Exists(audio) || !Directory.Exists(bears))
            {
                return "StreamingAssets folders are missing";
            }
            if (!File.Exists(Path.Combine(data, "slice-data.json"))) return "data/slice-data.json is missing";
            if (!File.Exists(Path.Combine(data, "settings.json"))) return "data/settings.json is missing";
            if (Directory.GetFiles(levels, "*.json").Length < 13) return "data/levels needs 13 exported stages";
            if (Directory.GetFiles(audio, "*.wav").Length == 0) return "audio files are missing";
            if (Directory.GetFiles(bears, "*.png", SearchOption.AllDirectories).Length == 0) return "bear sprite sheets are missing";

            long newestDataSrc = NewestWriteTicks(Path.Combine(repoRoot, "data"), "*.json", SearchOption.AllDirectories);
            long newestDataOut = NewestWriteTicks(data, "*.json", SearchOption.AllDirectories);
            if (newestDataSrc > newestDataOut + TimeSpan.TicksPerSecond * 2)
            {
                return "data files are newer than StreamingAssets data";
            }
            long newestAudioSrc = Math.Max(
                NewestWriteTicks(Path.Combine(repoRoot, "assets", "sfx"), "*.wav", SearchOption.TopDirectoryOnly),
                NewestWriteTicks(Path.Combine(repoRoot, "assets", "music"), "*.wav", SearchOption.TopDirectoryOnly));
            long newestAudioOut = NewestWriteTicks(audio, "*.wav", SearchOption.TopDirectoryOnly);
            if (newestAudioSrc > newestAudioOut + TimeSpan.TicksPerSecond * 2)
            {
                return "audio files are newer than StreamingAssets audio";
            }
            long newestBearSrc = NewestWriteTicks(Path.Combine(repoRoot, "assets", "bears"), "*.png", SearchOption.AllDirectories);
            long newestBearOut = NewestWriteTicks(bears, "*.png", SearchOption.AllDirectories);
            if (newestBearSrc > newestBearOut + TimeSpan.TicksPerSecond * 2)
            {
                return "bear sprites are newer than StreamingAssets sprites";
            }
            return "";
        }

        private static long NewestWriteTicks(string dir, string pattern, SearchOption option)
        {
            if (!Directory.Exists(dir)) return 0;
            long newest = 0;
            foreach (string file in Directory.GetFiles(dir, pattern, option))
            {
                long ticks = File.GetLastWriteTimeUtc(file).Ticks;
                if (ticks > newest) newest = ticks;
            }
            return newest;
        }
    }
}
