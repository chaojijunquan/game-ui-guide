# ui_style_tokens.gd —— 八大现代游戏 UI 美术风格 Token 与 StyleBoxFlat 构建器
# 按 Godot 4.x 官方 API（StyleBoxFlat / Color / corner_detail）编写，
# 未在本地 Godot 编辑器实机运行，接入前请先在空场景验证样式渲染。
class_name UIStyleTokens
extends RefCounted

const PRESETS := {
	"astral": {
		"family": "pixel", "is_light": false,
		"bg": "#131626", "border": "#f3c969", "text": "#f5f7ff", "accent": "#5ce1e6",
		"radius": 0, "corner_detail": 1, "border_w": 2, "shadow_size": 0, "shadow_offset": Vector2(0, 2),
		"omega": 26.0, "zeta": 0.58,
	},
	"minimal": {
		"family": "minimal", "is_light": false,
		"bg": "#121822", "border": "#45e3ff", "text": "#edf3fa", "accent": "#45e3ff",
		"radius": 8, "corner_detail": 1, "border_w": 2, "shadow_size": 0, "shadow_offset": Vector2.ZERO,
		"omega": 38.0, "zeta": 0.86, # corner_detail=1 将圆角退化为 45° 战术切角！
	},
	"pop": {
		"family": "pop", "is_light": false,
		"bg": "#141622", "border": "#ff3355", "text": "#ffffff", "accent": "#ffe600",
		"radius": 0, "corner_detail": 1, "border_w": 3, "shadow_size": 1, "shadow_offset": Vector2(3, 3),
		"omega": 34.0, "zeta": 0.54,
	},
	"juicy": {
		"family": "juicy", "is_light": false,
		"bg": "#1f2e54", "border": "#38bdf8", "text": "#ffffff", "accent": "#fbbf24",
		"radius": 10, "corner_detail": 8, "border_w": 2, "shadow_size": 0, "shadow_offset": Vector2(0, 4),
		"omega": 24.0, "zeta": 0.50, # 底部 4px 立体厚唇通过 border_width_bottom=5 实现
	},
	"scifi": {
		"family": "scifi", "is_light": false,
		"bg": "#0b1622", "border": "#3cf2ff", "text": "#e6fbff", "accent": "#ffaa2b",
		"radius": 6, "corner_detail": 1, "border_w": 2, "shadow_size": 4, "shadow_offset": Vector2.ZERO,
		"omega": 32.0, "zeta": 0.74,
	},
	"cozy": {
		"family": "cozy", "is_light": true,
		"bg": "#f6efe0", "border": "#7c5338", "text": "#2d1e14", "accent": "#2f7d4a",
		"radius": 6, "corner_detail": 6, "border_w": 2, "shadow_size": 2, "shadow_offset": Vector2(0, 2),
		"omega": 22.0, "zeta": 0.64,
	},
	"gothic": {
		"family": "gothic", "is_light": false,
		"bg": "#151214", "border": "#a87d43", "text": "#efe3cf", "accent": "#c89b54",
		"radius": 5, "corner_detail": 1, "border_w": 2, "shadow_size": 3, "shadow_offset": Vector2(0, 3),
		"omega": 30.0, "zeta": 0.78,
	},
	"glass": {
		"family": "glass", "is_light": false,
		"bg": "#121622e0", "border": "#d6b676", "text": "#f7f8fc", "accent": "#72d8ff",
		"radius": 8, "corner_detail": 8, "border_w": 1, "shadow_size": 6, "shadow_offset": Vector2(0, 4),
		"omega": 28.0, "zeta": 0.66,
	},
}

static func get_preset(style_id: String) -> Dictionary:
	return PRESETS.get(style_id, PRESETS["astral"])

static func make_panel_style(style_id: String, content_pad := 10.0) -> StyleBoxFlat:
	var p := get_preset(style_id)
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(p["bg"])
	sb.border_color = Color(p["border"])
	var bw := int(p["border_w"])
	sb.set_border_width_all(bw)
	if style_id == "juicy":
		sb.border_width_bottom = bw + 3 # 3D 糖果底唇
	var r := int(p["radius"])
	sb.set_corner_radius_all(r)
	sb.corner_detail = int(p["corner_detail"])
	sb.shadow_size = int(p["shadow_size"])
	sb.shadow_offset = p["shadow_offset"]
	sb.shadow_color = Color(0.03, 0.04, 0.08, 0.75 if style_id == "pop" else 0.40)
	sb.set_content_margin_all(content_pad)
	return sb
