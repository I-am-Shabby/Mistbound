class_name TowerBindings
extends CanvasLayer

signal bindings_changed

const SAVE_PATH := "user://keyboard.cfg"
const DEFAULTS := {
	&"move_left": KEY_A,
	&"move_right": KEY_D,
	&"move_down": KEY_S,
	&"jump": KEY_SPACE,
	&"attack": KEY_J,
	&"dash": KEY_K,
	&"charged_slash": KEY_L,
	&"arc_slash": KEY_I,
}
const ACTION_LABELS := {
	&"move_left": "向左移动",
	&"move_right": "向右移动",
	&"move_down": "下方向",
	&"jump": "跳跃",
	&"attack": "普攻",
	&"dash": "闪步",
	&"charged_slash": "蓄力斩",
	&"arc_slash": "弧光斩",
}

var _bindings: Dictionary = DEFAULTS.duplicate()
var _buttons: Dictionary = {}
var _capture: StringName = &""
var _conflict: StringName = &""
var _pending_key: int = KEY_NONE
var _overlay: ColorRect
var _hint: Label
var _status: Label
var _choices: HBoxContainer
var _swap_button: Button
var _cancel_button: Button
var _reset_button: Button
var _resume_button: Button
var _previous_focus: Control
var _was_paused := false


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	layer = 30
	_load_bindings()
	_apply_bindings()
	_build_overlay()


func key_text(action: StringName) -> String:
	var code := int(_bindings.get(action, KEY_NONE))
	if code == KEY_SPACE:
		return "空格"
	return OS.get_keycode_string(code)


func open_settings() -> void:
	if _overlay.visible:
		return
	_previous_focus = get_viewport().gui_get_focus_owner()
	_was_paused = get_tree().paused
	get_tree().paused = true
	_status.text = ""
	_overlay.show()
	_buttons[&"move_left"].grab_focus()


func _close_settings() -> void:
	_overlay.hide()
	for action in DEFAULTS:
		Input.action_release(action)
	get_tree().paused = _was_paused
	if is_instance_valid(_previous_focus):
		_previous_focus.grab_focus()


func _input(event: InputEvent) -> void:
	var key := event as InputEventKey
	if key == null or not key.pressed or key.echo:
		return
	if key.keycode == KEY_ESCAPE:
		get_viewport().set_input_as_handled()
		if not _overlay.visible:
			open_settings()
		elif _capture != &"":
			_finish_capture("已取消修改")
		else:
			_close_settings()
		return
	if not _overlay.visible or _capture == &"" or _conflict != &"":
		return
	get_viewport().set_input_as_handled()
	var code := int(key.keycode)
	if not _is_bindable(code) or key.ctrl_pressed or key.alt_pressed or key.meta_pressed or key.shift_pressed:
		_status.text = "请按一个单键。Esc 保留给暂停，Tab 保留给界面导航。"
		return
	if code == int(_bindings[_capture]):
		_finish_capture("保持原键位")
		return
	for action in DEFAULTS:
		if int(_bindings[action]) == code:
			_conflict = action
			_pending_key = code
			_status.text = "%s 已用于「%s」。是否交换这两个动作的按键？" % [
				key_text(action), ACTION_LABELS[action]
			]
			_swap_button.show()
			_swap_button.grab_focus()
			return

	var updated := _bindings.duplicate()
	updated[_capture] = code
	_finish_capture(_save_and_apply(updated, "键位已保存"))


func _is_bindable(code: int) -> bool:
	return code not in [KEY_NONE, KEY_ESCAPE, KEY_TAB, KEY_BACKTAB, KEY_SHIFT, KEY_CTRL, KEY_ALT, KEY_META] and not OS.get_keycode_string(code).is_empty()


func _load_bindings() -> void:
	var config := ConfigFile.new()
	if config.load(SAVE_PATH) != OK:
		return
	var loaded: Dictionary = {}
	var used_keys: Array[int] = []
	for action in DEFAULTS:
		var value: Variant = config.get_value("keyboard", action, DEFAULTS[action])
		if not value is int or not _is_bindable(value) or used_keys.has(value):
			return
		loaded[action] = value
		used_keys.append(value)
	_bindings = loaded


func _apply_bindings() -> void:
	for action in DEFAULTS:
		if not InputMap.has_action(action):
			InputMap.add_action(action)
		Input.action_release(action)
		for event in InputMap.action_get_events(action):
			if event is InputEventKey:
				InputMap.action_erase_event(action, event)
		var binding := InputEventKey.new()
		binding.keycode = _bindings[action]
		InputMap.action_add_event(action, binding)
	bindings_changed.emit()


func _save_and_apply(updated: Dictionary, message: String) -> String:
	var config := ConfigFile.new()
	for action in DEFAULTS:
		config.set_value("keyboard", action, updated[action])
	if config.save(SAVE_PATH) != OK:
		return "保存失败。当前键位保持原样。"
	_bindings = updated
	_apply_bindings()
	_refresh_buttons()
	return message


func _start_capture(action: StringName) -> void:
	_capture = action
	_hint.text = "正在修改「%s」。按下新键，或按 Esc 取消。" % ACTION_LABELS[action]
	_status.text = ""
	_set_controls_disabled(true)
	_refresh_buttons()
	_swap_button.hide()
	_choices.show()
	_cancel_button.grab_focus()


func _confirm_swap() -> void:
	var updated := _bindings.duplicate()
	updated[_conflict] = _bindings[_capture]
	updated[_capture] = _pending_key
	_finish_capture(_save_and_apply(updated, "已交换并保存键位"))


func _finish_capture(message: String) -> void:
	var edited := _capture
	_capture = &""
	_conflict = &""
	_pending_key = KEY_NONE
	_choices.hide()
	_hint.text = "选择要修改的动作。下劈使用「下方向」和「普攻」。"
	_status.text = message
	_set_controls_disabled(false)
	_refresh_buttons()
	_buttons[edited].grab_focus()


func _set_controls_disabled(value: bool) -> void:
	for button in _buttons.values():
		button.disabled = value
	_resume_button.disabled = value
	_reset_button.disabled = value


func _refresh_buttons() -> void:
	for action in DEFAULTS:
		_buttons[action].text = "等待按键…" if _capture == action else key_text(action)


func _build_overlay() -> void:
	_overlay = ColorRect.new()
	_overlay.color = Color(0.035, 0.052, 0.075, 0.88)
	add_child(_overlay)
	_overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_overlay.hide()

	var margin := MarginContainer.new()
	_overlay.add_child(margin)
	margin.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	for side in ["left", "top", "right", "bottom"]:
		margin.add_theme_constant_override("margin_" + side, 12)

	var panel := PanelContainer.new()
	panel.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	panel.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	panel.custom_minimum_size.x = 472.0
	panel.add_theme_stylebox_override("panel", _style(Color("172129"), Color("735640"), 20))
	margin.add_child(panel)
	var column := VBoxContainer.new()
	column.add_theme_constant_override("separation", 9)
	panel.add_child(column)
	var title := _label("键位设置", 28)
	title.add_theme_color_override("font_color", Color("fedbb1"))
	column.add_child(title)
	_hint = _label("选择要修改的动作。下劈使用「下方向」和「普攻」。", 15)
	_hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_hint.custom_minimum_size.x = 410.0
	column.add_child(_hint)

	var rows := GridContainer.new()
	rows.columns = 2
	rows.add_theme_constant_override("h_separation", 16)
	rows.add_theme_constant_override("v_separation", 4)
	column.add_child(rows)
	for action in DEFAULTS:
		var caption := _label(ACTION_LABELS[action], 17)
		caption.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		caption.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		rows.add_child(caption)
		var button := _button("", 148.0)
		button.pressed.connect(_start_capture.bind(action))
		rows.add_child(button)
		_buttons[action] = button

	_status = _label("", 15)
	_status.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_status.custom_minimum_size.y = 24.0
	_status.add_theme_color_override("font_color", Color("fedbb1"))
	column.add_child(_status)

	_choices = HBoxContainer.new()
	_choices.alignment = BoxContainer.ALIGNMENT_END
	column.add_child(_choices)
	_swap_button = _button("确认交换")
	_swap_button.pressed.connect(_confirm_swap)
	_choices.add_child(_swap_button)
	_cancel_button = _button("取消")
	_cancel_button.pressed.connect(_finish_capture.bind("已取消修改"))
	_choices.add_child(_cancel_button)
	_choices.hide()

	var footer := HBoxContainer.new()
	footer.alignment = BoxContainer.ALIGNMENT_END
	footer.add_theme_constant_override("separation", 8)
	column.add_child(footer)
	_reset_button = _button("恢复默认")
	_reset_button.pressed.connect(_reset_bindings)
	footer.add_child(_reset_button)
	_resume_button = _button("返回游戏")
	_resume_button.pressed.connect(_close_settings)
	footer.add_child(_resume_button)
	var focus_order := _buttons.values()
	focus_order.append(_reset_button)
	focus_order.append(_resume_button)
	for index in focus_order.size():
		var current: Button = focus_order[index]
		var next: Button = focus_order[(index + 1) % focus_order.size()]
		var previous: Button = focus_order[posmod(index - 1, focus_order.size())]
		current.focus_next = next.get_path()
		current.focus_previous = previous.get_path()
		current.focus_neighbor_bottom = current.focus_next
		current.focus_neighbor_top = current.focus_previous
	_refresh_buttons()


func _reset_bindings() -> void:
	_status.text = _save_and_apply(DEFAULTS.duplicate(), "已恢复默认键位")


func _label(caption: String, font_size: int) -> Label:
	var label := Label.new()
	label.text = caption
	label.add_theme_font_size_override("font_size", font_size)
	label.add_theme_color_override("font_color", Color("e5ded6"))
	return label


func _button(caption: String, width: float = 105.0) -> Button:
	var button := Button.new()
	button.text = caption
	button.custom_minimum_size = Vector2(width, 30.0)
	button.add_theme_font_size_override("font_size", 16)
	button.add_theme_stylebox_override("normal", _style(Color("263741"), Color("4c5154"), 5))
	button.add_theme_stylebox_override("hover", _style(Color("374b53"), Color("c88855"), 5))
	button.add_theme_stylebox_override("pressed", _style(Color("46382f"), Color("ce9667"), 5))
	button.add_theme_stylebox_override("focus", _style(Color.TRANSPARENT, Color("ffb87a"), 5))
	return button


func _style(fill: Color, border: Color, padding: int) -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.bg_color = fill
	style.border_color = border
	style.set_border_width_all(1)
	style.set_corner_radius_all(4)
	style.content_margin_left = padding
	style.content_margin_top = padding
	style.content_margin_right = padding
	style.content_margin_bottom = padding
	return style
