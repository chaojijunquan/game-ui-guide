// UIScreenRouter.cs —— 5 层界面路由栈 + 焦点记忆 + 键鼠/手柄/触屏字形自动切换
// 按 Unity 6 / UGUI / EventSystem 官方 API 编写，未在本地 Unity 编辑器实机运行，接入前请先在空场景验证。
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.EventSystems;

public enum UILayer { Hud = 0, Fullscreen = 1, Overlay = 2, Modal = 3, System = 4 }
public enum UIInputDevice { Kbm, Gamepad, Touch }

public class UIScreenRouter : MonoBehaviour
{
    public event Action<UIInputDevice> OnDeviceChanged;
    public event Action<CanvasGroup, int> OnStackChanged;

    public UIInputDevice ActiveDevice { get; private set; } = UIInputDevice.Kbm;
    public float mouseDeadzonePx = 12f;

    private sealed class StackEntry
    {
        public CanvasGroup Screen;
        public UILayer Layer;
        public GameObject LastFocus;
        public GameObject FallbackFocus;
    }

    private readonly Stack<StackEntry> _stack = new();
    private Vector3 _lastMousePos;

    private static readonly Dictionary<string, (string kbm, string pad, string touch)> Glyphs = new()
    {
        ["confirm"]  = ("Enter", "A",  "点击"),
        ["cancel"]   = ("Esc",   "B",  "返回"),
        ["interact"] = ("E",     "A",  "交互"),
        ["equip"]    = ("Enter", "A",  "穿戴"),
        ["tab_prev"] = ("Q",     "LB", "上页"),
        ["tab_next"] = ("Tab",   "RB", "下页"),
        ["skip"]     = ("Space", "A",  "跳过"),
    };

    public void PushScreen(CanvasGroup screen, UILayer layer, GameObject initialFocus, GameObject fallbackFocus = null)
    {
        if (layer == UILayer.System)
        {
            if (screen) screen.gameObject.SetActive(true);
            return; // L4 System 层不抢占下层焦点
        }
        if (_stack.Count > 0)
        {
            var prev = _stack.Peek();
            prev.LastFocus = EventSystem.current ? EventSystem.current.currentSelectedGameObject : prev.LastFocus;
            SetInteractive(prev.Screen, false);
        }
        screen.gameObject.SetActive(true);
        SetInteractive(screen, true);
        var entry = new StackEntry
        {
            Screen = screen,
            Layer = layer,
            LastFocus = initialFocus,
            FallbackFocus = fallbackFocus ? fallbackFocus : initialFocus,
        };
        _stack.Push(entry);
        if (EventSystem.current && initialFocus)
            EventSystem.current.SetSelectedGameObject(initialFocus);
        OnStackChanged?.Invoke(screen, _stack.Count);
    }

    public void PopScreen()
    {
        if (_stack.Count == 0) return;
        var popped = _stack.Pop();
        SetInteractive(popped.Screen, false);
        popped.Screen.gameObject.SetActive(false);

        CanvasGroup restored = null;
        if (_stack.Count > 0)
        {
            var under = _stack.Peek();
            restored = under.Screen;
            SetInteractive(under.Screen, true);
            var target = (under.LastFocus && under.LastFocus.activeInHierarchy) ? under.LastFocus : under.FallbackFocus;
            if (EventSystem.current && target)
                EventSystem.current.SetSelectedGameObject(target);
        }
        OnStackChanged?.Invoke(restored, _stack.Count);
    }

    public bool HandleCancel()
    {
        if (_stack.Count == 0 || _stack.Peek().Layer == UILayer.Hud) return false;
        PopScreen();
        return true;
    }

    /// <summary>由 InputSystem 回调或输入桥接调用，通知当前活跃输入设备。</summary>
    public void NotifyDevice(UIInputDevice nextDevice)
    {
        if (nextDevice == ActiveDevice) return;
        ActiveDevice = nextDevice;
        if (ActiveDevice == UIInputDevice.Gamepad && EventSystem.current && EventSystem.current.currentSelectedGameObject == null && _stack.Count > 0)
        {
            var fb = _stack.Peek().FallbackFocus;
            if (fb && fb.activeInHierarchy) EventSystem.current.SetSelectedGameObject(fb);
        }
        OnDeviceChanged?.Invoke(ActiveDevice);
    }

    public void NotifyMouseMove(Vector3 currentMousePos)
    {
        if (Vector3.Distance(currentMousePos, _lastMousePos) >= mouseDeadzonePx)
            NotifyDevice(UIInputDevice.Kbm);
        _lastMousePos = currentMousePos;
    }

    public string GetGlyph(string action)
    {
        if (!Glyphs.TryGetValue(action, out var g)) return action;
        return ActiveDevice switch
        {
            UIInputDevice.Gamepad => g.pad,
            UIInputDevice.Touch => g.touch,
            _ => g.kbm,
        };
    }

    private static void SetInteractive(CanvasGroup cg, bool enabled)
    {
        if (!cg) return;
        cg.interactable = enabled;
        cg.blocksRaycasts = enabled;
    }
}
