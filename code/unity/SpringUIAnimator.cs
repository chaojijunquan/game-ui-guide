// SpringUIAnimator.cs —— Unity UGUI 真实时间二阶阻尼弹簧（免疫 Time.timeScale 暂停与战斗顿帧）
// 按 Unity 6 / UGUI 官方 API 编写，接入前请先在空场景验证。
using UnityEngine;

public class SpringUIAnimator : MonoBehaviour
{
    [Header("Spring Profile (26/0.58=Floaty, 32/0.72=Balanced, 40/0.88=Snappy)")]
    public float omega = 26f;
    public float zeta = 0.58f;
    public bool reduceMotion = false;

    private float _scale = 1f;
    private float _targetScale = 1f;
    private float _vel = 0f;
    private RectTransform _rt;

    private void Awake() => _rt = GetComponent<RectTransform>();

    public void SetTargetScale(float target, bool immediate = false)
    {
        _targetScale = target;
        if (immediate || reduceMotion)
        {
            _scale = target;
            _vel = 0f;
            ApplyScale();
        }
    }

    public void Impulse(float deltaVelocity)
    {
        if (!reduceMotion) _vel += deltaVelocity;
    }

    private void Update()
    {
        if (reduceMotion) return;
        float dt = Mathf.Min(Time.unscaledDeltaTime, 0.05f);
        if (Mathf.Abs(_targetScale - _scale) <= 0.001f && Mathf.Abs(_vel) <= 0.001f)
        {
            _scale = _targetScale;
            _vel = 0f;
            ApplyScale();
            return;
        }
        float accel = (omega * omega) * (_targetScale - _scale) - 2f * zeta * omega * _vel;
        _vel += accel * dt;
        _scale += _vel * dt;
        ApplyScale();
    }

    private void ApplyScale()
    {
        if (_rt != null) _rt.localScale = Vector3.one * Mathf.Max(0.01f, _scale);
    }
}
