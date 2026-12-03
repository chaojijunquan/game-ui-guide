// UIStyleTokens.cs —— 八大现代游戏 UI 美术风格 Token 预设与弹簧参数绑定（Unity 6 UGUI / UI Toolkit 通用）
// 按 Unity 6 官方 API 编写，未在本地 Unity 编辑器实机运行，接入前请先在空场景验证。
using System;
using System.Collections.Generic;
using UnityEngine;

public enum UIStyleFamily { Pixel, Minimal, Pop, Juicy, SciFi, Cozy, Gothic, Glass }

[Serializable]
public struct UIStyleTokenSet
{
    public string id;
    public UIStyleFamily family;
    public bool isLight;
    public Color panelBg;
    public Color borderMid;
    public Color text;
    public Color accent;
    public float cornerRadiusPx;
    public float borderWidthPx;
    public float skewDeg;
    public float springOmega;
    public float springZeta;
}

public static class UIStyleTokens
{
    private static readonly Dictionary<string, UIStyleTokenSet> Presets = new()
    {
        ["astral"]  = Make("astral",  UIStyleFamily.Pixel,   false, "#131626", "#f3c969", "#f5f7ff", "#5ce1e6", 0f,  2f,   0f,  26f, 0.58f),
        ["minimal"] = Make("minimal", UIStyleFamily.Minimal, false, "#121822", "#45e3ff", "#edf3fa", "#45e3ff", 0f,  1.5f, 0f,  38f, 0.86f),
        ["pop"]     = Make("pop",     UIStyleFamily.Pop,     false, "#141622", "#ff3355", "#ffffff", "#ffe600", 0f,  2.5f, -4f, 34f, 0.54f),
        ["juicy"]   = Make("juicy",   UIStyleFamily.Juicy,   false, "#1f2e54", "#38bdf8", "#ffffff", "#fbbf24", 10f, 2f,   0f,  24f, 0.50f),
        ["scifi"]   = Make("scifi",   UIStyleFamily.SciFi,   false, "#0b1622", "#3cf2ff", "#e6fbff", "#ffaa2b", 0f,  1.5f, 0f,  32f, 0.74f),
        ["cozy"]    = Make("cozy",    UIStyleFamily.Cozy,    true,  "#f6efe0", "#7c5338", "#2d1e14", "#2f7d4a", 6f,  2f,   0f,  22f, 0.64f),
        ["gothic"]  = Make("gothic",  UIStyleFamily.Gothic,  false, "#151214", "#a87d43", "#efe3cf", "#c89b54", 0f,  2f,   0f,  30f, 0.78f),
        ["glass"]   = Make("glass",   UIStyleFamily.Glass,   false, "#121622", "#d6b676", "#f7f8fc", "#72d8ff", 8f,  1f,   0f,  28f, 0.66f),
    };

    public static UIStyleTokenSet Get(string styleId)
    {
        return Presets.TryGetValue(styleId ?? "astral", out var set) ? set : Presets["astral"];
    }

    public static void ApplyToSpring(SpringUIAnimator animator, string styleId)
    {
        if (!animator) return;
        var tok = Get(styleId);
        animator.omega = tok.springOmega;
        animator.zeta = tok.springZeta;
    }

    private static UIStyleTokenSet Make(
        string id, UIStyleFamily family, bool isLight,
        string bgHex, string borderHex, string textHex, string accentHex,
        float radius, float borderW, float skew, float omega, float zeta)
    {
        ColorUtility.TryParseHtmlString(bgHex, out var bg);
        if (family == UIStyleFamily.Glass) bg.a = 0.88f;
        ColorUtility.TryParseHtmlString(borderHex, out var bd);
        ColorUtility.TryParseHtmlString(textHex, out var tx);
        ColorUtility.TryParseHtmlString(accentHex, out var ac);
        return new UIStyleTokenSet
        {
            id = id, family = family, isLight = isLight,
            panelBg = bg, borderMid = bd, text = tx, accent = ac,
            cornerRadiusPx = radius, borderWidthPx = borderW, skewDeg = skew,
            springOmega = omega, springZeta = zeta,
        };
    }
}
