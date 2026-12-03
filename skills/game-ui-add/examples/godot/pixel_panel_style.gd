# pixel_panel_style.gd —— 像素九宫格 StyleBoxTexture 构建器（锁四角 + 平铺边心，禁止线性拉伸糊边）
class_name PixelPanelStyle
extends RefCounted

static func make_nine_slice(texture: Texture2D, margin_px := 7.0, content_pad := 10.0) -> StyleBoxTexture:
	var sb := StyleBoxTexture.new()
	sb.texture = texture
	sb.texture_margin_left = margin_px
	sb.texture_margin_top = margin_px
	sb.texture_margin_right = margin_px
	sb.texture_margin_bottom = margin_px
	sb.axis_stretch_horizontal = StyleBoxTexture.AXIS_STRETCH_MODE_TILE
	sb.axis_stretch_vertical = StyleBoxTexture.AXIS_STRETCH_MODE_TILE
	sb.content_margin_left = content_pad
	sb.content_margin_top = content_pad
	sb.content_margin_right = content_pad
	sb.content_margin_bottom = content_pad
	return sb
