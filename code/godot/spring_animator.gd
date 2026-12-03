# spring_animator.gd —— 真实时间二阶阻尼弹簧（免疫 Engine.time_scale 顿帧与暂停）
# 按 Godot 4.x 官方 API 编写，接入前请先在空场景验证节点绑定。
class_name SpringFloat
extends RefCounted

var value: float = 0.0
var target: float = 0.0
var velocity: float = 0.0
var omega: float = 26.0      # 固有角频率 rad/s（26=飘逸灵动，32=标准，40=利落）
var zeta: float = 0.58       # 阻尼比（0.58=轻盈微弹，0.72=标准，0.88=无过冲）
var eps: float = 0.001       # 收敛归位容差，消灭永动漂移

func _init(initial := 0.0, p_omega := 26.0, p_zeta := 0.58) -> void:
	value = initial
	target = initial
	omega = p_omega
	zeta = p_zeta

func set_immediate(v: float) -> void:
	value = v
	target = v
	velocity = 0.0

func impulse(dv: float) -> void:
	velocity += dv

func step(real_dt: float, reduce_motion := false) -> float:
	if reduce_motion:
		set_immediate(target)
		return value
	var dt := minf(real_dt, 0.05)
	if absf(target - value) <= eps and absf(velocity) <= eps:
		value = target
		velocity = 0.0
		return value
	# 半隐式欧拉（60Hz+ 下稳定且开销极低）
	var accel := (omega * omega) * (target - value) - 2.0 * zeta * omega * velocity
	velocity += accel * dt
	value += velocity * dt
	if absf(target - value) <= eps and absf(velocity) <= eps:
		value = target
		velocity = 0.0
	return value
