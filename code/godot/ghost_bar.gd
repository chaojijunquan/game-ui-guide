# ghost_bar.gd —— 打击感联动双层滞后血条（1f 瞬断 + 2f 闪白 + 局部微震 + 180ms 残影追赶）
# 按 Godot 4.x 官方 API 编写，挂载于血条容器 Control 上使用。
class_name PixelGhostBar
extends Control

@export var main_fill: Control
@export var ghost_fill: Control
@export var flash_overlay: ColorRect
@export var hold_seconds := 0.18     # 残影停滞时长（默认 180ms，跨过 6f 重击顿帧）
@export var catchup_speed := 8.5
@export var reduce_motion := false
@export var reduce_flash := false

var ratio := 1.0
var ghost_ratio := 1.0
var _hold_left := 0.0
var _flash_frames := 0
var _shake_spring := SpringFloat.new(0.0, 48.0, 0.45)
var _base_pos := Vector2.ZERO

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_base_pos = position

func set_hp(current: float, max_hp: float, is_crit := false) -> void:
	var next_ratio := clampf(current / maxf(max_hp, 1.0), 0.0, 1.0)
	if next_ratio < ratio:
		# 受击扣血：主条 1f 瞬断，残影停滞后追赶，仅抖血槽自身
		ratio = next_ratio
		_hold_left = 0.0 if reduce_motion else hold_seconds
		if not reduce_flash:
			_flash_frames = 3 if is_crit else 2
		if not reduce_motion:
			_shake_spring.impulse(260.0 if is_crit else 150.0)
	elif next_ratio > ratio:
		# 治疗回血：预览条先涨，主条平滑追赶
		ghost_ratio = next_ratio
		ratio = next_ratio
		_hold_left = 0.0
	_apply_visuals()

func _process(delta: float) -> void:
	var real_dt := minf(delta / maxf(Engine.time_scale, 0.0001), 0.05)
	if _flash_frames > 0:
		_flash_frames -= 1
	if _hold_left > 0.001:
		_hold_left = maxf(_hold_left - real_dt, 0.0)
	elif ghost_ratio > ratio:
		if reduce_motion:
			ghost_ratio = ratio
		else:
			ghost_ratio = lerpf(ghost_ratio, ratio, 1.0 - exp(-catchup_speed * real_dt))
			if absf(ghost_ratio - ratio) <= 0.002:
				ghost_ratio = ratio
	var dx := _shake_spring.step(real_dt, reduce_motion)
	position = _base_pos + Vector2(clampf(dx, -6.0, 6.0), 0.0)
	_apply_visuals()

func _apply_visuals() -> void:
	if main_fill:
		main_fill.anchor_right = ratio
	if ghost_fill:
		ghost_fill.anchor_right = maxf(ghost_ratio, ratio)
	if flash_overlay:
		flash_overlay.visible = _flash_frames > 0
