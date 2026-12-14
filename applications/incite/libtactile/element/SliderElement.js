"use strict"
//
//  Created by Zedwick, 2026
//  Copyright 2026 Overte e.V.
//

const Signal = require("../../libincite/Signal.js");
const FloatingLayout = require("./FloatingLayout.js");
const TactileElement = require("./TactileElement.js");

/**
 * A SliderElement which provides a sliding element which can be dragged to alter its stored value.
 * 
 * Connect to the `valueChangedEvent` signal to be informed of changes, and use the `value` property to access the current value at any time.
 */
class SliderElement extends FloatingLayout {

    #attachedToDocument
    #defaultValue
    #value
    #slidingElement

    constructor(options = {}) {
        super(options);
        this.alpha = options.alpha ?? 1;
        this.preferredHeight = options.preferredHeight ?? 0.1;
        this.maxHeight = options.maxHeight ?? 0.12;
        this.zDepth = options.zDepth ?? 0.01;

        this.#defaultValue = options.defaultValue ?? 0;

        this.#slidingElement = new SlidingElement(options.slidingElement ?? {});
        this.addElement(this.#slidingElement);

    }

    /**
     * The element which can be dragged to set the stored value.
     * 
     * @type {SlidingElement}
     */
    get slidingElement() {
        return this.#slidingElement;
    }

    get type() {
        return 'SliderElement';
    }

    /**
     * The default value returned when no value has yet been set
     * 
     * @type {number}
     */
    get defaultValue() {
        return this.#defaultValue;
    }

    /**
     * The current value represented by this slider.
     * 
     * The value will be between 0.0 and 1.0.
     * 
     * @type {number}
     */
    get value() {
        return this.#value;
    }

    set value(newValue) {
        // TODO validate number
        // Get current value for the value change event
        const oldValue = this.value;
        this.#value = newValue

        // Emit number changed signal
        this.valueChangedEvent.emit(this.documentId, this.id, oldValue, newValue);
    }

    /**
     * Gets the current slide position and returns as a number between 0.0 and 1.0.
     * 
     * @returns {number} - A number between 0.0 and 1.0
     */
    slideToNumber() {
        // Get slide position along track
        const pos = this.slidingElement.cache.x;

        // Trim ends of slider track
        const trackLength = this.cache.width-this.slidingElement.cache.width;
        // Get final modifier value
        const value = pos/trackLength;

        // Return
        return value ?? this.defaultValue;
    }

    // Subscribe to events
    #subscribe() { // TODO when attached to document
        this.document.dragHandler.dragMoveEvent.connect(this.onDragMoveEvent);
    };

    #unsubscribe() { // TODO when detached from document
        this.document.dragHandler.dragMoveEvent.disconnect(this.onDragMoveEvent);
    }

    // Event handling

    onDragMoveEvent = (documentId, elementId, pointerId) => {
        if(elementId != this.#slidingElement.id) return;

        // The sliding element is being moved!
        // Compute numeric value for position
        const newValue = this.slideToNumber();
        // Update slider value based on position
        this.value = newValue;
    }

    _onElementAttachedToTree(element) {
        if(element === this && element.document) {
            this.#subscribe();
        }
    }

    _onElementRemovedFromTree(element) {
        if (element === this && !element.document) {
            this.#unsubscribe();
        }
    }

    // signals

    /**
     * Emits when the value provided by this slider has changed.
     * 
     * @type {Signal<(documentId: number, elementId: number, oldValue: number, newValue: number)>}
     */
    valueChangedEvent = new Signal("ValueChangedEvent");


}

class SlidingElement extends TactileElement {
    constructor(options = {}) {
        super(options);
        this.preferredWidth = options.preferredWidth ?? 0.1;
        this.preferredHeight = options.preferredHeight ?? 0.1;
        this.maxWidth = options.maxWidth ?? 0.1;
        this.maxHeight = options.maxHeight ?? 0.1;
        this.zDepth = options.zDepth ?? 0.02;
        this.draggable = options.draggable ?? true;
        this.color = options.color ?? "grey";
    }
}

module.exports = SliderElement;
