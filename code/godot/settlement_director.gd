# settlement_director.gd —— 4 拍确定性分拍结算 + 二段跳过铁律（一按快进至终态，二按继续/退出）
# 全程使用 unscaledDt（除以 Engine.time_scale），免疫暂停与顿帧。
# 按 Godot 4.x 官方 API 编写，未在本地 Godot 编辑器实机运行，接入前请先在空场景验证。
class_name SettlementDirector
extends Node

signal beat_snapshot_updated(snapshot: Dictionary)
signal snapped_to_final()
signal exit_requested()

const BEAT_BANNER_END := 0.30
const BEAT_STATS_END  := 0.90
const BEAT_RANK_END   := 1.40
const BEAT_LOOT_END   := 2.20

@export var reduce_motion := false
@export var loot_count := 3
@export var card_stagger_sec := 0.09

var elapsed := 0.0
var total_duration := BEAT_LOOT_END
var settled := false
var skipped := false
var exited := false
var stats_targets := { "clear_sec": 102, "max_combo": 14, "total_damage": 1280, "gold": 640 }
var xp_start_ratio := 0.72
var xp_gain_ratio := 0.56
var rank_label := "S"

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	start_reveal()

func start_reveal() -> void:
	total_duration = maxf(BEAT_LOOT_END, BEAT_RANK_END + float(loot_count) * card_stagger_sec + 0.35)
	elapsed = total_duration if reduce_motion else 0.0
	settled = reduce_motion
	skipped = false
	exited = false
	beat_snapshot_updated.emit(get_snapshot())

# 二段跳过铁律：未到终态按一次立刻定格终态；已到终态再按一次才允许退出。
func handle_confirm_or_skip() -> String:
	if not settled:
		elapsed = total_duration
		settled = true
		skipped = true
		snapped_to_final.emit()
		beat_snapshot_updated.emit(get_snapshot())
		return "snapped_to_final"
	if not exited:
		exited = true
		exit_requested.emit()
	return "exit"

func _process(delta: float) -> void:
	if settled or exited:
		return
	var real_dt := minf(delta / maxf(Engine.time_scale, 0.0001), 0.05)
	elapsed = minf(total_duration, elapsed + real_dt)
	if elapsed >= total_duration - 0.0001:
		elapsed = total_duration
		settled = true
	beat_snapshot_updated.emit(get_snapshot())

func _ease_out_cubic(x: float) -> float:
	var c := clampf(x, 0.0, 1.0)
	return 1.0 - pow(1.0 - c, 3.0)

func get_snapshot() -> Dictionary:
	var banner_p := _ease_out_cubic(elapsed / BEAT_BANNER_END)
	var stats_p := _ease_out_cubic((elapsed - BEAT_BANNER_END) / (BEAT_STATS_END - BEAT_BANNER_END))
	var rank_p := _ease_out_cubic((elapsed - BEAT_STATS_END) / (BEAT_RANK_END - BEAT_STATS_END))
	var xp_total := xp_start_ratio + xp_gain_ratio * rank_p
	var leveled_up := xp_total >= 1.0

	var cards: Array[Dictionary] = []
	for i in range(loot_count):
		var start_at := BEAT_RANK_END + float(i) * card_stagger_sec
		var flip := _ease_out_cubic((elapsed - start_at) / 0.28)
		cards.append({ "index": i, "revealed": flip > 0.01, "flip_progress": flip })

	return {
		"elapsed": elapsed,
		"settled": settled,
		"skipped": skipped,
		"banner_progress": banner_p,
		"stats": {
			"clear_sec": int(round(float(stats_targets["clear_sec"]) * stats_p)),
			"max_combo": int(round(float(stats_targets["max_combo"]) * stats_p)),
			"total_damage": int(round(float(stats_targets["total_damage"]) * stats_p)),
			"gold": int(round(float(stats_targets["gold"]) * stats_p)),
		},
		"rank": { "label": rank_label, "progress": rank_p, "visible": rank_p > 0.01 },
		"xp": { "ratio": fmod(xp_total, 1.0) if leveled_up else xp_total, "leveled_up": leveled_up },
		"loot_cards": cards,
		"prompt_hint": "再按一次继续" if settled else "按一次快进至终态",
	}
