/**
 * @file testObject.js
 */

const abindUpdate = Symbol.for('abind.update');

const testObject = {
	buttonValue: "Initial Value",
	checkboxValue: 'bar',
	isChecked: true,
	colorValue: "#cd5c5c",
	editableValue: "<p>Eiusmod magna eiusmod anim</p>",
	files: [],
	name: "My Name",
	optionsA: ['foo', 'bar', 'baz', 'boom'],
	optionsB: [
		{value: 'foo', label: 'FOO!'},
		{value: 'bar', label: 'BAR!'},
		{value: 'baz', label: 'BAZ!'},
		{value: 'boom', label: 'BOOM!'},
	],
	radioValue: 'bar',
	rangeValue: 30,
	selected: "bar",
	textValue: "Initial Text",

	_selectedArray: ['foo', 'baz'],
	_checkboxArray: ['foo', 'baz'],

	notify(event, bound, model) {
    alert(bound.value);
	},

	get checkboxArray() { return this._checkboxArray },
	set checkboxArray(value) {
		if (typeof value === 'string') value = value.split(',');
		if (value === this._checkboxArray) return;
		this._checkboxArray = value;
		globalThis[abindUpdate]?.(this, 'checkboxArray', value);
	},

	get selectedArray() { return this._selectedArray },
	set selectedArray(value) {
		if (typeof value === 'string') value = value.split(',');
		if (value === this._selectedArray) return;
		this._selectedArray = value;
		globalThis[abindUpdate]?.(this, 'selectedArray', value);
	},
}

export default testObject;
