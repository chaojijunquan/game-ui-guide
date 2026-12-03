# ui_screen_router.gd —— 5 层界面路由栈 + 焦点记忆 + 键鼠/手柄/触屏字形自动切换
# 按 Godot 4.x 官方 API（Control / focus_behavior_recursive / InputEvent）编写，
# 未在本地 Godot 编辑器实机运行，接入前请先在空场景验证节点绑定。
class_name UIScreenRouter
extends Node

enum UILayer { HUD = 0, FULLSCREEN = 1, OVERLAY = 2, MODAL = 3, SYSTEM = 4 }
enum InputDevice { KBM, GAMEPAD, TOUCH }

signal device_changed(device: int)
signal stack_changed(top_screen: Control, depth: int)
signal system_toast_requested(screen: Control)

const GLYPHS := {
	"confirm":  { InputDevice.KBM: "Enter", InputDevice.GAMEPAD: "A",  InputDevice.TOUCH: "点击" },
	"cancel":   { InputDevice.KBM: "Esc",   InputDevice.GAMEPAD: "B",  InputDevice.TOUCH: "返回" },
	"interact": { InputDevice.KBM: "E",     InputDevice.GAMEPAD: "A",  InputDevice.TOUCH: "交互" },
	"equip":    { InputDevice.KBM: "Enter", InputDevice.GAMEPAD: "A",  InputDevice.TOUCH: "穿戴" },
	"tab_prev": { InputDevice.KBM: "Q",     InputDevice.GAMEPAD: "LB", InputDevice.TOUCH: "上页" },
	"tab_next": { InputDevice.KBM: "Tab",   InputDevice.GAMEPAD: "RB", InputDevice.TOUCH: "下页" },
	"skip":     { InputDevice.KBM: "Space", InputDevice.GAMEPAD: "A",  InputDevice.TOUCH: "跳过" },
}

@export var mouse_deadzone_px := 12.0
@export var stick_deadzone := 0.25

var active_device: int = InputDevice.KBM
var _stack: Array[Dictionary] = []

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS

func push_screen(screen: Control, layer: int, initial_focus: Control, fallback_focus: Control = null) -> void:
	if layer == UILayer.SYSTEM:
		screen.visible = true
		system_toast_requested.emit(screen)
		return
	if not _stack.is_empty():
		var prev: Dictionary = _stack.back()
		prev["last_focus"] = get_viewport().gui_get_focus_owner()
		_set_interactive(prev["node"], false)
	screen.visible = true
	_set_interactive(screen, true)
	var fb := fallback_focus if fallback_focus != null else initial_focus
	_stack.append({
		"node": screen,
		"layer": layer,
		"last_focus": initial_focus,
		"fallback_focus": fb,
	})
	if initial_focus and is_instance_valid(initial_focus):
		initial_focus.grab_focus()
	stack_changed.emit(screen, _stack.size())

func pop_screen() -> void:
	if _stack.is_empty():
		return
	var popped: Dictionary = _stack.pop_back()
	var node: Control = popped["node"]
	if is_instance_valid(node):
		_set_interactive(node, false)
		node.visible = false
	var restored_node: Control = null
	if not _stack.is_empty():
		var under: Dictionary = _stack.back()
		restored_node = under["node"]
		_set_interactive(restored_node, true)
		var target: Control = under["last_focus"]
		if not is_instance_valid(target) or not target.is_visible_in_tree():
			target = under["fallback_focus"]
		if is_instance_valid(target):
			target.grab_focus()
	stack_changed.emit(restored_node, _stack.size())

func handle_cancel() -> bool:
	if _stack.is_empty():
		return false
	if int(_stack.back()["layer"]) == UILayer.HUD:
		return false
	pop_screen()
	return true

func glyph(action_name: String) -> String:
	if not GLYPHS.has(action_name):
		return action_name
	return str(GLYPHS[action_name].get(active_device, action_name))

func _input(event: InputEvent) -> void:
	var next_device := active_device
	if event is InputEventKey or event is InputEventMouseButton:
		next_device = InputDevice.KBM
	elif event is InputEventMouseMotion:
		if event.relative.length() >= mouse_deadzone_px:
			next_device = InputDevice.KBM
	elif event is InputEventJoypadButton:
		next_device = InputDevice.GAMEPAD
	elif event is InputEventJoypadMotion:
		if absf(event.axis_value) >= stick_deadzone:
			next_device = InputDevice.GAMEPAD
	elif event is InputEventScreenTouch:
		next_device = InputDevice.TOUCH

	if next_device != active_device:
		active_device = next_device
		if active_device == InputDevice.GAMEPAD and get_viewport().gui_get_focus_owner() == null and not _stack.is_empty():
			var fb: Control = _stack.back()["fallback_focus"]
			if is_instance_valid(fb):
				fb.grab_focus()
		device_changed.emit(active_device)

func _set_interactive(root: Control, enabled: bool) -> void:
	if not is_instance_valid(root):
		return
	root.focus_behavior_recursive = Control.FOCUS_BEHAVIOR_INHERITED if enabled else Control.FOCUS_BEHAVIOR_DISABLED
	root.mouse_behavior_recursive = Control.MOUSE_BEHAVIOR_INHERITED if enabled else Control.MOUSE_BEHAVIOR_DISABLED
