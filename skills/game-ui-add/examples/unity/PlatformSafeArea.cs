// PlatformSafeArea.cs —— Steam PC / Steam Deck 16:10 / iOS 非对称灵动岛与底条 / Poki 安全区适配组件
// 按 Unity 6 / UGUI（RectTransform + Screen.safeArea）官方 API 编写，未在本地 Unity 编辑器实机运行，接入前请先在空场景验证。
using UnityEngine;

public enum PlatformProfile { Auto, Steam, SteamDeck, IosPortrait, IosLandscape, PokiWeb }

[RequireComponent(typeof(RectTransform))]
public class PlatformSafeArea : MonoBehaviour
{
    public PlatformProfile profile = PlatformProfile.Auto;
    [Range(0f, 0.1f)] public float baseMarginRatio = 0.04f;

    private RectTransform _rt;
    private Rect _lastSafe;
    private Vector2Int _lastScreen;

    private void Awake() => _rt = GetComponent<RectTransform>();

    private void OnEnable() => ApplyIfChanged(force: true);

    private void Update() => ApplyIfChanged(force: false);

    public PlatformProfile ResolveProfile()
    {
        if (profile != PlatformProfile.Auto) return profile;
#if UNITY_IOS
        return Screen.height >= Screen.width ? PlatformProfile.IosPortrait : PlatformProfile.IosLandscape;
#elif UNITY_WEBGL
        return PlatformProfile.PokiWeb;
#else
        if (Screen.width == 1280 && Screen.height == 800) return PlatformProfile.SteamDeck;
        return PlatformProfile.Steam;
#endif
    }

    public void ApplyIfChanged(bool force)
    {
        if (!_rt || Screen.width <= 0 || Screen.height <= 0) return;
        var curScreen = new Vector2Int(Screen.width, Screen.height);
        Rect sa = Screen.safeArea;
        if (!force && sa == _lastSafe && curScreen == _lastScreen) return;
        _lastSafe = sa;
        _lastScreen = curScreen;

        var active = ResolveProfile();
        float leftR = baseMarginRatio;
        float rightR = baseMarginRatio;
        float topR = baseMarginRatio;
        float bottomR = baseMarginRatio;

        // 非对称硬件挖孔兜底：iOS 竖屏顶灵动岛 >=4.5%、底 Home 条 >=3.1%
        if (active == PlatformProfile.IosPortrait)
        {
            topR = Mathf.Max(topR, 0.045f);
            bottomR = Mathf.Max(bottomR, 0.031f);
        }
        else if (active == PlatformProfile.IosLandscape)
        {
            leftR = Mathf.Max(leftR, 0.045f);
            rightR = Mathf.Max(rightR, 0.045f);
            bottomR = Mathf.Max(bottomR, 0.031f);
        }

        // 与 Unity Screen.safeArea 取最大安全内缩（防止刘海与圆角裁切）
        float hwLeft = sa.x / Screen.width;
        float hwBottom = sa.y / Screen.height;
        float hwRight = (Screen.width - (sa.x + sa.width)) / Screen.width;
        float hwTop = (Screen.height - (sa.y + sa.height)) / Screen.height;

        float minX = Mathf.Max(leftR, hwLeft);
        float minY = Mathf.Max(bottomR, hwBottom);
        float maxX = 1f - Mathf.Max(rightR, hwRight);
        float maxY = 1f - Mathf.Max(topR, hwTop);

        _rt.anchorMin = new Vector2(minX, minY);
        _rt.anchorMax = new Vector2(maxX, maxY);
        _rt.offsetMin = Vector2.zero;
        _rt.offsetMax = Vector2.zero;
    }
}
