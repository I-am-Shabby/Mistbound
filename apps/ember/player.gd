class_name TowerPlayer
extends CharacterBody2D

signal died
signal health_changed(current: int, maximum: int)
signal impact(strength: float)

const SPEED := 260.0
const JUMP_SPEED := 595.0
const DASH_COOLDOWN := 1.0
const CHARGE_COOLDOWN := 4.0
const ARC_COOLDOWN := 5.0

@export var max_health := 6
var health: int
var dash_remaining := 0.0
var charge_remaining := 0.0
var arc_remaining := 0.0

var _face := 1.0
var _tick := 0
var _last_floor := -1000
var _last_jump := -1000
var _buffer_released := false
var _spent_dive := false
var _mode := ""
var _action_time := 0.0
var _combo := 0
var _combo_memory := 0.0
var _queued_attack := false
var _invulnerable := 0.0
var _visual_time := 0.0
var _flash := 0.0
var _strike_done := false


func _ready() -> void:
	health = max_health
	collision_layer = 2
	collision_mask = 1
	floor_snap_length = 3.0
	add_to_group("player")
	var shape := RectangleShape2D.new()
	shape.size = Vector2(24, 44)
	var collider := CollisionShape2D.new()
	collider.shape = shape
	collider.position.y = -22
	add_child(collider)


func _physics_process(delta: float) -> void:
	_tick += 1
	_visual_time += delta
	_invulnerable = maxf(0.0, _invulnerable - delta)
	_flash = maxf(0.0, _flash - delta)
	dash_remaining = maxf(0.0, dash_remaining - delta)
	charge_remaining = maxf(0.0, charge_remaining - delta)
	arc_remaining = maxf(0.0, arc_remaining - delta)
	_combo_memory = maxf(0.0, _combo_memory - delta)
	var grounded := is_on_floor()
	var running := Input.get_axis("move_left", "move_right")
	if grounded and velocity.y >= 0.0:
		_last_floor = _tick
		_spent_dive = false
	if Input.is_action_just_pressed("jump"):
		_last_jump = _tick
		_buffer_released = false
	if Input.is_action_just_released("jump"):
		_buffer_released = true
		if velocity.y < 0.0 and _mode != "dash":
			velocity.y *= 0.55

	_advance_action(delta)
	if _mode.is_empty() and not is_zero_approx(running):
		_face = signf(running)
	if _mode in ["", "normal", "arc"]:
		_try_jump()
	_read_combat(grounded and velocity.y >= 0.0)

	match _mode:
		"dash":
			velocity = Vector2(_face * 650.0, 0.0)
		"dive":
			velocity = Vector2(running * 86.0, 790.0)
		"charge", "land":
			velocity.x = move_toward(velocity.x, 0.0, 3600.0 * delta)
			_apply_gravity(delta)
		"hurt":
			velocity.x = move_toward(velocity.x, 0.0, 800.0 * delta)
			_apply_gravity(delta)
		_:
			var acceleration := 3250.0 if grounded else 2050.0
			var speed_scale := 0.67 if _mode == "normal" and grounded else 1.0
			velocity.x = move_toward(velocity.x, running * SPEED * speed_scale, acceleration * delta)
			_apply_gravity(delta)

	var previous := global_position
	move_and_slide()
	if _mode == "dive":
		var descent := maxf(0.0, global_position.y - previous.y)
		var rect := Rect2(-34, -5 - descent, 68, 38 + descent)
		if _strike(global_position, rect, 2, "dive"):
			velocity.y = -405.0
			_last_floor = -1000
			_mode = ""
		elif is_on_floor():
			_start_action("land", 0.22)
	queue_redraw()


func _try_jump() -> void:
	var grace := roundi(0.10 * Engine.physics_ticks_per_second)
	var buffer := roundi(0.12 * Engine.physics_ticks_per_second)
	if _tick - _last_floor > grace or _tick - _last_jump > buffer:
		return
	velocity.y = -JUMP_SPEED * (0.55 if _buffer_released else 1.0)
	_last_floor = -1000
	_last_jump = -1000


func _apply_gravity(delta: float) -> void:
	var gravity := 1640.0 if velocity.y < 0.0 else 2530.0
	if Input.is_action_pressed("jump") and absf(velocity.y) < 100.0 and not is_on_floor():
		gravity *= 0.65
	velocity.y = minf(velocity.y + gravity * delta, 610.0)


func _read_combat(grounded: bool) -> void:
	if _mode == "normal" and Input.is_action_just_pressed("attack"):
		_queued_attack = true
	if not _mode.is_empty():
		return
	if Input.is_action_just_pressed("dash") and dash_remaining <= 0.0:
		dash_remaining = DASH_COOLDOWN
		_start_action("dash", 0.15)
	elif grounded and Input.is_action_just_pressed("charged_slash") and charge_remaining <= 0.0:
		charge_remaining = CHARGE_COOLDOWN
		_start_action("charge", 0.58)
	elif Input.is_action_just_pressed("arc_slash") and arc_remaining <= 0.0:
		arc_remaining = ARC_COOLDOWN
		_start_action("arc", 0.28)
	elif not grounded and not _spent_dive and (
		Input.is_action_just_pressed("touch_dive")
		or (Input.is_action_just_pressed("attack") and Input.is_action_pressed("move_down"))
	):
		_spent_dive = true
		_start_action("dive", 1.0)
	elif Input.is_action_just_pressed("attack"):
		_start_slash(grounded)


func _start_action(action: String, duration: float) -> void:
	_mode = action
	_action_time = duration
	_strike_done = false


func _start_slash(grounded: bool) -> void:
	_combo = (_combo % 3) + 1 if grounded and _combo_memory > 0.0 else 1
	_queued_attack = false
	_combo_memory = 0.50
	_start_action("normal", 0.29 if _combo == 3 else 0.21)


func _advance_action(delta: float) -> void:
	if _mode.is_empty() or _mode == "dive":
		return
	_action_time -= delta
	if not _strike_done:
		match _mode:
			"normal":
				if _action_time <= (0.19 if _combo == 3 else 0.16):
					_strike_done = true
					_strike(global_position, _facing_rect(-10, -74, 98, 86), 2 if _combo == 3 else 1, "normal")
			"charge":
				if _action_time <= 0.21:
					_strike_done = true
					_strike(global_position, _facing_rect(-13, -76, 125, 89), 3, "charge")
			"arc":
				if _action_time <= 0.21:
					_strike_done = true
					_strike(global_position, _facing_rect(-19, -152, 169, 141), 2, "arc")
	if _action_time > 0.0:
		return
	if _mode == "normal" and _queued_attack:
		_start_slash(is_on_floor())
	else:
		_mode = ""


func _facing_rect(x: float, y: float, width: float, height: float) -> Rect2:
	return Rect2(x if _face > 0.0 else -x - width, y, width, height)


func _strike(origin: Vector2, bounds: Rect2, damage: int, attack_kind: String) -> bool:
	var hit := false
	var attack_bounds := Rect2(origin + bounds.position, bounds.size)
	for candidate in get_tree().get_nodes_in_group("enemies"):
		var enemy := candidate as Node2D
		if enemy == null or enemy.is_queued_for_deletion() or not enemy.has_method("take_hit"):
			continue
		var hurtbox := Rect2(enemy.global_position - Vector2(12, 20), Vector2(24, 40))
		for child in enemy.get_children():
			var collider := child as CollisionShape2D
			if collider != null and collider.shape is RectangleShape2D:
				var shape := collider.shape as RectangleShape2D
				hurtbox = Rect2(collider.global_position - shape.size * 0.5, shape.size)
				break
		if not attack_bounds.intersects(hurtbox):
			continue
		var result: Variant = enemy.call("take_hit", damage, origin, attack_kind)
		if not (result is bool) or result == true:
			hit = true
	if hit:
		impact.emit(0.65 if attack_kind in ["dive", "charge"] else 0.25)
	return hit


func take_damage(amount: int, source_x: float) -> void:
	if amount <= 0 or _invulnerable > 0.0 or _mode == "dash" or health <= 0:
		return
	health = maxi(0, health - amount)
	health_changed.emit(health, max_health)
	_flash = 0.18
	_invulnerable = 0.80
	_queued_attack = false
	_combo_memory = 0.0
	_start_action("hurt", 0.22)
	velocity = Vector2(230.0 if global_position.x >= source_x else -230.0, -170.0)
	impact.emit(0.45)
	if health == 0:
		set_physics_process(false)
		died.emit()


func _draw() -> void:
	var cloak := Color("#178783")
	var trim := Color("#83e7ce")
	var steel := Color("#e0f5f3")
	var shadow := Color("#152932")
	if _flash > 0.0:
		cloak = Color("#d96959")
		trim = Color("#ffe0ba")
	var step := 0.0
	if is_on_floor() and absf(velocity.x) > 30.0:
		step = sin(_visual_time * 24.0) * 4.0
	draw_set_transform(Vector2.ZERO, 0.0, Vector2(_face, 1.0))
	draw_rect(Rect2(-9 + step, -10, 7, 10), shadow)
	draw_rect(Rect2(2 - step, -10, 7, 10), shadow)
	draw_colored_polygon(PackedVector2Array([
		Vector2(-7, -32), Vector2(-20 - absf(velocity.x) * 0.025, -14),
		Vector2(-11, -10), Vector2(9, -13), Vector2(8, -31)
	]), cloak)
	draw_rect(Rect2(-10, -45, 22, 14), trim)
	draw_rect(Rect2(-9, -40, 21, 6), shadow)
	draw_rect(Rect2(2, -39, 9, 3), Color("#ffcf77"))
	draw_rect(Rect2(-7, -30, 15, 15), shadow)
	draw_rect(Rect2(-4, -28, 9, 2), trim)
	draw_line(Vector2(8, -23), Vector2(17, -26), trim, 5.0, true)
	var sword_tip := Vector2(27, -37)
	if _mode == "dive":
		sword_tip = Vector2(14, 25)
	elif _mode in ["normal", "charge"] and _strike_done:
		sword_tip = Vector2(42, -22)
	elif _mode == "arc":
		sword_tip = Vector2(27, -57)
	draw_line(Vector2(16, -26), sword_tip, steel, 4.0, true)
	if _mode == "normal" and _strike_done:
		draw_arc(Vector2(6, -26), 43.0 + 5.0 * _combo, -1.28, 0.81, 20, Color("#a2f7df"), 4.0, true)
	if _mode == "charge":
		if _strike_done:
			draw_arc(Vector2(8, -26), 81.0, -1.04, 0.63, 24, Color("#ffbd60"), 5.0, true)
		else:
			draw_circle(sword_tip, 5.0 + (0.58 - _action_time) * 18.0, Color(1.0, 0.72, 0.35, 0.60))
	if _mode == "arc" and _strike_done:
		var travel := (0.21 - _action_time) / 0.21
		draw_arc(Vector2(22, -43) + Vector2(98, -56) * travel, 44.0, -1.7, 0.26, 22, trim, 4.0, true)
	if _mode == "dive":
		draw_line(Vector2(1, -48), Vector2(11, 17), trim, 3.0, true)
	if _mode == "land":
		var spread := (0.22 - _action_time) * 150.0
		draw_line(Vector2(-spread, -2), Vector2(spread, -2), Color(0.5, 0.9, 0.8, _action_time * 2.4), 2.0, true)
	if _mode == "dash":
		for index in range(3):
			var y := -31.0 + 8.0 * index
			draw_line(Vector2(-48 - index * 6, y), Vector2(-24, y), Color(0.5, 0.9, 0.8, 0.56), 2.0, true)
