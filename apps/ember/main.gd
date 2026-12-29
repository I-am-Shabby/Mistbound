extends Node2D

const WIDTH := 960
const FLOOR := 465
const ROOMS := ["钟塔入口", "维修层", "传动层", "炉心前厅", "炉心"]
const PLATFORMS := [
	[],
	[Rect2(350, 408, 162, 12)],
	[Rect2(185, 403, 135, 12), Rect2(412, 355, 143, 12), Rect2(626, 400, 150, 12)],
	[Rect2(230, 407, 150, 12), Rect2(555, 401, 142, 12)],
	[],
]
const ACTIONS := [&"move_left", &"move_right", &"jump", &"attack", &"move_down", &"dash", &"charged_slash", &"arc_slash"]

var bindings: TowerBindings
var arena: Node2D
var camera: Camera2D
var player: TowerPlayer
var boss: TowerBoss
var room := 0
var living := 0
var transition := false
var finished := false
var won := false
var checkpoint := 0
var shake := 0.0
var shake_time := 0.0
var title: Label
var hint: Label
var health: Label
var controls: Label
var skills: Label
var boss_bar: ProgressBar
var result: PanelContainer
var result_text: Label
var touch_enabled := false


func _ready() -> void:
	bindings = TowerBindings.new()
	add_child(bindings)
	InputMap.add_action(&"touch_dive")
	touch_enabled = DisplayServer.is_touchscreen_available() or OS.has_feature("web_android") or OS.has_feature("web_ios")
	camera = Camera2D.new()
	camera.position = Vector2(480, 270)
	add_child(camera)
	_build_hud()
	bindings.bindings_changed.connect(_refresh_controls)
	_refresh_controls()
	_open_room(0)


func _build_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)

	var top := ColorRect.new()
	top.color = Color("#101a26")
	top.size = Vector2(WIDTH, 83)
	top.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(top)
	title = _label(layer, Vector2(24, 10), 24)
	health = _label(layer, Vector2(24, 49), 16)
	hint = _label(layer, Vector2(187, 49), 16)
	controls = _label(layer, Vector2(24, 493), 15)
	skills = _label(layer, Vector2(645, 49), 14)

	var settings := Button.new()
	settings.text = "键位设置 [Esc]"
	settings.position = Vector2(803, 15)
	settings.size = Vector2(133, 38)
	settings.focus_mode = Control.FOCUS_NONE
	settings.pressed.connect(Callable(bindings, "open_settings"))
	layer.add_child(settings)

	boss_bar = ProgressBar.new()
	boss_bar.position = Vector2(347, 20)
	boss_bar.size = Vector2(265, 16)
	boss_bar.show_percentage = false
	layer.add_child(boss_bar)

	result = PanelContainer.new()
	result.position = Vector2(325, 175)
	result.custom_minimum_size = Vector2(310, 130)
	layer.add_child(result)
	var stack := VBoxContainer.new()
	stack.alignment = BoxContainer.ALIGNMENT_CENTER
	result.add_child(stack)
	result_text = Label.new()
	result_text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	result_text.add_theme_font_size_override("font_size", 25)
	stack.add_child(result_text)
	var retry := Button.new()
	retry.text = "重新出发"
	retry.pressed.connect(_retry)
	stack.add_child(retry)
	result.hide()
	if touch_enabled:
		settings.text = "键位设置"
		_build_touch_controls()


func _build_touch_controls() -> void:
	var layer := CanvasLayer.new()
	layer.layer = 10
	add_child(layer)
	var layout := [
		[&"move_left", "←", 20], [&"move_right", "→", 112],
		[&"dash", "闪步", 394], [&"charged_slash", "蓄力", 486], [&"arc_slash", "弧光", 578],
		[&"touch_dive", "下劈", 670], [&"attack", "攻击", 762], [&"jump", "跳跃", 854],
	]
	for entry: Array in layout:
		var button := TouchScreenButton.new()
		var hit_area := RectangleShape2D.new()
		hit_area.size = Vector2(86, 58)
		button.shape = hit_area
		button.shape_centered = false
		button.position = Vector2(float(entry[2]) + 43.0, 509.0)
		button.action = entry[0]
		layer.add_child(button)
		var plate := ColorRect.new()
		plate.size = hit_area.size
		plate.position = -hit_area.size * 0.5
		plate.color = Color("#294557")
		plate.mouse_filter = Control.MOUSE_FILTER_IGNORE
		button.add_child(plate)
		var caption := _label(button, plate.position, 21)
		caption.text = entry[1]
		caption.size = hit_area.size
		caption.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		caption.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		caption.mouse_filter = Control.MOUSE_FILTER_IGNORE


func _label(parent: Node, at: Vector2, font_size: int) -> Label:
	var label := Label.new()
	label.position = at
	label.add_theme_font_size_override("font_size", font_size)
	label.add_theme_color_override("font_color", Color("#e1ebed"))
	parent.add_child(label)
	return label


func _refresh_controls() -> void:
	if touch_enabled:
		controls.hide()
		return
	var keys: Array[String] = []
	for action in ACTIONS:
		keys.append(bindings.key_text(action))
	controls.text = "%s / %s 移动   ·   %s 跳跃   ·   %s 普攻   ·   空中 %s + %s 下劈   ·   %s 闪步   ·   %s 蓄力斩   ·   %s 弧光斩" % [
		keys[0], keys[1], keys[2], keys[3], keys[4], keys[3], keys[5], keys[6], keys[7],
	]


func _open_room(index: int, carried_health: int = -1) -> void:
	if is_instance_valid(arena):
		remove_child(arena)
		arena.queue_free()
	room = index
	finished = false
	won = false
	transition = false
	shake = 0.0
	living = 0
	boss = null
	result.hide()
	boss_bar.hide()
	arena = Node2D.new()
	add_child(arena)
	_solid(Rect2(0, FLOOR, WIDTH, 20))
	_solid(Rect2(-15, 0, 15, FLOOR))
	_solid(Rect2(WIDTH, 0, 15, FLOOR))
	for platform: Rect2 in PLATFORMS[room]:
		_solid(platform, true)

	player = TowerPlayer.new()
	player.position = Vector2(100, FLOOR - 1)
	arena.add_child(player)
	player.died.connect(_on_player_died)
	player.impact.connect(_on_impact)
	if carried_health > 0 and room != 4:
		player.health = mini(carried_health, player.max_health)

	title.text = "%02d / %02d   %s" % [room + 1, ROOMS.size(), ROOMS[room]]
	match room:
		0:
			hint.text = "看准抬刀时机，跳过横挥后下劈。"
			_spawn("swordsman", Vector2(415, FLOOR - 26))
			_spawn("swordsman", Vector2(720, FLOOR - 26))
		1:
			hint.text = "蓄力破盾，或从盾卫上方下劈。"
			_spawn("shield", Vector2(483, FLOOR - 27))
			_spawn("swordsman", Vector2(750, FLOOR - 27))
		2:
			hint.text = "用弧光斩拦下俯冲的飞梭。"
			_spawn("flyer", Vector2(392, 322))
			_spawn("flyer", Vector2(716, 291))
			_spawn("swordsman", Vector2(785, FLOOR - 26))
		3:
			hint.text = "清空前厅，炉心入口设有检查点。"
			_spawn("shield", Vector2(424, FLOOR - 26))
			_spawn("flyer", Vector2(622, 287))
			_spawn("swordsman", Vector2(755, FLOOR - 26))
		4:
			checkpoint = 4
			hint.text = "炉心守卫  ·  跳过冲击波，抓住收招窗口"
			boss = TowerBoss.new()
			boss.position = Vector2(710, FLOOR - 50)
			boss.arena_left = 0.0
			boss.arena_right = WIDTH
			arena.add_child(boss)
			boss.died.connect(_on_boss_died)
			boss_bar.max_value = boss.max_health
			boss_bar.show()
	queue_redraw()


func _solid(bounds: Rect2, one_way: bool = false) -> void:
	var body := StaticBody2D.new()
	body.collision_layer = 1
	body.collision_mask = 0
	body.position = bounds.get_center()
	var collider := CollisionShape2D.new()
	var shape := RectangleShape2D.new()
	shape.size = bounds.size
	collider.shape = shape
	collider.one_way_collision = one_way
	body.add_child(collider)
	arena.add_child(body)


func _spawn(kind: String, at: Vector2) -> void:
	var enemy := TowerEnemy.new()
	enemy.kind = kind
	enemy.position = at
	arena.add_child(enemy)
	living += 1
	enemy.died.connect(_on_enemy_died)


func _on_enemy_died() -> void:
	living -= 1
	if living == 0 and not finished:
		hint.text = "区域已清空  ·  从右侧通道前往下一层"
		queue_redraw()


func _on_boss_died() -> void:
	if finished:
		return
	finished = true
	won = true
	boss_bar.hide()
	hint.text = "炉心守卫已倒下"
	result_text.text = "钟塔重新运转"
	result.show()


func _on_player_died() -> void:
	if finished:
		return
	finished = true
	result_text.text = "倒在钟塔中" if checkpoint == 0 else "倒在炉心前"
	result.show()


func _retry() -> void:
	var target := 0 if won else checkpoint
	if won:
		checkpoint = 0
	_open_room(target)


func _on_impact(strength: float) -> void:
	shake = maxf(shake, strength)


func _process(delta: float) -> void:
	shake = move_toward(shake, 0.0, delta * 4.0)
	shake_time += delta
	camera.offset = Vector2(sin(shake_time * 113.0), cos(shake_time * 91.0)) * shake * 5.0
	if not is_instance_valid(player):
		return
	health.text = "生命  %d / %d" % [player.health, player.max_health]
	skills.text = "闪步 %s   蓄力 %s   弧光 %s" % [
		_cooldown_text(player.dash_remaining),
		_cooldown_text(player.charge_remaining),
		_cooldown_text(player.arc_remaining),
	]
	if is_instance_valid(boss) and boss_bar.visible:
		boss_bar.value = boss.health
	if not finished and not transition and room < 4 and living == 0 and player.position.x > 902:
		transition = true
		_open_room.call_deferred(room + 1, player.health)


func _cooldown_text(seconds: float) -> String:
	return "%.1fs" % seconds if seconds > 0.0 else "就绪"


func _draw() -> void:
	draw_rect(Rect2(0, 83, WIDTH, FLOOR - 83), Color("#172331"))
	for x in range(20, WIDTH, 96):
		draw_rect(Rect2(x, 83, 13, FLOOR - 83), Color("#202e3a"))
		for y in range(134, FLOOR, 72):
			draw_line(Vector2(x + 13, y), Vector2(x + 92, y), Color("#1c2a37"), 2)
	for x in [144, 390, 636, 850]:
		draw_rect(Rect2(x - 28, 132, 56, 143), Color("#13202b"))
		draw_rect(Rect2(x - 20, 141, 40, 121), Color("#253b45"))
		draw_line(Vector2(x, 141), Vector2(x, 263), Color("#15242f"), 4)
		draw_line(Vector2(x - 20, 202), Vector2(x + 20, 202), Color("#15242f"), 4)

	draw_arc(Vector2(479, 246), 119, 0.0, TAU, 64, Color("#2a3b45"), 10, true)
	draw_arc(Vector2(479, 246), 93, 0.0, TAU, 64, Color("#24333e"), 3, true)
	for hour in range(12):
		var direction := Vector2.from_angle(hour * TAU / 12.0)
		draw_line(Vector2(479, 246) + direction * 105, Vector2(479, 246) + direction * 115, Color("#6b5849"), 3)

	for platform: Rect2 in PLATFORMS[room]:
		draw_rect(platform, Color("#69544a"))
		draw_rect(Rect2(platform.position, Vector2(platform.size.x, 3)), Color("#c38c61"))
	var doorway := Rect2(891, 364, 65, 101)
	draw_rect(doorway, Color("#0d161f"))
	draw_rect(doorway, Color("#678983") if living == 0 and room < 4 else Color("#71594d"), false, 4)
	if living == 0 and room < 4:
		draw_polyline(PackedVector2Array([Vector2(910, 408), Vector2(935, 421), Vector2(910, 434)]), Color("#a8d6c8"), 4, true)

	draw_rect(Rect2(0, FLOOR, WIDTH, 20), Color("#5b4a43"))
	draw_rect(Rect2(0, FLOOR, WIDTH, 3), Color("#bf8c67"))
	for x in range(0, WIDTH, 32):
		draw_line(Vector2(x, FLOOR + 4), Vector2(x, FLOOR + 18), Color("#39343a"))
