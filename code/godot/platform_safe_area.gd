# platform_safe_area.gd —— Steam PC / Steam Deck 16:10 / iOS 灵动岛非对称安全区 / Poki 适配容器
# 按 Godot 4.x 官方 API（MarginContainer / DisplayServer.get_display_safe_area）编写，
# 未在本地 Godot 编辑器实机运行，接入前请先在空场景验证节点绑定。
class_name PlatformSafeArea
extends MarginContainer

enum PlatformProfile { AUTO, STEAM, STEAM_DECK, IOS_PORTRAIT, IOS_LANDSCAPE, POKI_WEB }

@export var profile: PlatformProfile = PlatformProfile.AUTO
@export var base_margin_ratio := 0.04

func _ready() -> void:
	get_viewport().size_changed.connect(apply_safe_margins)
	apply_safe_margins()

func detect_profile(vp_size: Vector2) -> PlatformProfile:
	if profile != PlatformProfile.AUTO:
		return profile
	var os_name := OS.get_name()
	if os_name == "iOS":
		return PlatformProfile.IOS_PORTRAIT if vp_size.y > vp_size.x else PlatformProfile.IOS_LANDSCAPE
	if os_name == "Web":
		return PlatformProfile.POKI_WEB
	if vp_size.x == 1280 and vp_size.y == 800:
		return PlatformProfile.STEAM_DECK
	return PlatformProfile.STEAM

func apply_safe_margins() -> void:
	var vp := get_viewport().get_visible_rect().size
	if vp.x <= 0.0 or vp.y <= 0.0:
		return
	var active := detect_profile(vp)
	var left_r := base_margin_ratio
	var right_r := base_margin_ratio
	var top_r := base_margin_ratio
	var bottom_r := base_margin_ratio

	# iOS 强制非对称硬件挖孔保护：竖屏顶灵动岛 >=4.5%、底 Home 条 >=3.1%
	if active == PlatformProfile.IOS_PORTRAIT:
		top_r = maxf(top_r, 0.045)
		bottom_r = maxf(bottom_r, 0.031)
	elif active == PlatformProfile.IOS_LANDSCAPE:
		left_r = maxf(left_r, 0.045)
		right_r = maxf(right_r, 0.045)
		bottom_r = maxf(bottom_r, 0.031)

	var left_px := int(round(vp.x * left_r))
	var right_px := int(round(vp.x * right_r))
	var top_px := int(round(vp.y * top_r))
	var bottom_px := int(round(vp.y * bottom_r))

	# 叠加系统真实 SafeArea（刘海/灵动岛/手势条）
	var win_size := Vector2(DisplayServer.window_get_size())
	var sys_safe := Rect2(DisplayServer.get_display_safe_area())
	if win_size.x > 0.0 and win_size.y > 0.0 and sys_safe.size.x > 0.0:
		var sx := vp.x / win_size.x
		var sy := vp.y / win_size.y
		left_px = maxi(left_px, int(ceil(sys_safe.position.x * sx)))
		top_px = maxi(top_px, int(ceil(sys_safe.position.y * sy)))
		right_px = maxi(right_px, int(ceil((win_size.x - sys_safe.end.x) * sx)))
		bottom_px = maxi(bottom_px, int(ceil((win_size.y - sys_safe.end.y) * sy)))

	add_theme_constant_override("margin_left", left_px)
	add_theme_constant_override("margin_top", top_px)
	add_theme_constant_override("margin_right", right_px)
	add_theme_constant_override("margin_bottom", bottom_px)
