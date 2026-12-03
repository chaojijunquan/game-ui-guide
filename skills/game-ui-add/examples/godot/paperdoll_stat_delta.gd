# paperdoll_stat_delta.gd —— 8 装备槽 + Z 序分层纸娃娃 + 红绿属性差值对比计算器
# 按 Godot 4.x 官方 API（TextureRect / CanvasItem.TEXTURE_FILTER_NEAREST）编写，
# 未在本地 Godot 编辑器实机运行，接入前请先在空场景验证节点绑定。
class_name PaperdollStatDelta
extends Control

const EQUIP_SLOTS: PackedStringArray = [
	"helm", "armor", "cape", "mainhand", "offhand", "gloves", "ring", "boots"
]

# 从底到顶的严格绘制顺序：披风后摆在素体后，头盔与主手武器在最前
const PAPERDOLL_Z_ORDER: PackedStringArray = [
	"shadow", "cape_back", "body", "boots", "armor", "gloves", "offhand", "helm", "mainhand", "set_vfx"
]

const STAT_META := {
	"atk":  { "label": "攻击", "unit": "",  "lower_is_better": false },
	"def":  { "label": "防御", "unit": "",  "lower_is_better": false },
	"crit": { "label": "暴击", "unit": "%", "lower_is_better": false },
	"spd":  { "label": "迅捷", "unit": "",  "lower_is_better": false },
	"wt":   { "label": "负重", "unit": "",  "lower_is_better": true },
}

@export var layer_nodes: Dictionary = {} # layer_id (String) -> TextureRect

var base_stats: Dictionary = { "atk": 12, "def": 8, "crit": 5, "spd": 10, "wt": 0 }
var equipped: Dictionary = {}

func _ready() -> void:
	for slot in EQUIP_SLOTS:
		if not equipped.has(slot):
			equipped[slot] = null
	_apply_z_order_and_nearest()

func _apply_z_order_and_nearest() -> void:
	for i in range(PAPERDOLL_Z_ORDER.size()):
		var key := PAPERDOLL_Z_ORDER[i]
		if layer_nodes.has(key) and layer_nodes[key] is CanvasItem:
			var item: CanvasItem = layer_nodes[key]
			item.z_index = i
			item.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST

func compute_totals(eq_map: Dictionary = equipped) -> Dictionary:
	var totals := base_stats.duplicate()
	var sets := {}
	for slot in EQUIP_SLOTS:
		var gear = eq_map.get(slot, null)
		if gear == null:
			continue
		for k in STAT_META.keys():
			totals[k] = int(totals.get(k, 0)) + int(gear.get(k, 0))
		var set_name := str(gear.get("set_name", ""))
		if not set_name.is_empty():
			sets[set_name] = int(sets.get(set_name, 0)) + 1
	return { "totals": totals, "sets": sets }

func compute_stat_delta(candidate: Dictionary) -> Array[Dictionary]:
	var slot := str(candidate.get("slot", ""))
	if not EQUIP_SLOTS.has(slot):
		return []
	var before: Dictionary = compute_totals(equipped)["totals"]
	var simulated := equipped.duplicate()
	simulated[slot] = candidate
	var after: Dictionary = compute_totals(simulated)["totals"]

	var rows: Array[Dictionary] = []
	for k in STAT_META.keys():
		var meta: Dictionary = STAT_META[k]
		var cur_v := int(before.get(k, 0))
		var nxt_v := int(after.get(k, 0))
		var diff := nxt_v - cur_v
		var trend := "flat"
		if diff != 0:
			var improved := (diff < 0) if bool(meta["lower_is_better"]) else (diff > 0)
			trend = "up" if improved else "down"
		rows.append({
			"key": k,
			"label": meta["label"],
			"unit": meta["unit"],
			"current": cur_v,
			"next": nxt_v,
			"diff": diff,
			"trend": trend,
			"symbol": "▲" if trend == "up" else ("▼" if trend == "down" else "—"),
			"color": Color("#7ef29d") if trend == "up" else (Color("#ff6b7a") if trend == "down" else Color("#9db1d1")),
		})
	return rows

func equip_item(gear: Dictionary) -> Variant:
	var slot := str(gear.get("slot", ""))
	if not EQUIP_SLOTS.has(slot):
		return null
	var swapped_out = equipped.get(slot, null)
	equipped[slot] = gear
	refresh_paperdoll()
	return swapped_out

func refresh_paperdoll() -> void:
	var summary := compute_totals(equipped)
	var has_set_glow := false
	for count in summary["sets"].values():
		if int(count) >= 2:
			has_set_glow = true
			break
	for key in PAPERDOLL_Z_ORDER:
		if not layer_nodes.has(key):
			continue
		var node: TextureRect = layer_nodes[key]
		if key == "shadow" or key == "body":
			node.visible = true
		elif key == "set_vfx":
			node.visible = has_set_glow
		else:
			var slot := "cape" if key == "cape_back" else key
			var gear = equipped.get(slot, null)
			node.visible = gear != null
			if gear != null and gear.has("tint"):
				node.modulate = Color(gear["tint"])
