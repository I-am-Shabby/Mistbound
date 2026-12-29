class_name TowerEnemy
extends CharacterBody2D

signal died

enum State { PATROL, WINDUP, ATTACK, RECOVER }

@export_enum("swordsman", "shield", "flyer") var kind: String = "swordsman"
@export var patrol_radius := 95.0
var health: int
var max_health: int

var _home: Vector2
var _player: Node2D
var _state := State.PATROL
var _remaining := 0.0
var _face := 1.0
var _flight_path := Vector2.ZERO
var _strike_connected := false
var _flash := 0.0
var _guard_flash := 0.0
var _clock := 0.0


func _ready() -> void:
	add_to_group("enemies")
	collision_layer = 4
	collision_mask = 1
	_home = global_position
	max_health = 4 if kind == "shield" else 3
	health = max_health
	var collider := CollisionShape2D.new()
	var shape := RectangleShape2D.new()
	shape.size = Vector2(34, 24) if kind == "flyer" else Vector2(32, 42)
	collider.shape = shape
	add_child(collider)


func _physics_process(delta: float) -> void:
	if health <= 0:
		return
	_clock += delta
	_remaining -= delta
	_flash = maxf(0.0, _flash - delta)
	_guard_flash = maxf(0.0, _guard_flash - delta)
	if not is_instance_valid(_player):
		_player = get_tree().get_first_node_in_group("player") as Node2D
	var offset := Vector2.INF
	if is_instance_valid(_player):
		offset = _player.global_position - Vector2(0, 22) - global_position

	if kind != "flyer":
		velocity.y += 1050.0 * delta
	match _state:
		State.PATROL:
			_patrol(offset)
		State.WINDUP:
			if kind == "flyer":
				velocity = Vector2.ZERO
			else:
				velocity.x = 0.0
			if _remaining <= 0.0:
				_state = State.ATTACK
				_remaining = 0.48 if kind != "swordsman" else 0.14
				_strike_connected = false
		State.ATTACK:
			_attack(offset)
		State.RECOVER:
			if kind == "flyer":
				var perch := _home + Vector2(sin(_clock * 1.7) * 30.0, 0.0)
				velocity = (perch - global_position).limit_length(100.0)
			else:
				velocity.x = 0.0
			if _remaining <= 0.0:
				_state = State.PATROL

	move_and_slide()
	if _state == State.PATROL and is_on_wall() and kind != "flyer":
		_face *= -1.0
	queue_redraw()


func _patrol(offset: Vector2) -> void:
	var in_range := absf(offset.x) < 54.0 and absf(offset.y) < 45.0
	if kind == "flyer":
		var perch := _home + Vector2(sin(_clock * 2.0) * 42.0, sin(_clock * 3.0) * 9.0)
		velocity = ((perch - global_position) * 5.0).limit_length(135.0)
		in_range = absf(offset.x) < 220.0 and offset.y > -42.0 and offset.y < 165.0
	elif not in_range:
		var home_offset := global_position.x - _home.x
		if absf(home_offset) > patrol_radius:
			_face = -signf(home_offset)
		elif absf(offset.x) < 170.0 and absf(offset.y) < 50.0:
			_face = -1.0 if offset.x < 0.0 else 1.0
		if is_on_floor():
			var probe := global_position + Vector2(_face * 23.0, 14.0)
			var floor_query := PhysicsRayQueryParameters2D.create(probe, probe + Vector2(0, 19), 1)
			if get_world_2d().direct_space_state.intersect_ray(floor_query).is_empty():
				_face *= -1.0
		velocity.x = _face * (55.0 if kind == "shield" else 75.0)
	if in_range:
		_state = State.WINDUP
		_remaining = 0.55 if kind == "shield" else 0.42
		_face = -1.0 if offset.x < 0.0 else 1.0
		_flight_path = offset.normalized()


func _attack(offset: Vector2) -> void:
	var hit := false
	match kind:
		"flyer":
			velocity = _flight_path * 340.0
			hit = absf(offset.x) <= 35.0 and absf(offset.y) <= 32.0
		"shield":
			velocity.x = _face * 200.0
			hit = offset.x * _face >= -10.0 and absf(offset.x) <= 49.0 and absf(offset.y) <= 40.0
		_:
			velocity.x = 0.0
			hit = offset.x * _face >= -5.0 and absf(offset.x) <= 69.0 and absf(offset.y) <= 39.0
	if hit and not _strike_connected:
		_strike_connected = true
		_player.call("take_damage", 1, global_position.x)
	if _remaining <= 0.0:
		_state = State.RECOVER
		_remaining = 0.85 if kind == "flyer" else 0.5


func take_hit(damage: int, source: Vector2, kind_of_hit: String) -> bool:
	if health <= 0:
		return false
	var offset := source - global_position
	if kind == "shield" and _state != State.RECOVER and offset.x * _face >= 0.0:
		if kind_of_hit != "charge" and kind_of_hit != "dive":
			_guard_flash = 0.17
			queue_redraw()
			return false
	health = maxi(0, health - damage)
	_flash = 0.16
	_state = State.RECOVER
	_remaining = 0.65 if kind_of_hit == "charge" else 0.35
	if health == 0:
		remove_from_group("enemies")
		died.emit()
		queue_free()
	return true


func _draw() -> void:
	var copper := Color("#aa684d")
	var bright := Color("#ffc47a")
	var dark := Color("#241d2a")
	var eye := bright if _state == State.WINDUP else Color("#e87d55")
	if _flash > 0.0:
		copper = Color("#f6e6cf")

	if kind == "flyer":
		var wing := 7.0 + sin(_clock * 22.0) * 6.0
		draw_colored_polygon(PackedVector2Array([Vector2(-13, 1), Vector2(-34, -wing), Vector2(-26, 11), Vector2(0, 5), Vector2(26, 11), Vector2(34, -wing), Vector2(13, 1)]), dark)
		draw_colored_polygon(PackedVector2Array([Vector2(-17, -6), Vector2(0, -14), Vector2(17, -6), Vector2(13, 8), Vector2(0, 13), Vector2(-13, 8)]), copper)
		draw_rect(Rect2(-8, -3, 16, 5), eye)
	else:
		var stride := sin(_clock * 16.0) * 4.0 if absf(velocity.x) > 4.0 else 0.0
		draw_rect(Rect2(-13 - stride, 10, 10, 11), dark)
		draw_rect(Rect2(3 + stride, 10, 10, 11), dark)
		draw_rect(Rect2(-16, -10, 32, 23), copper)
		draw_rect(Rect2(-13, -21, 26, 15), dark)
		draw_rect(Rect2(-10 + _face * 6, -16, 15, 4), eye)
		if kind == "shield":
			var shield := Color("#ffe1a3") if _guard_flash > 0.0 else Color("#a59282")
			draw_rect(Rect2(_face * 20.0 - 7.0, -11, 14, 29), shield)
			draw_rect(Rect2(_face * 20.0 - 4.0, -7, 8, 21), copper, false, 2.0)
		else:
			var tip := Vector2(_face * 36, -24 if _state == State.WINDUP else 9)
			if _state == State.ATTACK:
				tip = Vector2(_face * 62, -5)
			draw_line(Vector2(_face * 12, 3), tip, eye, 5.0)
	if _state == State.WINDUP:
		draw_rect(Rect2(-3, -41, 6, 10), bright)
		draw_rect(Rect2(-3, -27, 6, 4), bright)
	if health < max_health and health > 0:
		draw_rect(Rect2(-16, -31, 32, 3), dark)
		draw_rect(Rect2(-16, -31, 32.0 * health / max_health, 3), eye)
