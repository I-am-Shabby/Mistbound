class_name TowerBoss
extends CharacterBody2D

signal died

enum State { APPROACH, WINDUP, EXECUTE, RECOVER }
enum Move { SWEEP, WAVE, LEAP }

const FLOOR_OFFSET := 43.0
const WAVE_SPEED := 360.0
const WAVE_LIFETIME := 1.7

@export var arena_left := -100000.0
@export var arena_right := 100000.0
var max_health := 52
var health := max_health

var _state := State.APPROACH
var _move := Move.SWEEP
var _moves_started := 0
var _remaining := 0.45
var _face := -1.0
var _flash := 0.0
var _player: Node2D
var _landing_marker := Vector2.ZERO
var _wave_position := Vector2.ZERO
var _wave_direction := 1.0
var _wave_lifetime := 0.0
var _wave_hit := false
var _flight_elapsed := 0.0


func _ready() -> void:
	add_to_group("enemies")
	collision_layer = 4
	collision_mask = 1
	var collider := CollisionShape2D.new()
	var shape := RectangleShape2D.new()
	shape.size = Vector2(70, FLOOR_OFFSET * 2.0)
	collider.shape = shape
	add_child(collider)


func _physics_process(delta: float) -> void:
	if health <= 0:
		return
	_remaining -= delta
	_flash = maxf(_flash - delta, 0.0)
	if not is_instance_valid(_player):
		_player = get_tree().get_first_node_in_group("player") as Node2D
	var offset := Vector2.INF
	if is_instance_valid(_player):
		offset = _player.global_position - Vector2(0, 22) - global_position

	velocity.y += (1720.0 if _state == State.EXECUTE and _move == Move.LEAP else 1080.0) * delta
	velocity.x = 0.0
	match _state:
		State.APPROACH:
			_approach(offset)
		State.WINDUP:
			if _remaining <= 0.0:
				_execute(offset)
		State.EXECUTE:
			_flight_elapsed += delta
			velocity.x = clampf((_landing_marker.x - global_position.x) * 7.0, -390.0, 390.0)
		State.RECOVER:
			if _remaining <= 0.0:
				_state = State.APPROACH
				_remaining = 0.3
	move_and_slide()
	if _state == State.EXECUTE and is_on_floor() and _flight_elapsed > 0.18:
		var floor_position := global_position + Vector2(0, FLOOR_OFFSET)
		if is_instance_valid(_player) and absf(_player.global_position.x - floor_position.x) <= 58.0:
			if absf(_player.global_position.y - floor_position.y) <= 58.0:
				_player.call("take_damage", 2, global_position.x)
		_spawn_wave(floor_position, -_face)
		_recover(1.18)

	_update_wave(delta)
	queue_redraw()


func _approach(offset: Vector2) -> void:
	if not is_finite(offset.x) or absf(offset.x) > 500.0:
		return
	_face = -1.0 if offset.x < 0.0 else 1.0
	if health * 2 <= max_health:
		_move = [Move.SWEEP, Move.LEAP, Move.WAVE][_moves_started % 3]
	else:
		_move = Move.SWEEP if _moves_started % 2 == 0 else Move.WAVE
	var preferred_range := 94.0 if _move == Move.SWEEP else 355.0
	if absf(offset.x) > preferred_range:
		velocity.x = _face * 123.0
		return
	if _remaining > 0.0:
		return
	_moves_started += 1
	_state = State.WINDUP
	match _move:
		Move.SWEEP:
			_remaining = 0.56
		Move.WAVE:
			_remaining = 0.68
		Move.LEAP:
			var toward_player := clampf(offset.x, -235.0, 235.0)
			var target_x := clampf(global_position.x + toward_player, arena_left + 35.0, arena_right - 35.0)
			_landing_marker = Vector2(target_x, global_position.y + FLOOR_OFFSET)
			_remaining = 0.84


func _execute(offset: Vector2) -> void:
	match _move:
		Move.SWEEP:
			if offset.x * _face >= -10.0 and absf(offset.x) <= 125.0 and absf(offset.y) <= 68.0:
				_player.call("take_damage", 1, global_position.x)
			_recover(0.68)
		Move.WAVE:
			_spawn_wave(global_position + Vector2(_face * 42, FLOOR_OFFSET), _face)
			_recover(1.08)
		Move.LEAP:
			_state = State.EXECUTE
			_flight_elapsed = 0.0
			velocity.y = -470.0


func _recover(duration: float) -> void:
	_state = State.RECOVER
	_remaining = duration


func _spawn_wave(floor_position: Vector2, direction: float) -> void:
	_wave_position = floor_position
	_wave_direction = direction
	_wave_lifetime = WAVE_LIFETIME
	_wave_hit = false


func _update_wave(delta: float) -> void:
	if _wave_lifetime <= 0.0:
		return
	_wave_lifetime -= delta
	_wave_position.x += _wave_direction * delta * WAVE_SPEED
	if _wave_position.x < arena_left or _wave_position.x > arena_right:
		_wave_lifetime = 0.0
		return
	if _wave_hit or not is_instance_valid(_player):
		return
	var offset := _player.global_position - _wave_position
	if absf(offset.x) <= 28.0 and offset.y >= -22.0 and offset.y <= 10.0:
		_wave_hit = true
		_player.call("take_damage", 1, _wave_position.x)


func take_hit(damage: int, _source: Vector2, _kind_of_hit: String) -> bool:
	if health <= 0:
		return false
	health = maxi(0, health - damage)
	_flash = 0.16
	if health == 0:
		remove_from_group("enemies")
		died.emit()
		queue_free()
	return true


func _draw() -> void:
	var outline := Color("#201d2a")
	var armor := Color("#af6d51")
	var hot := Color("#ffc879")
	if health * 2 <= max_health:
		armor = Color("#cb6346")
	if _flash > 0.0:
		armor = Color("#fbe9cf")
	var stance := 9.0 if _state == State.RECOVER else 0.0
	draw_rect(Rect2(-30, 14, 23, 29), outline)
	draw_rect(Rect2(7, 14, 23, 29), outline)
	draw_colored_polygon(PackedVector2Array([Vector2(-43, -18 + stance), Vector2(-26, -37 + stance), Vector2(26, -37 + stance), Vector2(43, -18 + stance), Vector2(32, 25), Vector2(-32, 25)]), outline)
	draw_colored_polygon(PackedVector2Array([Vector2(-36, -16 + stance), Vector2(-22, -31 + stance), Vector2(22, -31 + stance), Vector2(36, -16 + stance), Vector2(26, 19), Vector2(-26, 19)]), armor)
	draw_rect(Rect2(-21, -43 + stance, 42, 24), outline)
	draw_rect(Rect2(_face * 6.0 - 12.0, -36 + stance, 24, 6), hot)
	draw_circle(Vector2(0, 2 + stance), 12.0, outline)
	draw_circle(Vector2(0, 2 + stance), 7.0, hot)

	var hammer := Vector2(_face * 55.0, 21.0)
	if _state == State.WINDUP:
		hammer = Vector2(_face * 52.0, -52.0)
	elif _state == State.RECOVER:
		hammer = Vector2(_face * 69.0, 31.0)
	draw_line(Vector2(_face * 23.0, 0.0), hammer, outline, 9.0)
	draw_rect(Rect2(hammer - Vector2(15, 11), Vector2(30, 22)), outline)
	draw_rect(Rect2(hammer - Vector2(11, 7), Vector2(22, 14)), hot if _state == State.WINDUP else armor)

	if _state == State.WINDUP and _move == Move.SWEEP:
		draw_line(Vector2(_face * 40.0, 30.0), Vector2(_face * 123.0, 30.0), Color("#ffc8796e"), 3.0)
	if (_state == State.WINDUP or _state == State.EXECUTE) and _move == Move.LEAP:
		var marker := to_local(_landing_marker)
		draw_rect(Rect2(marker + Vector2(-58, -9), Vector2(116, 9)), Color("#ff875d73"))
		draw_line(marker + Vector2(-58, -10), marker + Vector2(58, -10), hot, 3.0)
	if _wave_lifetime > 0.0:
		var wave := to_local(_wave_position)
		draw_colored_polygon(PackedVector2Array([wave + Vector2(-28, 0), wave + Vector2(-10, -12), wave + Vector2(4, -24), wave + Vector2(28, 0)]), hot)
