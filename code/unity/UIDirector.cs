// UIDirector.cs —— Unity UGUI 单一入口（安全区适配 + 焦点记忆栈 + 打击感双层滞后血条 + 闪光预算）
// 按 Unity 6 / InputSystemUIInputModule 规范编写，接入前请在空场景验证。
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

public class UIDirector : MonoBehaviour
{
    [Header("HUD & Accessibility")]
    public RectTransform safeAreaContainer;
    public Image hpMainFill;
    public Image hpGhostFill;
    public float ghostHoldSeconds = 0.18f;
    public bool reduceMotion = false;
    public bool reduceFlash = false;

    private readonly Stack<(CanvasGroup screen, GameObject prevSelected)> _stack = new();
    private readonly Queue<float> _flashTimes = new();
    private float _hpRatio = 1f;
    private float _ghostRatio = 1f;
    private float _holdRemain = 0f;
    private Rect _lastSafeArea;

    public void PushScreen(CanvasGroup nextScreen, GameObject firstFocus)
    {
        if (_stack.Count > 0)
        {
            var top = _stack.Pop();
            var prev = EventSystem.current ? EventSystem.current.currentSelectedGameObject : null;
            top.screen.interactable = false;
            top.screen.blocksRaycasts = false;
            _stack.Push((top.screen, prev));
        }
        nextScreen.gameObject.SetActive(true);
        nextScreen.interactable = true;
        nextScreen.blocksRaycasts = true;
        _stack.Push((nextScreen, null));
        if (EventSystem.current && firstFocus) EventSystem.current.SetSelectedGameObject(firstFocus);
    }

    public void PopScreen()
    {
        if (_stack.Count == 0) return;
        var popped = _stack.Pop();
        popped.screen.interactable = false;
        popped.screen.blocksRaycasts = false;
        popped.screen.gameObject.SetActive(false);
        if (_stack.Count > 0)
        {
            var under = _stack.Peek();
            under.screen.interactable = true;
            under.screen.blocksRaycasts = true;
            if (EventSystem.current && under.prevSelected)
                EventSystem.current.SetSelectedGameObject(under.prevSelected);
        }
    }

    public bool AllowFlash()
    {
        if (reduceFlash) return false;
        float now = Time.unscaledTime;
        while (_flashTimes.Count > 0 && now - _flashTimes.Peek() >= 1f) _flashTimes.Dequeue();
        if (_flashTimes.Count >= 3) return false; // WCAG 2.3.1
        _flashTimes.Enqueue(now);
        return true;
    }

    public void OnHpChanged(float current, float maxHp)
    {
        float next = Mathf.Clamp01(current / Mathf.Max(1f, maxHp));
        if (next < _hpRatio)
        {
            _hpRatio = next;
            _holdRemain = reduceMotion ? 0f : ghostHoldSeconds;
        }
        else
        {
            _hpRatio = next;
            _ghostRatio = next;
            _holdRemain = 0f;
        }
        if (hpMainFill) hpMainFill.fillAmount = _hpRatio;
    }

    private void Update()
    {
        float dt = Mathf.Min(Time.unscaledDeltaTime, 0.05f);
        ApplySafeAreaIfChanged();
        if (_holdRemain > 0.001f)
        {
            _holdRemain = Mathf.Max(0f, _holdRemain - dt);
        }
        else if (_ghostRatio > _hpRatio)
        {
            _ghostRatio = reduceMotion
                ? _hpRatio
                : Mathf.Lerp(_ghostRatio, _hpRatio, 1f - Mathf.Exp(-8.5f * dt));
            if (Mathf.Abs(_ghostRatio - _hpRatio) <= 0.002f) _ghostRatio = _hpRatio;
        }
        if (hpGhostFill) hpGhostFill.fillAmount = Mathf.Max(_ghostRatio, _hpRatio);
    }

    private void ApplySafeAreaIfChanged()
    {
        if (!safeAreaContainer || Screen.width <= 0 || Screen.height <= 0) return;
        Rect sa = Screen.safeArea;
        if (sa == _lastSafeArea) return;
        _lastSafeArea = sa;
        safeAreaContainer.anchorMin = new Vector2(sa.x / Screen.width, sa.y / Screen.height);
        safeAreaContainer.anchorMax = new Vector2((sa.x + sa.width) / Screen.width, (sa.y + sa.height) / Screen.height);
    }
}
