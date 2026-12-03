# ui_director.gd —— 游戏 UI 单一入口（界面栈 + 模态焦点锁 + 真实时间丝滑游标 + 打击感事件接收）
# 设为 Autoload，始终以 PROCESS_MODE_ALWAYS 运行，绝不因战斗顿帧或暂停冻结。
extends Node

signal hp_display_updated(current: float, max_hp: float, is_crit: bool)
signal currency_updated(value: int, delta: int)
signal toast_requested(title: String, subtitle: String, rarity: String)

@export var reduce_motion := false
@export var reduce_flash := false
@export var cascade_step_sec := 0.022
@export var cascade_cap_sec := 0.180

var _screen_stack: Array[Dictionary] = []
var _flash_timestamps: Array[float] = []
var _cursor_node: Control = null
var _cx := SpringFloat.new(0.0, 34.0, 0.72)
var _cy := SpringFloat.new(0.0, 34.0, 0.72)
var _cw := SpringFloat.new(48.0, 34.0, 0.72)
var _ch := SpringFloat.new(48.0, 34.0, 0.72)

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS

func bind_glide_cursor(cursor: Control) -> void:
	_cursor_node = cursor
	if _cursor_node:
		_cursor_node.mouse_filter = Control.MOUSE_FILTER_IGNORE

func push_screen(screen: Control, initial_focus: Control) -> void:
	if not _screen_stack.is_empty():
		var top: Dictionary = _screen_stack.back()
		top["prev_focus"] = get_viewport().gui_get_focus_owner()
		_set_screen_interactive(top["node"], false)
	screen.visible = true
	_set_screen_interactive(screen, true)
	_screen_stack.append({"node": screen, "prev_focus": null})
	if initial_focus and is_instance_valid(initial_focus):
		initial_focus.grab_focus()
		snap_cursor_to(initial_focus)

func pop_screen() -> void:
	if _screen_stack.is_empty():
		return
	var popped: Dictionary = _screen_stack.pop_back()
	var node: Control = popped["node"]
	if is_instance_valid(node):
		_set_screen_interactive(node, false)
		node.visible = false
	if not _screen_stack.is_empty():
		var under: Dictionary = _screen_stack.back()
		_set_screen_interactive(under["node"], true)
		var prev_focus: Control = under["prev_focus"]
		if prev_focus and is_instance_valid(prev_focus):
			prev_focus.grab_focus()

func cascade_delay_for(index: int) -> float:
	if reduce_motion:
		return 0.0
	return minf(float(index) * cascade_step_sec, cascade_cap_sec)

func allow_flash_now() -> bool:
	if reduce_flash:
		return false
	var now := Time.get_ticks_msec() / 1000.0
	_flash_timestamps = _flash_timestamps.filter(func(t: float) -> bool: return now - t < 1.0)
	if _flash_timestamps.size() >= 3:
		return false # WCAG 2.3.1 硬护栏：任意 1 秒最多 3 次闪光
	_flash_timestamps.append(now)
	return true

func on_hp_changed(current: float, max_hp: float, is_crit := false) -> void:
	hp_display_updated.emit(current, max_hp, is_crit)

func on_currency_changed(new_value: int, delta: int) -> void:
	currency_updated.emit(new_value, delta)

func show_ribbon_toast(title: String, subtitle: String, rarity := "rare") -> void:
	toast_requested.emit(title, subtitle, rarity)

func snap_cursor_to(ctrl: Control) -> void:
	var r := ctrl.get_global_rect()
	_cx.set_immediate(r.position.x)
	_cy.set_immediate(r.position.y)
	_cw.set_immediate(r.size.x)
	_ch.set_immediate(r.size.y)

func _process(delta: float) -> void:
	if _cursor_node == null or not is_instance_valid(_cursor_node):
		return
	var focused := get_viewport().gui_get_focus_owner()
	if focused == null or not focused.is_visible_in_tree():
		_cursor_node.visible = false
		return
	var real_dt := minf(delta / maxf(Engine.time_scale, 0.0001), 0.05)
	var r := focused.get_global_rect()
	_cx.target = r.position.x
	_cy.target = r.position.y
	_cw.target = r.size.x
	_ch.target = r.size.y
	_cursor_node.visible = true
	_cursor_node.global_position = Vector2(_cx.step(real_dt, reduce_motion), _cy.step(real_dt, reduce_motion))
	_cursor_node.size = Vector2(_cw.step(real_dt, reduce_motion), _ch.step(real_dt, reduce_motion))

func _set_screen_interactive(root: Control, enabled: bool) -> void:
	if not is_instance_valid(root):
		return
	root.focus_behavior_recursive = Control.FOCUS_BEHAVIOR_INHERITED if enabled else Control.FOCUS_BEHAVIOR_DISABLED
	root.mouse_behavior_recursive = Control.MOUSE_BEHAVIOR_INHERITED if enabled else Control.MOUSE_BEHAVIOR_DISABLED
