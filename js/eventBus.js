// eventBus.js
// A small publish/subscribe hub.
// Code that performs an action publishes an event.
// Code that reacts to it subscribes to that event type.

// Maps each event type (like "like") to a Set of handler functions.
const listeners = new Map();

export const EventBus = {
  // Sends an event to two places:
  // 1. A browser event named "fe:event", for code that listens on window.
  // 2. Every handler subscribed to this event's type.
  publish(event) {
    window.dispatchEvent(new CustomEvent('fe:event', { detail: event }));

    const handlers = listeners.get(event.type) || [];
    handlers.forEach((handler) => handler(event));
  },

  // Registers a handler for one event type.
  // Returns a function that removes this handler when called.
  subscribe(type, handler) {
    const handlers = listeners.get(type) || new Set();
    handlers.add(handler);
    listeners.set(type, handlers);

    return () => handlers.delete(handler);
  },
};
