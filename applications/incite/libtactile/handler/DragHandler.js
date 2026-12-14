//
//  Created by Zedwick, 2026
//  Copyright 2026 Overte e.V.
//
"use strict"

const Logger = require("../Logger.js");
const Signal = require("../../libincite/Signal.js");

/**
 * Handles elements which are being dragged around the document
 */
class DragHandler {
    #document
    #runway

    constructor(document) {
        this.#document = document;
        this.#runway = [];

        // Subscribe to document events
        document.documentPressed.connect(this.onDocumentPressed);
        document.documentReleased.connect(this.onDocumentReleased);
        document.documentMouseMove.connect(this.onMouseMoveOnDocument);
    }

    /**
     * The document this DragHandler is attached to.
     * 
     * @type {TactileDocument}
     */
    get document() {
        return this.#document;
    }

    /**
     * The current drag operations
     * key: pointer ID, value: element ID
     * 
     * @type {Object.<number, number>}
     */
    get runway() {
        return this.#runway;
    }

    // helpers

    /**
     * Get drag target for element;
     * this could be the target element or any element above it in the tree
     * 
     * @param {TactileElement} element - The target element
     * @returns {TactileElement|undefined} - The first draggable element up the tree, or undefined if no draggable element found
     */
    getDragTarget(element) {
        return element.draggable ? element : undefined; // TODO walk the tree
    }

    /**
     * Check if the given position is within the width and height of the box.
     * 
     * @param {Vec2} position - The position to check
     * @param {Object} box - The bounding box; x, y, width and height.
     * @returns {boolean} - Is the position within the box?
     */
    isPositionWithinBox(position, box) {
        return position.x > box.x
            && position.x < box.x + box.width
            && position.y > box.y
            && position.y < box.y + box.height
    }

    /**
     * Check if the given box is completely within the width and height of the container.
     * 
     * @param {Object} boxA - The child box; x, y, width and height.
     * @param {Object} boxB - The container box; x, y, width and height.
     * @returns {boolean} - Does boxA fit within boxB
     */
    isBoxWithinBox(boxA, boxB) {
        return boxA.x > boxB.x
            && boxA.x + boxA.width < boxB.x + boxB.width
            && boxA.y > boxB.y
            && boxA.y + boxA.height < boxB.y + boxB.height;
    }

    /**
     * Find the position of a box given the middle
     * 
     * @param {Vec2} middlePosition - The very centre of the box
     * @param {number} width - The width of the box
     * @param {number} height - The height of the box
     * @returns {Vec2} - The position of the box
     */
    getBoxFromMiddlePosition(middlePosition, width, height) {
        return {
            x: middlePosition.x - (width/2),
            y: middlePosition.y - (height/2),
            width: width,
            height: height,
        }
    }

    /**
     * Would the element be within the bounding box if it were moved to below this pointer position?
     * 
     * @param {Vec2} position - The middle position of the future box
     * @param {Object} elementBox - The Tactile element
     * @param {Object} box
     * @returns {boolean} - Element will be within the box if moved to here
     */
    IsFutureElementPositionWithinBox(position, elementBox, box) {
        const futureBox = this.getBoxPositionFromMiddlePosition(position, elementBox.width, elementBox.height);

        return this.isBoxWithinBox(futureBox, box);
    }

    // logic

    /**
     * Checks if the element below the pointer is suitable to be dragged, and if so initiates the drag operation.
     * 
     * @param {TactileElement} element - The target element
     * @param {Pointer} pointer - The pointer which would initiate the drag
     * @return {boolean} - `true` if the drag is initiated, `false` if not.
     */
    offerDrag(element, pointer) {
        // Is this eligible for a drag?
        const dragTarget = this.getDragTarget(element);
        if (!dragTarget) return false;

        // Start the drag
        this.startDrag(element.id, pointer.id);
    }

    /**
     * Releases any drag operations in progress for the given pointer
     * 
     * @param {number} pointerId - The ID of the pointer which is releasing all drag
     */
    resetDrag(pointerId) {
        const currentDragTargetId = this.#runway[pointerId];
        if (!currentDragTargetId) return false;

        this.stopDrag(currentDragTargetId, pointerId);
    }

    /**
     * Initiate a drag operation
     * 
     * @param {number} elementId
     * @param {number} pointerId
     */
    startDrag(elementId, pointerId) {
        // Add DragPerformance to the runway
        this.#runway[pointerId] = elementId;
        
        const dragElement = this.document.getElement(elementId);
        
        dragElement.isDragged = true;

        // Emit signal
        this.dragStartedEvent.emit(this.#document.id, elementId, pointerId);
    }

    /**
     * Cease a drag operation
     * 
     * @param {number} elementId
     * @param {number} pointerId
     */
    stopDrag(elementId, pointerId) {
        const dragElementId = this.#runway[pointerId];
        if (!dragElementId) return;
        // Clear DragPerformance from the runway
        delete this.#runway[pointerId];
        // TODO verify elementId is being dragged

        const dragElement = this.document.getElement(dragElementId);

        dragElement.isDragged = false;

        // Emit signal
        this.dragStoppedEvent.emit(this.#document.id, elementId, pointerId);
    }

    /**
     * Final tasks prior to document deletion
     */
    cleanup() {
        // Unsubscribe from events
        document.documentPressed.disconnect(this.onDocumentPressed);
        document.documentReleased.disconnect(this.onDocumentReleased);
        document.documentMouseMove.disconnect(this.onMouseMoveOnDocument);

        // TODO Stop all existing drag events
    }
    
    /**
     * Move the entity as part of the drag
     * 
     * @param {TactileElement} element - The element to move
     * @param {Vec2} position - the position to move the element to
     * @param {boolean} lifted - whether the element should be lifted forward
     */
    moveElement(element, position, lifted = true) {
        // Get element bounding box for drag operation
        const parentElement = element.parent;

        // Computer future position
        const futureBox = this.getBoxFromMiddlePosition(position,
                                                        element.cache.width,
                                                        element.cache.height);

        const containerBox = {
            x: parentElement.cache.absoluteX,
            y: parentElement.cache.absoluteY,
            width: parentElement.cache.width,
            height: parentElement.cache.height,
        };

        // Move element to the pointer, within valid drag area
        if (this.isBoxWithinBox(futureBox, containerBox)) {
            // Alter position
            element.cache.x = futureBox.x - containerBox.x;
            element.cache.y = futureBox.y - containerBox.y;
            // Invalidate to trigger a rerender
            element.valid = false;

            return true;
        }
        return false;
    }

    // Event handling

    /**
     * Respond to pointer movement during drag operation
     */
    onMouseMoveOnDocument = (documentId, pointer) => {
        // Only respond to drag performers
        const currentDragTargetId = this.#runway[pointer.id];
        if (!currentDragTargetId) return false;

        // Get element in drag
        const dragElement = this.document.getElement(currentDragTargetId);

        if (this.moveElement(dragElement, pointer.pos2D, true)) {
            // emit drag event
            this.dragMoveEvent.emit(documentId, dragElement.id, pointer.id);
        }
    }

    /**
     * Respond to pointer presses
     */
    onDocumentPressed = (documentId, elementId, pointer) => {
        this.offerDrag(this.#document.getElement(elementId), pointer);
    }

    /**
     * Respond to pointer releases
     */
    onDocumentReleased = (documentId, elementId, pointer) => {
        Logger.info(`onDocumentReleased ${documentId}, ${elementId}, ${JSON.stringify(pointer)}`);
        const currentDragTargetId = this.#runway[pointer.id];
        if (!currentDragTargetId) return false;
        this.stopDrag(currentDragTargetId, pointer.id);
    }


    // Signals

    /**
     * Emits when a drag operation starts
     * 
     * @type {Signal<(documentId: number, elementId: number, pointerId:number) => void>}
     */
    dragStartedEvent = new Signal("DragStartedEvent"); // TODO
    
    /**
     * Emits when a drag operation ends
     * 
     * @type {Signal<(documentId: number, elementId: number, pointerId:number) => void>}
     */
    dragStoppedEvent = new Signal("DragStoppedEvent"); // TODO
    
    /**
     * Emits when an element is moved through drag
     * 
     * @type {Signal<(documentId: number, elementId: number, pointerId:number) => void>}
     */
    dragMoveEvent = new Signal("DragMoveEvent"); // TODO
    
    
}

module.exports = DragHandler;
