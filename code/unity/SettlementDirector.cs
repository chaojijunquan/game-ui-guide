// SettlementDirector.cs —— 4 拍确定性分拍结算 + 二段跳过铁律（一按快进至终态，二按退出）
// 全程使用 Time.unscaledDeltaTime 步进，免疫暂停与战斗顿帧。
// 按 Unity 6 / UGUI 官方 API 编写，未在本地 Unity 编辑器实机运行，接入前请先在空场景验证。
using System;
using UnityEngine;

public struct SettlementSnapshot
{
    public float Elapsed;
    public bool Settled;
    public bool Skipped;
    public float BannerProgress;
    public int ClearSec;
    public int MaxCombo;
    public int TotalDamage;
    public int GoldEarned;
    public float RankProgress;
    public float XpBarRatio;
    public bool LeveledUp;
    public float[] LootFlipProgress;
    public string PromptHint;
}

public class SettlementDirector : MonoBehaviour
{
    public const float BeatBannerEnd = 0.30f;
    public const float BeatStatsEnd  = 0.90f;
    public const float BeatRankEnd   = 1.40f;
    public const float BeatLootEnd   = 2.20f;

    public event Action<SettlementSnapshot> OnSnapshotUpdated;
    public event Action OnSnappedToFinal;
    public event Action OnExitRequested;

    [Header("Pacing & Targets")]
    public bool reduceMotion = false;
    public int lootCount = 3;
    public float cardStaggerSec = 0.09f;
    public int targetClearSec = 102;
    public int targetMaxCombo = 14;
    public int targetTotalDamage = 1280;
    public int targetGold = 640;
    public float xpStartRatio = 0.72f;
    public float xpGainRatio = 0.56f;

    private float _elapsed;
    private float _totalDuration = BeatLootEnd;
    private bool _settled;
    private bool _skipped;
    private bool _exited;

    public void StartReveal()
    {
        _totalDuration = Mathf.Max(BeatLootEnd, BeatRankEnd + lootCount * cardStaggerSec + 0.35f);
        _elapsed = reduceMotion ? _totalDuration : 0f;
        _settled = reduceMotion;
        _skipped = false;
        _exited = false;
        OnSnapshotUpdated?.Invoke(GetSnapshot());
    }

    /// <summary>
    /// 二段跳过铁律：播映中第一次按下立刻定格所有终态；处于终态时第二次按下才触发退出。
    /// </summary>
    public string HandleConfirmOrSkip()
    {
        if (!_settled)
        {
            _elapsed = _totalDuration;
            _settled = true;
            _skipped = true;
            OnSnappedToFinal?.Invoke();
            OnSnapshotUpdated?.Invoke(GetSnapshot());
            return "snapped_to_final";
        }
        if (!_exited)
        {
            _exited = true;
            OnExitRequested?.Invoke();
        }
        return "exit";
    }

    private void Update()
    {
        if (_settled || _exited) return;
        float dt = Mathf.Min(Time.unscaledDeltaTime, 0.05f);
        _elapsed = Mathf.Min(_totalDuration, _elapsed + dt);
        if (_elapsed >= _totalDuration - 0.0001f)
        {
            _elapsed = _totalDuration;
            _settled = true;
        }
        OnSnapshotUpdated?.Invoke(GetSnapshot());
    }

    public SettlementSnapshot GetSnapshot()
    {
        float bannerP = EaseOutCubic(_elapsed / BeatBannerEnd);
        float statsP = EaseOutCubic((_elapsed - BeatBannerEnd) / (BeatStatsEnd - BeatBannerEnd));
        float rankP = EaseOutCubic((_elapsed - BeatStatsEnd) / (BeatRankEnd - BeatStatsEnd));
        float xpTotal = xpStartRatio + xpGainRatio * rankP;
        bool leveledUp = xpTotal >= 1f;

        var flips = new float[Mathf.Max(0, lootCount)];
        for (int i = 0; i < flips.Length; i++)
        {
            float startAt = BeatRankEnd + i * cardStaggerSec;
            flips[i] = EaseOutCubic((_elapsed - startAt) / 0.28f);
        }

        return new SettlementSnapshot
        {
            Elapsed = _elapsed,
            Settled = _settled,
            Skipped = _skipped,
            BannerProgress = bannerP,
            ClearSec = Mathf.RoundToInt(targetClearSec * statsP),
            MaxCombo = Mathf.RoundToInt(targetMaxCombo * statsP),
            TotalDamage = Mathf.RoundToInt(targetTotalDamage * statsP),
            GoldEarned = Mathf.RoundToInt(targetGold * statsP),
            RankProgress = rankP,
            XpBarRatio = leveledUp ? (xpTotal % 1f) : xpTotal,
            LeveledUp = leveledUp,
            LootFlipProgress = flips,
            PromptHint = _settled ? "再按一次继续" : "按一次快进至终态",
        };
    }

    private static float EaseOutCubic(float x)
    {
        float c = Mathf.Clamp01(x);
        return 1f - Mathf.Pow(1f - c, 3f);
    }
}
