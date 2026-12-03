// PaperdollStatDelta.cs —— 8 装备槽 + Z 序分层纸娃娃 + 红绿属性差值与套装计算器
// 按 Unity 6 / UGUI（Image + SetSiblingIndex）官方 API 编写，未在本地 Unity 编辑器实机运行，接入前请先在空场景验证。
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

public enum EquipSlot { Helm, Armor, Cape, Mainhand, Offhand, Gloves, Ring, Boots }

[Serializable]
public class GearItemData
{
    public string id;
    public string displayName;
    public EquipSlot slot;
    public int atk;
    public int def;
    public int crit;
    public int spd;
    public int wt;
    public string setName;
    public Color tint = Color.white;
    public Sprite layerSprite;
}

public struct StatDeltaRow
{
    public string Label;
    public string Unit;
    public int Current;
    public int Next;
    public int Diff;
    public string Symbol; // "▲" | "▼" | "—"
    public Color Color;
}

public class PaperdollStatDelta : MonoBehaviour
{
    [Serializable]
    public struct LayerBinding
    {
        public string layerId; // shadow, cape_back, body, boots, armor, gloves, offhand, helm, mainhand, set_vfx
        public Image targetImage;
    }

    public static readonly string[] ZOrder =
    {
        "shadow", "cape_back", "body", "boots", "armor", "gloves", "offhand", "helm", "mainhand", "set_vfx"
    };

    public LayerBinding[] layerBindings;
    public int baseAtk = 12, baseDef = 8, baseCrit = 5, baseSpd = 10, baseWt = 0;

    private readonly Dictionary<EquipSlot, GearItemData> _equipped = new();
    private readonly Dictionary<string, Image> _layerMap = new();

    private static readonly Color GreenUp = new(0.494f, 0.949f, 0.616f);
    private static readonly Color RedDown = new(1f, 0.420f, 0.478f);
    private static readonly Color Neutral = new(0.616f, 0.694f, 0.820f);

    private void Awake()
    {
        foreach (var b in layerBindings)
        {
            if (!string.IsNullOrEmpty(b.layerId) && b.targetImage)
                _layerMap[b.layerId] = b.targetImage;
        }
        ApplyZOrder();
    }

    private void ApplyZOrder()
    {
        for (int i = 0; i < ZOrder.Length; i++)
        {
            if (_layerMap.TryGetValue(ZOrder[i], out var img) && img)
                img.transform.SetSiblingIndex(i);
        }
    }

    public GearItemData Equip(GearItemData candidate)
    {
        if (candidate == null) return null;
        _equipped.TryGetValue(candidate.slot, out var previous);
        _equipped[candidate.slot] = candidate;
        RefreshPaperdoll();
        return previous;
    }

    public List<StatDeltaRow> ComputeStatDelta(GearItemData candidate)
    {
        var before = SumStats(_equipped, out _);
        var simulated = new Dictionary<EquipSlot, GearItemData>(_equipped) { [candidate.slot] = candidate };
        var after = SumStats(simulated, out _);

        return new List<StatDeltaRow>
        {
            MakeRow("攻击", "",  before.atk,  after.atk,  false),
            MakeRow("防御", "",  before.def,  after.def,  false),
            MakeRow("暴击", "%", before.crit, after.crit, false),
            MakeRow("迅捷", "",  before.spd,  after.spd,  false),
            MakeRow("负重", "",  before.wt,   after.wt,   true), // 负重越高越差，升高标红 ▼
        };
    }

    public void RefreshPaperdoll()
    {
        SumStats(_equipped, out var setCounts);
        bool hasSetGlow = false;
        foreach (var kv in setCounts) if (kv.Value >= 2) hasSetGlow = true;

        SetLayer("shadow", true, Color.black, null);
        SetLayer("body", true, Color.white, null);
        SetLayer("set_vfx", hasSetGlow, new Color(0.953f, 0.788f, 0.412f), null);
        ApplyGearLayer("cape_back", EquipSlot.Cape);
        ApplyGearLayer("boots", EquipSlot.Boots);
        ApplyGearLayer("armor", EquipSlot.Armor);
        ApplyGearLayer("gloves", EquipSlot.Gloves);
        ApplyGearLayer("offhand", EquipSlot.Offhand);
        ApplyGearLayer("helm", EquipSlot.Helm);
        ApplyGearLayer("mainhand", EquipSlot.Mainhand);
    }

    private void ApplyGearLayer(string layerId, EquipSlot slot)
    {
        if (_equipped.TryGetValue(slot, out var g) && g != null)
            SetLayer(layerId, true, g.tint, g.layerSprite);
        else
            SetLayer(layerId, false, Color.white, null);
    }

    private void SetLayer(string layerId, bool visible, Color tint, Sprite sprite)
    {
        if (!_layerMap.TryGetValue(layerId, out var img) || !img) return;
        img.enabled = visible;
        if (visible)
        {
            img.color = tint;
            if (sprite) img.sprite = sprite;
        }
    }

    private (int atk, int def, int crit, int spd, int wt) SumStats(
        Dictionary<EquipSlot, GearItemData> map,
        out Dictionary<string, int> setCounts)
    {
        int atk = baseAtk, def = baseDef, crit = baseCrit, spd = baseSpd, wt = baseWt;
        setCounts = new Dictionary<string, int>();
        foreach (var g in map.Values)
        {
            if (g == null) continue;
            atk += g.atk; def += g.def; crit += g.crit; spd += g.spd; wt += g.wt;
            if (!string.IsNullOrEmpty(g.setName))
                setCounts[g.setName] = setCounts.TryGetValue(g.setName, out var c) ? c + 1 : 1;
        }
        return (atk, def, crit, spd, wt);
    }

    private static StatDeltaRow MakeRow(string label, string unit, int cur, int nxt, bool lowerIsBetter)
    {
        int diff = nxt - cur;
        bool improved = diff != 0 && (lowerIsBetter ? diff < 0 : diff > 0);
        return new StatDeltaRow
        {
            Label = label,
            Unit = unit,
            Current = cur,
            Next = nxt,
            Diff = diff,
            Symbol = diff == 0 ? "—" : (improved ? "▲" : "▼"),
            Color = diff == 0 ? Neutral : (improved ? GreenUp : RedDown),
        };
    }
}
